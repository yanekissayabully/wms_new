import { useEffect, useMemo, useState, type DragEvent } from 'react';
import { Link } from 'react-router';
import { useHub, useWorld } from '../api/hub';
import { maxPickemReward, scorePickem } from '../api/scoring';
import type { ID, PickemStage, Team } from '../api/types';
import { I } from '../ui/icons';
import {
  Countdown, PlayerAvatar, Seg, SignInCard, TeamBadge, fmtDayTime, fmtInt, toast, useAction, useNow,
} from '../ui/kit';
import { downloadStoryCard } from '../ui/shareCard';

type Picks = Record<string, ID[]>;

function stageStatus(s: PickemStage, now: number) {
  if (s.settled) return { key: 'settled', label: 'Подсчитан', chip: 'chip--good' } as const;
  if (now < Date.parse(s.opensAt)) return { key: 'soon', label: `Откроется ${fmtDayTime(s.opensAt)}`, chip: '' } as const;
  if (now < Date.parse(s.locksAt)) return { key: 'open', label: 'Приём открыт', chip: 'chip--accent' } as const;
  return { key: 'locked', label: 'Заморожен', chip: '' } as const;
}

/* ---------------- Pick'Em Coin Emblem (Bronze -> Silver -> Gold -> Diamond) ---------------- */
const TIERS = [
  { min: 6, name: 'Бриллиант', c1: '#e0f7ff', c2: '#5cc8ff', stroke: '#9ce2ff' },
  { min: 4, name: 'Золото', c1: '#ffe28a', c2: '#d4941e', stroke: '#ffd166' },
  { min: 2, name: 'Серебро', c1: '#eceef2', c2: '#7e8694', stroke: '#cfd5df' },
  { min: 0, name: 'Бронза', c1: '#e6a57e', c2: '#8a4a24', stroke: '#cd7f32' },
] as const;

function PickemCoin({ done, total }: { done: number; total: number }) {
  const tier = TIERS.find((t) => done >= t.min) ?? TIERS[TIERS.length - 1];
  return (
    <svg width="56" height="56" viewBox="0 0 64 64" aria-label={`Медаль: ${tier.name}`} style={{ flex: 'none' }}>
      <defs>
        <linearGradient id={`pk-coin-${tier.name}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={tier.c1} />
          <stop offset="100%" stopColor={tier.c2} />
        </linearGradient>
      </defs>
      <polygon points="32,3 58,17.5 58,46.5 32,61 6,46.5 6,17.5" fill={`url(#pk-coin-${tier.name})`} stroke={tier.stroke} strokeWidth="2" />
      <polygon points="32,10 51,21 51,43 32,54 13,43 13,21" fill="#09090c" fillOpacity="0.72" stroke={tier.stroke} strokeWidth="1.2" />
      <text x="32" y="34" textAnchor="middle" fill={tier.c1} fontFamily="var(--display)" fontWeight="900" fontSize="18" letterSpacing="1">WMS</text>
      <text x="32" y="46" textAnchor="middle" fill={tier.stroke} fontFamily="var(--mono)" fontWeight="700" fontSize="8.5">{done}/{total}</text>
    </svg>
  );
}

/* ---------------- Draft state hook ---------------- */
function useDraft(stage: PickemStage) {
  const { state } = useHub();
  const saved = state.picks[stage.id]?.picks ?? {};
  const [draft, setDraft] = useState<Picks>(saved);
  useEffect(() => setDraft(state.picks[stage.id]?.picks ?? {}), [stage.id, state.picks]);
  const dirty = JSON.stringify(draft) !== JSON.stringify(saved);
  return { draft, setDraft, dirty, savedAt: state.picks[stage.id]?.updatedAt };
}

/* ---------------- Dashed Target Slot ---------------- */
function PickSlot({
  team, placeholder, active, disabled, result, champ, onClick, onDropTeam,
}: {
  team?: Team; placeholder: string; active?: boolean; disabled?: boolean;
  result?: 'hit' | 'miss'; champ?: boolean; onClick: () => void; onDropTeam?: (tid: ID) => void;
}) {
  const [over, setOver] = useState(false);
  const cls = [
    'pk-slot',
    team ? 'pk-slot--filled' : '',
    active || over ? 'pk-slot--active' : '',
    champ ? 'pk-slot--champ' : '',
    result === 'hit' ? 'pk-slot--hit' : result === 'miss' ? 'pk-slot--miss' : '',
  ].filter(Boolean).join(' ');

  const onDragOver = (e: DragEvent) => {
    if (disabled || !onDropTeam) return;
    e.preventDefault();
    setOver(true);
  };
  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setOver(false);
    if (disabled || !onDropTeam) return;
    const tid = e.dataTransfer.getData('text/plain');
    if (tid) onDropTeam(tid);
  };

  return (
    <button
      type="button"
      className={cls}
      disabled={disabled && !team}
      onClick={onClick}
      onDragOver={onDragOver}
      onDragLeave={() => setOver(false)}
      onDrop={onDrop}
    >
      {team ? (
        <>
          <TeamBadge team={team} size={champ ? 34 : 28} />
          <span className="pk-node__name">{team.name}</span>
          {result === 'hit' ? (
            <I.check width={15} style={{ color: 'var(--good)', flex: 'none' }} />
          ) : result === 'miss' ? (
            <I.x width={15} style={{ color: 'var(--bad)', flex: 'none' }} />
          ) : !disabled ? (
            <I.x width={14} className="pk-slot__x" />
          ) : null}
        </>
      ) : (
        <span className="pk-slot__ph">{placeholder}</span>
      )}
    </button>
  );
}

/* ---------------- Board Bottom Save Bar ---------------- */
function BoardFooter({
  filled, total, dirty, busy, savedAt, editable, signedIn, onSave, onClear,
}: {
  filled: number; total: number; dirty: boolean; busy: boolean; savedAt?: string;
  editable: boolean; signedIn: boolean; onSave: () => void; onClear: () => void;
}) {
  return (
    <div className="pk-foot">
      <div style={{ flex: '1 1 220px', display: 'grid', gap: 6 }}>
        <div className="row row--between" style={{ fontSize: 12.5 }}>
          <span>
            Заполнено <b className="mono">{filled}/{total}</b>
            {dirty && <span className="accent"> · не сохранено</span>}
            {!dirty && savedAt && <span className="dim"> · {fmtDayTime(savedAt)}</span>}
          </span>
          {editable && signedIn && filled > 0 && (
            <button type="button" className="whead__more" onClick={onClear}>Сбросить</button>
          )}
        </div>
        <div className="bar"><i style={{ width: `${(filled / Math.max(1, total)) * 100}%` }} /></div>
      </div>

      {!signedIn ? (
        <span className="label">Войдите, чтобы сохранить прогноз</span>
      ) : !editable ? (
        <span className="chip"><I.lock width={12} /> Приём закрыт</span>
      ) : dirty ? (
        <button type="button" className="btn btn--primary" disabled={busy} onClick={onSave}>
          {busy ? 'Сохраняем…' : 'Сохранить прогноз'}
        </button>
      ) : savedAt ? (
        <span className="pk-saved"><I.check width={14} /> Прогноз сохранён</span>
      ) : (
        <button type="button" className="btn btn--primary" disabled={filled === 0 || busy} onClick={onSave}>
          Сохранить прогноз
        </button>
      )}
    </div>
  );
}

/* ---------------- Stage 1: Group Stage (CS2 Pool + Dashed Target Slots) ---------------- */
function GroupStageBoard({ stage, editable }: { stage: PickemStage; editable: boolean }) {
  const w = useWorld();
  const { state, api } = useHub();
  const { draft, setDraft, dirty, savedAt } = useDraft(stage);
  const { busy, run } = useAction();
  const [focus, setFocus] = useState<{ qid: string; idx: number } | null>(null);

  const score = stage.results ? scorePickem(stage, { stageId: stage.id, picks: draft, updatedAt: '' }) : null;

  const placeTeam = (g: string, qid: string, slotIdx: number, teamId: ID) => {
    if (!state.user) { toast.info('Войдите, чтобы сделать прогноз'); return; }
    if (!editable) return;
    setDraft((d) => {
      const out: Picks = { ...d };
      const winKey = `${g}.winner`;
      const advKey = `${g}.advance`;
      const lastKey = `${g}.last`;
      const kind = qid.split('.')[1];

      if (kind === 'winner') {
        out[winKey] = [teamId];
        // Winner always advances and cannot be last
        const adv = (out[advKey] ?? []).filter((x) => x !== teamId);
        out[advKey] = [teamId, ...adv].slice(0, 2);
        out[lastKey] = (out[lastKey] ?? []).filter((x) => x !== teamId);
      } else if (kind === 'advance') {
        const cur = [...(out[advKey] ?? [])];
        const existingIdx = cur.indexOf(teamId);
        if (existingIdx >= 0) cur.splice(existingIdx, 1);
        cur[slotIdx] = teamId;
        out[advKey] = cur.filter(Boolean).slice(0, 2);
        // If previous winner was removed from advance, clear winner
        const winId = out[winKey]?.[0];
        if (winId && !out[advKey].includes(winId)) out[winKey] = [];
        out[lastKey] = (out[lastKey] ?? []).filter((x) => x !== teamId);
      } else if (kind === 'last') {
        out[lastKey] = [teamId];
        out[winKey] = (out[winKey] ?? []).filter((x) => x !== teamId);
        out[advKey] = (out[advKey] ?? []).filter((x) => x !== teamId);
      }
      return out;
    });
  };

  const clearSlot = (g: string, qid: string, slotIdx: number) => {
    if (!editable || !state.user) return;
    setDraft((d) => {
      const out: Picks = { ...d };
      const cur = [...(out[qid] ?? [])];
      const removed = cur[slotIdx];
      cur.splice(slotIdx, 1);
      out[qid] = cur;
      if (qid === `${g}.advance` && removed && out[`${g}.winner`]?.[0] === removed) {
        out[`${g}.winner`] = [];
      }
      return out;
    });
  };

  const onTeamClick = (g: string, teamId: ID) => {
    if (!state.user) { toast.info('Войдите, чтобы сделать прогноз'); return; }
    if (!editable) return;
    // If user clicked a specific target slot in this group, place there
    if (focus && focus.qid.startsWith(`${g}.`)) {
      placeTeam(g, focus.qid, focus.idx, teamId);
      setFocus(null);
      return;
    }
    // Otherwise auto-fill next empty slot: winner -> advance[0..1] -> last
    const win = draft[`${g}.winner`] ?? [];
    const adv = draft[`${g}.advance`] ?? [];
    const last = draft[`${g}.last`] ?? [];
    if (!win.length) placeTeam(g, `${g}.winner`, 0, teamId);
    else if (adv.length < 2 && !adv.includes(teamId)) placeTeam(g, `${g}.advance`, adv.length, teamId);
    else if (!last.length && !adv.includes(teamId)) placeTeam(g, `${g}.last`, 0, teamId);
    else toast.info('Нажмите на нужный слот ниже, чтобы заменить команду');
  };

  const mark = (qid: string, tid?: ID) => {
    if (!tid || !stage.results?.[qid]) return undefined;
    return stage.results[qid].includes(tid) ? 'hit' : 'miss';
  };

  const filled = stage.questions.reduce((a, q) => a + Math.min(q.picks, draft[q.id]?.length ?? 0), 0);
  const total = stage.questions.reduce((a, q) => a + q.picks, 0);

  return (
    <>
      <div className="pk-body">
        {w.event.format.groups.map((g) => {
          const teams = w.teams.filter((t) => t.group === g);
          const winId = draft[`${g}.winner`]?.[0];
          const adv = draft[`${g}.advance`] ?? [];
          const lastId = draft[`${g}.last`]?.[0];
          const gPts = score ? stage.questions.filter((q) => q.group === g).reduce((a, q) => a + (score.perQuestion[q.id]?.points ?? 0), 0) : null;

          const roleOf = (tid: ID) =>
            winId === tid ? '1-е' : adv.includes(tid) ? 'Плей-офф' : lastId === tid ? '4-е' : '';

          return (
            <div key={g} className="pk-group">
              <div className="row row--between wrap" style={{ gap: 8 }}>
                <div className="row" style={{ gap: 10 }}>
                  <span className="whead__t" style={{ fontSize: 17 }}>Группа {g}</span>
                  <span className="dim" style={{ fontSize: 12 }}>Кликните или перетащите команду в слот</span>
                </div>
                {gPts !== null && <span className="chip chip--good">+{fmtInt(gPts)} WMC</span>}
              </div>

              {/* Team pool */}
              <div className="pk-pool">
                {teams.map((t) => {
                  const tag = roleOf(t.id);
                  return (
                    <button
                      key={t.id}
                      type="button"
                      draggable={editable && !!state.user}
                      onDragStart={(e) => e.dataTransfer.setData('text/plain', t.id)}
                      onClick={() => onTeamClick(g, t.id)}
                      disabled={!editable && !!state.user}
                      className={`pk-node ${tag ? 'pk-node--picked' : ''}`}
                    >
                      <TeamBadge team={t} size={26} />
                      <span className="pk-node__name">{t.name}</span>
                      {tag && <span className="pk-node__tag">{tag}</span>}
                    </button>
                  );
                })}
              </div>

              {/* Dashed Pick'Em target slots */}
              <div className="pk-tree-scroll">
                <div className="pk-slots-grid">
                <div style={{ display: 'grid', gap: 6 }}>
                  <div className="row row--between">
                    <span className="label">1-е место</span>
                    <span className="mono dim" style={{ fontSize: 10.5 }}>+150 WMC</span>
                  </div>
                  <PickSlot
                    team={w.team(winId)}
                    placeholder="Победитель группы"
                    active={focus?.qid === `${g}.winner`}
                    disabled={!editable || !state.user}
                    result={mark(`${g}.winner`, winId)}
                    onClick={() => winId ? clearSlot(g, `${g}.winner`, 0) : setFocus({ qid: `${g}.winner`, idx: 0 })}
                    onDropTeam={(tid) => placeTeam(g, `${g}.winner`, 0, tid)}
                  />
                </div>

                <div style={{ display: 'grid', gap: 6 }}>
                  <div className="row row--between">
                    <span className="label">Выход в плей-офф (2)</span>
                    <span className="mono dim" style={{ fontSize: 10.5 }}>+75 × 2</span>
                  </div>
                  <div style={{ display: 'grid', gap: 6 }}>
                    {[0, 1].map((idx) => (
                      <PickSlot
                        key={idx}
                        team={w.team(adv[idx])}
                        placeholder={`Слот плей-офф ${idx + 1}`}
                        active={focus?.qid === `${g}.advance` && focus.idx === idx}
                        disabled={!editable || !state.user}
                        result={mark(`${g}.advance`, adv[idx])}
                        onClick={() => adv[idx] ? clearSlot(g, `${g}.advance`, idx) : setFocus({ qid: `${g}.advance`, idx })}
                        onDropTeam={(tid) => placeTeam(g, `${g}.advance`, idx, tid)}
                      />
                    ))}
                  </div>
                </div>

                <div style={{ display: 'grid', gap: 6 }}>
                  <div className="row row--between">
                    <span className="label">Последнее место</span>
                    <span className="mono dim" style={{ fontSize: 10.5 }}>+75 WMC</span>
                  </div>
                  <PickSlot
                    team={w.team(lastId)}
                    placeholder="4-е место в группе"
                    active={focus?.qid === `${g}.last`}
                    disabled={!editable || !state.user}
                    result={mark(`${g}.last`, lastId)}
                    onClick={() => lastId ? clearSlot(g, `${g}.last`, 0) : setFocus({ qid: `${g}.last`, idx: 0 })}
                    onDropTeam={(tid) => placeTeam(g, `${g}.last`, 0, tid)}
                  />
                </div>
              </div>
              </div>
            </div>
          );
        })}
      </div>

      <BoardFooter
        filled={filled}
        total={total}
        dirty={dirty}
        busy={busy}
        savedAt={savedAt}
        editable={editable}
        signedIn={!!state.user}
        onSave={() => run(() => api!.savePicks(stage.id, draft), 'Прогноз сохранён')}
        onClear={() => setDraft({})}
      />
    </>
  );
}

/* ---------------- Stage 2: CS2 Playoff Bracket Tree ---------------- */
function PlayoffBracketBoard({ stage, editable }: { stage: PickemStage; editable: boolean }) {
  const w = useWorld();
  const { state, api } = useHub();
  const { draft, setDraft, dirty, savedAt } = useDraft(stage);
  const { busy, run } = useAction();

  const sf = ['sf1', 'sf2'].map((id) => w.matches.find((m) => m.id === id)!);
  const ready = sf.every((m) => m.homeId && m.awayId);
  const res = stage.results;

  const pickVal = (qid: string, val: ID) => {
    if (!state.user) { toast.info('Войдите, чтобы сделать прогноз'); return; }
    if (!editable) return;
    setDraft((d) => {
      const out: Picks = { ...d, [qid]: d[qid]?.[0] === val ? [] : [val] };
      const winners = [out.semi1?.[0], out.semi2?.[0]].filter(Boolean);
      if (out.champion?.[0] && !winners.includes(out.champion[0])) out.champion = [];
      if (out.finalMvp?.[0]) {
        const p = w.player(out.finalMvp[0]);
        if (!p || !winners.includes(p.teamId)) out.finalMvp = [];
      }
      return out;
    });
  };

  const clearKey = (qid: string) => {
    if (!editable || !state.user) return;
    setDraft((d) => {
      const out: Picks = { ...d, [qid]: [] };
      const winners = [out.semi1?.[0], out.semi2?.[0]].filter(Boolean);
      if (out.champion?.[0] && !winners.includes(out.champion[0])) out.champion = [];
      if (out.finalMvp?.[0]) {
        const p = w.player(out.finalMvp[0]);
        if (!p || !winners.includes(p.teamId)) out.finalMvp = [];
      }
      return out;
    });
  };

  const mark = (qid: string, val?: ID) =>
    val && res?.[qid] && draft[qid]?.includes(val) ? (res[qid].includes(val) ? 'hit' : 'miss') : undefined;

  const semi1Team = w.team(draft.semi1?.[0]);
  const semi2Team = w.team(draft.semi2?.[0]);
  const champTeam = w.team(draft.champion?.[0]);
  const finalists = [draft.semi1?.[0], draft.semi2?.[0]].filter(Boolean) as ID[];
  const mvpPool = w.players.filter((p) => finalists.includes(p.teamId)).sort((a, b) => b.fantasyPrice - a.fantasyPrice);

  const filled = ['semi1', 'semi2', 'champion', 'finalMvp'].filter((q) => draft[q]?.length).length;
  const sc = res ? scorePickem(stage, { stageId: stage.id, picks: draft, updatedAt: '' }) : null;
  const seedHint = [['1-е гр. A', '2-е гр. B'], ['1-е гр. B', '2-е гр. A']];

  return (
    <>
      <div className="pk-body">
        {!ready && (
          <div className="chip" style={{ justifySelf: 'start' }}>
            Пары полуфиналов определятся сразу после группового этапа
          </div>
        )}

        {/* Left-to-right CS2 Bracket Tree (same visual structure on desktop & mobile) */}
        <div className="pk-tree-scroll">
          <div className="pk-tree" style={{ minHeight: 'auto', marginBottom: 8 }}>
            <div className="row row--between"><span className="label">Полуфиналы</span><span className="mono dim" style={{ fontSize: 10 }}>+100</span></div>
            <span />
            <div className="row row--between"><span className="label">Финал</span><span className="mono dim" style={{ fontSize: 10 }}>2 слота</span></div>
            <span />
            <div className="row row--between"><span className="label accent">Чемпион</span><span className="mono accent" style={{ fontSize: 10 }}>+300 WMC</span></div>
          </div>

          <div className="pk-tree">
            {/* Col 1: Semifinals */}
            <div className="pk-col">
            {sf.map((m, i) => {
              const qid = `semi${i + 1}`;
              return (
                <div key={m.id} className="pk-pair">
                  {[m.homeId, m.awayId].map((tid, k) => {
                    const t = w.team(tid);
                    const picked = !!tid && draft[qid]?.[0] === tid;
                    const r = mark(qid, tid ?? undefined);
                    return (
                      <button
                        key={k}
                        type="button"
                        draggable={!!tid && editable && !!state.user}
                        onDragStart={(e) => tid && e.dataTransfer.setData('text/plain', tid)}
                        disabled={!tid || (!editable && !!state.user)}
                        onClick={() => tid && pickVal(qid, tid)}
                        className={`pk-node ${picked ? 'pk-node--picked' : ''} ${r === 'hit' ? 'pk-node--hit' : r === 'miss' ? 'pk-node--miss' : ''}`}
                      >
                        <TeamBadge team={t} size={26} />
                        <span className="pk-node__name">{t?.name ?? seedHint[i][k]}</span>
                        {picked && <I.check width={14} style={{ color: r === 'hit' ? 'var(--good)' : r === 'miss' ? 'var(--bad)' : 'var(--accent)', flex: 'none' }} />}
                      </button>
                    );
                  })}
                </div>
              );
            })}
          </div>

          {/* Connector 1: Semis -> Finalists */}
          <svg className="pk-conn" viewBox="0 0 44 290" preserveAspectRatio="none" aria-hidden="true">
            <path d="M0 44 H22 V102 H0 M22 73 H44" fill="none" stroke="currentColor" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
            <path d="M0 188 H22 V246 H0 M22 217 H44" fill="none" stroke="currentColor" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
          </svg>

          {/* Col 2: Finalists (Dashed CS2 Slots) */}
          <div className="pk-col">
            <PickSlot
              team={semi1Team}
              placeholder="Победитель ПФ 1"
              disabled={!editable || !state.user}
              result={mark('semi1', semi1Team?.id)}
              onClick={() => semi1Team && pickVal('champion', semi1Team.id)}
              onDropTeam={(tid) => {
                if (sf[0].homeId === tid || sf[0].awayId === tid) pickVal('semi1', tid);
              }}
            />
            <PickSlot
              team={semi2Team}
              placeholder="Победитель ПФ 2"
              disabled={!editable || !state.user}
              result={mark('semi2', semi2Team?.id)}
              onClick={() => semi2Team && pickVal('champion', semi2Team.id)}
              onDropTeam={(tid) => {
                if (sf[1].homeId === tid || sf[1].awayId === tid) pickVal('semi2', tid);
              }}
            />
          </div>

          {/* Connector 2: Finalists -> Champion */}
          <svg className="pk-conn" viewBox="0 0 44 290" preserveAspectRatio="none" aria-hidden="true">
            <path d="M0 73 H22 V217 H0 M22 145 H44" fill="none" stroke="currentColor" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
          </svg>

          {/* Col 3: Champion (Dashed Accent Slot) */}
          <div className="pk-col" style={{ alignContent: 'center' }}>
            <PickSlot
              team={champTeam}
              placeholder="Чемпион сезона"
              champ
              disabled={!editable || !state.user}
              result={mark('champion', champTeam?.id)}
              onClick={() => champTeam && clearKey('champion')}
              onDropTeam={(tid) => {
                if (finalists.includes(tid)) pickVal('champion', tid);
              }}
            />
          </div>
          </div>
        </div>

        {/* MVP of the Final */}
        <div className="pk-group">
          <div className="row row--between wrap" style={{ gap: 8 }}>
            <span className="whead__t" style={{ fontSize: 16 }}>MVP финала</span>
            <span className="mono dim" style={{ fontSize: 11 }}>+200 WMC</span>
          </div>
          {finalists.length < 2 ? (
            <p className="mute" style={{ fontSize: 13 }}>Выберите обоих финалистов в сетке выше — здесь появятся игроки для выбора MVP.</p>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(165px, 1fr))', gap: 8 }}>
              {mvpPool.map((p) => {
                const on = draft.finalMvp?.[0] === p.id;
                const r = mark('finalMvp', p.id);
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => pickVal('finalMvp', p.id)}
                    disabled={!editable && !!state.user && !on}
                    className={`pk-node ${on ? 'pk-node--picked' : ''} ${r === 'hit' ? 'pk-node--hit' : r === 'miss' ? 'pk-node--miss' : ''}`}
                    style={{ height: 50 }}
                  >
                    <PlayerAvatar player={p} team={w.team(p.teamId)} size={32} />
                    <span style={{ minWidth: 0, flex: 1 }}>
                      <b style={{ display: 'block', fontSize: 13, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.nickname}</b>
                      <span className="dim" style={{ fontSize: 11 }}>{w.team(p.teamId)?.short} · {p.position}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {sc && (
          <div className="chip chip--good" style={{ justifySelf: 'start' }}>
            Итог плей-офф: +{fmtInt(sc.total)} WMC{sc.perfect ? ' · идеальная сетка!' : ''}
          </div>
        )}
      </div>

      <BoardFooter
        filled={filled}
        total={4}
        dirty={dirty}
        busy={busy}
        savedAt={savedAt}
        editable={editable}
        signedIn={!!state.user}
        onSave={() => run(() => api!.savePicks(stage.id, draft), 'Сетка сохранена')}
        onClear={() => setDraft({})}
      />
    </>
  );
}

/* ---------------- Main Pick'Em Page ---------------- */
export default function Pickem() {
  const { state } = useHub();
  const w = useWorld();
  const now = useNow(15000);

  const defaultStage = useMemo(() => {
    const open = w.pickem.find((s) => now >= Date.parse(s.opensAt) && now < Date.parse(s.locksAt));
    return (open ?? [...w.pickem].reverse().find((s) => now >= Date.parse(s.opensAt)) ?? w.pickem[0]).id;
  }, [w.pickem]); // eslint-disable-line react-hooks/exhaustive-deps

  const [tab, setTab] = useState<ID>(defaultStage);
  useEffect(() => setTab(defaultStage), [defaultStage]);

  const stage = w.pickem.find((s) => s.id === tab)!;
  const st = stageStatus(stage, now);
  const unlocked = !!state.demo?.unlocked;
  const editable = st.key === 'open' || unlocked;

  const totalReward = w.pickem.reduce((a, s) => a + maxPickemReward(s), 0);
  const myTotal = w.pickem.reduce((a, s) => a + (s.results ? scorePickem(s, state.picks[s.id]).total : 0), 0);
  const topFans = [...w.fans].sort((a, b) => b.pickem - a.pickem).slice(0, 4);

  // Challenges checklist (exact CS2 Pick'Em Challenge logic)
  const gStage = w.pickem.find((s) => s.kind === 'group');
  const pStage = w.pickem.find((s) => s.kind === 'bracket');
  const gEntry = gStage ? state.picks[gStage.id] : undefined;
  const pEntry = pStage ? state.picks[pStage.id] : undefined;
  const gScore = gStage?.results ? scorePickem(gStage, gEntry) : null;
  const pScore = pStage?.results ? scorePickem(pStage, pEntry) : null;

  const gFilledAll = !!gStage && gStage.questions.every((q) => (gEntry?.picks[q.id]?.length ?? 0) >= q.picks);
  const pFilledAll = !!pStage && pStage.questions.every((q) => (pEntry?.picks[q.id]?.length ?? 0) >= q.picks);
  const gHits = gScore ? Object.values(gScore.perQuestion).reduce((a, x) => a + x.hits, 0) : 0;

  const challenges = [
    { id: 'c1', text: 'Войти в хаб и активировать Пикем', done: !!state.user },
    { id: 'c2', text: 'Заполнить все прогнозы группового этапа', done: gFilledAll },
    { id: 'c3', text: 'Угадать минимум 4 исхода в группах', done: gHits >= 4 },
    { id: 'c4', text: 'Идеальный групповой этап (+100 WMC)', done: !!gScore?.perfect },
    { id: 'c5', text: 'Заполнить всю сетку плей-офф', done: pFilledAll },
    { id: 'c6', text: 'Угадать обоих финалистов плей-офф', done: (pScore?.perQuestion.semi1?.hits ?? 0) > 0 && (pScore?.perQuestion.semi2?.hits ?? 0) > 0 },
    { id: 'c7', text: 'Угадать чемпиона сезона (+300 WMC)', done: (pScore?.perQuestion.champion?.hits ?? 0) > 0 },
  ];
  const doneCount = challenges.filter((c) => c.done).length;
  const tier = TIERS.find((t) => doneCount >= t.min) ?? TIERS[TIERS.length - 1];

  return (
    <>
      {!state.user && (
        <SignInCard
          title="Активируйте Pick'Em Challenge"
          text={`Войдите через Google, делайте прогнозы на группы и сетку плей-офф и заберите до +${fmtInt(totalReward)} WMC.`}
        />
      )}

      <div className="pk-shell">
        {/* ================= LEFT: Coin + CS2 Challenges List ================= */}
        <aside className="pk-side">
          <div className="pk-coinhead">
            <PickemCoin done={doneCount} total={challenges.length} />
            <div style={{ display: 'grid', gap: 3 }}>
              <span className="label">Медаль · {tier.name}</span>
              <span className="h3" style={{ fontSize: 20 }}>{doneCount} / {challenges.length} заданий</span>
              <span className="mono" style={{ fontSize: 12, color: 'var(--coin)' }}>
                {fmtInt(myTotal)} <span className="dim">/ {fmtInt(totalReward)} WMC</span>
              </span>
            </div>
          </div>

          <div className="pk-tasks">
            {challenges.map((c) => (
              <div key={c.id} className={`pk-task ${c.done ? 'pk-task--done' : ''}`}>
                <span className="pk-task__ico">
                  {c.done ? <I.check width={13} strokeWidth={2.5} /> : <I.trophy width={12} />}
                </span>
                <span>{c.text}</span>
              </div>
            ))}
          </div>
          {state.user && (
            <div style={{ padding: 12, borderTop: '1px solid var(--line)' }}>
              <button
                type="button"
                className="btn btn--ghost btn--sm btn--block"
                onClick={() => {
                  const champ = w.team(pEntry?.picks.champion?.[0])?.name ?? 'Ещё не выбран';
                  const mvp = w.player(pEntry?.picks.finalMvp?.[0])?.nickname ?? 'Ещё не выбран';
                  downloadStoryCard({
                    kicker: `WMS Pick'Em · Медаль: ${tier.name}`,
                    title: 'Мой прогноз сезона',
                    subtitle: `Выполнено ${doneCount}/${challenges.length} заданий · ${fmtInt(myTotal)} WMC`,
                    nickname: state.user?.nickname ?? 'fan',
                    rows: [
                      { left: 'Чемпион сезона', right: champ, accent: true },
                      { left: 'MVP финала', right: mvp },
                      { left: 'Медаль Pick’Em', right: tier.name.toUpperCase() },
                      { left: 'Заработано WMC', right: `${fmtInt(myTotal)} / ${fmtInt(totalReward)}`, accent: true },
                    ],
                    footerNote: 'Сделай свой прогноз в WMS Hub',
                    filename: 'wms-pickem-story.png',
                  });
                }}
              >
                <I.camera width={14} /> Карточка для Stories
              </button>
            </div>
          )}
        </aside>

        {/* ================= RIGHT: Interactive Pick'Em Board ================= */}
        <section className="pk-board">
          <div className="pk-top">
            <div style={{ display: 'grid', gap: 10 }}>
              <div className="row wrap" style={{ gap: 10 }}>
                <Seg value={tab} onChange={setTab} items={w.pickem.map((s) => ({ id: s.id, label: s.title }))} />
                <span className={`chip ${st.chip}`}>
                  {st.key === 'locked' && <I.lock width={11} />}
                  {st.label}
                </span>
                {unlocked && st.key !== 'open' && <span className="chip chip--accent">Демо: открыто</span>}
              </div>
              {editable && (
                <div className="row" style={{ gap: 8, fontSize: 12.5 }}>
                  <I.clock width={14} className="accent" />
                  <span className="mute">До закрытия прогнозов:</span>
                  <Countdown to={stage.locksAt} compact />
                </div>
              )}
            </div>

            {/* Top-right compact leaderboard (like CS2 Active Pass Leaderboards) */}
            <div className="pk-mini-lb">
              <div className="pk-mini-lb__h">
                <span>Топ прогнозистов</span>
                <Link to="/leaderboard" style={{ color: 'var(--text)' }}>Все →</Link>
              </div>
              {topFans.map((f, i) => (
                <Link key={f.uid} to={`/u/${encodeURIComponent(f.nickname)}`} className="pk-mini-lb__r">
                  <span className="row" style={{ gap: 7, minWidth: 0 }}>
                    <span className={`rk ${i === 0 ? 'rk--1' : ''}`} style={{ width: 14 }}>0{i + 1}</span>
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{f.nickname}</span>
                  </span>
                  <span className="mono" style={{ fontSize: 11.5, color: 'var(--coin)' }}>{fmtInt(f.pickem)}</span>
                </Link>
              ))}
            </div>
          </div>

          {stage.kind === 'group'
            ? <GroupStageBoard stage={stage} editable={editable} />
            : <PlayoffBracketBoard stage={stage} editable={editable} />}
        </section>
      </div>
    </>
  );
}
