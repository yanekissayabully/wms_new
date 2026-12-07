// Demo adapter: the whole Hub runs in the browser on fictional data.
// It enforces the same rules the Cloud Functions will (deadlines, budgets,
// stock, idempotent coin awards) so the UX can be tested end to end.
// "Unlocked" mode lifts deadlines and makes the user an admin for testing.
import { buildWorld, type DemoPhase } from './demo-data';
import {
  HubError, NICK_RE, type AdminCol, type AdminOrder, type Delivery, type HubAdapter, type HubState, type World,
} from './adapter';
import { fantasyTeamPoints, scorePickem, validateFantasyTeam } from './scoring';
import { FANTASY, type FantasyTeam, type LedgerEntry, type LedgerType, type Order, type UserProfile, type ID } from './types';

const KEY = 'wms-hub-demo-v1';

interface Persisted {
  phase: DemoPhase;
  unlocked: boolean;
  world?: World;          // present once the admin panel has edited something
  user: UserProfile | null;
  ledger: LedgerEntry[];
  picks: HubState['picks'];
  fantasy: FantasyTeam | null;
  orders: Order[];
  giveawayEntered: boolean;
}

const fresh = (): Persisted => ({
  phase: 'groups', unlocked: true, user: null, ledger: [], picks: {}, fantasy: null, orders: [], giveawayEntered: false,
});

function load(): Persisted {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return { ...fresh(), ...JSON.parse(raw) };
  } catch { /* storage blocked or corrupt */ }
  return fresh();
}

const wait = (ms = 350) => new Promise((r) => setTimeout(r, ms));
const nowISO = () => new Date().toISOString();

export function createDemoAdapter(): HubAdapter {
  let p = load();
  const listeners = new Set<(s: HubState) => void>();
  let world: World = p.world ?? buildWorld(p.phase);

  const save = () => {
    try { localStorage.setItem(KEY, JSON.stringify(p)); }
    catch { throw new HubError('Хранилище браузера переполнено — используйте ссылки на картинки вместо загрузки файлов'); }
  };

  const credit = (id: string, type: LedgerType, amount: number, title: string) => {
    if (!p.user || amount === 0 || p.ledger.some((e) => e.id === id)) return;
    p.ledger.unshift({ id, type, amount, title, createdAt: nowISO() });
    p.user = { ...p.user, coins: p.user.coins + amount };
  };

  /** Server-side jobs the backend would run: settle pick'em, score fantasy rounds. */
  const reconcile = () => {
    if (!p.user) return;
    if (p.unlocked && p.user.role !== 'admin') p.user = { ...p.user, role: 'admin' };
    if (!p.unlocked && p.user.role === 'admin') p.user = { ...p.user, role: 'user' };
    for (const st of world.pickem) {
      if (!st.settled || !p.picks[st.id]) continue;
      const sc = scorePickem(st, p.picks[st.id]);
      p.picks[st.id] = { ...p.picks[st.id], score: sc.total };
      credit(`pickem_${st.id}`, 'pickem', sc.total, `Пикем · ${st.title}${sc.perfect ? ' · идеально' : ''}`);
    }
    if (p.fantasy) {
      const history: FantasyTeam['history'] = [];
      for (const r of world.rounds.filter((x) => x.scored)) {
        const pts = fantasyTeamPoints(p.fantasy, world.stats, world.matches, r.matchIds);
        history.push({ roundId: r.id, points: pts });
        credit(`fantasy_${r.id}`, 'fantasy_round', Math.round(pts * FANTASY.coinsPerPoint), `Фэнтези · ${r.title}`);
      }
      p.fantasy = { ...p.fantasy, history };
    }
    if (p.user.avatarUrl && p.user.bio.trim()) credit('profile_complete', 'profile_complete', 100, 'Профиль заполнен');
  };

  const sold = () => {
    const s: Record<ID, number> = {};
    // Pretend other fans already bought some stock.
    for (const it of world.store) s[it.id] = p.world ? 0 : Math.floor(it.stock * (it.id === 'vip' ? 0.5 : it.id === 'ball' ? 0.34 : 0.2));
    for (const o of p.orders) if (o.status !== 'cancelled') s[o.itemId] = (s[o.itemId] ?? 0) + 1;
    return s;
  };

  const state = (): HubState => ({
    ready: true,
    world: { ...world, store: world.store.filter((i) => i.active !== false || p.user?.role === 'admin') },
    user: p.user, ledger: p.ledger, picks: p.picks, fantasy: p.fantasy,
    orders: p.orders, giveawayEntered: p.giveawayEntered, sold: sold(),
    demo: { phase: p.phase, unlocked: p.unlocked, customized: !!p.world },
  });

  const emit = () => { reconcile(); save(); const s = state(); listeners.forEach((l) => l(s)); };
  const requireUser = () => { if (!p.user) throw new HubError('Войдите через Google, чтобы продолжить'); return p.user; };
  const requireAdmin = () => { const u = requireUser(); if (u.role !== 'admin') throw new HubError('Только для администраторов'); return u; };

  /** Admin edits make the world "custom" and persist it in this browser. */
  const edit = (fn: (w: World) => World) => { world = fn(structuredClone(world)); p.world = world; emit(); };
  const upsert = <T extends { id: string }>(list: T[], doc: T) => {
    const i = list.findIndex((x) => x.id === doc.id);
    if (i >= 0) list[i] = doc; else list.push(doc);
    return list;
  };

  return {
    mode: 'demo',
    subscribe(cb) { listeners.add(cb); reconcile(); cb(state()); return () => listeners.delete(cb); },

    async signIn() {
      await wait(600);
      if (p.user) return;
      const n = Math.floor(1000 + Math.random() * 9000);
      p.user = {
        uid: `demo-${n}`, nickname: `fan_${n}`, bio: '', coins: 0, badges: ['early'], role: p.unlocked ? 'admin' : 'user', createdAt: nowISO(),
      };
      credit('signup', 'signup', 500, 'Бонус за регистрацию');
      emit();
    },

    async signOut() { await wait(200); p = { ...fresh(), phase: p.phase, unlocked: p.unlocked, world: p.world }; emit(); },

    async updateProfile(patch) {
      const u = requireUser();
      if (patch.bio !== undefined && patch.bio.length > 160) throw new HubError('Био — до 160 символов');
      await wait();
      p.user = { ...u, ...patch };
      emit();
    },

    async setNickname(nick) {
      const u = requireUser();
      const n = nick.trim();
      if (!NICK_RE.test(n)) throw new HubError('Ник: 3–20 символов — буквы, цифры и _');
      if (world.fans.some((f) => f.nickname.toLowerCase() === n.toLowerCase())) throw new HubError('Этот ник уже занят');
      if (!p.unlocked && u.nickChangedAt && Date.now() - Date.parse(u.nickChangedAt) < 30 * 86400000 && u.nickname !== n) {
        throw new HubError('Ник можно менять раз в 30 дней');
      }
      await wait();
      p.user = { ...u, nickname: n, nickChangedAt: u.nickname === n ? u.nickChangedAt : nowISO() };
      emit();
    },

    async savePicks(stageId, picks) {
      requireUser();
      const st = world.pickem.find((s) => s.id === stageId);
      if (!st) throw new HubError('Стадия не найдена');
      const now = Date.now();
      if (!p.unlocked && now < Date.parse(st.opensAt)) throw new HubError('Прогнозы на эту стадию ещё не открыты');
      if (!p.unlocked && now >= Date.parse(st.locksAt)) throw new HubError('Приём прогнозов закрыт — стадия началась');
      for (const q of st.questions) {
        if ((picks[q.id]?.length ?? 0) > q.picks) throw new HubError(`«${q.title}»: максимум ${q.picks}`);
      }
      await wait();
      p.picks = { ...p.picks, [stageId]: { stageId, picks, updatedAt: nowISO() } };
      emit();
    },

    async saveFantasy(team) {
      requireUser();
      const v = validateFantasyTeam(team, world.players);
      if (!v.ok) throw new HubError(v.errors[0]);
      const live = world.rounds.find((r) => Date.now() >= Date.parse(r.locksAt) && !r.scored);
      if (!p.unlocked && live && p.fantasy) throw new HubError(`Составы заморожены: идёт ${live.title}`);
      let transfersLeft = p.fantasy?.transfersLeft ?? FANTASY.freeTransfers;
      if (p.fantasy && !p.unlocked) {
        const before = new Set([...p.fantasy.players, p.fantasy.benchId]);
        transfersLeft -= [...team.players, team.benchId].filter((x) => x && !before.has(x)).length;
      }
      await wait();
      p.fantasy = { ...team, budget: Math.round((FANTASY.budget - v.spent) * 10) / 10, transfersLeft, history: p.fantasy?.history ?? [] };
      emit();
    },

    async redeem(itemId, delivery?: Delivery) {
      const u = requireUser();
      const it = world.store.find((x) => x.id === itemId);
      if (!it || it.active === false) throw new HubError('Товар не найден');
      if ((sold()[itemId] ?? 0) >= it.stock) throw new HubError('Товар закончился');
      const mine = p.orders.filter((o) => o.itemId === itemId && o.status !== 'cancelled').length;
      if (mine >= it.perUserLimit) throw new HubError(`Лимит: ${it.perUserLimit} шт. на человека`);
      if (u.coins < it.price) throw new HubError('Не хватает WMC');
      if (it.delivery === 'shipping' && (!delivery?.name || !delivery.phone || !delivery.address)) throw new HubError('Заполните данные для доставки');
      await wait(700);
      const order: Order = { id: `o${Date.now()}`, itemId, title: it.title, price: it.price, status: 'new', createdAt: nowISO(), delivery };
      p.orders = [order, ...p.orders];
      credit(`store_${order.id}`, 'store', -it.price, `Магазин · ${it.title}`);
      emit();
      return order;
    },

    async enterGiveaway() {
      requireUser();
      if (!p.unlocked && Date.now() >= Date.parse(world.giveaway.closesAt)) throw new HubError('Приём участников закрыт');
      await wait();
      p.giveawayEntered = true;
      emit();
    },

    async claimCheckin(rawCode) {
      const u = requireUser();
      const code = rawCode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
      const known: Record<string, { title: string; reward: number }> = {
        'WMS-ALMATY-01': { title: 'Арена Балуан Шолак · Открытие', reward: 500 },
        'BALUAN-VIP': { title: 'VIP-сектор Балуан Шолак', reward: 500 },
        'WMS-FINAL-26': { title: 'Финал Сезона 01 · Балуан Шолак', reward: 750 },
      };
      const meta = known[code];
      if (!meta) throw new HubError('Код не найден. Попробуйте WMS-ALMATY-01');
      if (p.ledger.some((e) => e.id === `checkin_${code}`)) throw new HubError('Вы уже активировали этот QR-код');
      await wait(300);
      const badgeAdded = !u.badges.includes('arena');
      if (badgeAdded) u.badges = [...u.badges, 'arena'];
      credit(`checkin_${code}`, 'checkin', meta.reward, `QR-чек-ин · ${meta.title}`);
      emit();
      return { reward: meta.reward, title: meta.title, badgeAdded };
    },

    async claimReferral(referrerUid) {
      const u = requireUser();
      if (!referrerUid || referrerUid === u.uid) throw new HubError('Нельзя использовать собственную ссылку');
      if (u.referredBy) throw new HubError('Реферальный бонус уже активирован');
      await wait(300);
      u.referredBy = referrerUid;
      credit(`ref_${u.uid}`, 'referral', 250, 'Бонус по приглашению друга');
      emit();
      return { reward: 250 };
    },

    setDemoPhase(phase) {
      p.phase = phase;
      p.world = undefined; // a phase switch regenerates the world and drops admin edits
      world = buildWorld(phase);
      emit();
    },

    resetDemo() { p = fresh(); world = buildWorld(p.phase); emit(); },

    setUnlocked(v) { p.unlocked = v; emit(); },

    admin: {
      async createCheckinCode() {
        requireAdmin();
        await wait(200);
      },
      async save(col: AdminCol, doc: object) {
        requireAdmin();
        await wait(250);
        edit((w) => {
          const d = doc as { id: string };
          switch (col) {
            case 'event': w.event = doc as World['event']; break;
            case 'giveaway': w.giveaway = doc as World['giveaway']; break;
            case 'teams': upsert(w.teams, doc as World['teams'][number]); break;
            case 'players': upsert(w.players, doc as World['players'][number]); break;
            case 'matches': upsert(w.matches, doc as World['matches'][number]); break;
            case 'rounds': upsert(w.rounds, doc as World['rounds'][number]); break;
            case 'pickem': upsert(w.pickem, doc as World['pickem'][number]); break;
            case 'store': upsert(w.store, doc as World['store'][number]); break;
            case 'news': upsert(w.news, doc as World['news'][number]); break;
            case 'stats': {
              const s = doc as World['stats'][number];
              const i = w.stats.findIndex((x) => x.matchId === s.matchId && x.playerId === s.playerId);
              if (i >= 0) w.stats[i] = s; else w.stats.push(s);
              break;
            }
          }
          void d;
          return w;
        });
      },
      async remove(col, id) {
        requireAdmin();
        await wait(200);
        edit((w) => {
          const keep = <T extends { id: string }>(a: T[]) => a.filter((x) => x.id !== id);
          if (col === 'stats') w.stats = w.stats.filter((s) => `${s.matchId}_${s.playerId}` !== id);
          if (col === 'teams') w.teams = keep(w.teams);
          if (col === 'players') w.players = keep(w.players);
          if (col === 'matches') w.matches = keep(w.matches);
          if (col === 'rounds') w.rounds = keep(w.rounds);
          if (col === 'pickem') w.pickem = keep(w.pickem);
          if (col === 'store') w.store = keep(w.store);
          if (col === 'news') w.news = keep(w.news);
          return w;
        });
      },
      async orders(): Promise<AdminOrder[]> {
        requireAdmin();
        return p.orders.map((o) => ({ ...o, uid: p.user?.uid, nickname: p.user?.nickname }));
      },
      async setOrderStatus(orderId, status) {
        requireAdmin();
        const o = p.orders.find((x) => x.id === orderId);
        if (!o) throw new HubError('Заказ не найден');
        await wait(200);
        p.orders = p.orders.map((x) => (x.id === orderId ? { ...x, status } : x));
        if (status === 'cancelled') credit(`refund_${orderId}`, 'refund', o.price, `Возврат · ${o.title}`);
        emit();
      },
      async grantCoins(amount, reason) {
        requireAdmin();
        await wait(200);
        credit(`admin_${Date.now()}`, 'admin', Math.round(amount), reason || 'Начисление администратора');
        emit();
      },
      async runJob(job, id) {
        requireAdmin();
        await wait(400);
        if (job === 'settlePickem') {
          const st = world.pickem.find((s) => s.id === id);
          if (!st?.results) throw new HubError('Сначала укажите правильные ответы');
          edit((w) => { w.pickem = w.pickem.map((s) => (s.id === id ? { ...s, settled: true } : s)); return w; });
          return 'Стадия подсчитана, монеты начислены';
        }
        const r = world.rounds.find((x) => x.id === id);
        if (!r) throw new HubError('Тур не найден');
        const unfinished = r.matchIds.filter((mid) => world.matches.find((m) => m.id === mid)?.status !== 'final');
        if (unfinished.length) throw new HubError(`Не завершены матчи тура: ${unfinished.length}`);
        edit((w) => { w.rounds = w.rounds.map((x) => (x.id === id ? { ...x, scored: true } : x)); return w; });
        return 'Тур подсчитан, очки и монеты начислены';
      },
    },
  };
}
