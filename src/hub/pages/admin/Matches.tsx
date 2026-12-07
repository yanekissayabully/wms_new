import { useState } from 'react';
import { useWorld } from '../../api/hub';
import type { ID, Match, MatchStage, MatchStatus, StatLine } from '../../api/types';
import {
  AdminList, AdminSection, DateTimeField, EditModal, FormGrid, NumberField, SelectField, TextField, useAdmin,
} from '../../ui/admin';
import { I } from '../../ui/icons';
import { TeamName, fmtDayTime, toast } from '../../ui/kit';
import { StatusChip, stageText } from '../../ui/match';

type Line = Omit<StatLine, 'matchId' | 'playerId' | 'teamId'>;
const KEYS: { k: keyof Line; label: string }[] = [
  { k: 'min', label: 'МИН' }, { k: 'pts', label: 'ОЧК' }, { k: 'reb', label: 'ПОД' }, { k: 'ast', label: 'ПЕР' },
  { k: 'stl', label: 'ПХ' }, { k: 'blk', label: 'БШ' }, { k: 'tov', label: 'ПОТ' }, { k: 'fg3', label: '3О' },
];
const ZERO: Line = { min: 0, pts: 0, reb: 0, ast: 0, stl: 0, blk: 0, tov: 0, fg3: 0 };
const STAGES: { id: MatchStage; label: string }[] = [
  { id: 'group', label: 'Группа' }, { id: 'semi', label: 'Полуфинал' }, { id: 'third', label: 'За 3-е место' }, { id: 'final', label: 'Финал' },
];
const STATUSES: { id: MatchStatus; label: string }[] = [
  { id: 'scheduled', label: 'Запланирован' }, { id: 'live', label: 'Live' }, { id: 'final', label: 'Завершён' },
];

export default function AdminMatches() {
  const w = useWorld();
  const { busy, save, remove } = useAdmin();
  const [edit, setEdit] = useState<Match | null>(null);
  const [lines, setLines] = useState<Record<ID, Line>>({});
  const isNew = !!edit && !w.matches.some((m) => m.id === edit.id);
  const set = (patch: Partial<Match>) => setEdit((e) => (e ? { ...e, ...patch } : e));

  const open = (m: Match) => {
    setEdit(structuredClone(m));
    const map: Record<ID, Line> = {};
    for (const s of w.stats.filter((x) => x.matchId === m.id)) {
      const { matchId: _a, playerId, teamId: _b, ...rest } = s;
      void _a; void _b;
      map[playerId] = rest;
    }
    setLines(map);
  };
  const create = () => open({
    id: `m-${Date.now()}`, stage: 'group', group: w.event.format.groups[0], round: 1,
    homeId: w.teams[0]?.id ?? null, awayId: w.teams[1]?.id ?? null, startsAt: new Date(Date.now() + 86400000).toISOString(), status: 'scheduled',
  });

  const teamOpts = [{ id: '', label: 'Определится' }, ...w.teams.map((t) => ({ id: t.id, label: t.name }))];
  const roster = (tid: ID | null) => w.players.filter((p) => p.teamId === tid);
  const sumPts = (tid: ID | null) => roster(tid).reduce((a, p) => a + (lines[p.id]?.pts ?? 0), 0);
  const setLine = (pid: ID, k: keyof Line, v: number) => setLines((l) => ({ ...l, [pid]: { ...(l[pid] ?? ZERO), [k]: v } }));
  const score = edit?.score ?? { home: 0, away: 0 };
  const quarters = edit?.score?.quarters ?? [[0, 0], [0, 0], [0, 0], [0, 0]];
  const setQ = (qi: number, side: 0 | 1, v: number) => {
    const q = quarters.map((x) => [...x] as [number, number]);
    q[qi][side] = v;
    set({ score: { ...score, quarters: q } });
  };

  const submit = async () => {
    if (!edit) return;
    if (edit.homeId && edit.homeId === edit.awayId) { toast.err('Команда не может играть сама с собой'); return; }
    const m: Match = {
      ...edit,
      group: edit.stage === 'group' ? edit.group : undefined,
      liveClock: edit.status === 'live' ? edit.liveClock : undefined,
      streamUrl: edit.streamUrl?.trim() || undefined,
      score: edit.status === 'scheduled' ? undefined : edit.score ?? { home: 0, away: 0 },
    };
    if (!(await save('matches', m, ''))) return;
    const players = [...roster(m.homeId), ...roster(m.awayId)];
    const filled = players.filter((p) => KEYS.some(({ k }) => (lines[p.id]?.[k] ?? 0) !== 0));
    for (const [i, p] of filled.entries()) {
      const ok = await save('stats', { matchId: m.id, playerId: p.id, teamId: p.teamId, ...ZERO, ...lines[p.id] }, i === filled.length - 1 ? 'Матч и статистика сохранены' : '');
      if (!ok) return;
    }
    if (!filled.length) toast.ok('Матч сохранён');
    setEdit(null);
  };

  const rows = [...w.matches].sort((a, b) => a.startsAt.localeCompare(b.startsAt));

  return (
    <AdminSection title={`Матчи · ${w.matches.length}`} hint="Счёт, статус, MVP и бокс-скор. Статистика сразу пересчитывает таблицы, лидеров и фэнтези-очки."
      action={<button className="btn btn--primary btn--sm" onClick={create}><I.plus width={14} />Матч</button>}>
      <AdminList rows={rows} rowKey={(m) => m.id} onEdit={open} columns={[
        { label: 'Стадия', render: (m) => <span className="label">{stageText(m)}</span> },
        { label: 'Хозяева', render: (m) => <TeamName team={w.team(m.homeId)} size={22} short /> },
        { label: 'Гости', render: (m) => <TeamName team={w.team(m.awayId)} size={22} short /> },
        { label: 'Начало', render: (m) => <span className="mono" style={{ fontSize: 12.5 }}>{fmtDayTime(m.startsAt)}</span> },
        { label: 'Статус', render: (m) => <StatusChip m={m} /> },
        { label: 'Счёт', render: (m) => (m.score ? <span className="mono">{m.score.home}:{m.score.away}</span> : <span className="dim">—</span>), align: 'r' },
      ]} />

      <EditModal wide open={!!edit} title={isNew ? 'Новый матч' : edit ? stageText(edit) : ''} busy={busy} onClose={() => setEdit(null)} onSave={submit}
        onDelete={!isNew && edit ? async () => { if (await remove('matches', edit.id, stageText(edit))) setEdit(null); } : undefined}>
        {edit && (
          <>
            <FormGrid cols={3}>
              <SelectField label="Стадия" value={edit.stage} onChange={(stage) => set({ stage })} options={STAGES} />
              {edit.stage === 'group'
                ? <SelectField label="Группа" value={edit.group ?? null} onChange={(group) => set({ group })} options={w.event.format.groups.map((g) => ({ id: g, label: g }))} />
                : <div />}
              <NumberField label="Тур (для фэнтези)" value={edit.round} min={1} onChange={(round) => set({ round })} />
              <SelectField label="Хозяева" value={edit.homeId ?? ''} onChange={(v) => set({ homeId: v || null })} options={teamOpts} />
              <SelectField label="Гости" value={edit.awayId ?? ''} onChange={(v) => set({ awayId: v || null })} options={teamOpts} />
              <DateTimeField label="Начало" value={edit.startsAt} onChange={(startsAt) => set({ startsAt })} />
              <SelectField label="Статус" value={edit.status} onChange={(status) => set({ status })} options={STATUSES} />
              {edit.status === 'live' ? <TextField label="Время на табло" placeholder="Q3 · 04:12" value={edit.liveClock} onChange={(liveClock) => set({ liveClock })} /> : <div />}
              <SelectField label="MVP матча" value={edit.mvpId ?? null} onChange={(mvpId) => set({ mvpId })}
                options={[...roster(edit.homeId), ...roster(edit.awayId)].map((p) => ({ id: p.id, label: `${p.nickname} · ${w.team(p.teamId)?.short}` }))} />
              <TextField label="Embed-трансляция (YouTube / Twitch / VK)" wide placeholder="https://www.youtube.com/embed/..." value={edit.streamUrl} onChange={(streamUrl) => set({ streamUrl })} />
            </FormGrid>

            {edit.status !== 'scheduled' && (
              <div className="card card--raised" style={{ display: 'grid', gap: 12 }}>
                <div className="row wrap" style={{ justifyContent: 'space-between', gap: 10 }}>
                  <span className="label">Счёт и четверти</span>
                  <button type="button" className="btn btn--ghost btn--sm" onClick={() => set({ score: { home: quarters.reduce((a, q) => a + q[0], 0), away: quarters.reduce((a, q) => a + q[1], 0), quarters } })}>
                    Сумма по четвертям → счёт
                  </button>
                </div>
                <div className="table-wrap">
                  <table className="table">
                    <thead><tr><th>Команда</th>{['Q1', 'Q2', 'Q3', 'Q4'].map((q) => <th key={q} className="c">{q}</th>)}<th className="c">Итог</th><th className="r">Очки игроков</th></tr></thead>
                    <tbody>
                      {([0, 1] as const).map((side) => {
                        const tid = side ? edit.awayId : edit.homeId;
                        const total = side ? score.away : score.home;
                        const sum = sumPts(tid);
                        return (
                          <tr key={side}>
                            <td><TeamName team={w.team(tid)} size={22} short /></td>
                            {quarters.map((q, qi) => (
                              <td key={qi} className="c"><input className="input mono" style={{ width: 64, height: 36, padding: '0 8px' }} type="number" min={0} value={q[side]} onChange={(e) => setQ(qi, side, Number(e.target.value))} /></td>
                            ))}
                            <td className="c">
                              <input className="input mono" style={{ width: 72, height: 36, padding: '0 8px', fontWeight: 700 }} type="number" min={0} value={total}
                                onChange={(e) => set({ score: { ...score, quarters, [side ? 'away' : 'home']: Number(e.target.value) } })} />
                            </td>
                            <td className="r mono" style={{ color: sum && sum !== total ? 'var(--bad)' : 'var(--mute)' }}>{sum}{sum && sum !== total ? ' ≠ счёт' : ''}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {[edit.homeId, edit.awayId].map((tid, side) => tid && (
              <div key={side} className="card card--raised" style={{ display: 'grid', gap: 10 }}>
                <span className="row" style={{ justifyContent: 'space-between' }}><TeamName team={w.team(tid)} size={24} /><span className="label">Статистика игроков</span></span>
                <div className="table-wrap">
                  <table className="table" style={{ fontSize: 13 }}>
                    <thead><tr><th>Игрок</th>{KEYS.map(({ label }) => <th key={label} className="c">{label}</th>)}</tr></thead>
                    <tbody>
                      {roster(tid).map((p) => (
                        <tr key={p.id}>
                          <td><b>{p.nickname}</b> <span className="dim">#{p.number}</span></td>
                          {KEYS.map(({ k }) => (
                            <td key={k} className="c" style={{ padding: '6px 4px' }}>
                              <input className="input mono" style={{ width: 58, height: 34, padding: '0 6px' }} type="number" min={0}
                                value={lines[p.id]?.[k] ?? 0} onChange={(e) => setLine(p.id, k, Number(e.target.value))} />
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ))}
          </>
        )}
      </EditModal>
    </AdminSection>
  );
}
