// Domain model shared by the demo adapter, the Firebase adapter and the UI.
// Mirrors docs/HUB_SPEC.md §11.

export type ID = string;
export type ISODate = string;

export interface HubEvent {
  id: ID;
  name: string;          // "WMS Basketball"
  season: string;        // "Сезон 01"
  sport: 'basketball';
  startsAt: ISODate;
  endsAt: ISODate;
  venue: { name: string; city: string; address: string };
  format: { groups: string[]; advancePerGroup: number };
  panoramaUrl?: string;  // equirectangular 360 of the venue
}

export interface Team {
  id: ID;
  name: string;
  short: string;         // 3-letter code
  color: string;         // primary hex
  color2: string;        // secondary hex
  group: string;         // "A" | "B"
  captainId?: ID;
  motto: string;
  city: string;
  logoUrl?: string;      // square logo (PNG, transparent)
  coverUrl?: string;     // wide team photo for the team page hero
}

export type Position = 'PG' | 'SG' | 'SF' | 'PF' | 'C';

export interface Player {
  id: ID;
  teamId: ID;
  name: string;          // full name
  nickname: string;      // media nickname shown big
  number: number;
  position: Position;
  role: 'media' | 'pro'; // blogger/star vs ex-pro
  heightCm: number;
  followers: string;     // "1.2M" — social reach, display only
  fantasyPrice: number;  // FC, 4.0–14.0
  bio: string;
  photoUrl?: string;     // 4:5 portrait
}

export type MatchStage = 'group' | 'semi' | 'third' | 'final';
export type MatchStatus = 'scheduled' | 'live' | 'final';

export interface Match {
  id: ID;
  stage: MatchStage;
  group?: string;
  round: number;         // fantasy round / game day (1..n)
  homeId: ID | null;     // null = TBD in playoff bracket
  awayId: ID | null;
  startsAt: ISODate;
  status: MatchStatus;
  score?: { home: number; away: number; quarters?: [number, number][] };
  liveClock?: string;    // "Q3 04:12"
  mvpId?: ID;
  streamUrl?: string;    // optional YouTube/Twitch/embed URL for the 3D Live Arena jumbotron
}

export interface StatLine {
  matchId: ID;
  playerId: ID;
  teamId: ID;
  min: number; pts: number; reb: number; ast: number; stl: number; blk: number; tov: number;
  fg3: number;
}

export interface UserProfile {
  uid: ID;
  nickname: string;
  avatarUrl?: string;
  bio: string;
  favTeamId?: ID;
  coins: number;
  badges: string[];
  createdAt: ISODate;
  nickChangedAt?: ISODate;
  referredBy?: ID;
  referralsCount?: number;
  role: 'user' | 'admin';
}

export type LedgerType =
  | 'signup' | 'profile_complete' | 'pickem' | 'fantasy_round' | 'fantasy_final'
  | 'checkin' | 'referral' | 'store' | 'refund' | 'admin';

export interface LedgerEntry {
  id: ID;
  amount: number;
  type: LedgerType;
  title: string;
  createdAt: ISODate;
}

/* ---------- Pick'em ---------- */

export type PickemQuestionKind = 'winner' | 'advance' | 'last' | 'semi' | 'champion' | 'finalMvp';

export interface PickemQuestion {
  id: string;             // "A.winner", "B.advance", "semi1", "champion", "finalMvp"
  kind: PickemQuestionKind;
  group?: string;
  title: string;
  picks: number;          // how many selections
  reward: number;         // WMC per correct selection
  options: 'groupTeams' | 'semiPair' | 'playoffTeams' | 'playoffPlayers';
  matchId?: ID;           // for semi questions
}

export interface PickemStage {
  id: ID;                 // "groups" | "playoffs"
  title: string;
  kind: 'group' | 'bracket';
  opensAt: ISODate;
  locksAt: ISODate;
  questions: PickemQuestion[];
  perfectBonus: number;
  results?: Record<string, ID[]>; // questionId -> correct option ids
  settled: boolean;
}

export interface PickemEntry {
  stageId: ID;
  picks: Record<string, ID[]>;
  updatedAt: ISODate;
  score?: number;
}

/* ---------- Fantasy ---------- */

export interface FantasyRound {
  id: ID;
  n: number;
  title: string;          // "Тур 1 · Группы"
  locksAt: ISODate;
  matchIds: ID[];
  scored: boolean;
}

export interface FantasyTeam {
  players: ID[];          // 5 starters
  benchId: ID | null;
  captainId: ID | null;
  bought: Record<ID, number>; // playerId -> purchase price
  budget: number;         // FC left
  transfersLeft: number;
  history: { roundId: ID; points: number }[];
}

export const FANTASY = {
  budget: 100,
  starters: 5,
  maxPerTeam: 2,
  freeTransfers: 2,
  extraTransferCost: 4,
  coinsPerPoint: 2,
} as const;

/* ---------- Store / giveaway ---------- */

export interface StoreItem {
  id: ID;
  title: string;
  subtitle: string;
  category: 'merch' | 'experience' | 'tickets' | 'digital';
  price: number;
  stock: number;
  perUserLimit: number;
  delivery: 'pickup' | 'shipping' | 'digital';
  art: { kind: 'jersey' | 'ticket' | 'cap' | 'ball' | 'hoodie' | 'vip' | 'meet' | 'code'; color: string };
  featured?: boolean;
  imageUrl?: string;     // 4:3 product shot
  active?: boolean;
}

export type OrderStatus = 'new' | 'confirmed' | 'ready' | 'shipped' | 'done' | 'cancelled';

export interface Order {
  id: ID;
  itemId: ID;
  title: string;
  price: number;
  status: OrderStatus;
  createdAt: ISODate;
  delivery?: { name: string; phone: string; address?: string };
}

export interface Giveaway {
  id: ID;
  title: string;
  prize: { name: string; specs: { label: string; value: string }[]; valueRub: number };
  closesAt: ISODate;
  drawAt: ISODate;
  seedHash: string;
  entrants: number;
  modelUrl?: string;     // GLB of the real car, replaces the mystery coupe
  imageUrl?: string;
}

/* ---------- News ---------- */

export type NewsCategory = 'announce' | 'match' | 'teams' | 'games' | 'store';

export interface NewsItem {
  id: ID;
  title: string;
  lead: string;           // 1–2 sentences shown in lists and under the title
  body: string;           // paragraphs separated by a blank line
  category: NewsCategory;
  publishedAt: ISODate;   // future date = scheduled, hidden until then
  imageUrl?: string;      // 16:9
  teamIds?: ID[];
  matchId?: ID;
  link?: string;          // hub route for the call to action, e.g. "/pickem"
  pinned?: boolean;       // keeps the item in the featured slot
}

/* ---------- Leaderboards ---------- */

export interface FanRow {
  uid: ID;
  nickname: string;
  avatarUrl?: string;
  favTeamId?: ID;
  pickem: number;
  fantasy: number;
  coins: number;
}
