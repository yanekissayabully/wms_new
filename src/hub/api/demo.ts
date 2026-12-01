// Demo adapter: the whole Hub runs in the browser on fictional data.
// It enforces the same rules the Cloud Functions will (deadlines, budgets,
// stock, idempotent coin awards) so the UX can be tested end to end.
import { buildWorld, type DemoPhase } from './demo-data';
import { HubError, NICK_RE, type Delivery, type HubAdapter, type HubState } from './adapter';
import { fantasyTeamPoints, scorePickem, validateFantasyTeam } from './scoring';
import { FANTASY, type FantasyTeam, type LedgerEntry, type LedgerType, type Order, type UserProfile, type ID } from './types';

const KEY = 'wms-hub-demo-v1';

interface Persisted {
  phase: DemoPhase;
  user: UserProfile | null;
  ledger: LedgerEntry[];
  picks: HubState['picks'];
  fantasy: FantasyTeam | null;
  orders: Order[];
  giveawayEntered: boolean;
}

const fresh = (): Persisted => ({ phase: 'groups', user: null, ledger: [], picks: {}, fantasy: null, orders: [], giveawayEntered: false });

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
  let world = buildWorld(p.phase);

  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* ignore */ } };

  const credit = (id: string, type: LedgerType, amount: number, title: string) => {
    if (!p.user || amount === 0 || p.ledger.some((e) => e.id === id)) return;
    p.ledger.unshift({ id, type, amount, title, createdAt: nowISO() });
    p.user = { ...p.user, coins: p.user.coins + amount };
  };

  /** Server-side jobs the backend would run: settle pick'em, score fantasy rounds. */
  const reconcile = () => {
    if (!p.user) return;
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
    for (const it of world.store) s[it.id] = Math.floor(it.stock * (it.id === 'vip' ? 0.5 : it.id === 'ball' ? 0.34 : 0.2));
    for (const o of p.orders) if (o.status !== 'cancelled') s[o.itemId] = (s[o.itemId] ?? 0) + 1;
    return s;
  };

  const state = (): HubState => ({
    ready: true, world, user: p.user, ledger: p.ledger, picks: p.picks, fantasy: p.fantasy,
    orders: p.orders, giveawayEntered: p.giveawayEntered, sold: sold(), demo: { phase: p.phase },
  });

  const emit = () => { reconcile(); save(); const s = state(); listeners.forEach((l) => l(s)); };
  const requireUser = () => { if (!p.user) throw new HubError('Войдите через Google, чтобы продолжить'); return p.user; };

  return {
    mode: 'demo',
    subscribe(cb) { listeners.add(cb); reconcile(); cb(state()); return () => listeners.delete(cb); },

    async signIn() {
      await wait(600);
      if (p.user) return;
      const n = Math.floor(1000 + Math.random() * 9000);
      p.user = {
        uid: `demo-${n}`, nickname: `fan_${n}`, bio: '', coins: 0, badges: ['early'], role: 'user', createdAt: nowISO(),
      };
      credit('signup', 'signup', 500, 'Бонус за регистрацию');
      emit();
    },

    async signOut() { await wait(200); p = { ...fresh(), phase: p.phase }; emit(); },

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
      if (u.nickChangedAt && Date.now() - Date.parse(u.nickChangedAt) < 30 * 86400000 && u.nickname !== n) {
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
      if (now < Date.parse(st.opensAt)) throw new HubError('Прогнозы на эту стадию ещё не открыты');
      if (now >= Date.parse(st.locksAt)) throw new HubError('Приём прогнозов закрыт — стадия началась');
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
      if (live && p.fantasy) throw new HubError(`Составы заморожены: идёт ${live.title}`);
      // Transfers: count new players vs. the saved squad (first save is free).
      let transfersLeft = p.fantasy?.transfersLeft ?? FANTASY.freeTransfers;
      if (p.fantasy) {
        const before = new Set([...p.fantasy.players, p.fantasy.benchId]);
        const changes = [...team.players, team.benchId].filter((x) => x && !before.has(x)).length;
        transfersLeft -= changes;
      }
      await wait();
      p.fantasy = { ...team, budget: Math.round((FANTASY.budget - v.spent) * 10) / 10, transfersLeft, history: p.fantasy?.history ?? [] };
      emit();
    },

    async redeem(itemId, delivery?: Delivery) {
      const u = requireUser();
      const it = world.store.find((x) => x.id === itemId);
      if (!it) throw new HubError('Товар не найден');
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
      const u = requireUser();
      if (!u.avatarUrl && !u.bio) { /* allowed in demo; real rules may require a filled profile */ }
      if (Date.now() >= Date.parse(world.giveaway.closesAt)) throw new HubError('Приём участников закрыт');
      await wait();
      p.giveawayEntered = true;
      emit();
    },

    setDemoPhase(phase) {
      p.phase = phase;
      world = buildWorld(phase);
      emit();
    },

    resetDemo() { p = fresh(); world = buildWorld(p.phase); emit(); },
  };
}
