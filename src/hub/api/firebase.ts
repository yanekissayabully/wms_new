// Firebase adapter (phase 1 of docs/HUB_SPEC.md). Enabled when VITE_FIREBASE_* env vars are set.
// Reads come straight from Firestore (public collections + the user's own docs);
// anything that touches coins, stock or validation goes through Cloud Functions.
import { initializeApp } from 'firebase/app';
import { GoogleAuthProvider, getAuth, onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  Timestamp, collection, deleteDoc, doc, getDocs, getFirestore, limit, onSnapshot, orderBy, query, serverTimestamp, setDoc, updateDoc, where,
  type DocumentData, type QuerySnapshot,
} from 'firebase/firestore';
import { getFunctions, httpsCallable } from 'firebase/functions';
import { getDownloadURL, getStorage, ref as sref, uploadString } from 'firebase/storage';
import { HubError, type AdminCol, type AdminOrder, type HubAdapter, type HubState, type World } from './adapter';
import type {
  FanRow, FantasyRound, FantasyTeam, Giveaway, HubEvent, LedgerEntry, Match, NewsItem, Order, PickemEntry, PickemStage,
  Player, StatLine, StoreItem, Team, UserProfile,
} from './types';

const EVENT_ID = import.meta.env.VITE_WMS_EVENT_ID || 'wms-basketball-s01';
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
  const emit = () => {
    const keys: (keyof World)[] = ['event', 'teams', 'players', 'matches', 'stats', 'rounds', 'pickem', 'store', 'giveaway', 'fans', 'news'];
    if (keys.every((k) => parts[k] !== undefined)) { s.world = { ...(parts as World) }; s.ready = true; }
    listeners.forEach((l) => l({ ...s }));
  };
  const list = <T,>(snap: QuerySnapshot<DocumentData>) => snap.docs.map((d) => fromFs({ id: d.id, ...d.data() }) as T);
  const byEvent = (name: string) => query(collection(db, name), where('eventId', '==', EVENT_ID));

  // Public collections
  onSnapshot(doc(db, 'events', EVENT_ID), (d) => { parts.event = fromFs({ id: d.id, ...d.data() }) as HubEvent; emit(); });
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
    fu.getIdTokenResult().then((tok) => {
      if (activeUid !== uid) return;
      isClaimAdmin = tok.claims.admin === true;
      if (isClaimAdmin && s.user && s.user.role !== 'admin') {
        s.user = { ...s.user, role: 'admin' };
        emit();
      }
    }).catch(() => {});
    offUser.push(
      onSnapshot(doc(db, 'users', uid), (d) => {
        if (!d.exists()) { s.user = null; emit(); return; }
        const profile = fromFs({ uid, ...d.data() }) as UserProfile;
        if (isClaimAdmin) profile.role = 'admin';
        s.user = profile;
        emit();
      }),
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
    async signIn() { await signInWithPopup(auth, new GoogleAuthProvider()); },
    async signOut() { await signOut(auth); },
    async updateProfile(patch) {
      const id = uid();
      const p = { ...patch };
      // Avatars arrive as data URLs from the cropper: store the file, keep only its URL.
      if (p.avatarUrl?.startsWith('data:')) {
        const r = sref(storage, `avatars/${id}/avatar.jpg`);
        await uploadString(r, p.avatarUrl, 'data_url', { contentType: 'image/jpeg' });
        p.avatarUrl = await getDownloadURL(r);
      }
      await updateDoc(doc(db, 'users', id), p);
    },
    async setNickname(nickname) { await call<{ nickname: string }>('setNickname')({ nickname }); },
    async savePicks(stageId, picks) {
      const id = uid();
      await setDoc(doc(db, 'pickemEntries', `${stageId}_${id}`), { uid: id, stageId, eventId: EVENT_ID, picks, updatedAt: serverTimestamp() }, { merge: true });
    },
    async saveFantasy(team) { await call<{ eventId: string; team: FantasyTeam }>('saveFantasyTeam')({ eventId: EVENT_ID, team }); },
    async redeem(itemId, delivery) { return call<unknown, Order>('redeemItem')({ itemId, delivery }); },
    async enterGiveaway() { await call<{ giveawayId?: string }>('enterGiveaway')({ giveawayId: parts.giveaway?.id }); },

    admin: {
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
      async setOrderStatus(orderId, status) { await call<{ orderId: string; status: string }>('setOrderStatus')({ orderId, status }); },
      async grantCoins(amount, reason) { await call<{ uid: string; amount: number; reason: string }>('adjustCoins')({ uid: uid(), amount, reason }); },
      async runJob(job, id) {
        if (job === 'settlePickem') {
          const st = parts.pickem?.find((x) => x.id === id);
          const r = await call<{ stageId: string; results: unknown }, { entries: number; paid: number }>('settlePickemStage')({ stageId: id, results: st?.results ?? {} });
          return `Подсчитано прогнозов: ${r.entries}, выплат: ${r.paid}`;
        }
        const r = await call<{ roundId: string }, { teams: number }>('scoreFantasyRound')({ roundId: id });
        return `Подсчитано составов: ${r.teams}`;
      },
    },
  };
}
