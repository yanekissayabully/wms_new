import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router';
import { useHub, useWorld } from '../api/hub';
import { maxPickemReward, scorePickem } from '../api/scoring';
import type { ID, PickemQuestion, PickemStage, Team } from '../api/types';
import { I } from '../ui/icons';
import {
  Countdown, PageHead, PlayerAvatar, Seg, SignInCard, TeamBadge, fmtDayTime, fmtInt, toast, useAction, useNow,
} from '../ui/kit';

type Picks = Record<string, ID[]>;

function stageStatus(s: PickemStage, now: number) {
  if (s.settled) return { key: 'settled', label: 'Подсчитан', chip: 'chip--good' } as const;
  if (now < Date.parse(s.opensAt)) return { key: 'soon', label: `Откроется ${fmtDayTime(s.opensAt)}`, chip: '' } as const;
  if (now < Date.parse(s.locksAt)) return { key: 'open', label: 'Приём прогнозов открыт', chip: 'chip--accent' } as const;
  return { key: 'locked', label: 'Прогнозы заморожены', chip: '' } as const;
}

/** Deterministic "what the community picked" share per team, for the demo crowd. */
function crowdShare(q: PickemQuestion, teamId: ID, teams: Team[]) {
  const pool = teams;
  const weight = (t: Team) => {
    const base = { vlk: 0.78, neo: 0.62, ttn: 0.55, bur: 0.42, leg: 0.74, sgn: 0.6, fnt: 0.5, rkt: 0.46 }[t.id] ?? 0.5;
    return q.kind === 'last' ? 1.2 - base : base;
  };
  const sum = pool.reduce((a, t) => a + Math.pow(weight(t), 3), 0);
  const t = pool.find((x) => x.id === teamId);
  return t ? Math.round((Math.pow(weight(t), 3) / sum) * 100 * Math.min(q.picks, 2)) : 0;
}

function TeamPick({ team, picked, disabled, result, share, onClick }: {
  team?: Team; picked: boolean; disabled?: boolean; result?: 'hit' | 'miss'; share?: number; onClick: () => void;
}) {
  const ring = result === 'hit' ? 'var(--good)' : result === 'miss' ? 'var(--bad)' : picked ? 'var(--accent)' : 'var(--line)';
  return (
    <button onClick={onClick} disabled={disabled} aria-pressed={picked} style={{
      position: 'relative', display: 'grid', gap: 8, justifyItems: 'center', padding: '14px 8px 10px', borderRadius: 12,
      background: picked ? `linear-gradient(180deg, ${team?.color ?? '#333'}2a, transparent), var(--s2)` : 'var(--s2)',
      border: `1.5px solid ${ring}`, opacity: disabled ? 0.3 : 1, transition: 'border-color .2s, transform .2s var(--ease), background .2s',
      cursor: disabled ? 'not-allowed' : 'pointer', minWidth: 0,
    }}>
      {picked && (
        <span style={{ position: 'absolute', top: 6, right: 6, width: 20, height: 20, borderRadius: '50%', display: 'grid', placeItems: 'center',
          background: result === 'miss' ? 'var(--bad)' : result === 'hit' ? 'var(--good)' : 'var(--accent)', color: '#111' }}>
          {result === 'miss' ? <I.x width={12} strokeWidth={3} /> : <I.check width={12} strokeWidth={3} />}
        </span>
      )}
      <TeamBadge team={team} size={44} />
      <span style={{ fontWeight: 600, fontSize: 13, lineHeight: 1.15, textAlign: 'center' }}>{team?.name ?? 'TBD'}</span>
      {share !== undefined && (
        <span style={{ width: '100%', display: 'grid', gap: 3 }}>
          <span className="bar" style={{ height: 3 }}><i style={{ width: `${Math.min(100, share)}%`, background: 'var(--dim)' }} /></span>
          <span className="mono dim" style={{ fontSize: 10 }}>{share}% фанатов</span>
        </span>
      )}
    </button>
  );
}

function useDraft(stage: PickemStage) {
  const { state } = useHub();
  const saved = state.picks[stage.id]?.picks ?? {};
  const [draft, setDraft] = useState<Picks>(saved);
  useEffect(() => setDraft(state.picks[stage.id]?.picks ?? {}), [stage.id, state.picks]);
  const dirty = JSON.stringify(draft) !== JSON.stringify(saved);
  return { draft, setDraft, dirty };
}

function GroupStage({ stage, editable }: { stage: PickemStage; editable: boolean }) {
  const w = useWorld();
  const { state, api } = useHub();
  const { draft, setDraft, dirty } = useDraft(stage);
  const { busy, run } = useAction();
  const score = stage.results ? scorePickem(stage, { stageId: stage.id, picks: draft, updatedAt: '' }) : null;

  const toggle = (q: PickemQuestion, teamId: ID) => {
    if (!state.user) { toast.info('Войдите, чтобы сделать прогноз'); return; }
    if (!editable) return;
    setDraft((d) => {
      const cur = d[q.id] ?? [];
      let next = cur.includes(teamId) ? cur.filter((x) => x !== teamId) : q.picks === 1 ? [teamId] : cur.length < q.picks ? [...cur, teamId] : cur;
      const out = { ...d, [q.id]: next };
      // Picking a group winner also fills an advance slot — the winner always advances.
      if (q.kind === 'winner' && next.length) {
        const adv = `${q.group}.advance`;
        const a = out[adv] ?? [];
        if (!a.includes(teamId) && a.length < 2) out[adv] = [...a, teamId];
      }
      if (q.kind === 'advance' && !next.includes((out[`${q.group}.winner`] ?? [])[0])) out[`${q.group}.winner`] = [];
      return out;
    });
  };

  const filled = stage.questions.reduce((a, q) => a + Math.min(q.picks, draft[q.id]?.length ?? 0), 0);
  const total = stage.questions.reduce((a, q) => a + q.picks, 0);

  return (
    <>
      <div className="grid g2">
        {w.event.format.groups.map((g) => {
          const teams = w.teams.filter((t) => t.group === g);
          const qs = stage.questions.filter((q) => q.group === g);
          return (
            <section key={g} className="card" style={{ display: 'grid', gap: 18 }}>
              <div className="card__head" style={{ margin: 0 }}>
                <h2 className="h2">Группа {g}</h2>
                {score && <span className="chip chip--good">+{fmtInt(qs.reduce((a, q) => a + (score.perQuestion[q.id]?.points ?? 0), 0))} WMC</span>}
              </div>
              {qs.map((q) => {
                const picks = draft[q.id] ?? [];
                const blocked = (tid: ID) => (q.kind === 'last'
                  ? [...(draft[`${g}.winner`] ?? []), ...(draft[`${g}.advance`] ?? [])].includes(tid)
                  : (draft[`${g}.last`] ?? []).includes(tid));
                return (
                  <div key={q.id} style={{ display: 'grid', gap: 10 }}>
                    <div className="row" style={{ justifyContent: 'space-between' }}>
                      <span style={{ fontWeight: 600 }}>{q.title.replace(/^Группа \w: /, '')}
                        <span className="dim" style={{ fontWeight: 400 }}> · {picks.length}/{q.picks}</span></span>
                      <span className="mono dim" style={{ fontSize: 12 }}>+{q.reward} WMC{q.picks > 1 ? ' за каждую' : ''}</span>
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0,1fr))', gap: 8 }}>
                      {teams.map((t) => {
                        const picked = picks.includes(t.id);
                        const res = stage.results?.[q.id];
                        return (
                          <TeamPick key={t.id} team={t} picked={picked}
                            disabled={!picked && (blocked(t.id) || (!editable && !!state.user))}
                            result={res && picked ? (res.includes(t.id) ? 'hit' : 'miss') : undefined}
                            share={crowdShare(q, t.id, teams)}
                            onClick={() => toggle(q, t.id)} />
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </section>
          );
        })}
      </div>
      {state.user && editable && (
        <SaveBar dirty={dirty} busy={busy} filled={filled} total={total} updatedAt={state.picks[stage.id]?.updatedAt}
          onSave={() => run(() => api!.savePicks(stage.id, draft), 'Прогноз сохранён')} />
      )}
    </>
  );
}

function SaveBar({ dirty, busy, filled, total, updatedAt, onSave }: {
  dirty: boolean; busy: boolean; filled: number; total: number; updatedAt?: string; onSave: () => void;
}) {
  return (
    <div style={{
      position: 'sticky', bottom: 'max(16px, calc(70px + env(safe-area-inset-bottom)))', zIndex: 30, display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap',
      padding: '12px 14px 12px 18px', borderRadius: 16, background: 'rgba(23,23,26,.92)', backdropFilter: 'blur(12px)', border: '1px solid var(--line2)',
      boxShadow: '0 20px 60px rgba(0,0,0,.5)',
    }}>
      <div style={{ flex: '1 1 200px', display: 'grid', gap: 6 }}>
        <span style={{ fontSize: 13.5 }}>Заполнено <b>{filled}</b> из {total}{updatedAt && !dirty ? <span className="dim"> · сохранено {fmtDayTime(updatedAt)}</span> : dirty ? <span className="accent"> · есть несохранённые изменения</span> : null}</span>
        <span className="bar"><i style={{ width: `${(filled / total) * 100}%` }} /></span>
      </div>
      <button className="btn btn--primary" disabled={!dirty || busy} onClick={onSave}>{busy ? 'Сохраняем…' : 'Сохранить прогноз'}</button>
    </div>
  );
}

function Bracket({ stage, editable }: { stage: PickemStage; editable: boolean }) {
  const w = useWorld();
  const { state, api } = useHub();
  const { draft, setDraft, dirty } = useDraft(stage);
  const { busy, run } = useAction();
  const sf = ['sf1', 'sf2'].map((id) => w.matches.find((m) => m.id === id)!);
  const final = w.matches.find((m) => m.id === 'final')!;
  const ready = sf.every((m) => m.homeId && m.awayId);
  const res = stage.results;

  const set = (qid: string, val: ID) => {
    if (!state.user) { toast.info('Войдите, чтобы сделать прогноз'); return; }
    if (!editable) return;
    setDraft((d) => {
      const out = { ...d, [qid]: d[qid]?.[0] === val ? [] : [val] };
      // Champion must come from your semi-final winners.
      const winners = [out.semi1?.[0], out.semi2?.[0]].filter(Boolean);
      if (out.champion?.[0] && !winners.includes(out.champion[0])) out.champion = [];
      if (out.finalMvp?.[0]) {
        const p = w.player(out.finalMvp[0]);
        if (!p || !winners.includes(p.teamId)) out.finalMvp = [];
      }
      return out;
    });
  };
  const mark = (qid: string, val: ID) => (res?.[qid] && draft[qid]?.includes(val) ? (res[qid].includes(val) ? 'hit' : 'miss') : undefined);

  const finalists = [draft.semi1?.[0], draft.semi2?.[0]].filter(Boolean) as ID[];
  const mvpPool = w.players.filter((p) => finalists.includes(p.teamId)).sort((a, b) => b.fantasyPrice - a.fantasyPrice);
  const seedLabel = (i: number) => ['A1 vs B2', 'B1 vs A2'][i];

  const filled = ['semi1', 'semi2', 'champion', 'finalMvp'].filter((q) => draft[q]?.length).length;
  const sc = res ? scorePickem(stage, { stageId: stage.id, picks: draft, updatedAt: '' }) : null;

  return (
    <>
      <section className="card" style={{ overflow: 'hidden' }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1.1fr) 56px minmax(0,1fr)', alignItems: 'center', gap: 0 }} className="bracket">
          <div style={{ display: 'grid', gap: 28 }}>
            {sf.map((m, i) => (
              <div key={m.id} style={{ display: 'grid', gap: 8 }}>
                <div className="row" style={{ justifyContent: 'space-between' }}>
                  <span className="label">Полуфинал {i + 1} · {seedLabel(i)}</span>
                  <span className="mono dim" style={{ fontSize: 11 }}>+100</span>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  {[m.homeId, m.awayId].map((tid, k) => (
                    <TeamPick key={k} team={w.team(tid)} picked={!!tid && draft[`semi${i + 1}`]?.[0] === tid}
                      disabled={!tid || (!editable && !!state.user)} result={tid ? mark(`semi${i + 1}`, tid) : undefined}
                      onClick={() => tid && set(`semi${i + 1}`, tid)} />
                  ))}
                </div>
              </div>
            ))}
          </div>
          <svg viewBox="0 0 56 200" preserveAspectRatio="none" style={{ width: '100%', height: '70%', color: 'var(--line2)' }} aria-hidden="true">
            <path d="M0 40 H28 V160 H0 M28 100 H56" fill="none" stroke="currentColor" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
          </svg>
          <div style={{ display: 'grid', gap: 14, padding: 16, borderRadius: 16, border: '1px solid var(--line2)', background: 'radial-gradient(120% 80% at 50% 0%, rgba(255,106,31,.16), transparent 60%), var(--s2)' }}>
            <div className="row" style={{ justifyContent: 'space-between' }}>
              <span className="label" style={{ color: 'var(--accent)' }}><I.trophy width={13} style={{ verticalAlign: -2 }} /> Чемпион · {fmtDayTime(final.startsAt)}</span>
              <span className="mono dim" style={{ fontSize: 11 }}>+300</span>
            </div>
            {finalists.length < 2 ? (
              <p className="mute" style={{ fontSize: 13.5 }}>Выберите победителей обоих полуфиналов — финалисты появятся здесь.</p>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                {finalists.map((tid) => (
                  <TeamPick key={tid} team={w.team(tid)} picked={draft.champion?.[0] === tid} disabled={!editable && !!state.user}
                    result={mark('champion', tid)} onClick={() => set('champion', tid)} />
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      <section className="card">
        <div className="card__head">
          <h2 className="h3">MVP финала</h2>
          <span className="mono dim" style={{ fontSize: 12 }}>+200 WMC</span>
        </div>
        {finalists.length < 2 ? <p className="mute">Сначала выберите финалистов.</p> : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 8 }}>
            {mvpPool.map((p) => {
              const on = draft.finalMvp?.[0] === p.id;
              const r = mark('finalMvp', p.id);
              return (
                <button key={p.id} onClick={() => set('finalMvp', p.id)} disabled={!editable && !!state.user && !on} style={{
                  display: 'flex', alignItems: 'center', gap: 10, padding: 10, borderRadius: 12, textAlign: 'left', minWidth: 0,
                  background: 'var(--s2)', border: `1.5px solid ${r === 'hit' ? 'var(--good)' : r === 'miss' ? 'var(--bad)' : on ? 'var(--accent)' : 'var(--line)'}`,
                }}>
                  <PlayerAvatar player={p} team={w.team(p.teamId)} size={36} />
                  <span style={{ minWidth: 0 }}>
                    <b style={{ display: 'block', fontSize: 14 }}>{p.nickname}</b>
                    <span className="dim" style={{ fontSize: 12 }}>{w.team(p.teamId)?.short} · {p.position}</span>
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {!ready && <p className="mute">Пары полуфиналов определятся после группового этапа.</p>}
      {sc && <div className="chip chip--good" style={{ justifySelf: 'start' }}>Итог стадии: +{fmtInt(sc.total)} WMC{sc.perfect ? ' · идеальная сетка' : ''}</div>}
      {state.user && editable && (
        <SaveBar dirty={dirty} busy={busy} filled={filled} total={4} updatedAt={state.picks[stage.id]?.updatedAt}
          onSave={() => run(() => api!.savePicks(stage.id, draft), 'Сетка сохранена')} />
      )}
    </>
  );
}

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
  const total = w.pickem.reduce((a, s) => a + maxPickemReward(s), 0);
  const myTotal = w.pickem.reduce((a, s) => a + (s.results ? scorePickem(s, state.picks[s.id]).total : 0), 0);
  const top = [...w.fans].sort((a, b) => b.pickem - a.pickem).slice(0, 5);

  return (
    <>
      <PageHead kicker={`Прогнозы · до +${fmtInt(total)} WMC`} title={<>Пикем <span className="serif" style={{ color: 'var(--accent)' }}>сезона</span></>}
        text="Угадайте, кто выйдет из групп и кто заберёт кубок. Прогноз можно менять до начала стадии, после — замораживается. За каждое попадание начисляются WMSCoin." />

      <div className="row wrap" style={{ justifyContent: 'space-between', gap: 12 }}>
        <Seg value={tab} onChange={setTab} items={w.pickem.map((s) => ({ id: s.id, label: s.title }))} />
        <div className="row wrap" style={{ gap: 10 }}>
          <span className={`chip ${st.chip}`}>{st.key === 'locked' && <I.lock width={12} />}{st.label}</span>
          {unlocked && st.key !== 'open' && <span className="chip chip--accent">Тест-режим: можно менять</span>}
          {editable && <span className="row" style={{ gap: 8 }}><span className="label">До закрытия</span><Countdown to={stage.locksAt} compact /></span>}
        </div>
      </div>

      {!state.user && st.key === 'open' && (
        <SignInCard title="Сделайте прогноз — заберите монеты" text="Вход через Google, прогноз за минуту. Максимум за стадию — указан на каждой кнопке." />
      )}

      <div className="grid g-main" style={{ alignItems: 'start' }}>
        <div className="stack" style={{ gap: 18 }}>
          {stage.kind === 'group' ? <GroupStage stage={stage} editable={editable} /> : <Bracket stage={stage} editable={editable} />}
        </div>
        <aside className="stack" style={{ gap: 18 }}>
          <div className="card" style={{ display: 'grid', gap: 10 }}>
            <span className="label">Мои монеты с пикема</span>
            <span className="tile__v" style={{ display: 'flex' }}>{fmtInt(myTotal)}<small>/ {fmtInt(total)} WMC</small></span>
            <span className="bar"><i style={{ width: `${(myTotal / total) * 100}%` }} /></span>
          </div>
          <div className="card">
            <div className="card__head"><h2 className="h3">Как начисляем</h2></div>
            <table className="table" style={{ fontSize: 13.5 }}>
              <tbody>
                {stage.questions.filter((q, i, arr) => arr.findIndex((x) => x.kind === q.kind) === i).map((q) => (
                  <tr key={q.kind}><td>{q.title.replace(/^Группа \w: /, '')}</td><td className="r mono">+{q.reward}{q.picks > 1 ? ' × ' + q.picks : ''}</td></tr>
                ))}
                <tr><td>Бонус за идеальную {stage.kind === 'group' ? 'группу' : 'сетку'}</td><td className="r mono">+{stage.perfectBonus}</td></tr>
              </tbody>
            </table>
          </div>
          <div className="card">
            <div className="card__head"><h2 className="h3">Лучшие прогнозисты</h2><Link to="/leaderboard" className="card__more">Рейтинг <I.arrow width={14} /></Link></div>
            {top.every((f) => f.pickem === 0) ? <p className="mute" style={{ fontSize: 13.5 }}>Рейтинг появится после подсчёта первой стадии.</p> : (
              <div className="stack" style={{ gap: 10 }}>
                {top.map((f, i) => (
                  <Link key={f.uid} to={`/u/${f.nickname}`} className="row" style={{ justifyContent: 'space-between' }}>
                    <span className="row" style={{ gap: 10 }}><span className="mono dim" style={{ width: 14 }}>{i + 1}</span><b style={{ fontSize: 14 }}>{f.nickname}</b></span>
                    <span className="mono">{fmtInt(f.pickem)}</span>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </aside>
      </div>
    </>
  );
}
