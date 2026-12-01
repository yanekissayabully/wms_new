import { Link } from 'react-router';
import type { Match, Team } from '../api/types';
import { TeamBadge, fmtDay, fmtTime } from './kit';

export const STAGE_LABEL: Record<Match['stage'], string> = { group: 'Группа', semi: 'Полуфинал', third: 'Матч за 3-е место', final: 'Финал' };

export function stageText(m: Match) {
  return m.stage === 'group' ? `Группа ${m.group} · Тур ${m.round}` : STAGE_LABEL[m.stage];
}

export function StatusChip({ m }: { m: Match }) {
  if (m.status === 'live') return <span className="chip chip--live">Live · {m.liveClock}</span>;
  if (m.status === 'final') return <span className="chip">Завершён</span>;
  return <span className="chip">{fmtDay(m.startsAt)} · {fmtTime(m.startsAt)}</span>;
}

/** Compact two-row match card. */
export function MatchCard({ m, team }: { m: Match; team: (id?: string | null) => Team | undefined }) {
  const h = team(m.homeId), a = team(m.awayId);
  const done = m.status !== 'scheduled' && m.score;
  const hw = m.status === 'final' && m.score && m.score.home > m.score.away;
  const aw = m.status === 'final' && m.score && m.score.away > m.score.home;
  const side = (t: Team | undefined, score: number | undefined, win: boolean | undefined | 0) => (
    <div className="row" style={{ justifyContent: 'space-between', opacity: m.status === 'final' && !win ? 0.55 : 1 }}>
      <span className="trow"><TeamBadge team={t} size={30} /><span className="trow__name">{t?.name ?? 'Определится'}</span></span>
      {done && <span className="num" style={{ fontSize: 24 }}>{score}</span>}
    </div>
  );
  return (
    <Link to={`/matches/${m.id}`} className="card" style={{ display: 'grid', gap: 12, transition: 'border-color .2s, transform .3s var(--ease)' }}
      onMouseEnter={(e) => (e.currentTarget.style.borderColor = 'var(--line2)')} onMouseLeave={(e) => (e.currentTarget.style.borderColor = '')}>
      <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
        <span className="label" style={{ whiteSpace: 'nowrap' }}>{stageText(m)}</span>
        <StatusChip m={m} />
      </div>
      {side(h, m.score?.home, hw)}
      {side(a, m.score?.away, aw)}
    </Link>
  );
}
