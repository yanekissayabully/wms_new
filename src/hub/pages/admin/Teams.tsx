// Reference admin tab: list + edit modal. Other tabs follow this pattern.
import { useState } from 'react';
import { useWorld } from '../../api/hub';
import type { Team } from '../../api/types';
import {
  AdminList, AdminSection, ColorField, EditModal, FormGrid, ImageField, SelectField, TextField, slugify, useAdmin,
} from '../../ui/admin';
import { I } from '../../ui/icons';
import { TeamBadge } from '../../ui/kit';

const blank = (group: string): Team => ({ id: '', name: '', short: '', color: '#ff6a1f', color2: '#1a0d06', group, motto: '', city: '' });

export default function Teams() {
  const w = useWorld();
  const { busy, save, remove } = useAdmin();
  const [edit, setEdit] = useState<Team | null>(null);
  const isNew = !!edit && !w.teams.some((t) => t.id === edit.id);
  const set = (patch: Partial<Team>) => setEdit((e) => (e ? { ...e, ...patch } : e));

  const submit = async () => {
    if (!edit) return;
    const t = { ...edit, short: edit.short.toUpperCase().slice(0, 3), id: edit.id || slugify(edit.short || edit.name) };
    if (!t.name || t.short.length < 2) return;
    if (await save('teams', t, isNew ? 'Команда добавлена' : 'Команда сохранена')) setEdit(null);
  };

  return (
    <AdminSection title={`Команды · ${w.teams.length}`} hint="Логотип, цвета, группа и капитан. Цвет команды красит её карточки по всему хабу."
      action={<button className="btn btn--primary btn--sm" onClick={() => setEdit(blank(w.event.format.groups[0] ?? 'A'))}><I.plus width={14} />Команда</button>}>
      <AdminList rows={w.teams} rowKey={(t) => t.id} onEdit={setEdit} columns={[
        { label: 'Команда', render: (t) => <span className="trow"><TeamBadge team={t} size={30} /><b>{t.name}</b></span> },
        { label: 'Код', render: (t) => <span className="mono">{t.short}</span> },
        { label: 'Группа', render: (t) => t.group, align: 'c' },
        { label: 'Город', render: (t) => <span className="mute">{t.city}</span> },
        { label: 'Игроков', render: (t) => w.players.filter((p) => p.teamId === t.id).length, align: 'r' },
        { label: 'Фото', render: (t) => (t.logoUrl ? <span className="chip chip--good">лого</span> : <span className="dim">—</span>) },
      ]} />

      <EditModal open={!!edit} title={isNew ? 'Новая команда' : edit?.name ?? ''} busy={busy} onClose={() => setEdit(null)} onSave={submit}
        onDelete={!isNew && edit ? async () => { if (await remove('teams', edit.id, edit.name)) setEdit(null); } : undefined}>
        {edit && (
          <FormGrid>
            <TextField label="Название" value={edit.name} onChange={(name) => set({ name })} />
            <TextField label="Код (3 буквы)" value={edit.short} onChange={(short) => set({ short: short.toUpperCase().slice(0, 3) })} />
            <TextField label="Город" value={edit.city} onChange={(city) => set({ city })} />
            <SelectField label="Группа" value={edit.group} onChange={(group) => set({ group })}
              options={w.event.format.groups.map((g) => ({ id: g, label: `Группа ${g}` }))} />
            <TextField label="Девиз" wide value={edit.motto} onChange={(motto) => set({ motto })} />
            <ColorField label="Основной цвет" value={edit.color} onChange={(color) => set({ color })} />
            <ColorField label="Второй цвет (текст на бейдже)" value={edit.color2} onChange={(color2) => set({ color2 })} />
            <SelectField label="Капитан" value={edit.captainId ?? null} onChange={(captainId) => set({ captainId })}
              options={w.players.filter((p) => p.teamId === edit.id).map((p) => ({ id: p.id, label: `${p.nickname} · #${p.number}` }))} />
            <div />
            <ImageField label="Логотип (квадрат, лучше PNG без фона)" value={edit.logoUrl} maxSide={512} onChange={(logoUrl) => set({ logoUrl })} />
            <ImageField label="Фото команды (широкое, для страницы команды)" aspect="16 / 9" maxSide={1600} value={edit.coverUrl} onChange={(coverUrl) => set({ coverUrl })} />
          </FormGrid>
        )}
      </EditModal>
    </AdminSection>
  );
}
