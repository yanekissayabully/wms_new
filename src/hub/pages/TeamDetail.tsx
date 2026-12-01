import { Link, useParams } from 'react-router';
import { useWorld } from '../api/hub';
import { perGame } from '../api/scoring';
import { I } from '../ui/icons';
import { Empty, PlayerAvatar, TeamBadge, fmt1, fmtInt, plural } from '../ui/kit';
import { MatchCard } from '../ui/match';

export default function TeamDetail() {
  const { id } = useParams();
  const w = useWorld();
  const t = w.team(id);

  if (!t) {
    return <Empty title="Команда не найдена" text="Возможно, ссылка устарела." action={<Link to="/teams" className="btn btn--ghost">Все команды</Link>} />;
  }

  const row = w.standings.find((r) => r.teamId === t.id);
  const groupRows = w.standings.filter((r) => r.group === t.group);
  const place = groupRows.findIndex((r) => r.teamId === t.id) + 1;
  const squad = w.players.filter((p) => p.teamId === t.id);
  const matches = w.matches
    .filter((m) => m.homeId === t.id || m.awayId === t.id)
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const played = row?.played ?? 0;
  const ppg = played ? (row!.pf / played) : 0;
  const papg = played ? (row!.pa / played) : 0;

  return (
    <>
      <section className="card rise" style={{
        background: t.coverUrl
          ? `linear-gradient(to top, var(--s1) 6%, rgba(17,17,19,.72) 38%, rgba(17,17,19,.12) 75%), url(${t.coverUrl}) center 30% / cover no-repeat, var(--s1)`
          : `linear-gradient(160deg, ${t.color}26, transparent 60%), var(--s1)`,
        display: 'grid', gap: 18, alignContent: 'end',
        minHeight: t.coverUrl ? 'clamp(320px, 42vw, 520px)' : undefined,
      }}>
        <div className="row" style={{ gap: 'clamp(16px,2vw,28px)', flexWrap: 'wrap', alignItems: 'center' }}>
          <TeamBadge team={t} size={120} />
          <div style={{ display: 'grid', gap: 8, minWidth: 0 }}>
            <div className="label">Группа {t.group} · {t.city}</div>
            <h1 className="h1">{t.name}</h1>
            <p className="mute">{t.motto}</p>
          </div>
        </div>
        <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
          <span className="chip chip--accent">{place > 0 ? `${place} место в группе` : 'Место в группе'}</span>
          <span className="chip">Рекорд {row ? `${row.won}–${row.lost}` : '—'}</span>
          {row && row.form.length > 0 && (
            <span className="row" style={{ gap: 5 }}>
              {row.form.map((f, i) => <span key={i} className={`form-dot ${f}`} title={f === 'W' ? 'Победа' : 'Поражение'}>{f === 'W' ? 'В' : 'П'}</span>)}
            </span>
          )}
        </div>
      </section>

      <div className="grid g4">
        <div className="card tile">
          <span className="label">Очков за игру</span>
          <span className="tile__v">{played ? fmt1(ppg) : '—'}</span>
          <span className="tile__s">{played ? `Забито ${fmtInt(row!.pf)}` : 'Статистика появится после первого матча'}</span>
        </div>
        <div className="card tile">
          <span className="label">Пропущено за игру</span>
          <span className="tile__v">{played ? fmt1(papg) : '—'}</span>
          <span className="tile__s">{played ? `Пропущено ${fmtInt(row!.pa)}` : 'Статистика появится после первого матча'}</span>
        </div>
        <div className="card tile">
          <span className="label">Разница</span>
          <span className="tile__v">{played ? `${row!.diff > 0 ? '+' : ''}${fmtInt(row!.diff)}` : '—'}</span>
          <span className="tile__s">Очки за и против</span>
        </div>
        <div className="card tile">
          <span className="label">Побед</span>
          <span className="tile__v">{fmtInt(row?.won ?? 0)}<small>из {fmtInt(played)}</small></span>
          <span className="tile__s">{played ? `${fmt1((row!.won / played) * 100)}% матчей` : 'Пока не сыграно'}</span>
        </div>
      </div>

      <section className="card">
        <div className="card__head">
          <h2 className="h3">Состав</h2>
          <span className="card__more">{fmtInt(squad.length)} {plural(squad.length, 'игрок', 'игрока', 'игроков')}</span>
        </div>
        {squad.length === 0 ? <p className="mute">Состав ещё не объявлен.</p> : (
          <div className="grid g3">
            {squad.map((p) => {
              const tot = w.totals.get(p.id);
              return (
                <Link key={p.id} to={`/players/${p.id}`} className="card card--raised" style={{ display: 'grid', gap: 10 }}>
                  <div className="row" style={{ gap: 12 }}>
                    <PlayerAvatar player={p} team={t} size={56} />
                    <div style={{ minWidth: 0 }}>
                      <b style={{ display: 'block' }}>{p.nickname}</b>
                      <span className="dim" style={{ fontSize: 12.5 }}>{p.name}</span>
                    </div>
                  </div>
                  <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
                    <span className="chip">{p.position}</span>
                    <span className="chip">№ {p.number}</span>
                    <span className="chip">{p.role === 'media' ? 'Медиа' : 'Профи'}</span>
                  </div>
                  <div className="row" style={{ justifyContent: 'space-between' }}>
                    <span className="mono">{fmt1(p.fantasyPrice)} FC</span>
                    <span className="mono">{tot && tot.gp ? `${fmt1(perGame(tot, 'pts'))} очк/игр` : <span className="dim">нет очков</span>}</span>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>

      <section className="card">
        <div className="card__head">
          <h2 className="h3">Матчи команды</h2>
          <Link to="/matches" className="card__more">Всё расписание <I.arrow width={14} /></Link>
        </div>
        {matches.length === 0 ? <p className="mute">Матчей пока нет.</p> : (
          <div className="grid g2">{matches.map((m) => <MatchCard key={m.id} m={m} team={w.team} />)}</div>
        )}
      </section>
    </>
  );
}
