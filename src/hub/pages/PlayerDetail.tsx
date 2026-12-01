import { Link, useParams } from 'react-router';
import { useWorld } from '../api/hub';
import { perGame, statPoints } from '../api/scoring';
import type { Match, StatLine } from '../api/types';
import { Bars, Empty, PlayerAvatar, TeamName, fmt1, fmtDay, fmtInt, plural } from '../ui/kit';

export default function PlayerDetail() {
  const { id } = useParams();
  const w = useWorld();
  const p = w.player(id);

  if (!p) {
    return <Empty title="Игрок не найден" text="Возможно, ссылка устарела." action={<Link to="/players" className="btn btn--ghost">Все игроки</Link>} />;
  }

  const team = w.team(p.teamId);
  const tot = w.totals.get(p.id);
  const lines = w.stats
    .filter((s) => s.playerId === p.id)
    .map((s) => ({ s, m: w.matches.find((m) => m.id === s.matchId) }))
    .filter((x): x is { s: StatLine; m: Match } => !!x.m)
    .sort((a, b) => a.m.startsAt.localeCompare(b.m.startsAt));

  const oppOf = (m: Match) => w.team(m.homeId === p.teamId ? m.awayId : m.homeId);
  const pg = (k: 'pts' | 'reb' | 'ast') => (tot && tot.gp ? fmt1(perGame(tot, k)) : '—');
  const barData = lines.map(({ s, m }) => ({
    label: oppOf(m)?.short ?? 'TBD',
    value: statPoints(s, w.matches),
    sub: fmtDay(m.startsAt),
  }));

  return (
    <>
      <section className="card rise" style={{
        background: team ? `linear-gradient(160deg, ${team.color}26, transparent 60%), var(--s1)` : undefined,
        display: 'grid', gap: 18,
      }}>
        <div className="row" style={{ gap: 'clamp(16px,2vw,28px)', flexWrap: 'wrap', alignItems: 'center' }}>
          <PlayerAvatar player={p} team={team} size={140} />
          <div style={{ display: 'grid', gap: 8, minWidth: 0 }}>
            <div className="label">№ {p.number} · {p.position}</div>
            <h1 className="h1">{p.nickname}</h1>
            <div className="mute">{p.name}</div>
            <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
              <Link to={`/teams/${p.teamId}`}><TeamName team={team} /></Link>
              <span className="chip">{p.heightCm} см</span>
              <span className="chip">{p.followers} подписчиков</span>
              <span className="chip chip--accent">{p.role === 'media' ? 'Медиа' : 'Профи'}</span>
            </div>
          </div>
        </div>
        <p className="mute" style={{ maxWidth: '64ch' }}>{p.bio}</p>
      </section>

      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))' }}>
        <div className="card tile">
          <span className="label">Очки за игру</span>
          <span className="tile__v">{pg('pts')}</span>
          <span className="tile__s">{tot && tot.gp ? `${fmt1(tot.pts)} всего` : 'Статистика появится после первого матча'}</span>
        </div>
        <div className="card tile">
          <span className="label">Подборы за игру</span>
          <span className="tile__v">{pg('reb')}</span>
          <span className="tile__s">{tot && tot.gp ? `${fmt1(tot.reb)} всего` : '—'}</span>
        </div>
        <div className="card tile">
          <span className="label">Передачи за игру</span>
          <span className="tile__v">{pg('ast')}</span>
          <span className="tile__s">{tot && tot.gp ? `${fmt1(tot.ast)} всего` : '—'}</span>
        </div>
        <div className="card tile">
          <span className="label">Фэнтези-очки</span>
          <span className="tile__v">{tot ? fmt1(tot.fp) : '—'}</span>
          <span className="tile__s">{tot && tot.gp ? `за ${tot.gp} игр` : 'Пока не сыграно'}</span>
        </div>
        <div className="card tile">
          <span className="label">MVP-награды</span>
          <span className="tile__v">{fmtInt(tot?.mvps ?? 0)}</span>
          <span className="tile__s">Матчей MVP</span>
        </div>
      </div>

      <section className="card">
        <div className="card__head">
          <h2 className="h3">Фэнтези по матчам</h2>
          <span className="card__more">соперник · дата</span>
        </div>
        {barData.length === 0 ? <p className="mute">Статистика появится после первого матча.</p> : (
          <Bars data={barData} height={150} unit=" очк" />
        )}
      </section>

      <section className="card">
        <div className="card__head">
          <h2 className="h3">Матчи и статистика</h2>
          <span className="card__more">{lines.length} {plural(lines.length, 'матч', 'матча', 'матчей')}</span>
        </div>
        {lines.length === 0 ? <p className="mute">Статистика появится после первого матча.</p> : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Соперник</th>
                  <th>Дата</th>
                  <th className="r">МИН</th>
                  <th className="r">ОЧК</th>
                  <th className="r">ПОД</th>
                  <th className="r">ПЕР</th>
                  <th className="r">ПХ</th>
                  <th className="r">БШ</th>
                  <th className="r">ФЭН</th>
                </tr>
              </thead>
              <tbody>
                {lines.map(({ s, m }) => {
                  const opp = oppOf(m);
                  return (
                    <tr key={m.id}>
                      <td>
                        <Link to={`/matches/${m.id}`} className="trow">
                          <TeamName team={opp} size={24} short />
                        </Link>
                      </td>
                      <td className="mono dim">{fmtDay(m.startsAt)}</td>
                      <td className="r mono">{s.min}</td>
                      <td className="r mono">{s.pts}</td>
                      <td className="r mono">{s.reb}</td>
                      <td className="r mono">{s.ast}</td>
                      <td className="r mono">{s.stl}</td>
                      <td className="r mono">{s.blk}</td>
                      <td className="r mono">{fmt1(statPoints(s, w.matches))}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="card" style={{ background: 'linear-gradient(160deg, rgba(255,176,32,.12), transparent 55%), var(--s1)' }}>
        <div className="card__head">
          <h2 className="h3">Фэнтези</h2>
          <span className="card__more">цена на ивенте</span>
        </div>
        <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 14 }}>
          <div>
            <div className="label">Стоимость</div>
            <div className="num" style={{ fontSize: 'clamp(34px,3.4vw,50px)', lineHeight: 1 }}>{fmt1(p.fantasyPrice)} <span className="dim" style={{ fontSize: 16 }}>FC</span></div>
          </div>
          <Link to="/fantasy" className="btn btn--primary">В фэнтези-состав</Link>
        </div>
      </section>
    </>
  );
}
