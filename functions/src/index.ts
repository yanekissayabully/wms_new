// WMS Hub — Cloud Functions (docs/HUB_SPEC.md §11).
// Every coin movement goes through `credit()`: one transaction writes the ledger
// entry (deterministic id → idempotent) and moves the cached balance.
import { initializeApp } from 'firebase-admin/app';
import { FieldValue, Timestamp, getFirestore, type Transaction } from 'firebase-admin/firestore';
import { HttpsError, onCall, type CallableRequest } from 'firebase-functions/v2/https';
import { setGlobalOptions } from 'firebase-functions/v2';
import * as functionsV1 from 'firebase-functions/v1';
import { createHash } from 'node:crypto';
import { fantasyTeamPoints, scorePickem, validateFantasyTeam } from './shared/scoring';
import { FANTASY, type FantasyTeam, type Match, type PickemEntry, type PickemStage, type Player, type StatLine } from './shared/types';

initializeApp();
const db = getFirestore();
setGlobalOptions({ region: 'europe-west1', maxInstances: 20 });

const NICK_RE = /^[A-Za-zА-Яа-яЁё0-9_]{3,20}$/;
const SIGNUP_BONUS = 500;
const CHECKIN_BONUS = 300;

/* ---------------- helpers ---------------- */
function uidOf(req: CallableRequest) {
  if (!req.auth) throw new HttpsError('unauthenticated', 'Войдите через Google');
  return req.auth.uid;
}
function requireAdmin(req: CallableRequest) {
  uidOf(req);
  if (req.auth?.token.admin !== true) throw new HttpsError('permission-denied', 'Только для администраторов');
}
const millis = (v: unknown) => (v instanceof Timestamp ? v.toMillis() : Date.parse(String(v)));

type CreditKind = 'signup' | 'profile_complete' | 'pickem' | 'fantasy_round' | 'fantasy_final' | 'checkin' | 'store' | 'refund' | 'admin';

/** Idempotent coin movement inside an existing transaction. Returns false if already applied. */
async function creditTx(tx: Transaction, uid: string, id: string, type: CreditKind, amount: number, title: string, statKey?: 'pickem' | 'fantasy') {
  const ref = db.collection('ledger').doc(id);
  if ((await tx.get(ref)).exists) return false;
  tx.set(ref, { uid, amount, type, title, createdAt: FieldValue.serverTimestamp() });
  const upd: Record<string, unknown> = { coins: FieldValue.increment(amount) };
  if (statKey) {
    upd[`stats.${statKey}`] = FieldValue.increment(amount);
    upd['stats.total'] = FieldValue.increment(amount);
  }
  tx.update(db.collection('users').doc(uid), upd);
  return true;
}
const credit = (uid: string, id: string, type: CreditKind, amount: number, title: string, statKey?: 'pickem' | 'fantasy') =>
  db.runTransaction((tx) => creditTx(tx, uid, id, type, amount, title, statKey));

/* ---------------- account ---------------- */
export const onUserCreate = functionsV1.region('europe-west1').auth.user().onCreate(async (user) => {
  const base = (user.email?.split('@')[0] ?? 'fan').replace(/[^A-Za-z0-9_]/g, '').slice(0, 14) || 'fan';
  await db.runTransaction(async (tx) => {
    let nick = '';
    for (let i = 0; i < 8 && !nick; i++) {
      const candidate = `${base}_${Math.floor(1000 + Math.random() * 9000)}`;
      if (!(await tx.get(db.collection('nicknames').doc(candidate.toLowerCase()))).exists) nick = candidate;
    }
    if (!nick) nick = `fan_${user.uid.slice(0, 8)}`;
    tx.set(db.collection('nicknames').doc(nick.toLowerCase()), { uid: user.uid });
    tx.set(db.collection('users').doc(user.uid), {
      nickname: nick, nickLower: nick.toLowerCase(), avatarUrl: user.photoURL ?? null, bio: '', favTeamId: null,
      coins: 0, badges: ['early'], role: 'user', stats: { pickem: 0, fantasy: 0, total: 0 },
      createdAt: FieldValue.serverTimestamp(),
    });
  });
  await credit(user.uid, `signup_${user.uid}`, 'signup', SIGNUP_BONUS, 'Бонус за регистрацию');
});

export const setNickname = onCall(async (req) => {
  const uid = uidOf(req);
  const nick = String(req.data?.nickname ?? '').trim();
  if (!NICK_RE.test(nick)) throw new HttpsError('invalid-argument', 'Ник: 3–20 символов — буквы, цифры и _');
  await db.runTransaction(async (tx) => {
    const uref = db.collection('users').doc(uid);
    const u = (await tx.get(uref)).data();
    if (!u) throw new HttpsError('not-found', 'Профиль не найден');
    if (u.nickLower === nick.toLowerCase()) return;
    if (u.nickChangedAt && Date.now() - millis(u.nickChangedAt) < 30 * 86400000) throw new HttpsError('failed-precondition', 'Ник можно менять раз в 30 дней');
    const nref = db.collection('nicknames').doc(nick.toLowerCase());
    const taken = await tx.get(nref);
    if (taken.exists && taken.data()?.uid !== uid) throw new HttpsError('already-exists', 'Этот ник уже занят');
    tx.delete(db.collection('nicknames').doc(u.nickLower));
    tx.set(nref, { uid });
    tx.update(uref, { nickname: nick, nickLower: nick.toLowerCase(), nickChangedAt: FieldValue.serverTimestamp() });
  });
  return { ok: true };
});

/* ---------------- fantasy ---------------- */
export const saveFantasyTeam = onCall(async (req) => {
  const uid = uidOf(req);
  const eventId = String(req.data?.eventId);
  const team = req.data?.team as FantasyTeam;
  if (!team || !Array.isArray(team.players)) throw new HttpsError('invalid-argument', 'Нет состава');

  const [playersSnap, roundsSnap] = await Promise.all([
    db.collection('players').where('eventId', '==', eventId).get(),
    db.collection('fantasyRounds').where('eventId', '==', eventId).get(),
  ]);
  const players = playersSnap.docs.map((d) => ({ id: d.id, ...d.data() }) as Player);
  // Prices are taken from the server, never from the client.
  const all = [...team.players, ...(team.benchId ? [team.benchId] : [])];
  const ref = db.collection('fantasyTeams').doc(`${eventId}_${uid}`);

  await db.runTransaction(async (tx) => {
    const prev = (await tx.get(ref)).data() as FantasyTeam | undefined;
    const now = Date.now();
    const live = roundsSnap.docs.map((d) => d.data()).find((r) => now >= millis(r.locksAt) && !r.scored);
    if (live && prev) throw new HttpsError('failed-precondition', `Составы заморожены: ${live.title}`);
    const bought: Record<string, number> = {};
    for (const pid of all) bought[pid] = prev?.bought?.[pid] ?? players.find((p) => p.id === pid)?.fantasyPrice ?? 0;
    const clean: FantasyTeam = {
      players: team.players.slice(0, FANTASY.starters), benchId: team.benchId ?? null, captainId: team.captainId ?? null,
      bought, budget: 0, transfersLeft: prev?.transfersLeft ?? FANTASY.freeTransfers, history: prev?.history ?? [],
    };
    const v = validateFantasyTeam(clean, players);
    if (!v.ok) throw new HttpsError('invalid-argument', v.errors[0]);
    if (prev) {
      const before = new Set([...prev.players, prev.benchId]);
      clean.transfersLeft -= all.filter((x) => !before.has(x)).length;
    }
    clean.budget = Math.round((FANTASY.budget - v.spent) * 10) / 10;
    tx.set(ref, { ...clean, uid, eventId, updatedAt: FieldValue.serverTimestamp() });
  });
  return { ok: true };
});

/* ---------------- store ---------------- */
export const redeemItem = onCall(async (req) => {
  const uid = uidOf(req);
  const itemId = String(req.data?.itemId);
  const delivery = req.data?.delivery as { name?: string; phone?: string; address?: string } | undefined;
  const orderRef = db.collection('orders').doc();
  return db.runTransaction(async (tx) => {
    const itemRef = db.collection('storeItems').doc(itemId);
    const item = (await tx.get(itemRef)).data();
    if (!item || !item.active) throw new HttpsError('not-found', 'Товар не найден');
    if ((item.sold ?? 0) >= item.stock) throw new HttpsError('resource-exhausted', 'Товар закончился');
    const mine = await tx.get(db.collection('orders').where('uid', '==', uid).where('itemId', '==', itemId).where('status', '!=', 'cancelled'));
    if (mine.size >= item.perUserLimit) throw new HttpsError('failed-precondition', `Лимит: ${item.perUserLimit} шт. на человека`);
    const user = (await tx.get(db.collection('users').doc(uid))).data();
    if (!user || user.coins < item.price) throw new HttpsError('failed-precondition', 'Не хватает WMC');
    if (item.delivery === 'shipping' && (!delivery?.name || !delivery.phone || !delivery.address)) {
      throw new HttpsError('invalid-argument', 'Заполните данные для доставки');
    }
    const order = { uid, itemId, title: item.title, price: item.price, status: 'new', delivery: delivery ?? null, createdAt: FieldValue.serverTimestamp() };
    // All reads are done above; from here on only writes (Firestore transaction rule).
    tx.set(orderRef, order);
    tx.update(itemRef, { sold: FieldValue.increment(1) });
    tx.set(db.collection('ledger').doc(`store_${orderRef.id}`), { uid, amount: -item.price, type: 'store', title: `Магазин · ${item.title}`, createdAt: FieldValue.serverTimestamp() });
    tx.update(db.collection('users').doc(uid), { coins: FieldValue.increment(-item.price) });
    return { id: orderRef.id, ...order, createdAt: new Date().toISOString() };
  });
});

/* ---------------- giveaway ---------------- */
export const enterGiveaway = onCall(async (req) => {
  const uid = uidOf(req);
  const gid = String(req.data?.giveawayId);
  await db.runTransaction(async (tx) => {
    const gref = db.collection('giveaways').doc(gid);
    const g = (await tx.get(gref)).data();
    if (!g) throw new HttpsError('not-found', 'Розыгрыш не найден');
    if (Date.now() >= millis(g.closesAt)) throw new HttpsError('failed-precondition', 'Приём участников закрыт');
    const eref = db.collection('giveawayEntries').doc(`${gid}_${uid}`);
    if ((await tx.get(eref)).exists) return;
    tx.set(eref, { uid, giveawayId: gid, acceptedRulesAt: FieldValue.serverTimestamp() });
    tx.update(gref, { entrants: FieldValue.increment(1) });
  });
  return { ok: true };
});

/* ---------------- arena check-in (QR) ---------------- */
export const checkIn = onCall(async (req) => {
  const uid = uidOf(req);
  const code = String(req.data?.code ?? '').trim();
  const c = (await db.collection('checkinCodes').doc(code).get()).data();
  if (!c || Date.now() > millis(c.validUntil)) throw new HttpsError('not-found', 'Код недействителен');
  const ok = await credit(uid, `checkin_${c.eventId}_${c.day}_${uid}`, 'checkin', CHECKIN_BONUS, 'Чекин на арене');
  if (ok) await db.collection('users').doc(uid).update({ badges: FieldValue.arrayUnion('arena') });
  return { ok };
});

/* ---------------- admin: settle pick'em ---------------- */
export const settlePickemStage = onCall({ timeoutSeconds: 540 }, async (req) => {
  requireAdmin(req);
  const stageId = String(req.data?.stageId);
  const results = req.data?.results as Record<string, string[]>;
  const sref = db.collection('pickemStages').doc(stageId);
  await sref.update({ results });
  const stage = { id: stageId, ...(await sref.get()).data() } as PickemStage;
  const entries = await db.collection('pickemEntries').where('stageId', '==', stageId).get();
  let paid = 0;
  for (const d of entries.docs) {
    const e = d.data() as PickemEntry & { uid: string };
    const sc = scorePickem(stage, e);
    await d.ref.update({ score: sc.total, settled: true });
    if (sc.total > 0 && await credit(e.uid, `pickem_${stageId}_${e.uid}`, 'pickem', sc.total, `Пикем · ${stage.title}${sc.perfect ? ' · идеально' : ''}`, 'pickem')) paid++;
  }
  await sref.update({ settled: true });
  return { entries: entries.size, paid };
});

/* ---------------- admin: score a fantasy round ---------------- */
export const scoreFantasyRound = onCall({ timeoutSeconds: 540 }, async (req) => {
  requireAdmin(req);
  const roundId = String(req.data?.roundId);
  const rref = db.collection('fantasyRounds').doc(roundId);
  const round = (await rref.get()).data();
  if (!round) throw new HttpsError('not-found', 'Тур не найден');
  const [matchesSnap, statsSnap, teamsSnap] = await Promise.all([
    db.collection('matches').where('eventId', '==', round.eventId).get(),
    db.collection('matchStats').where('eventId', '==', round.eventId).get(),
    db.collection('fantasyTeams').where('eventId', '==', round.eventId).get(),
  ]);
  const matches = matchesSnap.docs.map((d) => ({ id: d.id, ...d.data() }) as Match);
  if (round.matchIds.some((id: string) => matches.find((m) => m.id === id)?.status !== 'final')) {
    throw new HttpsError('failed-precondition', 'Не все матчи тура завершены');
  }
  const stats = statsSnap.docs.map((d) => d.data() as StatLine);
  for (const d of teamsSnap.docs) {
    const t = d.data() as FantasyTeam & { uid: string };
    if (t.history?.some((h) => h.roundId === roundId)) continue;
    let pts = fantasyTeamPoints(t, stats, matches, round.matchIds);
    if (t.transfersLeft < 0) pts -= -t.transfersLeft * FANTASY.extraTransferCost;
    await d.ref.update({
      history: FieldValue.arrayUnion({ roundId, points: pts }),
      totalPoints: FieldValue.increment(pts),
      transfersLeft: FANTASY.freeTransfers,
    });
    const coins = Math.max(0, Math.round(pts * FANTASY.coinsPerPoint));
    if (coins) await credit(t.uid, `fantasy_${roundId}_${t.uid}`, 'fantasy_round', coins, `Фэнтези · ${round.title}`, 'fantasy');
  }
  await rref.update({ scored: true });
  return { teams: teamsSnap.size };
});

/* ---------------- admin: provably fair draw ---------------- */
export const drawGiveaway = onCall(async (req) => {
  requireAdmin(req);
  const gid = String(req.data?.giveawayId);
  const seed = String(req.data?.seed);
  const publicValue = String(req.data?.publicValue);
  const gref = db.collection('giveaways').doc(gid);
  const g = (await gref.get()).data();
  if (!g) throw new HttpsError('not-found', 'Розыгрыш не найден');
  if (g.winnerUid) throw new HttpsError('already-exists', 'Победитель уже определён');
  if (createHash('sha256').update(seed).digest('hex') !== g.seedHash) throw new HttpsError('invalid-argument', 'Сид не совпадает с опубликованным хешем');
  const entrants = (await db.collection('giveawayEntries').where('giveawayId', '==', gid).get()).docs.map((d) => d.data().uid as string).sort();
  if (!entrants.length) throw new HttpsError('failed-precondition', 'Нет участников');
  const entrantsHash = createHash('sha256').update(entrants.join('\n')).digest('hex');
  const h = createHash('sha256').update(seed + publicValue).digest('hex');
  const idx = Number(BigInt('0x' + h) % BigInt(entrants.length));
  await gref.update({ winnerUid: entrants[idx], entrantsHash, revealedSeed: seed, publicValue, drawnAt: FieldValue.serverTimestamp() });
  return { winnerUid: entrants[idx], index: idx, total: entrants.length, entrantsHash };
});

/* ---------------- admin: order status (+ refund on cancel) ---------------- */
const ORDER_STATUSES = ['new', 'confirmed', 'ready', 'shipped', 'done', 'cancelled'];
export const setOrderStatus = onCall(async (req) => {
  requireAdmin(req);
  const { orderId, status } = req.data as { orderId: string; status: string };
  if (!ORDER_STATUSES.includes(status)) throw new HttpsError('invalid-argument', 'Неизвестный статус');
  await db.runTransaction(async (tx) => {
    const oref = db.collection('orders').doc(orderId);
    const o = (await tx.get(oref)).data();
    if (!o) throw new HttpsError('not-found', 'Заказ не найден');
    const refund = status === 'cancelled' && o.status !== 'cancelled';
    const lref = db.collection('ledger').doc(`refund_${orderId}`);
    const already = refund ? (await tx.get(lref)).exists : true;
    tx.update(oref, { status, updatedAt: FieldValue.serverTimestamp() });
    if (refund && !already) {
      tx.set(lref, { uid: o.uid, amount: o.price, type: 'refund', title: `Возврат · ${o.title}`, createdAt: FieldValue.serverTimestamp() });
      tx.update(db.collection('users').doc(o.uid), { coins: FieldValue.increment(o.price) });
      tx.update(db.collection('storeItems').doc(o.itemId), { sold: FieldValue.increment(-1) });
    }
  });
  return { ok: true };
});

/* ---------------- admin: manual coin adjustment ---------------- */
export const adjustCoins = onCall(async (req) => {
  requireAdmin(req);
  const { uid, amount, reason } = req.data as { uid: string; amount: number; reason: string };
  if (!uid || !Number.isFinite(amount) || !reason) throw new HttpsError('invalid-argument', 'uid, amount, reason обязательны');
  await credit(uid, `admin_${Date.now()}_${uid}`, 'admin', Math.round(amount), `Корректировка: ${reason}`);
  return { ok: true };
});
