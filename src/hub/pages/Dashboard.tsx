import { Link } from 'react-router';
import { useHub, useWorld } from '../api/hub';
import { maxPickemReward, mvpRace, perGame, scorePickem } from '../api/scoring';
import type { Match } from '../api/types';
import { I } from '../ui/icons';
import {
  Bars, Coin, Countdown, PlayerAvatar, SignInButton, TeamBadge, fmt1, fmtDayTime, fmtInt, plural, useNow,
} from '../ui/kit';
import { MatchCard, stageText } from '../ui/match';

function Spotlight({ m }: { m: Match }) {
  const w = useWorld();
  const h = w.team(m.homeId), a = w.team(m.awayId);
  const live = m.status === 'live';
  return (
    <Link to={`/matches/${m.id}`} className="card rise" style={{
      position: 'relative', overflow: 'hidden', padding: 0, minHeight: 300, display: 'grid',
      background: `radial-gradient(80% 120% at 0% 100%, ${h?.color ?? '#333'}33, transparent 60%), radial-gradient(80% 120% at 100% 0%, ${a?.color ?? '#333'}33, transparent 60%), var(--s1)`,
    }}>
      <div style={{ position: 'absolute', inset: 0, opacity: 0.05, backgroundImage: 'repeating-linear-gradient(90deg, var(--bone) 0 1px, transparent 1px 64px)' }} />
      <div style={{ position: 'relative', padding: 'clamp(18px,2vw,28px)', display: 'grid', gap: 18, alignContent: 'space-between' }}>
        <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
          <span className="row" style={{ gap: 8 }}>
            {live ? <span className="chip chip--live">В эфире · {m.liveClock}</span> : <span className="chip chip--accent">Следующий матч</span>}
            <span className="label">{stageText(m)}</span>
          </span>
          <span className="label">{fmtDayTime(m.startsAt)}</span>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr auto 1fr', alignItems: 'center', gap: 'clamp(10px,2vw,28px)' }}>
          <div style={{ display: 'grid', justifyItems: 'center', gap: 12, textAlign: 'center' }}>
            <TeamBadge team={h} size={84} />
            <span className="h3" style={{ fontSize: 'clamp(18px,2vw,26px)' }}>{h?.name ?? 'TBD'}</span>
          </div>
          <div style={{ display: 'grid', justifyItems: 'center', gap: 10 }}>
            {live && m.score ? (
              <span className="num" style={{ fontSize: 'clamp(48px,6vw,84px)', lineHeight: 0.9 }}>{m.score.home}<span className="dim"> : </span>{m.score.away}</span>
            ) : (
              <>
                <span className="display" style={{ fontSize: 'clamp(36px,4vw,56px)', color: 'var(--dim)' }}>VS</span>
                <Countdown to={m.startsAt} compact />
              </>
            )}
          </div>
          <div style={{ display: 'grid', justifyItems: 'center', gap: 12, textAlign: 'center' }}>
            <TeamBadge team={a} size={84} />
            <span className="h3" style={{ fontSize: 'clamp(18px,2vw,26px)' }}>{a?.name ?? 'TBD'}</span>
          </div>
        </div>
        <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
          <span className="mute" style={{ fontSize: 13 }}><I.pin width={14} style={{ verticalAlign: -2 }} /> {w.event.venue.name}</span>
          <span className="btn btn--sm btn--light">{live ? 'Смотреть live' : 'Превью матча'} <I.arrow /></span>
        </div>
      </div>
    </Link>
  );
}

function Wallet() {
  const { state } = useHub();
  const u = state.user;
  if (!u) {
    return (
      <div className="card rise" style={{ display: 'grid', gap: 16, alignContent: 'space-between', background: 'linear-gradient(160deg, rgba(255,176,32,.16), transparent 55%), var(--s1)' }}>
        <div className="row" style={{ gap: 14 }}><Coin size={52} /><div><div className="label">WMSCoin</div><div className="h2">+500 WMC</div></div></div>
        <p className="mute">Войдите через Google — получите приветственные монеты, делайте прогнозы, собирайте фэнтези-команду и меняйте WMC на призы.</p>
        <SignInButton block />
      </div>
    );
  }
  const week = state.ledger.filter((e) => Date.now() - Date.parse(e.createdAt) < 7 * 86400000 && e.amount > 0).reduce((a, e) => a + e.amount, 0);
  return (
    <div className="card rise" style={{ display: 'grid', gap: 16, alignContent: 'space-between', background: 'linear-gradient(160deg, rgba(255,176,32,.14), transparent 55%), var(--s1)' }}>
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <span className="label">Баланс</span>
        <span className="chip chip--good">+{fmtInt(week)} за 7 дней</span>
      </div>
      <div className="row" style={{ gap: 14 }}>
        <Coin size={56} />
        <span className="num" style={{ fontSize: 'clamp(48px,5vw,72px)', lineHeight: 0.85 }}>{fmtInt(u.coins)}</span>
      </div>
      <div className="stack" style={{ gap: 8 }}>
        {state.ledger.slice(0, 3).map((e) => (
          <div key={e.id} className="row" style={{ justifyContent: 'space-between', fontSize: 13.5 }}>
            <span className="mute" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{e.title}</span>
            <span className="mono" style={{ color: e.amount > 0 ? 'var(--good)' : 'var(--text)' }}>{e.amount > 0 ? '+' : ''}{fmtInt(e.amount)}</span>
          </div>
        ))}
      </div>
      <div className="row">
        <Link to="/store" className="btn btn--primary" style={{ flex: 1 }}>Магазин</Link>
        <Link to="/me" className="btn btn--ghost" style={{ flex: 1 }}>История</Link>
      </div>
    </div>
  );
}

export default function Dashboard() {
  const { state } = useHub();
  const w = useWorld();
  const now = useNow(30000);
  const sorted = [...w.matches].sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const spotlight = sorted.find((m) => m.status === 'live') ?? sorted.find((m) => m.status === 'scheduled' && m.homeId) ?? sorted[sorted.length - 1];
  const played = w.matches.filter((m) => m.status === 'final').length;

  // Pick'em tile
  const openStage = w.pickem.find((s) => now >= Date.parse(s.opensAt) && now < Date.parse(s.locksAt));
  const pickemPts = w.pickem.reduce((a, s) => a + (s.results ? scorePickem(s, state.picks[s.id]).total : 0), 0);
  const pickemMax = w.pickem.reduce((a, s) => a + maxPickemReward(s), 0);

  // Fantasy tile
  const fHistory = state.fantasy?.history ?? [];
  const fTotal = fHistory.reduce((a, h) => a + h.points, 0);
  const fRank = state.fantasy ? 1 + w.fans.filter((f) => f.fantasy > fTotal).length : null;

  // Day matches: live + today, else next round
  const focusRound = spotlight.round;
  const dayMatches = sorted.filter((m) => m.round === focusRound);

  const leaders = (key: 'pts' | 'reb' | 'ast') =>
    [...w.totals.values()].filter((t) => t.gp > 0).sort((a, b) => perGame(b, key) - perGame(a, key)).slice(0, 1)[0];
  const race = mvpRace(w.totals).slice(0, 3);

  return (
    <>
      <div className="grid g-main">
        <Spotlight m={spotlight} />
        <Wallet />
      </div>

      <div className="grid g4">
        <Link to="/pickem" className="card tile rise">
          <span className="row" style={{ justifyContent: 'space-between' }}><span className="label">Пикем</span><I.bracket width={18} className="dim" /></span>
          <span className="tile__v">{fmtInt(pickemPts)}<small>/ {fmtInt(pickemMax)} WMC</small></span>
          <span className="tile__s">{openStage ? <>Открыт: «{openStage.title}» · до {fmtDayTime(openStage.locksAt)}</> : 'Приём прогнозов закрыт'}</span>
        </Link>
        <Link to="/fantasy" className="card tile rise">
          <span className="row" style={{ justifyContent: 'space-between' }}><span className="label">Фэнтези</span><I.star width={18} className="dim" /></span>
          <span className="tile__v">{fmt1(fTotal)}<small>очков</small></span>
          <span className="tile__s">{state.fantasy ? `Место ${fRank} среди ${w.fans.length + 1}` : 'Соберите пятёрку на 100 кредитов'}</span>
        </Link>
        <Link to="/giveaway" className="card tile rise">
          <span className="row" style={{ justifyContent: 'space-between' }}><span className="label">Розыгрыш авто</span><I.car width={18} className="dim" /></span>
          <span className="tile__v" style={{ fontSize: 'clamp(26px,2.4vw,36px)' }}><Countdown to={w.giveaway.closesAt} compact /></span>
          <span className="tile__s">{state.giveawayEntered ? 'Вы участвуете ✓' : `${fmtInt(w.giveaway.entrants)} участников · без вас`}</span>
        </Link>
        <Link to="/matches" className="card tile rise">
          <span className="row" style={{ justifyContent: 'space-between' }}><span className="label">Сезон</span><I.calendar width={18} className="dim" /></span>
          <span className="tile__v">{played}<small>/ {w.matches.length} {plural(w.matches.length, 'матч', 'матча', 'матчей')}</small></span>
          <div className="bar"><i style={{ width: `${(played / w.matches.length) * 100}%` }} /></div>
        </Link>
      </div>

      <div className="grid g-main">
        <section className="card">
          <div className="card__head">
            <h2 className="h3">{dayMatches[0] ? stageText(dayMatches[0]).replace(/^Группа \w · /, '') : 'Матчи'}</h2>
            <Link to="/matches" className="card__more">Всё расписание <I.arrow width={14} /></Link>
          </div>
          <div className="grid g2">{dayMatches.map((m) => <MatchCard key={m.id} m={m} team={w.team} />)}</div>
        </section>

        <section className="card">
          <div className="card__head">
            <h2 className="h3">Группы</h2>
            <Link to="/standings" className="card__more">Таблицы <I.arrow width={14} /></Link>
          </div>
          {w.event.format.groups.map((g) => (
            <div key={g} style={{ marginBottom: 14 }}>
              <div className="label" style={{ marginBottom: 6 }}>Группа {g}</div>
              {w.standings.filter((r) => r.group === g).map((r, i) => (
                <Link key={r.teamId} to={`/teams/${r.teamId}`} className="row" style={{
                  justifyContent: 'space-between', padding: '7px 0', borderTop: i ? '1px solid var(--line)' : 0,
                  borderBottom: i === w.event.format.advancePerGroup - 1 ? '1px dashed var(--line2)' : undefined,
                }}>
                  <span className="row" style={{ gap: 10 }}>
                    <span className="mono dim" style={{ width: 14 }}>{i + 1}</span>
                    <TeamBadge team={w.team(r.teamId)} size={24} />
                    <span style={{ fontWeight: 600, fontSize: 14 }}>{w.team(r.teamId)?.name}</span>
                  </span>
                  <span className="mono" style={{ fontSize: 13 }}>{r.won}–{r.lost} <span className="dim">{r.diff > 0 ? '+' : ''}{r.diff}</span></span>
                </Link>
              ))}
            </div>
          ))}
        </section>
      </div>

      <div className="grid g-main">
        <section className="card">
          <div className="card__head">
            <h2 className="h3">Лидеры сезона</h2>
            <Link to="/standings" className="card__more">Вся статистика <I.arrow width={14} /></Link>
          </div>
          {played === 0 ? <p className="mute">Статистика появится после первого матча.</p> : (
            <div className="grid g3">
              {([['pts', 'Очки'], ['reb', 'Подборы'], ['ast', 'Передачи']] as const).map(([k, label]) => {
                const t = leaders(k);
                const p = w.player(t?.playerId);
                return (
                  <Link key={k} to={`/players/${p?.id}`} className="card card--raised" style={{ display: 'grid', gap: 12 }}>
                    <span className="label">{label} за игру</span>
                    <span className="row"><PlayerAvatar player={p} team={w.team(p?.teamId)} size={44} />
                      <span><b style={{ display: 'block' }}>{p?.nickname}</b><span className="dim" style={{ fontSize: 12.5 }}>{w.team(p?.teamId)?.name}</span></span>
                    </span>
                    <span className="num" style={{ fontSize: 40, lineHeight: 0.9 }}>{t ? fmt1(perGame(t, k)) : '—'}</span>
                  </Link>
                );
              })}
            </div>
          )}
        </section>

        <section className="card">
          <div className="card__head"><h2 className="h3">Гонка MVP</h2></div>
          {race.length === 0 ? <p className="mute">Пока пусто.</p> : (
            <div className="stack">
              {race.map((r, i) => {
                const p = w.player(r.playerId);
                return (
                  <Link key={r.playerId} to={`/players/${r.playerId}`} className="row" style={{ justifyContent: 'space-between' }}>
                    <span className="row"><span className="num" style={{ fontSize: 26, width: 22, color: i === 0 ? 'var(--accent)' : 'var(--dim)' }}>{i + 1}</span>
                      <PlayerAvatar player={p} team={w.team(p?.teamId)} size={38} />
                      <span><b>{p?.nickname}</b><span className="dim" style={{ display: 'block', fontSize: 12.5 }}>{w.team(p?.teamId)?.short} · {p?.position}</span></span>
                    </span>
                    <span className="mono">{fmt1(r.score)}</span>
                  </Link>
                );
              })}
            </div>
          )}
          {state.fantasy && fHistory.length > 0 && (
            <>
              <div className="divider" style={{ margin: '18px 0' }} />
              <div className="label" style={{ marginBottom: 12 }}>Мои фэнтези-очки по турам</div>
              <Bars data={fHistory.map((h, i) => ({ label: `Т${i + 1}`, value: h.points, sub: w.rounds.find((r) => r.id === h.roundId)?.title }))} height={110} />
            </>
          )}
        </section>
      </div>
    </>
  );
}
