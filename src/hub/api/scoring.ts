// Pure game logic. No I/O — reused as-is by Cloud Functions (functions/src).
import type {
  FantasyTeam, Match, Player, PickemEntry, PickemStage, StatLine, Team, ID,
} from './types';
import { FANTASY } from './types';

/* ---------------- Fantasy points ---------------- */

export const FP = { pts: 1, reb: 1.2, ast: 1.5, stl: 3, blk: 3, tov: -1, doubleDouble: 3, win: 2, mvp: 5 } as const;

export function fantasyPoints(s: StatLine, opts: { won: boolean; mvp: boolean }): number {
  let p = s.pts * FP.pts + s.reb * FP.reb + s.ast * FP.ast + s.stl * FP.stl + s.blk * FP.blk + s.tov * FP.tov;
  const doubles = [s.pts, s.reb, s.ast, s.stl, s.blk].filter((v) => v >= 10).length;
  if (doubles >= 2) p += FP.doubleDouble;
  if (opts.won) p += FP.win;
  if (opts.mvp) p += FP.mvp;
  return Math.round(p * 10) / 10;
}

export function winnerOf(m: Match): ID | null {
  if (m.status !== 'final' || !m.score) return null;
  return m.score.home > m.score.away ? m.homeId : m.awayId;
}

export function statPoints(s: StatLine, matches: Match[]): number {
  const m = matches.find((x) => x.id === s.matchId);
  if (!m || m.status !== 'final') return 0;
  return fantasyPoints(s, { won: winnerOf(m) === s.teamId, mvp: m.mvpId === s.playerId });
}

/** Points a fantasy team earns from a set of matches (captain ×2, bench covers a DNP starter). */
export function fantasyTeamPoints(team: FantasyTeam, stats: StatLine[], matches: Match[], matchIds: ID[]): number {
  const inRound = stats.filter((s) => matchIds.includes(s.matchId));
  const pts = (pid: ID) => inRound.filter((s) => s.playerId === pid).reduce((a, s) => a + statPoints(s, matches), 0);
  const played = (pid: ID) => inRound.some((s) => s.playerId === pid && s.min > 0);
  let total = 0;
  let benchUsed = false;
  for (const pid of team.players) {
    if (!played(pid) && team.benchId && !benchUsed && played(team.benchId)) {
      total += pts(team.benchId);
      benchUsed = true;
      continue;
    }
    total += pts(pid) * (pid === team.captainId ? 2 : 1);
  }
  return Math.round(total * 10) / 10;
}

export interface TeamValidation { ok: boolean; errors: string[]; spent: number }

export function validateFantasyTeam(team: FantasyTeam, players: Player[]): TeamValidation {
  const errors: string[] = [];
  const all = [...team.players, ...(team.benchId ? [team.benchId] : [])];
  const byId = new Map(players.map((p) => [p.id, p]));
  if (team.players.length !== FANTASY.starters) errors.push(`Нужно ${FANTASY.starters} игроков в старте`);
  if (new Set(all).size !== all.length) errors.push('Игрок не может быть в составе дважды');
  const perTeam = new Map<ID, number>();
  for (const pid of all) {
    const p = byId.get(pid);
    if (!p) { errors.push('Неизвестный игрок'); continue; }
    perTeam.set(p.teamId, (perTeam.get(p.teamId) ?? 0) + 1);
  }
  if ([...perTeam.values()].some((n) => n > FANTASY.maxPerTeam)) errors.push(`Не больше ${FANTASY.maxPerTeam} игроков из одной команды`);
  if (!team.captainId || !team.players.includes(team.captainId)) errors.push('Выберите капитана из стартовой пятёрки');
  const spent = all.reduce((a, pid) => a + (team.bought[pid] ?? byId.get(pid)?.fantasyPrice ?? 0), 0);
  if (spent > FANTASY.budget + 1e-9) errors.push('Бюджет превышен');
  return { ok: errors.length === 0, errors, spent: Math.round(spent * 10) / 10 };
}

/* ---------------- Standings ---------------- */

export interface StandingRow {
  teamId: ID; group: string; played: number; won: number; lost: number;
  pf: number; pa: number; diff: number; form: ('W' | 'L')[];
}

export function computeStandings(teams: Team[], matches: Match[]): StandingRow[] {
  const rows = new Map<ID, StandingRow>(teams.map((t) => [t.id, {
    teamId: t.id, group: t.group, played: 0, won: 0, lost: 0, pf: 0, pa: 0, diff: 0, form: [],
  }]));
  const done = matches
    .filter((m) => m.stage === 'group' && m.status === 'final' && m.score && m.homeId && m.awayId)
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  for (const m of done) {
    const h = rows.get(m.homeId!)!, a = rows.get(m.awayId!)!;
    const hs = m.score!.home, as = m.score!.away;
    h.played++; a.played++;
    h.pf += hs; h.pa += as; a.pf += as; a.pa += hs;
    if (hs > as) { h.won++; a.lost++; h.form.push('W'); a.form.push('L'); }
    else { a.won++; h.lost++; a.form.push('W'); h.form.push('L'); }
  }
  const out = [...rows.values()].map((r) => ({ ...r, diff: r.pf - r.pa, form: r.form.slice(-5) }));
  return out.sort((x, y) => x.group.localeCompare(y.group) || y.won - x.won || y.diff - x.diff || y.pf - x.pf);
}

/* ---------------- Player leaders ---------------- */

export interface PlayerTotals {
  playerId: ID; gp: number; min: number; pts: number; reb: number; ast: number; stl: number; blk: number; tov: number; fg3: number;
  fp: number; mvps: number;
}

export function playerTotals(stats: StatLine[], matches: Match[]): Map<ID, PlayerTotals> {
  const map = new Map<ID, PlayerTotals>();
  for (const s of stats) {
    const m = matches.find((x) => x.id === s.matchId);
    if (!m || m.status !== 'final') continue;
    const t = map.get(s.playerId) ?? { playerId: s.playerId, gp: 0, min: 0, pts: 0, reb: 0, ast: 0, stl: 0, blk: 0, tov: 0, fg3: 0, fp: 0, mvps: 0 };
    t.gp += s.min > 0 ? 1 : 0;
    t.min += s.min; t.pts += s.pts; t.reb += s.reb; t.ast += s.ast; t.stl += s.stl; t.blk += s.blk; t.tov += s.tov; t.fg3 += s.fg3;
    t.fp = Math.round((t.fp + statPoints(s, matches)) * 10) / 10;
    if (m.mvpId === s.playerId) t.mvps++;
    map.set(s.playerId, t);
  }
  return map;
}

export function perGame(t: PlayerTotals, key: keyof Omit<PlayerTotals, 'playerId' | 'gp'>): number {
  return t.gp ? Math.round((t[key] / t.gp) * 10) / 10 : 0;
}

/** MVP race: average fantasy points weighted by MVP awards and team wins. */
export function mvpRace(totals: Map<ID, PlayerTotals>): { playerId: ID; score: number }[] {
  return [...totals.values()]
    .filter((t) => t.gp > 0)
    .map((t) => ({ playerId: t.playerId, score: Math.round((t.fp / t.gp + t.mvps * 4) * 10) / 10 }))
    .sort((a, b) => b.score - a.score);
}

/* ---------------- Pick'em ---------------- */

export interface PickemScore { total: number; perQuestion: Record<string, { hits: number; points: number }>; perfect: boolean }

export function scorePickem(stage: PickemStage, entry: PickemEntry | undefined): PickemScore {
  const perQuestion: PickemScore['perQuestion'] = {};
  let total = 0;
  let perfect = !!stage.results;
  for (const q of stage.questions) {
    const correct = stage.results?.[q.id];
    const picked = [...new Set(entry?.picks[q.id] ?? [])].slice(0, q.picks);
    if (!correct) { perfect = false; continue; }
    const hits = picked.filter((p) => correct.includes(p)).length;
    const points = hits * q.reward;
    perQuestion[q.id] = { hits, points };
    total += points;
    if (hits < q.picks) perfect = false;
  }
  if (perfect) total += stage.perfectBonus;
  return { total, perQuestion, perfect };
}

export function maxPickemReward(stage: PickemStage): number {
  return stage.questions.reduce((a, q) => a + q.picks * q.reward, 0) + stage.perfectBonus;
}
