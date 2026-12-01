import { useEffect, useState } from 'react';
import { useWorld } from '../../api/hub';
import type { FantasyRound, Giveaway, ID, PickemQuestion, PickemStage } from '../../api/types';
import {
  AdminList, AdminSection, DateTimeField, EditModal, FormGrid, ImageField, NumberField, TextField, useAdmin,
} from '../../ui/admin';
import { I } from '../../ui/icons';
import { TeamBadge, fmtDayTime } from '../../ui/kit';

function StageCard({ stage }: { stage: PickemStage }) {
  const w = useWorld();
  const { admin, busy, save, run } = useAdmin();
  const [st, setSt] = useState<PickemStage>(stage);
  useEffect(() => setSt(stage), [stage]);

  const semis = ['sf1', 'sf2'].map((id) => w.matches.find((m) => m.id === id));
  const playoffTeams = semis.flatMap((m) => [m?.homeId, m?.awayId]).filter(Boolean) as ID[];
  const options = (q: PickemQuestion): { id: ID; label: string; teamId?: ID }[] => {
    if (q.options === 'groupTeams') return w.teams.filter((t) => t.group === q.group).map((t) => ({ id: t.id, label: t.name, teamId: t.id }));
    if (q.options === 'semiPair') {
      const m = w.matches.find((x) => x.id === q.matchId);
      return [m?.homeId, m?.awayId].filter(Boolean).map((id) => ({ id: id!, label: w.team(id)?.name ?? id!, teamId: id! }));
    }
    if (q.options === 'playoffTeams') return playoffTeams.map((id) => ({ id, label: w.team(id)?.name ?? id, teamId: id }));
    return w.players.filter((p) => playoffTeams.includes(p.teamId)).map((p) => ({ id: p.id, label: `${p.nickname} · ${w.team(p.teamId)?.short}` }));
  };
  const toggle = (q: PickemQuestion, id: ID) => setSt((s) => {
    const cur = s.results?.[q.id] ?? [];
    const next = cur.includes(id) ? cur.filter((x) => x !== id) : q.picks === 1 ? [id] : cur.length < q.picks ? [...cur, id] : cur;
    return { ...s, results: { ...(s.results ?? {}), [q.id]: next } };
  });
  const complete = st.questions.every((q) => (st.results?.[q.id]?.length ?? 0) === q.picks);
  const dirty = JSON.stringify(st) !== JSON.stringify(stage);

  return (
    <div className="card card--raised" style={{ display: 'grid', gap: 16 }}>
      <div className="row wrap" style={{ justifyContent: 'space-between', gap: 10 }}>
        <h3 className="h3">{st.title}</h3>
        {stage.settled ? <span className="chip chip--good">Подсчитан</span> : complete ? <span className="chip chip--accent">Ответы готовы</span> : <span className="chip">Ждёт результатов</span>}
      </div>
      <FormGrid cols={3}>
        <DateTimeField label="Открытие приёма" value={st.opensAt} onChange={(opensAt) => setSt({ ...st, opensAt })} />
        <DateTimeField label="Закрытие (начало стадии)" value={st.locksAt} onChange={(locksAt) => setSt({ ...st, locksAt })} />
        <NumberField label="Бонус за идеальный прогноз" value={st.perfectBonus} step={50} onChange={(perfectBonus) => setSt({ ...st, perfectBonus })} />
      </FormGrid>
      {st.questions.map((q, qi) => (
        <div key={q.id} style={{ display: 'grid', gap: 8, paddingTop: 12, borderTop: '1px solid var(--line)' }}>
          <div className="row wrap" style={{ justifyContent: 'space-between', gap: 10 }}>
            <b>{q.title} <span className="dim" style={{ fontWeight: 400 }}>· правильных: {(st.results?.[q.id] ?? []).length}/{q.picks}</span></b>
            <span className="row" style={{ gap: 8 }}>
              <span className="label">Награда</span>
              <input className="input mono" type="number" step={25} style={{ width: 90, height: 34 }} value={q.reward}
                onChange={(e) => setSt({ ...st, questions: st.questions.map((x, i) => (i === qi ? { ...x, reward: Number(e.target.value) } : x)) })} />
            </span>
          </div>
          <div className="row wrap" style={{ gap: 6 }}>
            {options(q).length === 0 && <span className="dim" style={{ fontSize: 13 }}>Варианты появятся, когда определятся участники.</span>}
            {options(q).map((o) => {
              const on = st.results?.[q.id]?.includes(o.id);
              return (
                <button key={o.id} type="button" className={`chip ${on ? 'chip--accent' : ''}`} onClick={() => toggle(q, o.id)} style={{ height: 30 }}>
                  {o.teamId && <TeamBadge team={w.team(o.teamId)} size={18} />}{o.label}{on && <I.check width={12} />}
                </button>
              );
            })}
          </div>
        </div>
      ))}
      <div className="row wrap" style={{ justifyContent: 'flex-end', gap: 10 }}>
        <button className="btn btn--ghost" disabled={busy || !dirty} onClick={() => save('pickem', st, 'Стадия сохранена')}>Сохранить</button>
        <button className="btn btn--primary" disabled={busy || !complete || stage.settled || dirty}
          title={dirty ? 'Сначала сохраните' : undefined}
          onClick={() => window.confirm(`Подсчитать «${st.title}» и начислить монеты всем участникам?`) && run(() => admin.runJob('settlePickem', st.id), 'Готово')}>
          Подсчитать и начислить
        </button>
      </div>
    </div>
  );
}

function Rounds() {
  const w = useWorld();
  const { admin, busy, save, run } = useAdmin();
  const [edit, setEdit] = useState<FantasyRound | null>(null);
  const finished = (r: FantasyRound) => r.matchIds.filter((id) => w.matches.find((m) => m.id === id)?.status === 'final').length;
  return (
    <AdminSection title="Туры фэнтези" hint="Тур замораживает составы в момент дедлайна. Подсчёт возможен, когда все матчи тура завершены.">
      <AdminList rows={w.rounds} rowKey={(r) => r.id} onEdit={(r) => setEdit({ ...r })} columns={[
        { label: 'Тур', render: (r) => <b>{r.title}</b> },
        { label: 'Дедлайн', render: (r) => <span className="mono" style={{ fontSize: 12.5 }}>{fmtDayTime(r.locksAt)}</span> },
        { label: 'Матчи', render: (r) => <span className="mono">{finished(r)}/{r.matchIds.length}</span>, align: 'c' },
        { label: 'Статус', render: (r) => (r.scored ? <span className="chip chip--good">Подсчитан</span> : <span className="dim">—</span>) },
      ]} />
      <EditModal open={!!edit} title={edit?.title ?? ''} busy={busy} onClose={() => setEdit(null)}
        onSave={async () => { if (edit && await save('rounds', edit, 'Тур сохранён')) setEdit(null); }}>
        {edit && (
          <>
            <FormGrid>
              <TextField label="Название" value={edit.title} onChange={(title) => setEdit({ ...edit, title })} />
              <DateTimeField label="Дедлайн составов" value={edit.locksAt} onChange={(locksAt) => setEdit({ ...edit, locksAt })} />
            </FormGrid>
            <div className="card card--raised row wrap" style={{ justifyContent: 'space-between', gap: 10 }}>
              <span className="mute" style={{ fontSize: 13.5 }}>Завершено матчей: {finished(edit)} из {edit.matchIds.length}. {edit.scored ? 'Тур уже подсчитан.' : ''}</span>
              <button type="button" className="btn btn--primary btn--sm" disabled={busy || edit.scored || finished(edit) < edit.matchIds.length}
                onClick={async () => { const r = await run(() => admin.runJob('scoreRound', edit.id)); if (r) { setEdit(null); } }}>
                Подсчитать тур
              </button>
            </div>
          </>
        )}
      </EditModal>
    </AdminSection>
  );
}

function GiveawayForm() {
  const w = useWorld();
  const { busy, save } = useAdmin();
  const [g, setG] = useState<Giveaway>(w.giveaway);
  useEffect(() => setG(w.giveaway), [w.giveaway]);
  const setSpec = (i: number, patch: Partial<{ label: string; value: string }>) =>
    setG({ ...g, prize: { ...g.prize, specs: g.prize.specs.map((s, j) => (j === i ? { ...s, ...patch } : s)) } });
  return (
    <AdminSection title="Розыгрыш авто" hint="Приз, даты, характеристики и 3D-модель. Хеш сида публикуется заранее — сам сид держите в секрете до эфира.">
      <FormGrid>
        <TextField label="Название" value={g.title} onChange={(title) => setG({ ...g, title })} />
        <TextField label="Приз" value={g.prize.name} onChange={(name) => setG({ ...g, prize: { ...g.prize, name } })} />
        <NumberField label="Стоимость приза, ₽" value={g.prize.valueRub} step={10000} onChange={(valueRub) => setG({ ...g, prize: { ...g.prize, valueRub } })} />
        <NumberField label="Участников (стартовое число)" value={g.entrants} onChange={(entrants) => setG({ ...g, entrants })} />
        <DateTimeField label="Закрытие приёма" value={g.closesAt} onChange={(closesAt) => setG({ ...g, closesAt })} />
        <DateTimeField label="Розыгрыш в эфире" value={g.drawAt} onChange={(drawAt) => setG({ ...g, drawAt })} />
        <TextField label="SHA-256 хеш сида" wide value={g.seedHash} onChange={(seedHash) => setG({ ...g, seedHash: seedHash.trim() })} />
        <TextField label="3D-модель машины" wide placeholder="/models/car.glb" value={g.modelUrl} onChange={(modelUrl) => setG({ ...g, modelUrl: modelUrl || undefined })}
          hint="GLB-файл. Пусто — показываем «мистери-купе»." />
        <ImageField label="Картинка приза (16:9)" aspect="16 / 9" maxSide={1600} value={g.imageUrl} onChange={(imageUrl) => setG({ ...g, imageUrl })} />
      </FormGrid>
      <div style={{ display: 'grid', gap: 8, marginTop: 16 }}>
        <span className="label">Характеристики</span>
        {g.prize.specs.map((s, i) => (
          <div key={i} className="row" style={{ gap: 8 }}>
            <input className="input" style={{ flex: 1 }} placeholder="Название" value={s.label} onChange={(e) => setSpec(i, { label: e.target.value })} />
            <input className="input" style={{ flex: 1 }} placeholder="Значение" value={s.value} onChange={(e) => setSpec(i, { value: e.target.value })} />
            <button type="button" className="icon-btn" aria-label="Удалить" onClick={() => setG({ ...g, prize: { ...g.prize, specs: g.prize.specs.filter((_, j) => j !== i) } })}><I.x /></button>
          </div>
        ))}
        <button type="button" className="btn btn--ghost btn--sm" style={{ justifySelf: 'start' }}
          onClick={() => setG({ ...g, prize: { ...g.prize, specs: [...g.prize.specs, { label: '', value: '' }] } })}><I.plus width={14} />Характеристика</button>
      </div>
      <div className="row" style={{ justifyContent: 'flex-end', marginTop: 16 }}>
        <button className="btn btn--primary" disabled={busy} onClick={() => save('giveaway', g, 'Розыгрыш сохранён')}>Сохранить розыгрыш</button>
      </div>
    </AdminSection>
  );
}

export default function AdminGames() {
  const w = useWorld();
  return (
    <>
      <AdminSection title="Пикем" hint="Отметьте правильные ответы, сохраните и нажмите «Подсчитать» — монеты начислятся всем, кто делал прогноз.">
        <div className="stack" style={{ gap: 16 }}>{w.pickem.map((s) => <StageCard key={s.id} stage={s} />)}</div>
      </AdminSection>
      <Rounds />
      <GiveawayForm />
    </>
  );
}
