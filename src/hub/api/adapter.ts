import type {
  FanRow, FantasyRound, FantasyTeam, Giveaway, HubEvent, LedgerEntry, Match, Order, PickemEntry, PickemStage,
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
  demo?: { phase: DemoPhase };
}

export interface Delivery { name: string; phone: string; address?: string }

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
  setDemoPhase?(phase: DemoPhase): void;
  resetDemo?(): void;
}

export class HubError extends Error {}

export const NICK_RE = /^[A-Za-zА-Яа-яЁё0-9_]{3,20}$/;
