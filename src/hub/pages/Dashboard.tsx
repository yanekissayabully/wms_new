import { useState } from 'react';
import { Link } from 'react-router';
import { useHub, useWorld } from '../api/hub';
import { NEWS_CAT, buildNewsFeed, groupNewsByDay } from '../api/news';
import { maxPickemReward, mvpRace, perGame, scorePickem } from '../api/scoring';
import type { Match } from '../api/types';
import { I } from '../ui/icons';
import { CountUp, ShinyText, useSpotlight } from '../ui/bits';
import {
  Coin, Countdown, PlayerAvatar, SignInButton, TeamBadge, fmt1, fmtDay, fmtDayTime, fmtInt, fmtTime, plural, useNow,
} from '../ui/kit';
import { stageText } from '../ui/match';

/* ---------------- Top Giveaway Hero Banner ---------------- */
function GiveawayHeroBanner() {
  const { state } = useHub();
  const w = useWorld();
  const spot = useSpotlight();
  return (
    <Link to="/giveaway" className="hero-banner rb-spot rise" {...spot}>
      <img className="hero-banner__bg" src="/img/banners/giveaway.webp" alt="" />
      <div className="hero-banner__scrim" />
      <div className="hero-banner__body">
        <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
          <span className="chip chip--accent"><I.car width={12} /> <ShinyText>Главный розыгрыш сезона</ShinyText></span>
          {state.giveawayEntered
            ? <span className="chip chip--good">Вы участвуете ✓</span>
            : <span className="chip"><CountUp value={w.giveaway.entrants} /> участников</span>}
        </div>
        <h1 className="hero-banner__title rb-blur-in">
          {w.giveaway.prize.name}
        </h1>
        <p className="mute" style={{ fontSize: 13.5, maxWidth: '46ch' }}>
          Главный приз сезона среди всех болельщиков WMS. Победителя определим в прямом эфире после финала.
        </p>
        <div className="row" style={{ gap: 10, flexWrap: 'wrap' }}>
          <span className="btn btn--light btn--sm">
            {state.giveawayEntered ? 'Открыть розыгрыш' : 'Участвовать бесплатно'} <I.arrow width={14} />
          </span>
          <span className="hero-banner__timer">
            <span className="label">До закрытия</span>
            <Countdown to={w.giveaway.closesAt} compact />
          </span>
        </div>
      </div>
    </Link>
  );
}

/* ---------------- Compact HLTV Match Row ---------------- */
function CompactMatchRow({ m }: { m: Match }) {
  const w = useWorld();
  const h = w.team(m.homeId), a = w.team(m.awayId);
  const live = m.status === 'live';
  const fin = m.status === 'final';
  const hw = fin && m.score && m.score.home > m.score.away;
  const aw = fin && m.score && m.score.away > m.score.home;

  return (
    <Link to={`/matches/${m.id}`} className={`hmatch ${live ? 'hmatch--live' : ''}`}>
      <div className="hmatch__teams">
        <div className={`hmatch__t ${fin && !hw ? 'lost' : ''}`}>
          <span className="row" style={{ gap: 7, minWidth: 0 }}>
            <TeamBadge team={h} size={20} />
            <b>{h?.name ?? 'TBD'}</b>
          </span>
          {(live || fin) && m.score && <span className="hmatch__sc" style={hw ? { color: 'var(--good)' } : undefined}>{m.score.home}</span>}
        </div>
        <div className={`hmatch__t ${fin && !aw ? 'lost' : ''}`}>
          <span className="row" style={{ gap: 7, minWidth: 0 }}>
            <TeamBadge team={a} size={20} />
            <b>{a?.name ?? 'TBD'}</b>
          </span>
          {(live || fin) && m.score && <span className="hmatch__sc" style={aw ? { color: 'var(--good)' } : undefined}>{m.score.away}</span>}
        </div>
      </div>
      <div className="hmatch__meta">
        {live ? (
          <>
            <span className="chip chip--live" style={{ height: 20, padding: '0 7px', fontSize: 9.5 }}>LIVE</span>
            {m.liveClock && <span className="mono dim" style={{ fontSize: 10.5 }}>{m.liveClock}</span>}
          </>
        ) : fin ? (
          <span className="label" style={{ fontSize: 9.5 }}>{m.stage === 'group' ? `Гр. ${m.group}` : stageText(m)}</span>
        ) : (
          <>
            <span className="mono" style={{ fontSize: 12, fontWeight: 600 }}>{fmtTime(m.startsAt)}</span>
            <span className="dim" style={{ fontSize: 10.5 }}>{fmtDay(m.startsAt).split(',')[0]}</span>
          </>
        )}
      </div>
    </Link>
  );
}

/* ---------------- Live Match Broadcast Card (Center) ---------------- */
function LiveBanner({ m }: { m: Match }) {
  const w = useWorld();
  const h = w.team(m.homeId), a = w.team(m.awayId);
  const spot = useSpotlight();
  return (
    <Link to={`/matches/${m.id}`} className="live-hero rb-spot rise" {...spot} style={{
      background: `radial-gradient(65% 120% at 0% 100%, ${h?.color ?? '#333'}1e, transparent 58%), radial-gradient(65% 120% at 100% 0%, ${a?.color ?? '#333'}1e, transparent 58%), var(--s1)`,
    }}>
      <div className="row row--between wrap" style={{ gap: 8 }}>
        <span className="row" style={{ gap: 8 }}>
          <span className="chip chip--live">В эфире · {m.liveClock}</span>
          <span className="label">{stageText(m)}</span>
        </span>
        <span className="whead__more" style={{ color: 'var(--text)' }}>Открыть матч <I.arrow width={13} /></span>
      </div>
      <div className="live-hero__grid">
        <div className="row" style={{ justifyContent: 'flex-end', gap: 10, minWidth: 0 }}>
          <b className="h3" style={{ fontSize: 'clamp(16px, 1.8vw, 23px)', textAlign: 'right' }}>{h?.name ?? 'TBD'}</b>
          <TeamBadge team={h} size={46} />
        </div>
        <div className="live-hero__score">
          <span>{m.score?.home ?? 0}</span>
          <span className="dim">:</span>
          <span>{m.score?.away ?? 0}</span>
        </div>
        <div className="row" style={{ gap: 10, minWidth: 0 }}>
          <TeamBadge team={a} size={46} />
          <b className="h3" style={{ fontSize: 'clamp(16px, 1.8vw, 23px)' }}>{a?.name ?? 'TBD'}</b>
        </div>
      </div>
    </Link>
  );
}

/* ---------------- Right Rail: Wallet ---------------- */
function WalletWidget() {
  const { state } = useHub();
  const u = state.user;
  if (!u) {
    return (
      <div className="wbox wallet-mini">
        <div className="row" style={{ gap: 10 }}>
          <Coin size={36} />
          <div>
            <div className="label">WMSCoin</div>
            <div className="h3" style={{ fontSize: 19 }}>+500 WMC за вход</div>
          </div>
        </div>
        <p className="mute" style={{ fontSize: 13 }}>Прогнозы, фэнтези, розыгрыш авто и магазин призов.</p>
        <SignInButton label="Войти через Google" block />
      </div>
    );
  }
  const week = state.ledger.filter((e) => Date.now() - Date.parse(e.createdAt) < 7 * 86400000 && e.amount > 0).reduce((a, e) => a + e.amount, 0);
  return (
    <div className="wbox wallet-mini">
      <div className="row row--between">
        <span className="label">Мой баланс</span>
        {week > 0 && <span className="chip chip--good" style={{ height: 22, padding: '0 8px' }}>+{fmtInt(week)} / 7д</span>}
      </div>
      <div className="row" style={{ gap: 10 }}>
        <Coin size={38} />
        <span className="num" style={{ fontSize: 42, lineHeight: 0.85 }}>{fmtInt(u.coins)}</span>
        <span className="label" style={{ alignSelf: 'flex-end', marginBottom: 4 }}>WMC</span>
      </div>
      <div className="row" style={{ gap: 8 }}>
        <Link to="/store" className="btn btn--primary btn--sm" style={{ flex: 1 }}>Магазин</Link>
        <Link to="/me" className="btn btn--ghost btn--sm" style={{ flex: 1 }}>Кабинет</Link>
      </div>
    </div>
  );
}

/* ---------------- Dashboard (HLTV-style 3-column hub) ---------------- */
export default function Dashboard() {
  const { state } = useHub();
  const w = useWorld();
  const now = useNow(30000);
  const [groupTab, setGroupTab] = useState<string>(w.event.format.groups[0] ?? 'A');

  const sorted = [...w.matches].sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const liveMatches = sorted.filter((m) => m.status === 'live');
  const upcomingMatches = sorted.filter((m) => m.status === 'scheduled');
  const finishedMatches = sorted.filter((m) => m.status === 'final').reverse();
  const played = finishedMatches.length;

  // News feed (editorial + automatic match recaps)
  const feed = buildNewsFeed(w, now);
  const featuredNews = feed.find((n) => n.pinned) ?? feed[0];
  const restNews = feed.filter((n) => n.id !== featuredNews?.id).slice(0, 12);
  const groupedNews = groupNewsByDay(restNews, now);

  // Pick'em & Fantasy status for promo banners
  const openStage = w.pickem.find((s) => now >= Date.parse(s.opensAt) && now < Date.parse(s.locksAt));
  const pickemPts = w.pickem.reduce((a, s) => a + (s.results ? scorePickem(s, state.picks[s.id]).total : 0), 0);
  const pickemMax = w.pickem.reduce((a, s) => a + maxPickemReward(s), 0);

  const fHistory = state.fantasy?.history ?? [];
  const fTotal = fHistory.reduce((a, h) => a + h.points, 0);
  const fRank = state.fantasy ? 1 + w.fans.filter((f) => f.fantasy > fTotal).length : null;

  // Standings, MVP race, stat leaders, top fans, featured store items
  const groupRows = w.standings.filter((r) => r.group === groupTab);
  const race = mvpRace(w.totals).slice(0, 5);
  const leaderOf = (key: 'pts' | 'reb' | 'ast') =>
    [...w.totals.values()].filter((t) => t.gp > 0).sort((a, b) => perGame(b, key) - perGame(a, key))[0];
  const topFans = [...w.fans].sort((a, b) => (b.pickem + b.fantasy) - (a.pickem + a.fantasy) || b.coins - a.coins).slice(0, 5);
  const featuredStore = [...w.store].sort((a, b) => Number(!!b.featured) - Number(!!a.featured)).slice(0, 3);

  return (
    <>
      <GiveawayHeroBanner />

      <div className="portal">
        {/* ================= LEFT RAIL: Standings, MVP, Event, Fans ================= */}
        <aside className="rail rail--left">
          {/* Team standings (compact HLTV Ranking style) */}
          <section className="wbox">
            <div className="whead">
              <span className="whead__t">Таблица</span>
              <Link to="/standings" className="whead__more">Все <I.arrow width={12} /></Link>
            </div>
            <div className="wtabs">
              {w.event.format.groups.map((g) => (
                <button key={g} className={groupTab === g ? 'on' : ''} onClick={() => setGroupTab(g)}>
                  Группа {g}
                </button>
              ))}
            </div>
            <div>
              {groupRows.map((r, i) => {
                const t = w.team(r.teamId);
                const qual = i < w.event.format.advancePerGroup;
                const cut = i === w.event.format.advancePerGroup - 1;
                return (
                  <Link key={r.teamId} to={`/teams/${r.teamId}`} className={`wrow ${qual ? 'wrow--qual' : ''} ${cut ? 'wrow--cut' : ''}`}>
                    <span className="row" style={{ gap: 8, minWidth: 0 }}>
                      <span className={`rk ${i < 3 ? `rk--${i + 1}` : ''}`}>0{i + 1}</span>
                      <TeamBadge team={t} size={22} />
                      <b style={{ fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{t?.name}</b>
                    </span>
                    <span className="mono" style={{ fontSize: 12, flex: 'none' }}>
                      {r.won}–{r.lost} <span className="dim">{r.diff > 0 ? `+${r.diff}` : r.diff}</span>
                    </span>
                  </Link>
                );
              })}
            </div>
          </section>

          {/* MVP Race */}
          <section className="wbox">
            <div className="whead">
              <span className="whead__t">Гонка MVP</span>
              <Link to="/players" className="whead__more">Игроки <I.arrow width={12} /></Link>
            </div>
            {race.length === 0 ? (
              <div style={{ padding: '14px', fontSize: 13 }} className="mute">Появится после первого матча.</div>
            ) : (
              <div>
                {race.map((r, i) => {
                  const p = w.player(r.playerId);
                  return (
                    <Link key={r.playerId} to={`/players/${r.playerId}`} className="wrow">
                      <span className="row" style={{ gap: 8, minWidth: 0 }}>
                        <span className={`rk ${i < 3 ? `rk--${i + 1}` : ''}`}>0{i + 1}</span>
                        <PlayerAvatar player={p} team={w.team(p?.teamId)} size={28} />
                        <span style={{ minWidth: 0 }}>
                          <b style={{ display: 'block', fontSize: 13, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p?.nickname}</b>
                          <span className="dim" style={{ fontSize: 11 }}>{w.team(p?.teamId)?.short} · {p?.position}</span>
                        </span>
                      </span>
                      <span className="mono" style={{ fontSize: 12.5, fontWeight: 600 }}>{fmt1(r.score)}</span>
                    </Link>
                  );
                })}
              </div>
            )}
          </section>

          {/* Event / Arena Banner Card */}
          <Link to="/about" className="wbox" style={{ display: 'grid' }}>
            <div style={{ position: 'relative', height: 94, overflow: 'hidden' }}>
              <img src="/img/banners/arena.webp" alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, transparent 20%, rgba(17,17,19,0.96) 100%)' }} />
              <span className="chip chip--accent" style={{ position: 'absolute', top: 10, left: 10, height: 22 }}>Ивент · 360°</span>
            </div>
            <div style={{ padding: '10px 14px 14px', display: 'grid', gap: 8 }}>
              <div>
                <div className="h3" style={{ fontSize: 18 }}>{w.event.name}</div>
                <div className="dim" style={{ fontSize: 12 }}>{w.event.venue.name} · {w.event.venue.city}</div>
              </div>
              <div style={{ display: 'grid', gap: 5 }}>
                <div className="row row--between" style={{ fontSize: 11.5 }}>
                  <span className="dim">Прогресс сезона</span>
                  <span className="mono">{played}/{w.matches.length} {plural(w.matches.length, 'матч', 'матча', 'матчей')}</span>
                </div>
                <div className="bar"><i style={{ width: `${(played / Math.max(1, w.matches.length)) * 100}%` }} /></div>
              </div>
            </div>
          </Link>

          {/* Top Fans */}
          <section className="wbox">
            <div className="whead">
              <span className="whead__t">Топ фанатов</span>
              <Link to="/leaderboard" className="whead__more">Рейтинг <I.arrow width={12} /></Link>
            </div>
            <div>
              {topFans.map((f, i) => (
                <Link key={f.uid} to={`/u/${encodeURIComponent(f.nickname)}`} className="wrow">
                  <span className="row" style={{ gap: 8, minWidth: 0 }}>
                    <span className={`rk ${i < 3 ? `rk--${i + 1}` : ''}`}>0{i + 1}</span>
                    <b style={{ fontWeight: 500, fontSize: 13, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{f.nickname}</b>
                  </span>
                  <span className="mono" style={{ fontSize: 12, color: 'var(--coin)' }}>{fmtInt(f.pickem + f.fantasy || f.coins)}</span>
                </Link>
              ))}
            </div>
          </section>
        </aside>

        {/* ================= CENTER: Live / Featured + Promo Banners + News Feed ================= */}
        <div className="center">
          {liveMatches[0] && <LiveBanner m={liveMatches[0]} />}

          {featuredNews && (
            <Link to={`/news/${featuredNews.id}`} className="nfeat rise">
              {featuredNews.imageUrl && <img className="nfeat__img" src={featuredNews.imageUrl} alt="" />}
              <div className="nfeat__scrim" />
              <div className="nfeat__body">
                <div className="row" style={{ gap: 8 }}>
                  <span className="chip chip--accent">{NEWS_CAT[featuredNews.category]}</span>
                  <span className="label">{fmtDayTime(featuredNews.publishedAt)}</span>
                </div>
                <h2 className="h2" style={{ fontSize: 'clamp(22px, 2.4vw, 32px)' }}>{featuredNews.title}</h2>
                <p className="mute" style={{ fontSize: 14, maxWidth: '62ch' }}>{featuredNews.lead}</p>
              </div>
            </Link>
          )}

          {/* Promo Banners: Pick'em + Fantasy */}
          <div className="promo-grid">
            <Link to="/pickem" className="pbanner">
              <img className="pbanner__bg" src="/img/banners/pickem.webp" alt="" />
              <div className="pbanner__scrim" />
              <div className="row row--between">
                <span className="chip chip--accent"><I.bracket width={12} /> Пикем</span>
                {openStage && <span className="chip chip--good" style={{ height: 22 }}>Открыт</span>}
              </div>
              <div style={{ display: 'grid', gap: 4 }}>
                <div className="h3" style={{ fontSize: 21 }}>
                  {openStage ? openStage.title : 'Прогнозы турнира'}
                </div>
                <div className="mute" style={{ fontSize: 12.5 }}>
                  {pickemPts > 0
                    ? `Заработано ${fmtInt(pickemPts)} из ${fmtInt(pickemMax)} WMC`
                    : openStage ? <>До {fmtDayTime(openStage.locksAt)} · до {fmtInt(maxPickemReward(openStage))} WMC</> : `Призовой фонд до ${fmtInt(pickemMax)} WMC`}
                </div>
              </div>
            </Link>

            <Link to="/fantasy" className="pbanner">
              <img className="pbanner__bg" src="/img/banners/fantasy.webp" alt="" />
              <div className="pbanner__scrim" />
              <div className="row row--between">
                <span className="chip chip--accent"><I.star width={12} /> Фэнтези</span>
                {fRank && <span className="chip" style={{ height: 22 }}>#{fRank} место</span>}
              </div>
              <div style={{ display: 'grid', gap: 4 }}>
                <div className="h3" style={{ fontSize: 21 }}>
                  {state.fantasy ? `${fmt1(fTotal)} очков` : 'Собери пятёрку'}
                </div>
                <div className="mute" style={{ fontSize: 12.5 }}>
                  {state.fantasy ? 'Управляй составом и трансферами' : 'Бюджет 100 кредитов · 1 очко = 2 WMC'}
                </div>
              </div>
            </Link>
          </div>

          {/* HLTV-style Day-Grouped News Feed */}
          <section className="wbox">
            <div className="whead">
              <span className="whead__t">Лента новостей</span>
              <Link to="/news" className="whead__more">Все новости <I.arrow width={12} /></Link>
            </div>
            {groupedNews.length === 0 ? (
              <div style={{ padding: 16 }} className="mute">Новостей пока нет.</div>
            ) : (
              groupedNews.map((day) => (
                <div key={day.key}>
                  <div className="nday__head">{day.label}</div>
                  {day.items.map((n) => (
                    <Link key={n.id} to={`/news/${n.id}`} className="nrow">
                      <span className={`nrow__cat nrow__cat--${n.category}`}>{NEWS_CAT[n.category]}</span>
                      <span className="nrow__title">{n.title}</span>
                      <span className="mono dim" style={{ fontSize: 11.5 }}>{fmtTime(n.publishedAt)}</span>
                    </Link>
                  ))}
                </div>
              ))
            )}
          </section>

          {/* Compact Store Showcase Strip */}
          <section className="wbox">
            <div className="whead">
              <span className="whead__t">Магазин за WMC</span>
              <Link to="/store" className="whead__more">Каталог <I.arrow width={12} /></Link>
            </div>
            <div className="smini-grid">
              {featuredStore.map((it) => (
                <Link key={it.id} to="/store" className="smini">
                  {it.imageUrl && (
                    <div className="smini__img">
                      <img src={it.imageUrl} alt="" />
                    </div>
                  )}
                  <div style={{ fontWeight: 600, fontSize: 13.5, lineHeight: 1.25 }}>{it.title}</div>
                  <div className="row" style={{ gap: 5 }}>
                    <Coin size={16} />
                    <span className="mono" style={{ fontSize: 13, fontWeight: 700, color: 'var(--coin)' }}>{fmtInt(it.price)}</span>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        </div>

        {/* ================= RIGHT RAIL: Wallet, Matches, Results, Leaders ================= */}
        <aside className="rail rail--right">
          <WalletWidget />

          {/* Live + Upcoming Matches */}
          <section className="wbox">
            <div className="whead">
              <span className="whead__t">Матчи</span>
              <Link to="/matches" className="whead__more">Все <I.arrow width={12} /></Link>
            </div>
            {liveMatches.length === 0 && upcomingMatches.length === 0 ? (
              <div style={{ padding: 14, fontSize: 13 }} className="mute">Все матчи сезона завершены.</div>
            ) : (
              <div>
                {liveMatches.map((m) => <CompactMatchRow key={m.id} m={m} />)}
                {upcomingMatches.slice(0, 6).map((m) => <CompactMatchRow key={m.id} m={m} />)}
              </div>
            )}
          </section>

          {/* Recent Results */}
          <section className="wbox">
            <div className="whead">
              <span className="whead__t">Результаты</span>
              <Link to="/matches" className="whead__more">Архив <I.arrow width={12} /></Link>
            </div>
            {finishedMatches.length === 0 ? (
              <div style={{ padding: 14, fontSize: 13 }} className="mute">Результаты появятся после старта.</div>
            ) : (
              <div>
                {finishedMatches.slice(0, 6).map((m) => <CompactMatchRow key={m.id} m={m} />)}
              </div>
            )}
          </section>

          {/* Stat Leaders */}
          {played > 0 && (
            <section className="wbox">
              <div className="whead">
                <span className="whead__t">Лидеры</span>
                <Link to="/standings" className="whead__more">Стата <I.arrow width={12} /></Link>
              </div>
              <div>
                {([['pts', 'Очки / игра'], ['reb', 'Подборы / игра'], ['ast', 'Передачи / игра']] as const).map(([k, label]) => {
                  const t = leaderOf(k);
                  const p = w.player(t?.playerId);
                  if (!t || !p) return null;
                  return (
                    <Link key={k} to={`/players/${p.id}`} className="wrow">
                      <span className="row" style={{ gap: 8, minWidth: 0 }}>
                        <PlayerAvatar player={p} team={w.team(p.teamId)} size={30} />
                        <span style={{ minWidth: 0 }}>
                          <b style={{ display: 'block', fontSize: 13, fontWeight: 600 }}>{p.nickname}</b>
                          <span className="dim" style={{ fontSize: 11 }}>{label}</span>
                        </span>
                      </span>
                      <span className="num" style={{ fontSize: 22, color: 'var(--accent)' }}>{fmt1(perGame(t, k))}</span>
                    </Link>
                  );
                })}
              </div>
            </section>
          )}
        </aside>
      </div>
    </>
  );
}
