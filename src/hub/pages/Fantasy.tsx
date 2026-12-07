import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router';
import { useHub, useWorld } from '../api/hub';
import { fantasyTeamPoints, perGame, statPoints, validateFantasyTeam } from '../api/scoring';
import { FANTASY, type FantasyTeam, type ID, type Player, type Position } from '../api/types';
import { I } from '../ui/icons';
import {
  Bars, Countdown, PageHead, PlayerAvatar, Seg, SignInCard, TeamBadge, fmt1, fmtInt, toast, useAction, useNow,
} from '../ui/kit';
import type { CourtPlayer } from '../ui/FantasyCourt3D';
import { downloadStoryCard } from '../ui/shareCard';

const FantasyCourt3D = lazy(() => import('../ui/FantasyCourt3D'));

const EMPTY: FantasyTeam = { players: [], benchId: null, captainId: null, bought: {}, budget: FANTASY.budget, transfersLeft: FANTASY.freeTransfers, history: [] };
// Slot positions on the half court (percent of the court box).
const SPOTS = [
  { x: 50, y: 22, label: 'PG' }, { x: 17, y: 40, label: 'SG' }, { x: 83, y: 40, label: 'SF' },
  { x: 30, y: 70, label: 'PF' }, { x: 70, y: 70, label: 'C' },
];

function Court({ team, onSlot, onCaptain, onRemove, editable }: {
  team: FantasyTeam; onSlot: (i: number | 'bench') => void; onCaptain: (id: ID) => void; onRemove: (id: ID) => void; editable: boolean;
}) {
  const w = useWorld();
  const slot = (pid: ID | null | undefined, i: number | 'bench', pos: { x: number; y: number; label: string }) => {
    const p = w.player(pid);
    const t = w.team(p?.teamId);
    return (
      <div key={String(i)} className="slot" style={{ left: `${pos.x}%`, top: `${pos.y}%` }}>
        {p ? (
          <>
            <span className="slot__btn">
              <button onClick={() => editable && onRemove(p.id)} aria-label={`Убрать ${p.nickname}`} title={editable ? 'Убрать из состава' : undefined}>
                <PlayerAvatar player={p} team={t} size={62} />
              </button>
              {i !== 'bench' && (
                <button className={`slot__cap ${team.captainId === p.id ? 'on' : ''}`} onClick={() => editable && onCaptain(p.id)}
                  aria-label="Сделать капитаном" title="Капитан приносит ×2 очков">C</button>
              )}
            </span>
            <span className="slot__name">{p.nickname}</span>
            <span className="slot__meta">{t?.short} · {fmt1(team.bought[p.id] ?? p.fantasyPrice)}</span>
          </>
        ) : (
          <>
            <button className="slot__empty" onClick={() => editable && onSlot(i)} aria-label="Добавить игрока"><I.plus width={20} /></button>
            <span className="slot__meta">{pos.label}</span>
          </>
        )}
      </div>
    );
  };
  return (
    <div className="court">
      <svg className="court__lines" viewBox="0 0 100 82" preserveAspectRatio="none" aria-hidden="true">
        <g fill="none" stroke="currentColor" strokeWidth="0.35" vectorEffect="non-scaling-stroke">
          <rect x="2" y="2" width="96" height="78" />
          <rect x="34" y="2" width="32" height="34" />
          <path d="M34 36 A16 12 0 0 0 66 36" />
          <path d="M8 2 V18 A42 40 0 0 0 92 18 V2" />
          <circle cx="50" cy="8" r="2.2" />
          <path d="M44 4.5 H56" />
          <path d="M40 80 A10 8 0 0 1 60 80" />
        </g>
      </svg>
      {SPOTS.map((s, i) => slot(team.players[i], i, s))}
      <div style={{ position: 'absolute', right: 12, bottom: 10 }}><span className="label">Скамейка</span></div>
      {slot(team.benchId, 'bench', { x: 88, y: 84, label: '6-й' })}
    </div>
  );
}

export default function Fantasy() {
  const { state, api } = useHub();
  const w = useWorld();
  const now = useNow(15000);
  const { busy, run } = useAction();
  const saved = state.fantasy ?? EMPTY;
  const [draft, setDraft] = useState<FantasyTeam>(saved);
  useEffect(() => setDraft(state.fantasy ?? EMPTY), [state.fantasy]);

  const [target, setTarget] = useState<number | 'bench' | null>(null);
  const [view, setView] = useState<'2d' | '3d'>(() => (saved.players.length >= FANTASY.starters ? '3d' : '2d'));
  const prevCount = useRef(saved.players.length);
  useEffect(() => {
    if (draft.players.length >= FANTASY.starters && prevCount.current < FANTASY.starters) setView('3d');
    if (draft.players.length === 0 && view === '3d') setView('2d');
    prevCount.current = draft.players.length;
  }, [draft.players.length, view]);

  const courtPlayers: CourtPlayer[] = useMemo(() => draft.players.map((pid) => {
    const p = w.player(pid);
    const t = w.team(p?.teamId);
    return p ? {
      id: p.id, nickname: p.nickname, number: p.number, position: p.position, teamShort: t?.short,
      color: t?.color ?? '#ff4500', color2: t?.color2 ?? '#141418', isCaptain: draft.captainId === p.id,
    } : null;
  }).filter(Boolean) as CourtPlayer[], [draft.players, draft.captainId, w]);

  const benchPlayer: CourtPlayer | null = useMemo(() => {
    const p = w.player(draft.benchId);
    const t = w.team(p?.teamId);
    return p ? {
      id: p.id, nickname: p.nickname, number: p.number, position: p.position, teamShort: t?.short,
      color: t?.color ?? '#444', color2: t?.color2 ?? '#141418', isCaptain: false,
    } : null;
  }, [draft.benchId, w]);

  const [pos, setPos] = useState<'all' | Position>('all');
  const [teamF, setTeamF] = useState<'all' | ID>('all');
  const [sort, setSort] = useState<'price' | 'fp' | 'avg'>('price');
  const [q, setQ] = useState('');

  const liveRound = w.rounds.find((r) => now >= Date.parse(r.locksAt) && !r.scored);
  const nextRound = w.rounds.find((r) => now < Date.parse(r.locksAt));
  const locked = !!liveRound && !!state.fantasy && !state.demo?.unlocked;
  const editable = !!state.user && !locked;

  const v = validateFantasyTeam(draft, w.players);
  const all = [...draft.players, ...(draft.benchId ? [draft.benchId] : [])];
  const budgetLeft = Math.round((FANTASY.budget - v.spent) * 10) / 10;
  const dirty = JSON.stringify({ ...draft, history: [] }) !== JSON.stringify({ ...saved, history: [] });
  const changes = state.fantasy ? all.filter((id) => ![...saved.players, saved.benchId].includes(id)).length : 0;
  const transfersLeft = (state.fantasy?.transfersLeft ?? FANTASY.freeTransfers) - changes;

  const perTeam = useMemo(() => {
    const m = new Map<ID, number>();
    all.forEach((id) => { const p = w.player(id); if (p) m.set(p.teamId, (m.get(p.teamId) ?? 0) + 1); });
    return m;
  }, [all.join(), w]); // eslint-disable-line react-hooks/exhaustive-deps

  const blockReason = (p: Player): string | null => {
    if (all.includes(p.id)) return null;
    if ((perTeam.get(p.teamId) ?? 0) >= FANTASY.maxPerTeam) return `Уже ${FANTASY.maxPerTeam} из ${w.team(p.teamId)?.short}`;
    if (p.fantasyPrice > budgetLeft + 1e-9) return 'Не хватает бюджета';
    if (draft.players.length >= FANTASY.starters && draft.benchId) return 'Состав полный';
    return null;
  };

  const add = (p: Player) => {
    if (!state.user) { toast.info('Войдите, чтобы собрать команду'); return; }
    if (!editable) return;
    const why = blockReason(p);
    if (why) { toast.err(why); return; }
    setDraft((d) => {
      const bought = { ...d.bought, [p.id]: p.fantasyPrice };
      const intoBench = target === 'bench' || d.players.length >= FANTASY.starters;
      if (intoBench) return { ...d, benchId: p.id, bought };
      const players = [...d.players];
      const idx = typeof target === 'number' && !players[target] ? target : players.length;
      players.splice(idx, 0, p.id);
      return { ...d, players: players.slice(0, FANTASY.starters), bought, captainId: d.captainId ?? p.id };
    });
    setTarget(null);
  };
  const remove = (id: ID) => setDraft((d) => {
    const bought = { ...d.bought }; delete bought[id];
    return { ...d, players: d.players.filter((x) => x !== id), benchId: d.benchId === id ? null : d.benchId, captainId: d.captainId === id ? null : d.captainId, bought };
  });

  const market = w.players
    .filter((p) => (pos === 'all' || p.position === pos) && (teamF === 'all' || p.teamId === teamF))
    .filter((p) => !q || `${p.nickname} ${p.name}`.toLowerCase().includes(q.toLowerCase()))
    .map((p) => { const t = w.totals.get(p.id); return { p, fp: t?.fp ?? 0, avg: t ? perGame(t, 'fp') : 0 }; })
    .sort((a, b) => (sort === 'price' ? b.p.fantasyPrice - a.p.fantasyPrice : sort === 'fp' ? b.fp - a.fp : b.avg - a.avg));

  const history = state.fantasy?.history ?? [];
  const total = history.reduce((a, h) => a + h.points, 0);
  const rank = 1 + w.fans.filter((f) => f.fantasy > total).length;
  const lastScored = [...w.rounds].reverse().find((r) => r.scored);
  const lastBreakdown = lastScored && state.fantasy ? state.fantasy.players.map((pid) => {
    const pts = w.stats.filter((s) => s.playerId === pid && lastScored.matchIds.includes(s.matchId)).reduce((a, s) => a + statPoints(s, w.matches), 0);
    return { pid, pts: pts * (pid === state.fantasy!.captainId ? 2 : 1) };
  }) : [];

  return (
    <>
      <PageHead kicker={`Бюджет ${FANTASY.budget} FC · 1 очко = ${FANTASY.coinsPerPoint} WMC`} title={<>Фэнтези <span className="serif" style={{ color: 'var(--accent)' }}>пятёрка</span></>}
        text={`Соберите 5 игроков и запасного на ${FANTASY.budget} фэнтези-кредитов. Реальная статистика превращается в очки, очки — в WMSCoin. Капитан приносит ×2, не больше ${FANTASY.maxPerTeam} игроков из одной команды.`}
        right={<Link to="/compare" className="btn btn--ghost btn--sm"><I.swap width={14} /> Сравнить игроков 1v1</Link>} />

      {!state.user && <SignInCard title="Соберите свою пятёрку" text="Войдите через Google — получите 100 FC бюджета и начните зарабатывать WMC на реальных матчах." />}

      <div className="grid g-main" style={{ alignItems: 'start' }}>
        <section className="card" style={{ display: 'grid', gap: 16 }}>
          <div className="card__head" style={{ margin: 0, flexWrap: 'wrap' }}>
            <div className="row wrap" style={{ gap: 12 }}>
              <h2 className="h2">Мой состав</h2>
              {draft.players.length > 0 && (
                <Seg value={view} onChange={setView} items={[{ id: '2d', label: 'Схема 2D' }, { id: '3d', label: '3D Площадка' }]} />
              )}
            </div>
            {locked ? <span className="chip"><I.lock width={12} />Заморожен · {liveRound!.title}</span>
              : nextRound ? <span className="row" style={{ gap: 8 }}><span className="label">{nextRound.title} через</span><Countdown to={nextRound.locksAt} compact /></span>
              : <span className="chip">Сезон завершён</span>}
          </div>
          {view === '3d' && courtPlayers.length > 0 ? (
            <Suspense fallback={<div className="court3d"><span className="label" style={{ placeSelf: 'center' }}>Загрузка 3D-площадки…</span></div>}>
              <FantasyCourt3D players={courtPlayers} bench={benchPlayer} />
            </Suspense>
          ) : (
            <Court team={draft} editable={editable} onSlot={(i) => { setTarget(i); document.getElementById('market')?.scrollIntoView({ behavior: 'smooth' }); }}
              onCaptain={(id) => setDraft((d) => ({ ...d, captainId: id }))} onRemove={remove} />
          )}
          <div className="row wrap" style={{ gap: 10, justifyContent: 'space-between' }}>
            <span className="mute" style={{ fontSize: 13.5 }}>
              {v.ok ? 'Состав готов к сохранению.' : v.errors[0]}{state.fantasy && changes > 0 && <> · замен: {changes}{transfersLeft < 0 && <span style={{ color: 'var(--bad)' }}> (штраф −{-transfersLeft * FANTASY.extraTransferCost} очк.)</span>}</>}
            </span>
            {editable && (
              <span className="row wrap" style={{ gap: 8 }}>
                {draft.players.length > 0 && (
                  <button
                    type="button"
                    className="btn btn--ghost btn--sm"
                    onClick={() => downloadStoryCard({
                      kicker: 'WMS Fantasy · Моя пятёрка',
                      title: 'Фэнтези состав',
                      subtitle: `Бюджет ${fmt1(v.spent)} / ${FANTASY.budget} FC · Очки: ${fmt1(total)}`,
                      nickname: state.user?.nickname ?? 'fan',
                      rows: draft.players.map((pid) => {
                        const p = w.player(pid);
                        const cap = pid === draft.captainId;
                        return {
                          left: `${cap ? '★ ' : ''}${p?.nickname ?? 'Игрок'} (${w.team(p?.teamId)?.short ?? ''})`,
                          right: `${p?.position ?? ''} · ${fmt1(p?.fantasyPrice ?? 0)} FC`,
                          accent: cap,
                        };
                      }),
                      footerNote: 'Собери свою пятёрку в WMS Hub',
                      filename: 'wms-fantasy-story.png',
                    })}
                  >
                    <I.camera width={14} /> Для Stories
                  </button>
                )}
                {dirty && <button className="btn btn--ghost btn--sm" onClick={() => setDraft(saved)}>Отменить</button>}
                <button className="btn btn--primary" disabled={!v.ok || !dirty || busy} onClick={() => run(() => api!.saveFantasy(draft), 'Состав сохранён')}>
                  {busy ? 'Сохраняем…' : state.fantasy ? 'Сохранить изменения' : 'Сохранить состав'}
                </button>
              </span>
            )}
          </div>
        </section>

        <aside className="stack" style={{ gap: 18 }}>
          <div className="card" style={{ display: 'grid', gap: 12 }}>
            <div className="row" style={{ justifyContent: 'space-between' }}><span className="label">Бюджет</span><span className="mono" style={{ fontSize: 13 }}>{fmt1(v.spent)} / {FANTASY.budget} FC</span></div>
            <span className="tile__v" style={{ display: 'flex', color: budgetLeft < 0 ? 'var(--bad)' : undefined }}>{fmt1(budgetLeft)}<small>FC осталось</small></span>
            <span className="bar"><i style={{ width: `${Math.min(100, (v.spent / FANTASY.budget) * 100)}%`, background: budgetLeft < 0 ? 'var(--bad)' : undefined }} /></span>
            <div className="grid g2" style={{ gap: 10 }}>
              <div className="card card--raised" style={{ padding: 12 }}><div className="label">Замены</div><div className="num" style={{ fontSize: 28 }}>{state.fantasy ? Math.max(0, transfersLeft) : '∞'}</div></div>
              <div className="card card--raised" style={{ padding: 12 }}><div className="label">Игроков</div><div className="num" style={{ fontSize: 28 }}>{all.length}/6</div></div>
            </div>
          </div>
          <div className="card" style={{ display: 'grid', gap: 12 }}>
            <div className="row" style={{ justifyContent: 'space-between' }}><span className="label">Очки сезона</span>{state.fantasy && <span className="chip">Место {rank}</span>}</div>
            <span className="tile__v" style={{ display: 'flex' }}>{fmt1(total)}<small>≈ {fmtInt(total * FANTASY.coinsPerPoint)} WMC</small></span>
            {history.length > 0
              ? <Bars data={history.map((h, i) => ({ label: `Т${i + 1}`, value: h.points, sub: w.rounds.find((r) => r.id === h.roundId)?.title }))} height={100} />
              : <p className="mute" style={{ fontSize: 13.5 }}>Очки появятся после первого сыгранного тура с вашим составом.</p>}
          </div>
          {lastBreakdown.length > 0 && (
            <div className="card">
              <div className="card__head"><h2 className="h3">{lastScored!.title}</h2><span className="mono">{fmt1(fantasyTeamPoints(state.fantasy!, w.stats, w.matches, lastScored!.matchIds))}</span></div>
              <div className="stack" style={{ gap: 8 }}>
                {lastBreakdown.map(({ pid, pts }) => {
                  const p = w.player(pid);
                  return (
                    <div key={pid} className="row" style={{ justifyContent: 'space-between', fontSize: 14 }}>
                      <span className="row" style={{ gap: 8 }}><PlayerAvatar player={p} team={w.team(p?.teamId)} size={26} />{p?.nickname}{pid === state.fantasy!.captainId && <span className="chip chip--accent" style={{ height: 20 }}>C ×2</span>}</span>
                      <span className="mono">{fmt1(pts)}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </aside>
      </div>

      <section className="card" id="market">
        <div className="card__head" style={{ flexWrap: 'wrap' }}>
          <h2 className="h2">Рынок игроков{target !== null && <span className="accent" style={{ fontSize: '0.6em' }}> · выбираем {target === 'bench' ? 'запасного' : 'в старт'}</span>}</h2>
          <input className="input" style={{ maxWidth: 260, height: 40 }} placeholder="Поиск по нику" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <div className="row wrap" style={{ gap: 10, marginBottom: 14 }}>
          <Seg value={pos} onChange={setPos} items={[{ id: 'all', label: 'Все' }, ...(['PG', 'SG', 'SF', 'PF', 'C'] as Position[]).map((x) => ({ id: x, label: x }))]} />
          <Seg value={sort} onChange={setSort} items={[{ id: 'price', label: 'Цена' }, { id: 'fp', label: 'Очки' }, { id: 'avg', label: 'За игру' }]} />
        </div>
        <div className="row wrap" style={{ gap: 6, marginBottom: 10 }}>
          <button className={`chip ${teamF === 'all' ? 'chip--accent' : ''}`} onClick={() => setTeamF('all')}>Все команды</button>
          {w.teams.map((t) => (
            <button key={t.id} className={`chip ${teamF === t.id ? 'chip--accent' : ''}`} onClick={() => setTeamF(t.id)} style={{ paddingLeft: 4 }}>
              <TeamBadge team={t} size={18} />{t.short}
            </button>
          ))}
        </div>
        <div className="mrow label" style={{ paddingBottom: 6 }}><span>Игрок</span><span className="hide-sm">Очки</span><span>Цена</span><span /></div>
        {market.map(({ p, fp, avg }) => {
          const inTeam = all.includes(p.id);
          const why = blockReason(p);
          return (
            <div key={p.id} className="mrow">
              <Link to={`/players/${p.id}`} className="row" style={{ gap: 10, minWidth: 0 }}>
                <PlayerAvatar player={p} team={w.team(p.teamId)} size={38} />
                <span style={{ minWidth: 0 }}>
                  <b style={{ display: 'block' }}>{p.nickname}</b>
                  <span className="dim" style={{ fontSize: 12.5 }}>{w.team(p.teamId)?.short} · {p.position} · {p.role === 'pro' ? 'профи' : 'медиа'} · {fmt1(avg)} за игру</span>
                </span>
              </Link>
              <span className="mono hide-sm">{fmt1(fp)}</span>
              <span className="mono" style={{ fontWeight: 700 }}>{fmt1(p.fantasyPrice)}</span>
              {inTeam
                ? <button className="btn btn--ghost btn--sm" disabled={!editable} onClick={() => remove(p.id)}>Убрать</button>
                : <button className="btn btn--sm btn--light" disabled={!!state.user && (!editable || !!why)} title={why ?? undefined} onClick={() => add(p)}>
                    <I.plus width={14} />{why && state.user ? why.replace('Не хватает бюджета', 'Бюджет') : 'Взять'}
                  </button>}
            </div>
          );
        })}
      </section>

      <section className="card">
        <div className="card__head"><h2 className="h3">Как считаются очки</h2></div>
        <div className="grid g4" style={{ gap: 10 }}>
          {[['Очко', '1'], ['Подбор', '1.2'], ['Передача', '1.5'], ['Перехват', '3'], ['Блок-шот', '3'], ['Потеря', '−1'], ['Дабл-дабл', '+3'], ['Победа / MVP', '+2 / +5']].map(([k, v2]) => (
            <div key={k} className="card card--raised" style={{ padding: 12 }}><div className="label">{k}</div><div className="num" style={{ fontSize: 26 }}>{v2}</div></div>
          ))}
        </div>
        <p className="mute" style={{ fontSize: 13.5, marginTop: 14 }}>Состав замораживается к первому матчу тура. Между турами {FANTASY.freeTransfers} бесплатные замены, каждая следующая −{FANTASY.extraTransferCost} очка. Запасной заменяет игрока старта, который не вышел на площадку.</p>
      </section>
    </>
  );
}
