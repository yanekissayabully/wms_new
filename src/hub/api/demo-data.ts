// Deterministic demo world. Every team, player and fan here is fictional.
// `phase` lets the demo show each state of the event (see DemoBar).
import { PLAYER_PHOTOS as PHOTO_IDS } from './photos.gen.ts';
import type {
  FanRow, FantasyRound, Giveaway, HubEvent, Match, PickemStage, Player, Position, StatLine, StoreItem, Team,
} from './types';

export type DemoPhase = 'pre' | 'groups' | 'playoffs' | 'done';
export const DEMO_PHASES: { id: DemoPhase; label: string }[] = [
  { id: 'pre', label: 'До старта' },
  { id: 'groups', label: 'Групповой этап' },
  { id: 'playoffs', label: 'Плей-офф' },
  { id: 'done', label: 'Ивент завершён' },
];

/* ---------- seeded RNG ---------- */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const pick = <T,>(r: () => number, arr: T[]) => arr[Math.floor(r() * arr.length)];

/* ---------- teams ---------- */
export const TEAMS: Team[] = [
  { id: 'vlk', name: 'Чёрные Волки', short: 'VLK', color: '#ff6a1f', color2: '#1a0d06', group: 'A', motto: 'Охота начинается со свистком', city: 'Москва' },
  { id: 'neo', name: 'Неон', short: 'NEO', color: '#3de3ff', color2: '#05161a', group: 'A', motto: 'Светимся в любой темноте', city: 'Санкт-Петербург' },
  { id: 'ttn', name: 'Титаны', short: 'TTN', color: '#d8f53c', color2: '#151806', group: 'A', motto: 'Тяжёлые, но быстрые', city: 'Казань' },
  { id: 'bur', name: 'Буря', short: 'BUR', color: '#9b8cff', color2: '#0e0b1f', group: 'A', motto: 'Приходим без прогноза', city: 'Екатеринбург' },
  { id: 'leg', name: 'Легион', short: 'LEG', color: '#ff3b4e', color2: '#1d0609', group: 'B', motto: 'Нас много. Мы громкие', city: 'Москва' },
  { id: 'sgn', name: 'Сигнал', short: 'SGN', color: '#2fe08a', color2: '#04170e', group: 'B', motto: 'В эфире без задержки', city: 'Новосибирск' },
  { id: 'fnt', name: 'Фантомы', short: 'FNT', color: '#e9e5dc', color2: '#131313', group: 'B', motto: 'Нас не видно до сирены', city: 'Сочи' },
  { id: 'rkt', name: 'Ракета', short: 'RKT', color: '#ffb020', color2: '#1c1203', group: 'B', motto: 'Старт через три, два…', city: 'Краснодар' },
];
// Generated artwork in public/img (see docs/IMAGE_PROMPTS.md).
TEAMS.forEach((t) => {
  t.logoUrl = `/img/teams/${t.id}-logo.webp`;
  t.coverUrl = `/img/teams/${t.id}-cover.webp`;
});
/** Player ids that already have a portrait in public/img/players/<id>.webp (written by `npm run images`). */
const PLAYER_PHOTOS = new Set(PHOTO_IDS);

const STRENGTH: Record<string, number> ={ vlk: 0.78, neo: 0.62, ttn: 0.55, bur: 0.42, leg: 0.74, sgn: 0.6, fnt: 0.5, rkt: 0.46 };

/* ---------- players ---------- */
const FIRST = ['Артём', 'Илья', 'Максим', 'Даниил', 'Кирилл', 'Никита', 'Егор', 'Тимур', 'Марк', 'Роман', 'Лев', 'Глеб', 'Арсений', 'Вадим', 'Олег', 'Денис', 'Руслан', 'Павел', 'Семён', 'Фёдор', 'Ян', 'Савва', 'Дамир', 'Платон'];
const LAST = ['Орлов', 'Белов', 'Громов', 'Ветров', 'Соколов', 'Крылов', 'Морозов', 'Лавров', 'Зимин', 'Ершов', 'Тихонов', 'Голубев', 'Рябов', 'Седов', 'Фомин', 'Жуков', 'Марков', 'Носов', 'Котов', 'Чернов', 'Волков', 'Карпов', 'Лебедев', 'Титов'];
const NICKS = [
  'Кастет', 'Фрост', 'Бублик', 'Ракетчик', 'Шторм', 'Дым', 'Кэп', 'Тень', 'Молот', 'Пиксель', 'Гвоздь', 'Барон',
  'Хаски', 'Гром', 'Лис', 'Сокол', 'Кедр', 'Зефир', 'Спайк', 'Мамба', 'Блиц', 'Вольт', 'Кит', 'Самурай',
  'Ворон', 'Дрейк', 'Шайба', 'Флоу', 'Бизон', 'Граф', 'Кукуруза', 'Нитро', 'Ястреб', 'Мираж', 'Пульс', 'Танк',
  'Вайб', 'Скаут', 'Джокер', 'Лёд', 'Гамбит', 'Феникс', 'Чили', 'Крот', 'Ранчо', 'Байт', 'Зверь', 'Комета',
];
const POS: Position[] = ['PG', 'SG', 'SF', 'PF', 'C', 'SG'];
const BIOS = [
  'Стример с миллионной аудиторией. Говорит, что в школе был центровым.',
  'Бывший игрок студенческой лиги. Теперь снимает про спорт и еду.',
  'Музыкант. Обещал сыграть весь сезон в кепке.',
  'Экс-профи, капитан на площадке и в чате.',
  'Блогер-путешественник. Бросает из любой точки мира.',
  'Комик. Утверждает, что трэш-ток — часть тактики.',
];

function buildPlayers(): Player[] {
  const r = rng(42);
  const out: Player[] = [];
  let n = 0;
  for (const t of TEAMS) {
    const numbers = new Set<number>();
    for (let i = 0; i < 6; i++) {
      let num = 1 + Math.floor(r() * 98);
      while (numbers.has(num)) num = 1 + Math.floor(r() * 98);
      numbers.add(num);
      const role = i < 4 ? 'media' : 'pro';
      const base = role === 'pro' ? 9 : 5;
      const price = Math.min(14, Math.max(4, Math.round((base + r() * 4.5 + STRENGTH[t.id] * 2) * 2) / 2));
      out.push({
        id: `${t.id}-${i + 1}`,
        teamId: t.id,
        name: `${pick(r, FIRST)} ${pick(r, LAST)}`,
        nickname: NICKS[n++],
        number: num,
        position: POS[i],
        role,
        heightCm: 172 + Math.floor(r() * 30) + (POS[i] === 'C' ? 10 : 0),
        followers: role === 'media' ? `${(0.3 + r() * 4).toFixed(1)}M` : `${Math.floor(40 + r() * 400)}K`,
        fantasyPrice: price,
        bio: pick(r, BIOS),
        ...(PLAYER_PHOTOS.has(`${t.id}-${i + 1}`) ? { photoUrl: `/img/players/${t.id}-${i + 1}.webp` } : {}),
      });
    }
  }
  return out;
}
export const PLAYERS = buildPlayers();
TEAMS.forEach((t) => (t.captainId = PLAYERS.filter((p) => p.teamId === t.id).sort((a, b) => b.fantasyPrice - a.fantasyPrice)[0].id));

/* ---------- schedule ---------- */
const GROUP_PAIRS = [[[0, 1], [2, 3]], [[0, 2], [1, 3]], [[0, 3], [1, 2]]];

function dayAt(base: Date, dayOffset: number, h: number, m = 0) {
  const d = new Date(base);
  d.setDate(d.getDate() + dayOffset);
  d.setHours(h, m, 0, 0);
  return d.toISOString();
}

/** Day offsets of each round relative to "today", per phase. */
function roundDays(phase: DemoPhase) {
  switch (phase) {
    case 'pre': return { g: [2, 3, 4], semi: 6, fin: 7 };
    case 'groups': return { g: [-2, -1, 0], semi: 2, fin: 3 };
    case 'playoffs': return { g: [-4, -3, -2], semi: 0, fin: 1 };
    case 'done': return { g: [-7, -6, -5], semi: -3, fin: -2 };
  }
}

interface World {
  event: HubEvent; teams: Team[]; players: Player[]; matches: Match[]; stats: StatLine[];
  rounds: FantasyRound[]; pickem: PickemStage[]; store: StoreItem[]; giveaway: Giveaway; fans: FanRow[];
}

function playMatch(m: Match, r: () => number, stats: StatLine[]) {
  const sh = STRENGTH[m.homeId!], sa = STRENGTH[m.awayId!];
  const base = 68 + Math.floor(r() * 18);
  let home = Math.round(base + (sh - sa) * 22 + (r() - 0.5) * 18);
  let away = Math.round(base + (sa - sh) * 22 + (r() - 0.5) * 18);
  if (home === away) home += 2;
  const quarters: [number, number][] = [];
  let hl = home, al = away;
  for (let q = 0; q < 4; q++) {
    const hq = q === 3 ? hl : Math.round(home / 4 + (r() - 0.5) * 6);
    const aq = q === 3 ? al : Math.round(away / 4 + (r() - 0.5) * 6);
    quarters.push([hq, aq]); hl -= hq; al -= aq;
  }
  m.score = { home, away, quarters };
  let best = { id: '', fp: -1 };
  for (const [teamId, total] of [[m.homeId!, home], [m.awayId!, away]] as const) {
    const roster = PLAYERS.filter((p) => p.teamId === teamId);
    const w = roster.map((p) => p.fantasyPrice * (0.6 + r() * 0.8));
    const ws = w.reduce((a, b) => a + b, 0);
    let left = total;
    roster.forEach((p, i) => {
      const pts = i === roster.length - 1 ? Math.max(0, left) : Math.round((w[i] / ws) * total);
      left -= pts;
      const big = p.position === 'C' || p.position === 'PF';
      const line: StatLine = {
        matchId: m.id, playerId: p.id, teamId,
        min: 14 + Math.floor(r() * 18),
        pts,
        reb: Math.floor(r() * (big ? 12 : 6)) + (big ? 2 : 0),
        ast: Math.floor(r() * (p.position === 'PG' ? 10 : 5)),
        stl: Math.floor(r() * 3), blk: Math.floor(r() * (big ? 3 : 1.5)), tov: Math.floor(r() * 4),
        fg3: Math.floor(r() * Math.min(5, pts / 3)),
      };
      stats.push(line);
      const won = (teamId === m.homeId) === (home > away);
      const fp = line.pts + line.reb * 1.2 + line.ast * 1.5 + (won ? 6 : 0);
      if (fp > best.fp) best = { id: p.id, fp };
    });
  }
  m.mvpId = best.id;
  m.status = 'final';
}

export function buildWorld(phase: DemoPhase, now = new Date()): World {
  const r = rng(2026);
  const days = roundDays(phase);
  const today = new Date(now); today.setHours(0, 0, 0, 0);
  const matches: Match[] = [];
  const stats: StatLine[] = [];
  const times: [number, number][] = [[17, 0], [18, 30], [20, 0], [21, 30]];

  GROUP_PAIRS.forEach((pairs, ri) => {
    let slot = 0;
    for (const g of ['A', 'B']) {
      const gt = TEAMS.filter((t) => t.group === g);
      for (const [i, j] of pairs) {
        const [h, mnt] = times[slot++];
        matches.push({
          id: `g${ri + 1}-${g}${i}${j}`, stage: 'group', group: g, round: ri + 1,
          homeId: gt[i].id, awayId: gt[j].id, startsAt: dayAt(today, days.g[ri], h, mnt), status: 'scheduled',
        });
      }
    }
  });

  // Decide which matches are already played.
  const groupDone = phase === 'playoffs' || phase === 'done';
  for (const m of matches) {
    if (groupDone || (phase === 'groups' && m.round < 3)) playMatch(m, r, stats);
  }
  if (phase === 'groups') {
    // Round 3: first match finished, second is live, the rest are tonight.
    const r3 = matches.filter((m) => m.round === 3).sort((a, b) => a.startsAt.localeCompare(b.startsAt));
    const done = r3[0];
    done.startsAt = new Date(now.getTime() - 3 * 3600000).toISOString();
    playMatch(done, r, stats);
    const live = r3[1];
    if (live) {
      live.status = 'live';
      live.score = { home: 41 + Math.floor(r() * 10), away: 38 + Math.floor(r() * 10) };
      live.liveClock = 'Q3 · 04:12';
      live.startsAt = new Date(now.getTime() - 50 * 60000).toISOString();
    }
    r3.filter((m) => m.status === 'scheduled').forEach((m, i) => (m.startsAt = new Date(now.getTime() + (75 + i * 90) * 60000).toISOString()));
  }

  // Playoffs: seeds from group standings (computed inline to avoid a cycle).
  const seed = (g: string, place: number): string | null => {
    if (!groupDone) return null;
    const rows = TEAMS.filter((t) => t.group === g).map((t) => {
      let w = 0, d = 0;
      for (const m of matches) {
        if (m.status !== 'final' || m.stage !== 'group' || !m.score) continue;
        if (m.homeId === t.id) { w += m.score.home > m.score.away ? 1 : 0; d += m.score.home - m.score.away; }
        if (m.awayId === t.id) { w += m.score.away > m.score.home ? 1 : 0; d += m.score.away - m.score.home; }
      }
      return { id: t.id, w, d };
    }).sort((a, b) => b.w - a.w || b.d - a.d);
    return rows[place].id;
  };
  const semi1: Match = { id: 'sf1', stage: 'semi', round: 4, homeId: seed('A', 0), awayId: seed('B', 1), startsAt: dayAt(today, days.semi, 18, 0), status: 'scheduled' };
  const semi2: Match = { id: 'sf2', stage: 'semi', round: 4, homeId: seed('B', 0), awayId: seed('A', 1), startsAt: dayAt(today, days.semi, 20, 30), status: 'scheduled' };
  matches.push(semi1, semi2);
  if (phase === 'done') { playMatch(semi1, r, stats); playMatch(semi2, r, stats); }
  if (phase === 'playoffs') {
    semi1.startsAt = new Date(now.getTime() + 3 * 3600000).toISOString();
    semi2.startsAt = new Date(now.getTime() + 5.5 * 3600000).toISOString();
  }
  const w = (m: Match) => (m.status === 'final' && m.score ? (m.score.home > m.score.away ? m.homeId : m.awayId) : null);
  const l = (m: Match) => (m.status === 'final' && m.score ? (m.score.home > m.score.away ? m.awayId : m.homeId) : null);
  const third: Match = { id: 'third', stage: 'third', round: 5, homeId: l(semi1), awayId: l(semi2), startsAt: dayAt(today, days.fin, 17, 0), status: 'scheduled' };
  const final: Match = { id: 'final', stage: 'final', round: 5, homeId: w(semi1), awayId: w(semi2), startsAt: dayAt(today, days.fin, 20, 0), status: 'scheduled' };
  matches.push(third, final);
  if (phase === 'done') { playMatch(third, r, stats); playMatch(final, r, stats); }

  const event: HubEvent = {
    id: 'wms-basketball-s01', name: 'WMS Basketball', season: 'Сезон 01', sport: 'basketball',
    startsAt: matches[0].startsAt, endsAt: final.startsAt,
    venue: { name: 'Дворец спорта им. Балуана Шолака', city: 'Алматы', address: 'проспект Абая, 44' },
    format: { groups: ['A', 'B'], advancePerGroup: 2 },
    panoramaUrl: 'https://360almaty.kz/01_sport_culture/#node198',
  };

  const rounds: FantasyRound[] = [1, 2, 3, 4, 5].map((n) => {
    const ms = matches.filter((m) => m.round === n);
    const first = ms.map((m) => m.startsAt).sort()[0];
    return {
      id: `r${n}`, n,
      title: n <= 3 ? `Тур ${n} · Группы` : n === 4 ? 'Тур 4 · Полуфиналы' : 'Тур 5 · Финал',
      locksAt: first, matchIds: ms.map((m) => m.id), scored: ms.length > 0 && ms.every((m) => m.status === 'final'),
    };
  });

  const groupQuestions = (['A', 'B'] as const).flatMap((g) => [
    { id: `${g}.winner`, kind: 'winner' as const, group: g, title: `Группа ${g}: победитель`, picks: 1, reward: 150, options: 'groupTeams' as const },
    { id: `${g}.advance`, kind: 'advance' as const, group: g, title: `Группа ${g}: выйдут в плей-офф`, picks: 2, reward: 75, options: 'groupTeams' as const },
    { id: `${g}.last`, kind: 'last' as const, group: g, title: `Группа ${g}: последнее место`, picks: 1, reward: 75, options: 'groupTeams' as const },
  ]);
  const groupResults: Record<string, string[]> | undefined = groupDone ? Object.fromEntries((['A', 'B'] as const).flatMap((g) => [
    [`${g}.winner`, [seed(g, 0)!]], [`${g}.advance`, [seed(g, 0)!, seed(g, 1)!]], [`${g}.last`, [seed(g, 3)!]],
  ])) : undefined;

  const pickem: PickemStage[] = [
    {
      id: 'groups', title: 'Групповой этап', kind: 'group',
      opensAt: new Date(now.getTime() - 20 * 86400000).toISOString(),
      locksAt: matches[0].startsAt,
      questions: groupQuestions, perfectBonus: 100, results: groupResults, settled: groupDone,
    },
    {
      id: 'playoffs', title: 'Плей-офф', kind: 'bracket',
      opensAt: groupDone ? new Date(now.getTime() - 86400000).toISOString() : dayAt(today, days.g[2], 23, 59),
      locksAt: semi1.startsAt,
      questions: [
        { id: 'semi1', kind: 'semi', title: 'Полуфинал 1', picks: 1, reward: 100, options: 'semiPair', matchId: 'sf1' },
        { id: 'semi2', kind: 'semi', title: 'Полуфинал 2', picks: 1, reward: 100, options: 'semiPair', matchId: 'sf2' },
        { id: 'champion', kind: 'champion', title: 'Чемпион', picks: 1, reward: 300, options: 'playoffTeams' },
        { id: 'finalMvp', kind: 'finalMvp', title: 'MVP финала', picks: 1, reward: 200, options: 'playoffPlayers' },
      ],
      perfectBonus: 200,
      results: phase === 'done' ? { semi1: [w(semi1)!], semi2: [w(semi2)!], champion: [w(final)!], finalMvp: [final.mvpId!] } : undefined,
      settled: phase === 'done',
    },
  ];

  const store: StoreItem[] = [
    { id: 'jersey', title: 'Игровая джерси сезона', subtitle: 'Именная, с номером на выбор', category: 'merch', price: 4500, stock: 40, perUserLimit: 1, delivery: 'shipping', art: { kind: 'jersey', color: '#ff6a1f' }, featured: true },
    { id: 'vip', title: 'VIP-проход на финал', subtitle: 'Ложа, фуршет, выход к площадке', category: 'tickets', price: 12000, stock: 6, perUserLimit: 1, delivery: 'pickup', art: { kind: 'vip', color: '#d8f53c' }, featured: true },
    { id: 'meet', title: 'Мит-энд-грит с командой', subtitle: 'Раздевалка после матча, фото, автографы', category: 'experience', price: 8000, stock: 10, perUserLimit: 1, delivery: 'pickup', art: { kind: 'meet', color: '#3de3ff' } },
    { id: 'ticket', title: 'Билет на игровой день', subtitle: 'Трибуна, любой день группы', category: 'tickets', price: 1500, stock: 200, perUserLimit: 2, delivery: 'digital', art: { kind: 'ticket', color: '#ff3b4e' } },
    { id: 'hoodie', title: 'Худи WMS', subtitle: 'Плотный хлопок, вышитый знак', category: 'merch', price: 3200, stock: 60, perUserLimit: 2, delivery: 'shipping', art: { kind: 'hoodie', color: '#e9e5dc' } },
    { id: 'cap', title: 'Кепка WMS', subtitle: 'Снэпбэк, чёрная', category: 'merch', price: 1200, stock: 120, perUserLimit: 2, delivery: 'shipping', art: { kind: 'cap', color: '#9b8cff' } },
    { id: 'ball', title: 'Мяч с автографами', subtitle: 'Подписи всех капитанов сезона', category: 'merch', price: 9500, stock: 3, perUserLimit: 1, delivery: 'pickup', art: { kind: 'ball', color: '#ff6a1f' } },
    { id: 'code', title: 'Стикерпак и обои', subtitle: 'Цифровой набор болельщика', category: 'digital', price: 300, stock: 9999, perUserLimit: 1, delivery: 'digital', art: { kind: 'code', color: '#2fe08a' } },
  ];
  store.forEach((it) => (it.imageUrl = `/img/store/${it.id}.webp`));

  const giveaway: Giveaway = {
    id: 'car-s01',
    title: 'Автомобиль сезона',
    prize: {
      name: 'KIA K4 Hatchback',
      specs: [
        { label: 'Марка', value: 'KIA' },
        { label: 'Модель', value: 'K4 Hatchback' },
        { label: 'Кузов', value: '5-дверный хэтчбек' },
        { label: 'Комплектация', value: 'Уточняется' },
      ],
      valueRub: 0,
    },
    modelUrl: '/models/kia-k4.glb',
    closesAt: final.startsAt,
    drawAt: new Date(new Date(final.startsAt).getTime() + 2.5 * 3600000).toISOString(),
    seedHash: '9f2c4e1a7b3d58c06e91f4a2d7c3b8e5f0a6d2c9e4b7f1a3c8d5e2b9f6a0c4d7',
    entrants: 18342,
  };

  // Fictional fans for leaderboards.
  const fr = rng(7);
  const FAN_NAMES = ['dunk_master', 'ВолкВсегда', 'neon_tifosi', 'баскетболист99', 'TripleDouble', 'mamba_ru', 'Шайбу_шайбу', 'фантомас', 'courtvision', 'Рикошет', 'buzzer_beater', 'ГромкийЛегион', 'zoned_in', 'Кольцо', 'stepback', 'НеонФан', 'alley_oop', 'Тренер_с_дивана', 'fastbreak', 'Сирена'];
  const fans: FanRow[] = FAN_NAMES.map((nickname, i) => ({
    uid: `fan${i}`, nickname, favTeamId: pick(fr, TEAMS).id,
    pickem: phase === 'pre' ? 0 : Math.floor(fr() * (groupDone ? 900 : 0)) + (phase === 'done' ? Math.floor(fr() * 900) : 0),
    fantasy: phase === 'pre' ? 0 : Math.round(fr() * (phase === 'groups' ? 420 : phase === 'playoffs' ? 640 : 900)),
    coins: 500 + Math.floor(fr() * 6000),
  }));

  return { event, teams: TEAMS, players: PLAYERS, matches, stats, rounds, pickem, store, giveaway, fans };
}
