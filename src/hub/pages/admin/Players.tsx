import { useState } from 'react';
import { useWorld } from '../../api/hub';
import type { ID, Player, Position } from '../../api/types';
import {
  AdminList, AdminSection, EditModal, FormGrid, ImageField, NumberField, SelectField, TextArea, TextField, slugify, useAdmin,
} from '../../ui/admin';
import { I } from '../../ui/icons';
import { PlayerAvatar, TeamBadge, TeamName, fmt1, toast } from '../../ui/kit';

const POSITIONS: Position[] = ['PG', 'SG', 'SF', 'PF', 'C'];

export default function AdminPlayers() {
  const w = useWorld();
  const { busy, save, remove } = useAdmin();
  const [teamF, setTeamF] = useState<'all' | ID>('all');
  const [edit, setEdit] = useState<Player | null>(null);
  const isNew = !!edit && !w.players.some((p) => p.id === edit.id);
  const set = (patch: Partial<Player>) => setEdit((e) => (e ? { ...e, ...patch } : e));

  const blank = (): Player => ({
    id: '', teamId: teamF === 'all' ? w.teams[0]?.id ?? '' : teamF, name: '', nickname: '', number: 0, position: 'SG',
    role: 'media', heightCm: 185, followers: '', fantasyPrice: 6, bio: '',
  });

  const submit = async () => {
    if (!edit) return;
    if (!edit.nickname.trim() || !edit.teamId) { toast.err('Нужны ник и команда'); return; }
    if (edit.fantasyPrice < 4 || edit.fantasyPrice > 14) { toast.err('Цена — от 4 до 14 FC'); return; }
    const p = { ...edit, id: edit.id || `${edit.teamId}-${slugify(edit.nickname)}` };
    if (await save('players', p, isNew ? 'Игрок добавлен' : 'Игрок сохранён')) setEdit(null);
  };

  const rows = w.players.filter((p) => teamF === 'all' || p.teamId === teamF);

  return (
    <AdminSection title={`Игроки · ${w.players.length}`} hint="Фото, номер, позиция и фэнтези-цена. Цена влияет на рынок фэнтези сразу."
      action={<button className="btn btn--primary btn--sm" onClick={() => setEdit(blank())}><I.plus width={14} />Игрок</button>}>
      <div className="row wrap" style={{ gap: 6, marginBottom: 12 }}>
        <button className={`chip ${teamF === 'all' ? 'chip--accent' : ''}`} onClick={() => setTeamF('all')}>Все</button>
        {w.teams.map((t) => (
          <button key={t.id} className={`chip ${teamF === t.id ? 'chip--accent' : ''}`} onClick={() => setTeamF(t.id)} style={{ paddingLeft: 4 }}>
            <TeamBadge team={t} size={18} />{t.short}
          </button>
        ))}
      </div>
      <AdminList rows={rows} rowKey={(p) => p.id} onEdit={setEdit} columns={[
        { label: 'Игрок', render: (p) => <span className="trow"><PlayerAvatar player={p} team={w.team(p.teamId)} size={30} /><b>{p.nickname}</b></span> },
        { label: 'Имя', render: (p) => <span className="mute">{p.name}</span> },
        { label: 'Команда', render: (p) => <TeamName team={w.team(p.teamId)} size={22} short /> },
        { label: 'Поз.', render: (p) => p.position, align: 'c' },
        { label: '№', render: (p) => <span className="mono">{p.number}</span>, align: 'c' },
        { label: 'Роль', render: (p) => (p.role === 'pro' ? 'Профи' : 'Медиа') },
        { label: 'Цена', render: (p) => <span className="mono">{fmt1(p.fantasyPrice)}</span>, align: 'r' },
        { label: 'Фото', render: (p) => (p.photoUrl ? <span className="chip chip--good">фото</span> : <span className="dim">—</span>) },
      ]} />

      <EditModal open={!!edit} title={isNew ? 'Новый игрок' : edit?.nickname ?? ''} busy={busy} onClose={() => setEdit(null)} onSave={submit}
        onDelete={!isNew && edit ? async () => { if (await remove('players', edit.id, edit.nickname)) setEdit(null); } : undefined}>
        {edit && (
          <FormGrid>
            <TextField label="Ник (крупно на карточках)" value={edit.nickname} onChange={(nickname) => set({ nickname })} />
            <TextField label="Имя и фамилия" value={edit.name} onChange={(name) => set({ name })} />
            <SelectField label="Команда" value={edit.teamId} onChange={(teamId) => set({ teamId })} options={w.teams.map((t) => ({ id: t.id, label: t.name }))} />
            <NumberField label="Номер" value={edit.number} min={0} max={99} onChange={(number) => set({ number: Math.max(0, Math.min(99, Math.round(number))) })} />
            <SelectField label="Позиция" value={edit.position} onChange={(position) => set({ position })} options={POSITIONS.map((x) => ({ id: x, label: x }))} />
            <SelectField label="Роль" value={edit.role} onChange={(role) => set({ role })} options={[{ id: 'media', label: 'Медиа' }, { id: 'pro', label: 'Профи' }]} />
            <NumberField label="Рост, см" value={edit.heightCm} min={150} max={230} onChange={(heightCm) => set({ heightCm })} />
            <TextField label="Подписчики" placeholder="1.2M" value={edit.followers} onChange={(followers) => set({ followers })} />
            <NumberField label="Фэнтези-цена, FC" value={edit.fantasyPrice} step={0.5} min={4} max={14} onChange={(fantasyPrice) => set({ fantasyPrice })} />
            <div />
            <TextArea label="Био" value={edit.bio} max={200} onChange={(bio) => set({ bio })} />
            <ImageField label="Фото (портрет 4:5)" aspect="4 / 5" maxSide={900} value={edit.photoUrl} onChange={(photoUrl) => set({ photoUrl })}
              hint={`Имя файла по промптам: /img/players/${edit.id || 'id'}.jpg`} />
          </FormGrid>
        )}
      </EditModal>
    </AdminSection>
  );
}
