import { describe, expect, it } from 'vitest';
import {
  computeStandings, fantasyPoints, fantasyTeamPoints, maxPickemReward, mvpRace, perGame, playerTotals, scorePickem, validateFantasyTeam,
} from './scoring';
import { PLAYERS, TEAMS } from './demo-data';
import type { FantasyTeam, Match, PickemStage, StatLine } from './types';

describe('scoring.ts (Vitest)', () => {
  it('computes fantasyPoints with double-double, win, and MVP bonuses', () => {
    const line: StatLine = {
      matchId: 'm1', playerId: 'p1', teamId: 'vlk', min: 28,
      pts: 20, reb: 10, ast: 4, stl: 2, blk: 1, tov: 2, fg3: 3,
    };
    expect(fantasyPoints(line, { won: true, mvp: true })).toBe(55);
    expect(fantasyPoints(line, { won: false, mvp: false })).toBe(48);
  });

  it('doubles captain points and auto-subs bench player for DNP starter', () => {
    const matches: Match[] = [{
      id: 'm1', stage: 'group', group: 'A', round: 1, homeId: 'vlk', awayId: 'neo',
      startsAt: '2026-01-01T10:00:00Z', status: 'final', score: { home: 80, away: 70 },
    }];
    const stats: StatLine[] = [
      { matchId: 'm1', playerId: 'vlk-1', teamId: 'vlk', min: 25, pts: 10, reb: 0, ast: 0, stl: 0, blk: 0, tov: 0, fg3: 0 },
      { matchId: 'm1', playerId: 'vlk-2', teamId: 'vlk', min: 0, pts: 0, reb: 0, ast: 0, stl: 0, blk: 0, tov: 0, fg3: 0 },
      { matchId: 'm1', playerId: 'neo-1', teamId: 'neo', min: 20, pts: 8, reb: 0, ast: 0, stl: 0, blk: 0, tov: 0, fg3: 0 },
    ];
    const team: FantasyTeam = {
      players: ['vlk-1', 'vlk-2', 'ttn-1', 'bur-1', 'leg-1'],
      benchId: 'neo-1',
      captainId: 'vlk-1',
      bought: {},
      budget: 0,
      transfersLeft: 2,
      history: [],
    };
    expect(fantasyTeamPoints(team, stats, matches, ['m1'])).toBe(32);
  });

  it('validates fantasy roster constraints (size, maxPerTeam, duplicates, budget)', () => {
    const good: FantasyTeam = {
      players: ['vlk-1', 'neo-1', 'ttn-1', 'bur-1', 'leg-1'],
      benchId: 'sgn-1',
      captainId: 'vlk-1',
      bought: {},
      budget: 0,
      transfersLeft: 2,
      history: [],
    };
    expect(validateFantasyTeam(good, PLAYERS).ok).toBe(true);
    expect(validateFantasyTeam({ ...good, players: ['vlk-1', 'vlk-2', 'vlk-3', 'neo-1', 'ttn-1'] }, PLAYERS).ok).toBe(false);
    expect(validateFantasyTeam({ ...good, benchId: 'vlk-1' }, PLAYERS).ok).toBe(false);
    expect(validateFantasyTeam({ ...good, captainId: 'sgn-1' }, PLAYERS).ok).toBe(false);
  });

  it('blocks pickem duplicate and overflow exploits in scorePickem', () => {
    const stage: PickemStage = {
      id: 'groups',
      title: 'Группы',
      kind: 'group',
      opensAt: '2026-01-01T00:00:00Z',
      locksAt: '2026-01-02T00:00:00Z',
      perfectBonus: 100,
      settled: true,
      questions: [
        { id: 'A.winner', kind: 'winner', group: 'A', title: 'Победитель', picks: 1, reward: 150, options: 'groupTeams' },
        { id: 'A.advance', kind: 'advance', group: 'A', title: 'Плей-офф', picks: 2, reward: 75, options: 'groupTeams' },
      ],
      results: { 'A.winner': ['vlk'], 'A.advance': ['vlk', 'neo'] },
    };

    expect(maxPickemReward(stage)).toBe(400);
    const res = scorePickem(stage, {
      stageId: 'groups',
      updatedAt: '2026-01-01T12:00:00Z',
      picks: {
        'A.winner': Array(50).fill('vlk'),
        'A.advance': ['vlk', 'vlk', 'neo', 'ttn'],
      },
    });
    expect(res.perQuestion['A.winner'].hits).toBe(1);
    expect(res.perQuestion['A.advance'].hits).toBe(2);
    expect(res.perfect).toBe(true);
    expect(res.total).toBe(400);
  });

  it('computes group standings, playerTotals, perGame and mvpRace accurately', () => {
    const matches: Match[] = [
      { id: 'm1', stage: 'group', group: 'A', round: 1, homeId: 'vlk', awayId: 'neo', startsAt: '2026-01-01T10:00:00Z', status: 'final', score: { home: 90, away: 70 }, mvpId: 'vlk-1' },
      { id: 'm2', stage: 'group', group: 'A', round: 1, homeId: 'ttn', awayId: 'bur', startsAt: '2026-01-01T12:00:00Z', status: 'final', score: { home: 75, away: 70 } },
    ];
    const groupA = computeStandings(TEAMS.filter((t) => t.group === 'A'), matches);
    expect(groupA[0].teamId).toBe('vlk');
    expect(groupA[0].diff).toBe(20);
    expect(groupA[1].teamId).toBe('ttn');

    const stats: StatLine[] = [
      { matchId: 'm1', playerId: 'vlk-1', teamId: 'vlk', min: 30, pts: 24, reb: 5, ast: 6, stl: 1, blk: 0, tov: 1, fg3: 4 },
    ];
    const totals = playerTotals(stats, matches);
    const t = totals.get('vlk-1')!;
    expect(perGame(t, 'pts')).toBe(24);
    expect(mvpRace(totals)[0].playerId).toBe('vlk-1');
  });
});
