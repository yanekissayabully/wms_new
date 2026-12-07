import { Suspense, lazy, useState } from 'react';
import { Link, useParams } from 'react-router';
import { useHub, useWorld } from '../api/hub';
import { statPoints } from '../api/scoring';
import type { Match, Team } from '../api/types';
import { I } from '../ui/icons';
import {
  Countdown, Empty, PlayerAvatar, TeamBadge, TeamName, fmt1, fmtDayTime, fmtTime,
} from '../ui/kit';
import { StatusChip, stageText } from '../ui/match';

const LiveArena3D = lazy(() => import('../ui/LiveArena3D'));

function ScoreSide({ team, id }: { team?: Team; id?: string | null }) {
  const inner = (
    <div style={{ display: 'grid', justifyItems: 'center', gap: 10, textAlign: 'center' }}>
      <TeamBadge team={team} size={72} />
      <span className="h3" style={{ fontSize: 'clamp(16px,1.8vw,22px)' }}>{team?.name ?? 'Определится'}</span>
      {team && <span className="label">Группа {team.group}</span>}
    </div>
  );
  return team && id ? <Link to={`/teams/${team.id}`}>{inner}</Link> : inner;
}

function BoxScoreTable({ m, team }: { m: Match; team?: Team }) {
  const w = useWorld();
  if (!team) return null;
  const rows = w.stats
    .filter((s) => s.matchId === m.id && s.teamId === team.id)
    .map((s) => ({ s, p: w.player(s.playerId) }))
    .sort((x, y) => y.s.pts - x.s.pts);
  if (rows.length === 0) return null;
  const fp = rows.reduce((acc, { s }) => acc + statPoints(s, w.matches), 0);
  return (
    <div style={{ display: 'grid', gap: 12 }}>
      <div className="card__head" style={{ marginBottom: 0 }}>
        <TeamName team={team} />
        <span className="chip">ФЭН {fmt1(fp)}</span>
      </div>
      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th>Игрок</th>
              <th className="r">МИН</th>
              <th className="r">ОЧК</th>
              <th className="r">ПОД</th>
              <th className="r">ПЕР</th>
              <th className="r">ПХ</th>
              <th className="r">БШ</th>
              <th className="r">ПОТ</th>
              <th className="r">3О</th>
              <th className="r">ФЭН</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ s, p }) => (
              <tr key={s.playerId}>
                <td>
                  <Link to={`/players/${p?.id}`} className="trow">
                    <PlayerAvatar player={p} team={team} size={28} />
                    <span className="trow__name">{p?.nickname ?? 'Игрок'}</span>
                  </Link>
                </td>
                <td className="r mono">{s.min}</td>
                <td className="r mono">{s.pts}</td>
                <td className="r mono">{s.reb}</td>
                <td className="r mono">{s.ast}</td>
                <td className="r mono">{s.stl}</td>
                <td className="r mono">{s.blk}</td>
                <td className="r mono">{s.tov}</td>
                <td className="r mono">{s.fg3}</td>
                <td className="r mono" style={{ color: 'var(--accent)', fontWeight: 700 }}>{fmt1(statPoints(s, w.matches))}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function MvpCard({ m }: { m: Match }) {
  const w = useWorld();
  const p = w.player(m.mvpId);
  if (!p) return null;
  const team = w.team(p.teamId);
  const s = w.stats.find((x) => x.matchId === m.id && x.playerId === p.id);
  return (
    <section className="card card--raised" style={{ display: 'grid', gap: 14, background: 'linear-gradient(160deg, rgba(255,176,32,.14), transparent 60%), var(--s2)' }}>
      <span className="chip chip--accent" style={{ justifySelf: 'start' }}><I.trophy width={12} /> MVP матча</span>
      <div className="row" style={{ gap: 14 }}>
        <PlayerAvatar player={p} team={team} size={56} />
        <div style={{ minWidth: 0 }}>
          <div className="h3">{p.nickname}</div>
          <Link to={`/teams/${p.teamId}`} className="dim" style={{ fontSize: 13 }}>{team?.name}</Link>
        </div>
      </div>
      {s ? (
        <div className="row" style={{ gap: 'clamp(14px,2vw,26px)', flexWrap: 'wrap' }}>
          {([['ОЧК', s.pts], ['ПОД', s.reb], ['ПЕР', s.ast], ['ФЭН', statPoints(s, w.matches)]] as const).map(([label, v]) => (
            <span key={label} style={{ display: 'grid', gap: 2 }}>
              <span className="label">{label}</span>
              <span className="num" style={{ fontSize: 24 }}>{label === 'ФЭН' ? fmt1(v) : v}</span>
            </span>
          ))}
        </div>
      ) : (
        <p className="mute" style={{ fontSize: 13 }}>Статистика появится после матча.</p>
      )}
      <Link to={`/players/${p.id}`} className="btn btn--ghost btn--sm" style={{ justifySelf: 'start' }}>Профиль игрока <I.arrow /></Link>
    </section>
  );
}

function Lineup({ teamId }: { teamId?: string | null }) {
  const w = useWorld();
  const team = w.team(teamId);
  const roster = team ? w.players.filter((p) => p.teamId === team.id) : [];
  return (
    <div className="stack" style={{ gap: 10 }}>
      <div className="card__head" style={{ marginBottom: 0 }}><TeamName team={team} /></div>
      {roster.length === 0 ? (
        <p className="dim" style={{ fontSize: 13 }}>Состав ещё не объявлен.</p>
      ) : (
        <div className="stack" style={{ gap: 0 }}>
          {roster.map((p) => (
            <Link key={p.id} to={`/players/${p.id}`} className="row" style={{ justifyContent: 'space-between', padding: '8px 0', borderTop: '1px solid var(--line)' }}>
              <span className="row" style={{ gap: 10, minWidth: 0 }}>
                <PlayerAvatar player={p} team={team} size={32} />
                <span style={{ minWidth: 0 }}>
                  <b style={{ display: 'block', fontSize: 14 }}>{p.nickname}</b>
                  <span className="dim" style={{ fontSize: 12 }}>{p.name}</span>
                </span>
              </span>
              <span className="mono dim" style={{ fontSize: 12, whiteSpace: 'nowrap' }}>#{p.number} · {p.position}</span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

function TeamCompare({ homeId, awayId }: { homeId?: string | null; awayId?: string | null }) {
  const w = useWorld();
  const h = w.standings.find((r) => r.teamId === homeId);
  const a = w.standings.find((r) => r.teamId === awayId);
  const diff = (v?: number) => (v === undefined ? '—' : `${v > 0 ? '+' : ''}${v}`);
  const row = (label: string, hv?: number, av?: number, colored?: boolean) => (
    <tr>
      <td className="r num" style={{ color: colored ? (hv && hv > 0 ? 'var(--good)' : hv && hv < 0 ? 'var(--bad)' : undefined) : undefined }}>{hv ?? '—'}</td>
      <td className="c label">{label}</td>
      <td className="num" style={{ color: colored ? (av && av > 0 ? 'var(--good)' : av && av < 0 ? 'var(--bad)' : undefined) : undefined }}>{av ?? '—'}</td>
    </tr>
  );
  return (
    <div className="table-wrap">
      <table className="table">
        <thead>
          <tr>
            <th className="r">{w.team(homeId)?.short ?? 'Дом'}</th>
            <th className="c">Показатель</th>
            <th>{w.team(awayId)?.short ?? 'Гости'}</th>
          </tr>
        </thead>
        <tbody>
          {row('Матчи', h?.played, a?.played)}
          {row('Победы', h?.won, a?.won)}
          {row('Поражения', h?.lost, a?.lost)}
          <tr>
            <td className="r num" style={{ color: h && h.diff > 0 ? 'var(--good)' : h && h.diff < 0 ? 'var(--bad)' : undefined }}>{diff(h?.diff)}</td>
            <td className="c label">Разница</td>
            <td className="num" style={{ color: a && a.diff > 0 ? 'var(--good)' : a && a.diff < 0 ? 'var(--bad)' : undefined }}>{diff(a?.diff)}</td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}

export default function MatchDetail() {
  const { id } = useParams();
  const { state } = useHub();
  const w = useWorld();
  const m = w.matches.find((x) => x.id === id);
  const [arenaOpen, setArenaOpen] = useState<boolean | null>(null);

  if (!m) {
    return (
      <Empty
        icon={I.calendar}
        title="Матч не найден"
        text="Возможно, ссылка устарела или матч ещё не в расписании."
        action={<Link to="/matches" className="btn btn--light">К расписанию</Link>}
      />
    );
  }

  const h = w.team(m.homeId);
  const a = w.team(m.awayId);
  const anyStats = w.stats.some((s) => s.matchId === m.id);
  const quarters = m.score?.quarters ?? [];
  const showArena = arenaOpen ?? m.status === 'live';

  return (
    <>
      <div className="row row--between wrap" style={{ gap: 10 }}>
        <Link to="/matches" className="card__more">
          <I.back width={14} /> Все матчи
        </Link>
        <button
          type="button"
          className={`btn btn--sm ${showArena ? 'btn--ghost' : 'btn--primary'}`}
          onClick={() => setArenaOpen(!showArena)}
        >
          <I.play width={13} />
          {showArena ? 'Скрыть 3D-трибуну' : 'Смотреть на 3D-трибуне'}
        </button>
      </div>

      {showArena && (
        <Suspense fallback={<div className="card" style={{ minHeight: 380, display: 'grid', placeItems: 'center' }}><span className="label">Загрузка 3D-арены…</span></div>}>
          <LiveArena3D match={m} home={h} away={a} fans={w.fans} me={state.user} />
        </Suspense>
      )}

      <section
        className="card rise"
        style={{
          background: `radial-gradient(70% 120% at 0% 0%, ${h?.color ?? '#333'}22, transparent 55%), radial-gradient(70% 120% at 100% 100%, ${a?.color ?? '#333'}22, transparent 55%), var(--s1)`,
        }}
      >
        <div style={{ display: 'grid', gridTemplateColumns: '1fr auto 1fr', alignItems: 'center', gap: 'clamp(8px,2vw,28px)' }}>
          <ScoreSide team={h} id={m.homeId} />
          <div style={{ display: 'grid', justifyItems: 'center', gap: 8 }}>
            {m.score && m.status !== 'scheduled' ? (
              <span className="num" style={{ fontSize: 'clamp(44px,6vw,64px)', lineHeight: 0.9 }}>
                {m.score.home}<span className="dim"> : </span>{m.score.away}
              </span>
            ) : (
              <>
                <span className="num" style={{ fontSize: 'clamp(30px,4vw,44px)', lineHeight: 1 }}>{fmtTime(m.startsAt)}</span>
                <Countdown to={m.startsAt} compact />
              </>
            )}
            <span className="label">{fmtDayTime(m.startsAt)}</span>
          </div>
          <ScoreSide team={a} id={m.awayId} />
        </div>
        <div className="row" style={{ justifyContent: 'center', gap: 10, marginTop: 20, flexWrap: 'wrap' }}>
          <StatusChip m={m} />
          <span className="label">{stageText(m)}</span>
        </div>
      </section>

      {quarters.length > 0 && m.score && (
        <section className="card">
          <div className="card__head"><h2 className="h3">По четвертям</h2></div>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Команда</th>
                  {quarters.map((_, i) => <th key={i} className="r">Q{i + 1}</th>)}
                  <th className="r">Итог</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td><TeamName team={h} size={26} /></td>
                  {quarters.map(([qh], i) => <td key={i} className="r mono">{qh}</td>)}
                  <td className="r num" style={{ fontSize: 18 }}>{m.score.home}</td>
                </tr>
                <tr>
                  <td><TeamName team={a} size={26} /></td>
                  {quarters.map(([, qa], i) => <td key={i} className="r mono">{qa}</td>)}
                  <td className="r num" style={{ fontSize: 18 }}>{m.score.away}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      )}

      {anyStats ? (
        <div className="grid g-main">
          <section className="card">
            <div className="card__head"><h2 className="h3">Статистика игроков</h2></div>
            <BoxScoreTable m={m} team={h} />
            {h && a && <div className="divider" style={{ margin: '18px 0' }} />}
            <BoxScoreTable m={m} team={a} />
          </section>
          <div className="stack">
            <MvpCard m={m} />
          </div>
        </div>
      ) : (
        <div className="grid g-main">
          <section className="card">
            <div className="card__head">
              <h2 className="h3">Составы</h2>
              <span className="label">Превью матча</span>
            </div>
            <div className="grid g2">
              <Lineup teamId={m.homeId} />
              <Lineup teamId={m.awayId} />
            </div>
          </section>
          <section className="card">
            <div className="card__head"><h2 className="h3">Сравнение команд</h2></div>
            <TeamCompare homeId={m.homeId} awayId={m.awayId} />
            <p className="dim" style={{ fontSize: 12, marginTop: 12 }}>
              {m.status === 'live' ? 'Матч идёт, полная статистика появится после финальной сирены.' : 'Данные обновятся после начала матча.'}
            </p>
          </section>
        </div>
      )}
    </>
  );
}
