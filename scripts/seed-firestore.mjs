// npm i -D firebase-admin
// Usage: node scripts/seed-firestore.mjs --phase pre [--dry]
import { execSync } from 'node:child_process';
import { mkdirSync, renameSync, rmSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUT_DIR = resolve(ROOT, '.seed');
const OUT_FILE = resolve(OUT_DIR, 'demo-data.mjs');
const EVENT_ID = 'wms-basketball-s01';
const MAX_BATCH = 400;
const DATE_KEYS = new Set(['startsAt', 'locksAt', 'opensAt', 'closesAt', 'drawAt']);

function parseArgs(argv) {
  const phaseIndex = argv.indexOf('--phase');
  const value = phaseIndex >= 0 ? argv[phaseIndex + 1] : argv.find((a) => a.startsWith('--phase='))?.slice(8);
  return { phase: value ?? 'pre', dry: argv.includes('--dry') };
}

async function loadDemoData() {
  mkdirSync(OUT_DIR, { recursive: true });
  try {
    execSync('npx --no-install esbuild src/hub/api/demo-data.ts --bundle --format=esm --platform=node --outfile=.seed/demo-data.mjs', {
      cwd: ROOT, stdio: 'pipe',
    });
  } catch {
    execSync('npx --no-install tsc --ignoreConfig src/hub/api/demo-data.ts --outDir .seed --module esnext --target es2022 --moduleResolution bundler --skipLibCheck', {
      cwd: ROOT, stdio: 'pipe',
    });
    rmSync(OUT_FILE, { force: true });
    renameSync(resolve(OUT_DIR, 'demo-data.js'), OUT_FILE);
  }
  return import(pathToFileURL(OUT_FILE).href);
}

function buildDocs(world, Timestamp) {
  const toDate = (iso) => Timestamp ? Timestamp.fromDate(new Date(iso)) : { $timestamp: iso };
  const normalize = (value) => {
    if (Array.isArray(value)) return value.filter((v) => v !== undefined).map(normalize);
    if (value && typeof value === 'object' && !(value instanceof Date)) {
      return Object.fromEntries(Object.entries(value)
        .filter(([, v]) => v !== undefined)
        .map(([k, v]) => [k, DATE_KEYS.has(k) && typeof v === 'string' ? toDate(v) : normalize(v)]));
    }
    return value;
  };
  const collections = {
    events: [[world.event.id, { ...world.event, status: 'scheduled' }]],
    teams: world.teams.map((t) => [t.id, t]),
    players: world.players.map((p) => [p.id, p]),
    matches: world.matches.map((m) => [m.id, m]),
    matchStats: world.stats.map((s) => [`${s.matchId}_${s.playerId}`, s]),
    fantasyRounds: world.rounds.map((r) => [r.id, r]),
    pickemStages: world.pickem.map((s) => [s.id, s]),
    storeItems: world.store.map((i) => [i.id, { ...i, active: true, sold: 0 }]),
    giveaways: [[world.giveaway.id, world.giveaway]],
  };
  return Object.fromEntries(Object.entries(collections).map(([name, docs]) => [name,
    docs.map(([id, data]) => [id, normalize(
      name === 'events' || name === 'storeItems' ? data : { ...data, eventId: EVENT_ID },
    )]),
  ]));
}

async function writeDocs(db, docs) {
  let batch = db.batch();
  let inBatch = 0;
  let total = 0;
  for (const [name, entries] of Object.entries(docs)) {
    for (const [id, data] of entries) {
      batch.set(db.collection(name).doc(id), data);
      inBatch++;
      if (inBatch === MAX_BATCH) {
        await batch.commit();
        total += inBatch;
        batch = db.batch();
        inBatch = 0;
      }
    }
    console.log(`${name}: ${entries.length}`);
  }
  if (inBatch) { await batch.commit(); total += inBatch; }
  console.log(`Записано документов: ${total}`);
}

async function main() {
  const { phase, dry } = parseArgs(process.argv.slice(2));
  const demo = await loadDemoData();
  if (!demo.DEMO_PHASES.some((p) => p.id === phase)) {
    throw new Error(`Неизвестная фаза: ${phase}. Доступно: ${demo.DEMO_PHASES.map((p) => p.id).join(', ')}`);
  }

  let db = null;
  let Timestamp = null;
  if (!dry) {
    if (!process.env.GOOGLE_APPLICATION_CREDENTIALS) {
      throw new Error('GOOGLE_APPLICATION_CREDENTIALS должен указывать на ключ сервисного аккаунта');
    }
    const { initializeApp, applicationDefault, getApps } = await import('firebase-admin/app');
    const admin = await import('firebase-admin/firestore');
    const app = getApps().length ? getApps()[0] : initializeApp({ credential: applicationDefault() });
    db = admin.getFirestore(app);
    Timestamp = admin.Timestamp;
  }

  const world = demo.buildWorld(phase, new Date());
  const docs = buildDocs(world, Timestamp);

  if (dry) {
    console.log(`Сухой прогон: фаза ${phase}, событие ${EVENT_ID}. Запись не выполняется.`);
    for (const [name, entries] of Object.entries(docs)) {
      console.log(`\n${name} (${entries.length}):`);
      for (const [id, data] of entries) console.log(`  ${id}: ${JSON.stringify(data)}`);
    }
    return;
  }

  console.log(`Загрузка фазы ${phase} в событие ${EVENT_ID}`);
  await writeDocs(db, docs);
}

try {
  await main();
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  rmSync(OUT_DIR, { recursive: true, force: true });
}
