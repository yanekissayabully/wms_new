import { useState } from 'react';
import { useWorld } from '../../api/hub';
import { NEWS_CAT } from '../../api/news';
import type { NewsCategory, NewsItem } from '../../api/types';
import {
  AdminList, AdminSection, CheckField, DateTimeField, EditModal, FormGrid, ImageField, SelectField, TextArea, TextField, slugify, useAdmin,
} from '../../ui/admin';
import { I } from '../../ui/icons';
import { fmtDayTime } from '../../ui/kit';

const CATS = (Object.keys(NEWS_CAT) as NewsCategory[]).map((id) => ({ id, label: NEWS_CAT[id] }));

const blank = (): NewsItem => ({
  id: '', title: '', lead: '', body: '', category: 'announce',
  publishedAt: new Date().toISOString(), pinned: false,
});

export default function AdminNews() {
  const w = useWorld();
  const { busy, save, remove } = useAdmin();
  const [edit, setEdit] = useState<NewsItem | null>(null);
  const items = [...(w.news ?? [])].sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt));
  const isNew = !!edit && !items.some((n) => n.id === edit.id);
  const set = (patch: Partial<NewsItem>) => setEdit((e) => (e ? { ...e, ...patch } : e));

  const submit = async () => {
    if (!edit || !edit.title.trim()) return;
    const doc: NewsItem = {
      ...edit,
      id: edit.id || slugify(edit.title).slice(0, 40),
      title: edit.title.trim(),
      lead: edit.lead.trim(),
      body: edit.body.trim(),
      link: edit.link?.trim() || undefined,
    };
    if (await save('news', doc, isNew ? 'Новость добавлена' : 'Новость сохранена')) setEdit(null);
  };

  return (
    <AdminSection
      title={`Новости · ${items.length}`}
      hint="Редакционные новости и анонсы. Итоги завершённых матчей добавляются в ленту автоматически."
      action={<button className="btn btn--primary btn--sm" onClick={() => setEdit(blank())}><I.plus width={14} />Новость</button>}
    >
      <AdminList
        rows={items}
        rowKey={(n) => n.id}
        onEdit={setEdit}
        columns={[
          { label: 'Заголовок', render: (n) => <span>{n.pinned && <span className="chip chip--accent" style={{ marginRight: 8, height: 20 }}>закреп</span>}<b>{n.title}</b></span> },
          { label: 'Категория', render: (n) => <span className="chip">{NEWS_CAT[n.category]}</span> },
          { label: 'Дата', render: (n) => <span className="mono dim" style={{ fontSize: 12.5 }}>{fmtDayTime(n.publishedAt)}</span> },
          { label: 'Обложка', render: (n) => (n.imageUrl ? <span className="chip chip--good">есть</span> : <span className="dim">—</span>) },
        ]}
      />

      <EditModal
        open={!!edit}
        title={isNew ? 'Новая публикация' : edit?.title ?? ''}
        busy={busy}
        wide
        onClose={() => setEdit(null)}
        onSave={submit}
        onDelete={!isNew && edit ? async () => { if (await remove('news', edit.id, edit.title)) setEdit(null); } : undefined}
      >
        {edit && (
          <FormGrid>
            <TextField label="Заголовок" wide value={edit.title} onChange={(title) => set({ title })} />
            <SelectField label="Категория" value={edit.category} onChange={(category) => set({ category })} options={CATS} />
            <DateTimeField label="Дата публикации" value={edit.publishedAt} onChange={(publishedAt) => set({ publishedAt })} />
            <TextField label="Ссылка кнопки (необязательно)" placeholder="/pickem, /store, /giveaway" value={edit.link} onChange={(link) => set({ link })} />
            <div style={{ display: 'flex', alignItems: 'center' }}>
              <CheckField label="Закрепить в главном слоте" value={edit.pinned} onChange={(pinned) => set({ pinned })} />
            </div>
            <TextArea label="Лид (1–2 предложения)" value={edit.lead} onChange={(lead) => set({ lead })} max={240} />
            <TextArea label="Текст (абзацы через пустую строку)" value={edit.body} onChange={(body) => set({ body })} />
            <ImageField label="Обложка (16:9)" aspect="16 / 9" maxSide={1600} value={edit.imageUrl} onChange={(imageUrl) => set({ imageUrl })} />
          </FormGrid>
        )}
      </EditModal>
    </AdminSection>
  );
}
