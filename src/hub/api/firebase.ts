// Firebase adapter (phase 1 of docs/HUB_SPEC.md). Enabled when VITE_FIREBASE_* env vars are set.
// Works out-of-the-box on the FREE Firebase Spark plan (Auth + Firestore only).
// Set VITE_FIREBASE_FUNCTIONS=true on Blaze plan to route writes through Cloud Functions.
import { initializeApp } from 'firebase/app';
import { GoogleAuthProvider, getAuth, getRedirectResult, onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  Timestamp, collection, deleteDoc, doc, getDoc, getDocs, getFirestore, increment, limit, onSnapshot, orderBy, query,
  runTransaction, serverTimestamp, setDoc, updateDoc, where, writeBatch,
  type DocumentData, type QuerySnapshot,
} from 'firebase/firestore';
import { getFunctions, httpsCallable } from 'firebase/functions';
import { getDownloadURL, getStorage, ref as sref, uploadString } from 'firebase/storage';
import { HubError, type AdminCol, type AdminOrder, type HubAdapter, type HubState, type World } from './adapter';
import { buildWorld } from './demo-data';
import { fantasyTeamPoints, scorePickem, validateFantasyTeam } from './scoring';
import {
  FANTASY,
  type FanRow, type FantasyRound, type FantasyTeam, type Giveaway, type HubEvent, type LedgerEntry, type Match,
  type NewsItem, type Order, type PickemEntry, type PickemStage, type Player, type StatLine, type StoreItem,
  type Team, type UserProfile,
} from './types';

const EVENT_ID = import.meta.env.VITE_WMS_EVENT_ID || 'wms-basketball-s01';
const USE_FUNCTIONS = import.meta.env.VITE_FIREBASE_FUNCTIONS === 'true';
const ADMIN_EMAILS = new Set([
  'aripov.cr7@gmail.com',
  ...String(import.meta.env.VITE_ADMIN_EMAILS || '').split(',').map((x) => x.trim().toLowerCase()).filter(Boolean),
]);
const NICK_RE = /^[a-zA-Zа-яА-ЯёЁ0-9_.-]{3,20}$/;
const NICK_COOLDOWN_MS = 30 * 24 * 60 * 60 * 1000;
const REFERRAL_REWARD = 250;
const BUILTIN_CHECKINS: Record<string, { title: string; reward: number }> = {
  'WMS-ALMATY-01': { title: 'Арена Балуан Шолак · Открытие', reward: 500 },
  'BALUAN-VIP': { title: 'VIP-сектор Балуан Шолак', reward: 500 },
  'WMS-FINAL-26': { title: 'Финал Сезона 01 · Балуан Шолак', reward: 750 },
};
const DATE_KEYS = new Set(['startsAt', 'endsAt', 'locksAt', 'opensAt', 'closesAt', 'drawAt', 'createdAt', 'updatedAt', 'nickChangedAt', 'publishedAt']);

/** Firestore Timestamps -> ISO strings, recursively (the UI works with ISO dates). */
function fromFs(v: unknown): unknown {
  if (v instanceof Timestamp) return v.toDate().toISOString();
  if (Array.isArray(v)) return v.map(fromFs);
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, fromFs(x)]));
  return v;
}
/** ISO date fields -> Timestamps (security rules compare against request.time). */
function toFs(v: unknown, key = ''): unknown {
  if (typeof v === 'string' && DATE_KEYS.has(key) && !Number.isNaN(Date.parse(v))) return Timestamp.fromDate(new Date(v));
  if (Array.isArray(v)) return v.map((x) => toFs(x));
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).filter(([, x]) => x !== undefined).map(([k, x]) => [k, toFs(x, k)]));
  return v;
}
const COLS: Record<AdminCol, string> = {
  event: 'events', teams: 'teams', players: 'players', matches: 'matches', stats: 'matchStats',
  rounds: 'fantasyRounds', pickem: 'pickemStages', store: 'storeItems', giveaway: 'giveaways', news: 'news',
};

export function createFirebaseAdapter(): HubAdapter {
  const app = initializeApp({
    apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
    authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
    projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
    storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
    appId: import.meta.env.VITE_FIREBASE_APP_ID,
  });
  const auth = getAuth(app);
  const db = getFirestore(app);
  const storage = getStorage(app);
  const fns = getFunctions(app, import.meta.env.VITE_FIREBASE_REGION || 'europe-west1');
  const call = <I, O = unknown>(name: string) => async (data: I) => {
    try { return (await httpsCallable<I, O>(fns, name)(data)).data; }
    catch (e) { throw new HubError((e as Error).message.replace(/^.*?: /, '')); }
  };

  const listeners = new Set<(s: HubState) => void>();
  const s: HubState = { ready: false, world: null, user: null, ledger: [], picks: {}, fantasy: null, orders: [], giveawayEntered: false, sold: {} };
  const parts: Partial<World> = {};
  let eventExists: boolean | null = null;
  let fallbackWorld: World | null = null;
  let seeding = false;
  const getFallback = () => (fallbackWorld ??= buildWorld('groups'));

  async function autoSeedIfEmpty() {
    if (seeding || eventExists !== false || !isClaimAdmin) return;
    seeding = true;
    try {
      const w = buildWorld('groups');
      const entries: [string, string, Record<string, unknown>][] = [
        ['events', w.event.id, { ...w.event, status: 'scheduled' }],
        ...w.teams.map((t): [string, string, Record<string, unknown>] => ['teams', t.id, { ...t, eventId: EVENT_ID }]),
        ...w.players.map((p): [string, string, Record<string, unknown>] => ['players', p.id, { ...p, eventId: EVENT_ID }]),
        ...w.matches.map((m): [string, string, Record<string, unknown>] => ['matches', m.id, { ...m, eventId: EVENT_ID }]),
        ...w.stats.map((st): [string, string, Record<string, unknown>] => ['matchStats', `${st.matchId}_${st.playerId}`, { ...st, eventId: EVENT_ID }]),
        ...w.rounds.map((r): [string, string, Record<string, unknown>] => ['fantasyRounds', r.id, { ...r, eventId: EVENT_ID }]),
        ...w.pickem.map((p): [string, string, Record<string, unknown>] => ['pickemStages', p.id, { ...p, eventId: EVENT_ID }]),
        ...w.store.map((i): [string, string, Record<string, unknown>] => ['storeItems', i.id, { ...i, active: true, sold: 0 }]),
        ['giveaways', w.giveaway.id, { ...w.giveaway, eventId: EVENT_ID }],
        ...w.news.map((n): [string, string, Record<string, unknown>] => ['news', n.id, { ...n, eventId: EVENT_ID }]),
      ];
      for (let i = 0; i < entries.length; i += 400) {
        const batch = writeBatch(db);
        for (const [col, id, data] of entries.slice(i, i + 400)) {
          batch.set(doc(db, col, id), toFs(data) as DocumentData);
        }
        await batch.commit();
      }
    } catch (e) {
      console.error('autoSeedIfEmpty failed', e);
    } finally {
      seeding = false;
    }
  }

  const emit = () => {
    const keys: (keyof World)[] = ['event', 'teams', 'players', 'matches', 'stats', 'rounds', 'pickem', 'store', 'giveaway', 'fans', 'news'];
    if (eventExists === false) {
      const fb = getFallback();
      s.world = { ...fb, fans: parts.fans?.length ? parts.fans : fb.fans };
      s.ready = true;
      void autoSeedIfEmpty();
    } else if (keys.every((k) => parts[k] !== undefined)) {
      s.world = { ...(parts as World) };
      s.ready = true;
    }
    listeners.forEach((l) => l({ ...s }));
  };
  const list = <T,>(snap: QuerySnapshot<DocumentData>) => snap.docs.map((d) => fromFs({ id: d.id, ...d.data() }) as T);
  const byEvent = (name: string) => query(collection(db, name), where('eventId', '==', EVENT_ID));

  // Public collections
  onSnapshot(doc(db, 'events', EVENT_ID), (d) => {
    eventExists = d.exists();
    parts.event = d.exists() ? (fromFs({ id: d.id, ...d.data() }) as HubEvent) : undefined;
    emit();
  });
  onSnapshot(byEvent('teams'), (q) => { parts.teams = list<Team>(q); emit(); });
  onSnapshot(byEvent('players'), (q) => { parts.players = list<Player>(q); emit(); });
  onSnapshot(byEvent('matches'), (q) => { parts.matches = list<Match>(q); emit(); });
  onSnapshot(byEvent('matchStats'), (q) => { parts.stats = list<StatLine>(q); emit(); });
  onSnapshot(byEvent('fantasyRounds'), (q) => { parts.rounds = list<FantasyRound>(q).sort((a, b) => a.n - b.n); emit(); });
  onSnapshot(byEvent('pickemStages'), (q) => { parts.pickem = list<PickemStage>(q); emit(); });
  onSnapshot(query(collection(db, 'storeItems'), where('active', '==', true)), (q) => {
    parts.store = list<StoreItem & { sold?: number }>(q);
    s.sold = Object.fromEntries(parts.store.map((i) => [i.id, (i as { sold?: number }).sold ?? 0]));
    emit();
  });
  let offGiveaway: (() => void) | null = null;
  let activeUid: string | null = null;
  let isClaimAdmin = false;

  const syncGiveawayEntry = () => {
    offGiveaway?.();
    offGiveaway = null;
    if (!activeUid || !parts.giveaway?.id) return;
    offGiveaway = onSnapshot(doc(db, 'giveawayEntries', `${parts.giveaway.id}_${activeUid}`), (d) => {
      s.giveawayEntered = d.exists();
      emit();
    });
  };

  onSnapshot(byEvent('giveaways'), (q) => { parts.giveaway = list<Giveaway>(q)[0]; syncGiveawayEntry(); emit(); });
  onSnapshot(byEvent('news'), (q) => { parts.news = list<NewsItem>(q); emit(); });
  onSnapshot(query(collection(db, 'users'), orderBy('stats.total', 'desc'), limit(50)), (q) => {
    parts.fans = q.docs.map((d) => {
      const u = d.data();
      return { uid: d.id, nickname: u.nickname, avatarUrl: u.avatarUrl, favTeamId: u.favTeamId, pickem: u.stats?.pickem ?? 0, fantasy: u.stats?.fantasy ?? 0, coins: u.coins ?? 0 } as FanRow;
    });
    emit();
  });

  // Auto-create user doc on first sign-in when running on free Firebase Spark (no Cloud Functions).
  let creatingUid: string | null = null;
  function buildDefaultProfile(fu: User, admin: boolean): UserProfile {
    const baseRaw = (fu.displayName || '').replace(/[^a-zA-Zа-яА-ЯёЁ0-9_.-]/g, '').slice(0, 12);
    const suffix = fu.uid.slice(0, 4).toLowerCase();
    const nickname = (baseRaw.length >= 3 ? `${baseRaw}_${suffix}` : `fan_${fu.uid.slice(0, 6).toLowerCase()}`).slice(0, 20);
    return {
      uid: fu.uid,
      nickname,
      avatarUrl: fu.photoURL || '',
      bio: '',
      coins: 500,
      badges: ['early'],
      role: admin ? 'admin' : 'user',
      createdAt: new Date().toISOString(),
    };
  }

  async function ensureUserDoc(fu: User) {
    if (creatingUid === fu.uid) return;
    creatingUid = fu.uid;
    const def = buildDefaultProfile(fu, false);
    const nickLower = def.nickname.toLowerCase();
    try {
      const uRef = doc(db, 'users', fu.uid);
      const existing = await getDoc(uRef);
      if (existing.exists()) return;
      const batch = writeBatch(db);
      batch.set(uRef, {
        nickname: def.nickname,
        nickLower,
        avatarUrl: def.avatarUrl || '',
        bio: '',
        coins: 500,
        badges: ['early'],
        role: 'user',
        stats: { pickem: 0, fantasy: 0, total: 0 },
        createdAt: serverTimestamp(),
      });
      batch.set(doc(db, 'nicknames', nickLower), { uid: fu.uid, createdAt: serverTimestamp() });
      batch.set(doc(db, 'ledger', `signup_${fu.uid}`), {
        uid: fu.uid,
        amount: 500,
        type: 'signup',
        title: 'Бонус за регистрацию',
        createdAt: serverTimestamp(),
      });
      await batch.commit();
    } catch (e) {
      console.error('ensureUserDoc batch failed, falling back to user doc only:', e);
      try {
        await setDoc(doc(db, 'users', fu.uid), {
          nickname: `fan_${fu.uid.slice(0, 8).toLowerCase()}`,
          nickLower: `fan_${fu.uid.slice(0, 8).toLowerCase()}`,
          avatarUrl: fu.photoURL || '',
          bio: '',
          coins: 500,
          badges: ['early'],
          role: 'user',
          stats: { pickem: 0, fantasy: 0, total: 0 },
          createdAt: serverTimestamp(),
        });
      } catch (e2) {
        console.error('ensureUserDoc fallback failed:', e2);
      }
    } finally {
      if (creatingUid === fu.uid) creatingUid = null;
    }
  }

  // Drain any pending redirect result
  getRedirectResult(auth).catch((e) => console.error('getRedirectResult error:', e));

  // The signed-in user's own documents
  let offUser: (() => void)[] = [];
  onAuthStateChanged(auth, (fu: User | null) => {
    offUser.forEach((f) => f()); offUser = [];
    offGiveaway?.(); offGiveaway = null;
    activeUid = fu?.uid ?? null;
    isClaimAdmin = false;
    s.user = null; s.ledger = []; s.picks = {}; s.fantasy = null; s.orders = []; s.giveawayEntered = false;
    if (!fu) { emit(); return; }
    const uid = fu.uid;
    const isAdminEmail = Boolean(fu.email && ADMIN_EMAILS.has(fu.email.toLowerCase()));
    if (isAdminEmail) {
      isClaimAdmin = true;
      void autoSeedIfEmpty();
    }
    // Show signed-in state immediately while Firestore profile loads or initializes
    s.user = buildDefaultProfile(fu, isAdminEmail);
    emit();
    if (!USE_FUNCTIONS) void ensureUserDoc(fu);
    fu.getIdTokenResult().then((tok) => {
      if (activeUid !== uid) return;
      isClaimAdmin = tok.claims.admin === true || isAdminEmail;
      if (isClaimAdmin) void autoSeedIfEmpty();
      if (isClaimAdmin && s.user && s.user.role !== 'admin') {
        s.user = { ...s.user, role: 'admin' };
        emit();
      }
    }).catch(() => {});
    offUser.push(
      onSnapshot(doc(db, 'users', uid), (d) => {
        if (!d.exists()) {
          if (!USE_FUNCTIONS) void ensureUserDoc(fu);
          return;
        }
        const profile = fromFs({ uid, ...d.data() }) as UserProfile;
        if (isClaimAdmin) profile.role = 'admin';
        s.user = profile;
        emit();
      }, (err) => console.error('users snapshot error:', err)),
      onSnapshot(query(collection(db, 'ledger'), where('uid', '==', uid), orderBy('createdAt', 'desc'), limit(100)), (q) => { s.ledger = list<LedgerEntry>(q); emit(); }),
      onSnapshot(query(collection(db, 'pickemEntries'), where('uid', '==', uid)), (q) => {
        s.picks = Object.fromEntries(list<PickemEntry>(q).map((e) => [e.stageId, e])); emit();
      }),
      onSnapshot(doc(db, 'fantasyTeams', `${EVENT_ID}_${uid}`), (d) => { s.fantasy = d.exists() ? (fromFs(d.data()) as FantasyTeam) : null; emit(); }),
      onSnapshot(query(collection(db, 'orders'), where('uid', '==', uid), orderBy('createdAt', 'desc')), (q) => { s.orders = list<Order>(q); emit(); }),
    );
    syncGiveawayEntry();
  });

  const uid = () => { const u = auth.currentUser; if (!u) throw new HubError('Войдите через Google, чтобы продолжить'); return u.uid; };

  return {
    mode: 'firebase',
    subscribe(cb) { listeners.add(cb); cb({ ...s }); return () => listeners.delete(cb); },
    async signIn() {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      try {
        await signInWithPopup(auth, provider);
      } catch (e) {
        const code = (e as { code?: string })?.code;
        if (code === 'auth/popup-blocked') {
          throw new HubError('Браузер заблокировал окно Google — разреши всплывающие окна в адресной строке и нажми «Войти» ещё раз');
        }
        if (code === 'auth/unauthorized-domain') {
          throw new HubError(`Домен ${window.location.hostname} не добавлен в Firebase Authorized domains`);
        }
        if (code === 'auth/popup-closed-by-user') {
          throw new HubError('Окно входа закрыто');
        }
        throw new HubError((e as Error).message || 'Ошибка входа через Google');
      }
    },
    async signOut() { await signOut(auth); },
    async updateProfile(patch) {
      const id = uid();
      const p = { ...patch };
      // Avatars arrive as data URLs from the cropper: upload to Storage if available,
      // otherwise keep the compressed data URL directly in Firestore (free Spark plan).
      if (p.avatarUrl?.startsWith('data:')) {
        if (import.meta.env.VITE_FIREBASE_STORAGE_BUCKET && USE_FUNCTIONS) {
          try {
            const r = sref(storage, `avatars/${id}/avatar.jpg`);
            await uploadString(r, p.avatarUrl, 'data_url', { contentType: 'image/jpeg' });
            p.avatarUrl = await getDownloadURL(r);
          } catch {
            // Fallback to storing compact JPEG data URL directly in Firestore
          }
        }
      }
      await updateDoc(doc(db, 'users', id), p);
    },
    async setNickname(nickname) {
      if (USE_FUNCTIONS) { await call<{ nickname: string }>('setNickname')({ nickname }); return; }
      const id = uid();
      const clean = nickname.trim();
      if (!NICK_RE.test(clean)) throw new HubError('Ник: 3–20 символов (буквы, цифры, _ . -)');
      const lower = clean.toLowerCase();
      await runTransaction(db, async (tx) => {
        const uRef = doc(db, 'users', id);
        const uSnap = await tx.get(uRef);
        if (!uSnap.exists()) throw new HubError('Профиль ещё создаётся, попробуйте через секунду');
        const u = uSnap.data();
        if (u.nickLower === lower) return;
        const last = u.nickChangedAt instanceof Timestamp ? u.nickChangedAt.toMillis() : 0;
        if (last && Date.now() - last < NICK_COOLDOWN_MS) {
          throw new HubError('Ник можно менять раз в 30 дней');
        }
        const nRef = doc(db, 'nicknames', lower);
        if ((await tx.get(nRef)).exists()) throw new HubError('Этот ник уже занят');
        if (u.nickLower) tx.delete(doc(db, 'nicknames', String(u.nickLower)));
        tx.set(nRef, { uid: id, createdAt: serverTimestamp() });
        tx.update(uRef, { nickname: clean, nickLower: lower, nickChangedAt: serverTimestamp() });
      });
    },
    async savePicks(stageId, picks) {
      const id = uid();
      await setDoc(doc(db, 'pickemEntries', `${stageId}_${id}`), { uid: id, stageId, eventId: EVENT_ID, picks, updatedAt: serverTimestamp() }, { merge: true });
    },
    async saveFantasy(team) {
      if (USE_FUNCTIONS) { await call<{ eventId: string; team: FantasyTeam }>('saveFantasyTeam')({ eventId: EVENT_ID, team }); return; }
      const id = uid();
      const players = parts.players ?? [];
      const check = validateFantasyTeam(team, players);
      if (!check.ok) throw new HubError(check.errors[0] || 'Некорректный состав');
      const now = Date.now();
      const locked = (parts.rounds ?? []).some((r) => !r.scored && Date.parse(r.locksAt) <= now);
      const tRef = doc(db, 'fantasyTeams', `${EVENT_ID}_${id}`);
      const prevSnap = await getDoc(tRef);
      const prev = prevSnap.exists() ? (fromFs(prevSnap.data()) as FantasyTeam) : null;
      if (locked) throw new HubError('Текущий тур уже заблокирован');
      let transfersLeft = prev ? prev.transfersLeft : FANTASY.freeTransfers;
      if (prev) {
        const prevSet = new Set([...prev.players, ...(prev.benchId ? [prev.benchId] : [])]);
        const nextArr = [...team.players, ...(team.benchId ? [team.benchId] : [])];
        const changed = nextArr.filter((pid) => !prevSet.has(pid)).length;
        if (changed > transfersLeft) throw new HubError(`Осталось трансферов: ${transfersLeft}`);
        transfersLeft = Math.max(0, transfersLeft - changed);
      }
      const saved: FantasyTeam & { uid: string; eventId: string; updatedAt: unknown } = {
        ...team,
        budget: Math.round((FANTASY.budget - check.spent) * 10) / 10,
        transfersLeft,
        history: prev?.history ?? [],
        uid: id,
        eventId: EVENT_ID,
        updatedAt: serverTimestamp(),
      };
      await setDoc(tRef, saved);
    },
    async redeem(itemId, delivery) {
      if (USE_FUNCTIONS) return call<unknown, Order>('redeemItem')({ itemId, delivery });
      const id = uid();
      const existingSnap = await getDocs(query(collection(db, 'orders'), where('uid', '==', id), where('itemId', '==', itemId)));
      const activeCount = existingSnap.docs.filter((d) => d.data().status !== 'cancelled').length;
      const orderId = `ord_${Date.now()}_${id.slice(0, 6)}`;
      let created: Order | null = null;
      await runTransaction(db, async (tx) => {
        const uRef = doc(db, 'users', id);
        const iRef = doc(db, 'storeItems', itemId);
        const [uSnap, iSnap] = await Promise.all([tx.get(uRef), tx.get(iRef)]);
        if (!uSnap.exists()) throw new HubError('Профиль не найден');
        if (!iSnap.exists() || !iSnap.data().active) throw new HubError('Товар недоступен');
        const item = iSnap.data() as StoreItem & { sold?: number };
        const sold = item.sold ?? 0;
        if (sold >= item.stock) throw new HubError('Товар закончился');
        if (activeCount >= item.perUserLimit) throw new HubError(`Лимит на аккаунт: ${item.perUserLimit}`);
        const coins = Number(uSnap.data().coins ?? 0);
        if (coins < item.price) throw new HubError('Недостаточно WMC');
        tx.update(uRef, { coins: increment(-item.price) });
        tx.update(iRef, { sold: sold + 1 });
        const orderBody = {
          uid: id,
          itemId,
          title: item.title,
          price: item.price,
          status: 'new' as const,
          delivery: delivery ?? null,
          createdAt: serverTimestamp(),
        };
        tx.set(doc(db, 'orders', orderId), orderBody);
        tx.set(doc(db, 'ledger', `store_${orderId}`), {
          uid: id,
          amount: -item.price,
          type: 'store',
          title: `Покупка: ${item.title}`,
          createdAt: serverTimestamp(),
        });
        created = {
          id: orderId,
          itemId,
          title: item.title,
          price: item.price,
          status: 'new',
          delivery,
          createdAt: new Date().toISOString(),
        };
      });
      return created!;
    },
    async enterGiveaway() {
      if (USE_FUNCTIONS) { await call<{ giveawayId?: string }>('enterGiveaway')({ giveawayId: parts.giveaway?.id }); return; }
      const id = uid();
      const gid = parts.giveaway?.id;
      if (!gid) throw new HubError('Розыгрыш не найден');
      await runTransaction(db, async (tx) => {
        const gRef = doc(db, 'giveaways', gid);
        const eRef = doc(db, 'giveawayEntries', `${gid}_${id}`);
        const [gSnap, eSnap] = await Promise.all([tx.get(gRef), tx.get(eRef)]);
        if (!gSnap.exists()) throw new HubError('Розыгрыш не найден');
        if (eSnap.exists()) return;
        const g = fromFs(gSnap.data()) as Giveaway;
        if (Date.parse(g.closesAt) <= Date.now()) throw new HubError('Приём заявок закрыт');
        tx.set(eRef, { uid: id, giveawayId: gid, eventId: EVENT_ID, createdAt: serverTimestamp() });
        tx.update(gRef, { entrants: (g.entrants ?? 0) + 1 });
      });
    },
    async claimCheckin(rawCode) {
      const id = uid();
      const code = rawCode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
      if (code.length < 4) throw new HubError('Введите корректный код арены');
      let meta = BUILTIN_CHECKINS[code] ?? null;
      const cSnap = await getDoc(doc(db, 'checkinCodes', code));
      if (cSnap.exists()) {
        const d = cSnap.data();
        if (d.active === false) throw new HubError('Этот QR-код уже деактивирован');
        meta = { title: String(d.title || 'Чек-ин на арене Балуан Шолак'), reward: Number(d.reward || 500) };
      }
      if (!meta) throw new HubError('Код не найден. Проверьте QR на экране арены');
      let badgeAdded = false;
      await runTransaction(db, async (tx) => {
        const ckRef = doc(db, 'checkins', `${code}_${id}`);
        const uRef = doc(db, 'users', id);
        const [ckSnap, uSnap] = await Promise.all([tx.get(ckRef), tx.get(uRef)]);
        if (ckSnap.exists()) throw new HubError('Вы уже активировали этот QR-код');
        if (!uSnap.exists()) throw new HubError('Профиль ещё загружается, повторите через секунду');
        const badges = Array.isArray(uSnap.data().badges) ? [...(uSnap.data().badges as string[])] : [];
        if (!badges.includes('arena')) { badges.push('arena'); badgeAdded = true; }
        tx.set(ckRef, { uid: id, code, title: meta!.title, reward: meta!.reward, createdAt: serverTimestamp() });
        tx.update(uRef, { coins: increment(meta!.reward), badges });
        tx.set(doc(db, 'ledger', `checkin_${code}_${id}`), {
          uid: id,
          amount: meta!.reward,
          type: 'checkin',
          title: `QR-чек-ин · ${meta!.title}`,
          createdAt: serverTimestamp(),
        });
      });
      return { reward: meta.reward, title: meta.title, badgeAdded };
    },
    async claimReferral(rawReferrer) {
      const id = uid();
      const referrerUid = rawReferrer.trim();
      if (!referrerUid || referrerUid === id) throw new HubError('Нельзя использовать собственную реферальную ссылку');
      await runTransaction(db, async (tx) => {
        const rRef = doc(db, 'referrals', id);
        const uRef = doc(db, 'users', id);
        const refUserRef = doc(db, 'users', referrerUid);
        const [rSnap, uSnap, refUserSnap] = await Promise.all([tx.get(rRef), tx.get(uRef), tx.get(refUserRef)]);
        if (rSnap.exists() || uSnap.data()?.referredBy) throw new HubError('Реферальный бонус уже активирован');
        if (!uSnap.exists()) throw new HubError('Профиль не найден');
        if (!refUserSnap.exists()) throw new HubError('Пригласивший пользователь не найден');
        tx.set(rRef, { uid: id, referrerUid, reward: REFERRAL_REWARD, createdAt: serverTimestamp() });
        tx.update(uRef, { coins: increment(REFERRAL_REWARD), referredBy: referrerUid });
        tx.update(refUserRef, {
          coins: Number(refUserSnap.data().coins ?? 0) + REFERRAL_REWARD,
          referralsCount: Number(refUserSnap.data().referralsCount ?? 0) + 1,
        });
        tx.set(doc(db, 'ledger', `ref_in_${id}`), {
          uid: id,
          amount: REFERRAL_REWARD,
          type: 'referral',
          title: 'Бонус по приглашению друга',
          createdAt: serverTimestamp(),
        });
      });
      return { reward: REFERRAL_REWARD };
    },

    admin: {
      async createCheckinCode(rawCode, title, reward) {
        const code = rawCode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
        if (code.length < 4) throw new HubError('Код: минимум 4 символа (A-Z, 0-9, -)');
        await setDoc(doc(db, 'checkinCodes', code), {
          id: code,
          title: title.trim() || 'Чек-ин на арене Балуан Шолак',
          reward: Math.max(50, Math.round(reward || 500)),
          active: true,
          eventId: EVENT_ID,
          createdAt: serverTimestamp(),
        });
      },
      async save(col, d) {
        const data = d as Record<string, unknown> & { id?: string; matchId?: string; playerId?: string };
        const id = col === 'stats' ? `${data.matchId}_${data.playerId}` : col === 'event' ? EVENT_ID : String(data.id);
        const body = col === 'event' || col === 'store' ? data : { ...data, eventId: EVENT_ID };
        await setDoc(doc(db, COLS[col], id), toFs(body) as DocumentData);
      },
      async remove(col, id) { await deleteDoc(doc(db, COLS[col], id)); },
      async orders() {
        const q = await getDocs(query(collection(db, 'orders'), orderBy('createdAt', 'desc'), limit(300)));
        return list<AdminOrder>(q);
      },
      async setOrderStatus(orderId, status) {
        if (USE_FUNCTIONS) { await call<{ orderId: string; status: string }>('setOrderStatus')({ orderId, status }); return; }
        await runTransaction(db, async (tx) => {
          const oRef = doc(db, 'orders', orderId);
          const oSnap = await tx.get(oRef);
          if (!oSnap.exists()) throw new HubError('Заказ не найден');
          const o = oSnap.data();
          const prevStatus = o.status;
          tx.update(oRef, { status });
          if (status === 'cancelled' && prevStatus !== 'cancelled') {
            tx.update(doc(db, 'users', o.uid), { coins: increment(Number(o.price ?? 0)) });
            tx.set(doc(db, 'ledger', `refund_${orderId}`), {
              uid: o.uid,
              amount: Number(o.price ?? 0),
              type: 'refund',
              title: `Возврат: ${o.title}`,
              createdAt: serverTimestamp(),
            });
          }
        });
      },
      async grantCoins(amount, reason) {
        if (USE_FUNCTIONS) { await call<{ uid: string; amount: number; reason: string }>('adjustCoins')({ uid: uid(), amount, reason }); return; }
        const id = uid();
        const batch = writeBatch(db);
        batch.update(doc(db, 'users', id), { coins: increment(amount) });
        batch.set(doc(db, 'ledger', `admin_${Date.now()}_${id.slice(0, 6)}`), {
          uid: id,
          amount,
          type: 'admin',
          title: reason || 'Корректировка баланса',
          createdAt: serverTimestamp(),
        });
        await batch.commit();
      },
      async runJob(job, id) {
        if (USE_FUNCTIONS) {
          if (job === 'settlePickem') {
            const st = parts.pickem?.find((x) => x.id === id);
            const r = await call<{ stageId: string; results: unknown }, { entries: number; paid: number }>('settlePickemStage')({ stageId: id, results: st?.results ?? {} });
            return `Подсчитано прогнозов: ${r.entries}, выплат: ${r.paid}`;
          }
          const r = await call<{ roundId: string }, { teams: number }>('scoreFantasyRound')({ roundId: id });
          return `Подсчитано составов: ${r.teams}`;
        }
        if (job === 'settlePickem') {
          const st = parts.pickem?.find((x) => x.id === id);
          if (!st || !st.results) throw new HubError('Сначала заполните результаты этапа');
          const snap = await getDocs(query(collection(db, 'pickemEntries'), where('stageId', '==', id)));
          let paid = 0;
          const batch = writeBatch(db);
          for (const d of snap.docs) {
            const entry = fromFs(d.data()) as PickemEntry & { uid: string };
            const res = scorePickem(st, entry);
            batch.update(d.ref, { score: res.total });
            if (res.total > 0 && entry.uid) {
              paid++;
              batch.update(doc(db, 'users', entry.uid), {
                coins: increment(res.total),
                'stats.pickem': increment(res.total),
                'stats.total': increment(res.total),
              });
              batch.set(doc(db, 'ledger', `pickem_${id}_${entry.uid}`), {
                uid: entry.uid,
                amount: res.total,
                type: 'pickem',
                title: `Pick'em: ${st.title}`,
                createdAt: serverTimestamp(),
              });
            }
          }
          batch.update(doc(db, 'pickemStages', id), { settled: true });
          await batch.commit();
          return `Подсчитано прогнозов: ${snap.size}, выплат: ${paid}`;
        }
        const round = parts.rounds?.find((x) => x.id === id);
        if (!round) throw new HubError('Тур не найден');
        const teamsSnap = await getDocs(query(collection(db, 'fantasyTeams'), where('eventId', '==', EVENT_ID)));
        const batch = writeBatch(db);
        for (const d of teamsSnap.docs) {
          const t = fromFs(d.data()) as FantasyTeam & { uid: string };
          if (t.history?.some((h) => h.roundId === id)) continue;
          const pts = fantasyTeamPoints(t, parts.stats ?? [], parts.matches ?? [], round.matchIds);
          const wmc = Math.round(pts * FANTASY.coinsPerPoint);
          batch.update(d.ref, {
            history: [...(t.history ?? []), { roundId: id, points: pts }],
            transfersLeft: FANTASY.freeTransfers,
          });
          if (wmc > 0 && t.uid) {
            batch.update(doc(db, 'users', t.uid), {
              coins: increment(wmc),
              'stats.fantasy': increment(pts),
              'stats.total': increment(pts),
            });
            batch.set(doc(db, 'ledger', `fantasy_${id}_${t.uid}`), {
              uid: t.uid,
              amount: wmc,
              type: 'fantasy_round',
              title: `Фэнтези: ${round.title} (${pts} очк.)`,
              createdAt: serverTimestamp(),
            });
          }
        }
        batch.update(doc(db, 'fantasyRounds', id), { scored: true });
        await batch.commit();
        return `Подсчитано составов: ${teamsSnap.size}`;
      },
    },
  };
}
