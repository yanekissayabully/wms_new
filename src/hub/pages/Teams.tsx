import { Link } from 'react-router';
import { useWorld } from '../api/hub';
import { Empty, PageHead, TeamBadge, fmtInt, plural } from '../ui/kit';

export default function Teams() {
  const w = useWorld();
  const n = w.teams.length;

  if (n === 0) {
    return <Empty title="Команд пока нет" text="Составы появятся после сбора заявок." />;
  }

  return (
    <>
      <PageHead
        kicker={w.event.season}
        title={`${fmtInt(n)} ${plural(n, 'команда', 'команды', 'команд')} сезона`}
        text="Две группы по четыре команды: составы, рекорды и капитаны."
      />

      <div className="grid g4">
        {w.teams.map((t) => {
          const row = w.standings.find((r) => r.teamId === t.id);
          const cap = w.player(t.captainId);
          return (
            <Link
              key={t.id}
              to={`/teams/${t.id}`}
              className="card rise"
              style={{
                display: 'grid', gap: 12, alignContent: 'start',
                background: t.coverUrl
                  ? `linear-gradient(to top, var(--s1) 52%, rgba(17,17,19,.55) 72%, rgba(17,17,19,.05)), url(${t.coverUrl}) center top / 100% auto no-repeat, var(--s1)`
                  : `linear-gradient(160deg, ${t.color}26, transparent 60%), var(--s1)`,
                paddingTop: t.coverUrl ? 'clamp(70px, 7vw, 110px)' : undefined,
              }}
            >
              <TeamBadge team={t} size={64} />
              <div>
                <h2 className="h2">{t.name}</h2>
                <div className="label" style={{ marginTop: 6 }}>{t.city} · Группа {t.group}</div>
              </div>
              <p className="mute" style={{ fontSize: 13.5 }}>{t.motto}</p>
              <div className="row" style={{ justifyContent: 'space-between' }}>
                <span className="row" style={{ gap: 6 }}>
                  <span className="label">В–П</span>
                  <span className="mono">{row ? `${row.won}–${row.lost}` : '—'}</span>
                </span>
                <span className="dim" style={{ fontSize: 12.5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  Капитан: {cap?.nickname ?? '—'}
                </span>
              </div>
            </Link>
          );
        })}
      </div>
    </>
  );
}
