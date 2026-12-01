import { Link } from 'react-router';
import { useState } from 'react';
import { useWorld } from '../api/hub';
import { mvpRace, perGame } from '../api/scoring';
import { Empty, PageHead, PlayerAvatar, Seg, TeamName, fmt1, fmtInt } from '../ui/kit';

type Tab = 'groups' | 'players' | 'mvp';
type Metric = 'pts' | 'reb' | 'ast' | 'stl' | 'blk' | 'fp';

const TABS: { id: Tab; label: string }[] = [
  { id: 'groups', label: 'Группы' },
  { id: 'players', label: 'Игроки' },
  { id: 'mvp', label: 'MVP' },
];

const METRICS: { id: Metric; label: string }[] = [
  { id: 'pts', label: 'Очки' },
  { id: 'reb', label: 'Подборы' },
  { id: 'ast', label: 'Передачи' },
  { id: 'stl', label: 'Перехваты' },
  { id: 'blk', label: 'Блок-шоты' },
  { id: 'fp', label: 'Фэнтези' },
];

export default function Standings() {
  const w = useWorld();
  const [tab, setTab] = useState<Tab>('groups');
  const [metric, setMetric] = useState<Metric>('pts');
  const advance = w.event.format.advancePerGroup;

  return (
    <>
      <PageHead kicker="Сезон · Статистика" title="Таблицы" />
      <Seg value={tab} onChange={setTab} items={TABS} />

      {tab === 'groups' && (
        <div className="grid g2">
          {w.event.format.groups.map((g) => {
            const rows = w.standings.filter((r) => r.group === g);
            return (
              <section key={g} className="card">
                <div className="card__head">
                  <h2 className="h3">Группа {g}</h2>
                  <span className="label">{rows.length} {rows.length === 1 ? 'команда' : 'команды'}</span>
                </div>
                <div className="table-wrap">
                  <table className="table">
                    <thead>
                      <tr>
                        <th className="c">#</th>
                        <th>Команда</th>
                        <th className="c">И</th>
                        <th className="c">В</th>
                        <th className="c">П</th>
                        <th className="r">ЗАБ</th>
                        <th className="r">ПРОП</th>
                        <th className="r">+/−</th>
                        <th>Форма</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((r, i) => (
                        <tr key={r.teamId} className={i === advance - 1 ? 'cut' : undefined}>
                          <td className="c mono dim">{i + 1}</td>
                          <td>
                            <Link to={`/teams/${r.teamId}`}><TeamName team={w.team(r.teamId)} size={26} /></Link>
                          </td>
                          <td className="c mono">{r.played}</td>
                          <td className="c mono">{r.won}</td>
                          <td className="c mono">{r.lost}</td>
                          <td className="r mono">{fmtInt(r.pf)}</td>
                          <td className="r mono">{fmtInt(r.pa)}</td>
                          <td className="r mono" style={{ color: r.diff > 0 ? 'var(--good)' : r.diff < 0 ? 'var(--bad)' : undefined }}>
                            {r.diff > 0 ? '+' : ''}{fmtInt(r.diff)}
                          </td>
                          <td>
                            <span className="row" style={{ gap: 4 }}>
                              {r.form.length === 0 ? <span className="dim">—</span> : r.form.map((f, j) => (
                                <span key={j} className={`form-dot ${f}`}>{f}</span>
                              ))}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="dim" style={{ fontSize: 12, marginTop: 10 }}>Пунктир — зона плей-офф (первые {advance})</p>
              </section>
            );
          })}
        </div>
      )}

      {tab === 'players' && (
        <PlayersLeaders metric={metric} onChange={setMetric} />
      )}

      {tab === 'mvp' && <MvpRace />}
    </>
  );
}

function PlayersLeaders({ metric, onChange }: { metric: Metric; onChange: (m: Metric) => void }) {
  const w = useWorld();
  const rows = [...w.totals.values()]
    .filter((t) => t.gp > 0)
    .sort((a, b) => perGame(b, metric) - perGame(a, metric))
    .slice(0, 20);

  return (
    <>
      <Seg value={metric} onChange={onChange} items={METRICS} />
      {rows.length === 0 ? (
        <Empty title="Статистики пока нет" text="Статистика появится после первого матча." />
      ) : (
        <section className="card">
          <div className="card__head">
            <h2 className="h3">Лидеры · {METRICS.find((m) => m.id === metric)?.label}</h2>
            <span className="label">Среднее за игру</span>
          </div>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th className="c">#</th>
                  <th>Игрок</th>
                  <th>Команда</th>
                  <th className="c">И</th>
                  <th className="r">{METRICS.find((m) => m.id === metric)?.label}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((t, i) => {
                  const p = w.player(t.playerId);
                  const team = w.team(p?.teamId);
                  return (
                    <tr key={t.playerId}>
                      <td className="c mono dim">{i + 1}</td>
                      <td>
                        <Link to={`/players/${t.playerId}`} className="trow">
                          <PlayerAvatar player={p} team={team} size={28} />
                          <span className="trow__name">{p?.nickname ?? 'Игрок'}</span>
                        </Link>
                      </td>
                      <td><Link to={`/teams/${team?.id}`}><TeamName team={team} size={22} short /></Link></td>
                      <td className="c mono">{t.gp}</td>
                      <td className="r num" style={{ fontSize: 18, color: i === 0 ? 'var(--accent)' : undefined }}>{fmt1(perGame(t, metric))}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </>
  );
}

function MvpRace() {
  const w = useWorld();
  const race = mvpRace(w.totals).slice(0, 10);

  if (race.length === 0) {
    return <Empty title="Гонка ещё не началась" text="Статистика появится после первого матча." />;
  }

  return (
    <div className="grid g2">
      {race.map((r, i) => {
        const p = w.player(r.playerId);
        const team = w.team(p?.teamId);
        const t = w.totals.get(r.playerId);
        if (!t) return null;
        return (
          <Link key={r.playerId} to={`/players/${r.playerId}`} className="card card--raised" style={{ display: 'grid', gap: 12 }}>
            <div className="row" style={{ justifyContent: 'space-between' }}>
              <span className="row" style={{ gap: 10 }}>
                <span className="num" style={{ fontSize: 30, width: 30, color: i === 0 ? 'var(--accent)' : 'var(--dim)' }}>{i + 1}</span>
                <PlayerAvatar player={p} team={team} size={44} />
              </span>
              <span className="num" style={{ fontSize: 26 }}>{fmt1(r.score)}</span>
            </div>
            <div style={{ minWidth: 0 }}>
              <div className="h3">{p?.nickname ?? 'Игрок'}</div>
              <div className="dim" style={{ fontSize: 13 }}>{team?.name} · {p?.position}</div>
            </div>
            <div className="row" style={{ gap: 16, flexWrap: 'wrap' }}>
              <span className="label">ФЭН/ИГР {fmt1(perGame(t, 'fp'))}</span>
              <span className="label">MVP {t.mvps}</span>
            </div>
          </Link>
        );
      })}
    </div>
  );
}
