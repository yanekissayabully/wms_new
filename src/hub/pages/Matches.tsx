import { useState } from 'react';
import { useWorld } from '../api/hub';
import type { Match } from '../api/types';
import { Empty, PageHead, Seg, fmtDay, plural } from '../ui/kit';
import { MatchCard } from '../ui/match';

type Filter = 'all' | 'live' | 'upcoming' | 'final';

const FILTERS: { id: Filter; label: string }[] = [
  { id: 'all', label: 'Все' },
  { id: 'live', label: 'Live' },
  { id: 'upcoming', label: 'Скоро' },
  { id: 'final', label: 'Сыгранные' },
];

export default function Matches() {
  const w = useWorld();
  const [filter, setFilter] = useState<Filter>('all');

  const sorted = [...w.matches].sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const live = sorted.filter((m) => m.status === 'live');

  const matches = sorted.filter((m) => {
    if (filter === 'live') return m.status === 'live';
    if (filter === 'upcoming') return m.status === 'scheduled';
    if (filter === 'final') return m.status === 'final';
    return m.status !== 'live';
  });

  const groups: { day: string; items: Match[] }[] = [];
  for (const m of matches) {
    const day = fmtDay(m.startsAt);
    const last = groups[groups.length - 1];
    if (last && last.day === day) last.items.push(m);
    else groups.push({ day, items: [m] });
  }

  const showLive = (filter === 'all' || filter === 'live') && live.length > 0;
  const hasAny = showLive || groups.length > 0;

  const emptyText: Record<Filter, string> = {
    all: 'Расписание появится, когда объявят матчи.',
    live: 'Сейчас нет матчей в эфире.',
    upcoming: 'Запланированных матчей пока нет.',
    final: 'Сыгранных матчей пока нет.',
  };

  return (
    <>
      <PageHead kicker="Расписание и результаты" title="Матчи" />

      <Seg value={filter} onChange={setFilter} items={FILTERS} />

      {showLive && (
        <section className="stack" style={{ gap: 12 }}>
          <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
            <span className="row" style={{ gap: 10 }}>
              <span className="chip chip--live">В эфире</span>
              <span className="label">{live.length} {plural(live.length, 'матч', 'матча', 'матчей')}</span>
            </span>
            <span className="label">Счёт обновляется в реальном времени</span>
          </div>
          <div className="grid g2">
            {live.map((m) => <MatchCard key={m.id} m={m} team={w.team} />)}
          </div>
        </section>
      )}

      {!hasAny ? (
        <Empty title="Матчей нет" text={emptyText[filter]} />
      ) : (
        <div className="stack" style={{ gap: 'clamp(18px,2vw,28px)' }}>
          {groups.map((g) => (
            <section key={g.day} className="stack" style={{ gap: 12 }}>
              <div className="label">{g.day}</div>
              <div className="grid g2">
                {g.items.map((m) => <MatchCard key={m.id} m={m} team={w.team} />)}
              </div>
            </section>
          ))}
        </div>
      )}
    </>
  );
}
