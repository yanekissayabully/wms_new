import type {
  FanRow, FantasyRound, FantasyTeam, Giveaway, HubEvent, LedgerEntry, Match, NewsItem, Order, PickemEntry, PickemStage,
  Player, StatLine, StoreItem, Team, UserProfile, ID,
} from './types';
import type { DemoPhase } from './demo-data';

export interface World {
  event: HubEvent;
  teams: Team[];
  players: Player[];
  matches: Match[];
  stats: StatLine[];
  rounds: FantasyRound[];
  pickem: PickemStage[];
  store: StoreItem[];
  giveaway: Giveaway;
  fans: FanRow[];
  /** Editorial news. Match recaps are derived from results in api/news.ts. */
  news: NewsItem[];
}

export interface HubState {
  ready: boolean;
  world: World | null;
  user: UserProfile | null;
  ledger: LedgerEntry[];
  picks: Record<ID, PickemEntry>;
  fantasy: FantasyTeam | null;
  orders: Order[];
  giveawayEntered: boolean;
  /** Units sold per store item (all users) — used for stock display. */
  sold: Record<ID, number>;
  demo?: { phase: DemoPhase; unlocked: boolean; customized: boolean };
}

export interface Delivery { name: string; phone: string; address?: string }

/** Editable collections of the world, as the admin panel sees them. */
export type AdminCol = 'event' | 'teams' | 'players' | 'matches' | 'stats' | 'rounds' | 'pickem' | 'store' | 'giveaway' | 'news';
export type AdminOrder = Order & { uid?: string; nickname?: string };

export interface AdminApi {
  /** Create or replace a document (by `id`; stats are keyed by matchId+playerId). */
  save(col: AdminCol, doc: object): Promise<void>;
  remove(col: AdminCol, id: string): Promise<void>;
  orders(): Promise<AdminOrder[]>;
  setOrderStatus(orderId: string, status: Order['status']): Promise<void>;
  /** Adds (or with a negative amount, removes) coins on the signed-in account. */
  grantCoins(amount: number, reason: string): Promise<void>;
  /** Server jobs: pay out a pick'em stage or a fantasy round. */
  runJob(job: 'settlePickem' | 'scoreRound', id: string): Promise<string>;
  /** Create or update an arena QR check-in code. */
  createCheckinCode?(code: string, title: string, reward: number): Promise<void>;
}

export interface HubAdapter {
  mode: 'demo' | 'firebase';
  subscribe(cb: (s: HubState) => void): () => void;
  signIn(): Promise<void>;
  signOut(): Promise<void>;
  updateProfile(patch: Partial<Pick<UserProfile, 'bio' | 'avatarUrl' | 'favTeamId'>>): Promise<void>;
  setNickname(nick: string): Promise<void>;
  savePicks(stageId: ID, picks: Record<string, ID[]>): Promise<void>;
  saveFantasy(team: FantasyTeam): Promise<void>;
  redeem(itemId: ID, delivery?: Delivery): Promise<Order>;
  enterGiveaway(): Promise<void>;
  claimCheckin(code: string): Promise<{ reward: number; title: string; badgeAdded: boolean }>;
  claimReferral(referrerUid: string): Promise<{ reward: number }>;
  setDemoPhase?(phase: DemoPhase): void;
  resetDemo?(): void;
  /** Demo only: ignore deadlines and make the user an admin, to try every feature. */
  setUnlocked?(v: boolean): void;
  admin?: AdminApi;
}

export class HubError extends Error {}

export const NICK_RE = /^[A-Za-zА-Яа-яЁё0-9_]{3,20}$/;
