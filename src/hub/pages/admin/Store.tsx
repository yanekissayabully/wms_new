import { useCallback, useEffect, useState } from 'react';
import { useHub, useWorld } from '../../api/hub';
import type { AdminOrder } from '../../api/adapter';
import type { Order, StoreItem } from '../../api/types';
import {
  AdminList, AdminSection, CheckField, ColorField, EditModal, FormGrid, ImageField, NumberField, SelectField, TextField, slugify, useAdmin,
} from '../../ui/admin';
import { I } from '../../ui/icons';
import { Coins, fmtDayTime, toast } from '../../ui/kit';

const ART: Record<StoreItem['art']['kind'], string> = { jersey: '👕', ticket: '🎟️', cap: '🧢', ball: '🏀', hoodie: '🧥', vip: '⭐', meet: '🤝', code: '✨' };
const CATS: { id: StoreItem['category']; label: string }[] = [
  { id: 'merch', label: 'Мерч' }, { id: 'experience', label: 'Впечатления' }, { id: 'tickets', label: 'Билеты' }, { id: 'digital', label: 'Цифровое' },
];
const DELIVERY: { id: StoreItem['delivery']; label: string }[] = [
  { id: 'pickup', label: 'Выдача на арене' }, { id: 'shipping', label: 'Доставка' }, { id: 'digital', label: 'Цифровой код' },
];
const STATUS: { id: Order['status']; label: string }[] = [
  { id: 'new', label: 'Новый' }, { id: 'confirmed', label: 'Подтверждён' }, { id: 'ready', label: 'Готов к выдаче' },
  { id: 'shipped', label: 'Отправлен' }, { id: 'done', label: 'Получен' }, { id: 'cancelled', label: 'Отменён' },
];

function Thumb({ it }: { it: StoreItem }) {
  return (
    <span style={{ width: 44, height: 33, borderRadius: 6, overflow: 'hidden', display: 'inline-grid', placeItems: 'center', fontSize: 18, background: `radial-gradient(circle at 30% 30%, ${it.art.color}55, transparent 70%), var(--s3)` }}>
      {it.imageUrl ? <img src={it.imageUrl} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : ART[it.art.kind]}
    </span>
  );
}

function Items() {
  const w = useWorld();
  const { state } = useHub();
  const { busy, save, remove } = useAdmin();
  const [edit, setEdit] = useState<StoreItem | null>(null);
  const isNew = !!edit && !w.store.some((i) => i.id === edit.id);
  const set = (patch: Partial<StoreItem>) => setEdit((e) => (e ? { ...e, ...patch } : e));
  const blank: StoreItem = {
    id: '', title: '', subtitle: '', category: 'merch', price: 1000, stock: 10, perUserLimit: 1, delivery: 'pickup',
    art: { kind: 'jersey', color: '#ff6a1f' }, active: true,
  };
  const submit = async () => {
    if (!edit) return;
    if (!edit.title.trim() || edit.price <= 0) { toast.err('Нужны название и цена больше нуля'); return; }
    const it = { ...edit, id: edit.id || slugify(edit.title) };
    if (await save('store', it, isNew ? 'Товар добавлен' : 'Товар сохранён')) setEdit(null);
  };
  return (
    <AdminSection title={`Товары · ${w.store.length}`} hint="Цены в WMC, остатки и лимиты. Неактивные товары видны только админам."
      action={<button className="btn btn--primary btn--sm" onClick={() => setEdit(blank)}><I.plus width={14} />Товар</button>}>
      <AdminList rows={w.store} rowKey={(i) => i.id} onEdit={(i) => setEdit(structuredClone(i))} columns={[
        { label: '', render: (i) => <Thumb it={i} /> },
        { label: 'Товар', render: (i) => <span><b>{i.title}</b>{i.featured && <span className="chip chip--accent" style={{ marginLeft: 8, height: 20 }}>топ</span>}</span> },
        { label: 'Категория', render: (i) => <span className="mute">{CATS.find((c) => c.id === i.category)?.label}</span> },
        { label: 'Цена', render: (i) => <Coins n={i.price} size="sm" />, align: 'r' },
        { label: 'Остаток', render: (i) => <span className="mono">{i.stock - (state.sold[i.id] ?? 0)}/{i.stock}</span>, align: 'r' },
        { label: 'Лимит', render: (i) => <span className="mono">{i.perUserLimit}</span>, align: 'c' },
        { label: 'В продаже', render: (i) => (i.active === false ? <span className="chip">скрыт</span> : <span className="chip chip--good">да</span>) },
      ]} />
      <EditModal open={!!edit} title={isNew ? 'Новый товар' : edit?.title ?? ''} busy={busy} onClose={() => setEdit(null)} onSave={submit}
        onDelete={!isNew && edit ? async () => { if (await remove('store', edit.id, edit.title)) setEdit(null); } : undefined}>
        {edit && (
          <FormGrid>
            <TextField label="Название" value={edit.title} onChange={(title) => set({ title })} />
            <TextField label="Подзаголовок" value={edit.subtitle} onChange={(subtitle) => set({ subtitle })} />
            <SelectField label="Категория" value={edit.category} onChange={(category) => set({ category })} options={CATS} />
            <SelectField label="Выдача" value={edit.delivery} onChange={(delivery) => set({ delivery })} options={DELIVERY} />
            <NumberField label="Цена, WMC" value={edit.price} step={100} min={1} onChange={(price) => set({ price })} />
            <NumberField label="Всего штук" value={edit.stock} min={0} onChange={(stock) => set({ stock })} />
            <NumberField label="Лимит на человека" value={edit.perUserLimit} min={1} onChange={(perUserLimit) => set({ perUserLimit })} />
            <SelectField label="Иконка-заглушка" value={edit.art.kind} onChange={(kind) => set({ art: { ...edit.art, kind } })}
              options={(Object.keys(ART) as StoreItem['art']['kind'][]).map((k) => ({ id: k, label: `${ART[k]} ${k}` }))} />
            <ColorField label="Цвет подсветки" value={edit.art.color} onChange={(color) => set({ art: { ...edit.art, color } })} />
            <div style={{ display: 'grid', gap: 12, alignContent: 'center' }}>
              <CheckField label="Рекомендуем" hint="Крупная карточка вверху магазина" value={edit.featured} onChange={(featured) => set({ featured })} />
              <CheckField label="В продаже" hint="Снимите, чтобы скрыть товар" value={edit.active !== false} onChange={(active) => set({ active })} />
            </div>
            <ImageField label="Фото товара (4:3)" aspect="4 / 3" maxSide={1200} value={edit.imageUrl} onChange={(imageUrl) => set({ imageUrl })}
              hint={`Имя файла по промптам: /img/store/${edit.id || 'id'}.jpg`} />
          </FormGrid>
        )}
      </EditModal>
    </AdminSection>
  );
}

function Orders() {
  const { state } = useHub();
  const { admin, run } = useAdmin();
  const [orders, setOrders] = useState<AdminOrder[] | null>(null);
  const load = useCallback(() => { admin.orders().then(setOrders).catch((e) => toast.err(e.message)); }, [admin]);
  useEffect(load, [load, state.orders]);
  const change = async (id: string, status: Order['status']) => {
    if (status === 'cancelled' && !window.confirm('Отменить заказ? Монеты вернутся покупателю.')) return;
    await run(() => admin.setOrderStatus(id, status), 'Статус обновлён');
    load();
  };
  return (
    <AdminSection title={`Заказы · ${orders?.length ?? '…'}`} hint="Отмена заказа автоматически возвращает монеты покупателю.">
      {orders === null ? <p className="mute">Загрузка…</p> : (
        <AdminList rows={orders} rowKey={(o) => o.id} empty="Заказов пока нет. Купите что-нибудь в магазине, чтобы проверить." columns={[
          { label: 'Дата', render: (o) => <span className="mono" style={{ fontSize: 12.5 }}>{fmtDayTime(o.createdAt)}</span> },
          { label: 'Покупатель', render: (o) => <b>{o.nickname ?? o.uid ?? '—'}</b> },
          { label: 'Товар', render: (o) => o.title },
          { label: 'Цена', render: (o) => <Coins n={o.price} size="sm" />, align: 'r' },
          { label: 'Доставка', render: (o) => (o.delivery ? <span className="dim" style={{ fontSize: 12, whiteSpace: 'normal', display: 'block', maxWidth: 260 }}>{o.delivery.name}, {o.delivery.phone}{o.delivery.address ? `, ${o.delivery.address}` : ''}</span> : <span className="dim">—</span>) },
          { label: 'Статус', render: (o) => (
            <select className="input" style={{ height: 34, width: 170 }} value={o.status} onClick={(e) => e.stopPropagation()} onChange={(e) => change(o.id, e.target.value as Order['status'])}>
              {STATUS.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
            </select>
          ) },
        ]} />
      )}
    </AdminSection>
  );
}

export default function AdminStore() {
  return (<><Items /><Orders /></>);
}
