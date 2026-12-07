import { useMemo, useState } from 'react';
import { useHub, useWorld } from '../api/hub';
import type { OrderStatus, StoreItem, UserProfile } from '../api/types';
import { I } from '../ui/icons';
import {
  Coins, Empty, Modal, PageHead, Seg, SignInButton, fmtDayTime, fmtInt, useAction,
} from '../ui/kit';
import { PackShopSection } from '../ui/HoloCard';

type Category = 'all' | StoreItem['category'];

const CATEGORIES: { id: Category; label: string }[] = [
  { id: 'all', label: 'Все' },
  { id: 'merch', label: 'Мерч' },
  { id: 'experience', label: 'Впечатления' },
  { id: 'tickets', label: 'Билеты' },
  { id: 'digital', label: 'Цифровое' },
];

const CATEGORY_LABEL: Record<StoreItem['category'], string> = {
  merch: 'Мерч',
  experience: 'Впечатления',
  tickets: 'Билеты',
  digital: 'Цифровое',
};

const ART: Record<StoreItem['art']['kind'], string> = {
  jersey: '👕',
  ticket: '🎟️',
  cap: '🧢',
  ball: '🏀',
  hoodie: '🧥',
  vip: '⭐',
  meet: '🤝',
  code: '✨',
};

const DELIVERY: Record<StoreItem['delivery'], string> = {
  pickup: 'Выдача на арене',
  shipping: 'Доставка',
  digital: 'Цифровой код',
};

const STATUS: Record<OrderStatus, { label: string; cls: string }> = {
  new: { label: 'Новый', cls: 'chip--accent' },
  confirmed: { label: 'Подтверждён', cls: 'chip--good' },
  ready: { label: 'Готов к выдаче', cls: 'chip--good' },
  shipped: { label: 'Отправлен', cls: '' },
  done: { label: 'Получен', cls: 'chip--good' },
  cancelled: { label: 'Отменён', cls: 'chip--bad' },
};

function ItemCard({ item, wide }: { item: StoreItem; wide?: boolean }) {
  const { state, api } = useHub();
  const { busy, run } = useAction();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [consent, setConsent] = useState(false);

  const u = state.user;
  const sold = state.sold[item.id] ?? 0;
  const left = Math.max(0, item.stock - sold);
  const soldOut = left <= 0;
  const pct = item.stock > 0 ? Math.min(100, (left / item.stock) * 100) : 0;
  const short = u ? Math.max(0, item.price - u.coins) : 0;
  const after = u ? u.coins - item.price : 0;
  const needShipping = item.delivery === 'shipping';
  const formOk = !needShipping || (!!name.trim() && !!phone.trim() && !!address.trim() && consent);

  const buy = async () => {
    const delivery = needShipping
      ? { name: name.trim(), phone: phone.trim(), address: address.trim() }
      : undefined;
    const order = await run(() => api!.redeem(item.id, delivery), 'Заказ оформлен');
    if (order) setOpen(false);
  };

  return (
    <div className="card card--raised rise" style={{
      display: 'grid', gap: 16, alignContent: 'start',
      gridTemplateColumns: wide ? 'repeat(auto-fit, minmax(150px, 1fr))' : undefined,
    }}>
      <div style={{
        aspectRatio: '4 / 3', borderRadius: 14, border: '1px solid var(--line)',
        display: 'grid', placeItems: 'center', overflow: 'hidden',
        background: `radial-gradient(circle at 30% 30%, ${item.art.color}55, transparent 60%), var(--s2)`,
        fontSize: 64, lineHeight: 1,
      }}>
        {item.imageUrl
          ? <img src={item.imageUrl} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
          : <span aria-hidden="true">{ART[item.art.kind]}</span>}
      </div>

      <div className="stack" style={{ gap: 10, alignContent: 'start' }}>
        <div className="row" style={{ justifyContent: 'space-between', gap: 8 }}>
          <span className="label">{CATEGORY_LABEL[item.category]}</span>
          {item.perUserLimit > 0 && <span className="dim" style={{ fontSize: 11.5 }}>до {item.perUserLimit} шт.</span>}
        </div>
        <h3 className="h3" style={{ fontSize: wide ? 24 : 19 }}>{item.title}</h3>
        <p className="mute" style={{ fontSize: 13.5 }}>{item.subtitle}</p>
        <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
          <Coins n={item.price} />
          <span className="label">{DELIVERY[item.delivery]}</span>
        </div>
        <div className="stack" style={{ gap: 6 }}>
          <div className="bar"><i style={{ width: `${pct}%`, background: soldOut ? 'var(--bad)' : undefined }} /></div>
          <span className="dim" style={{ fontSize: 12.5 }}>{soldOut ? 'Закончился' : `Осталось ${fmtInt(left)}`}</span>
        </div>
        {!u ? <SignInButton block /> : soldOut ? (
          <button className="btn btn--ghost btn--block" disabled>Нет в наличии</button>
        ) : short > 0 ? (
          <button
            className="btn btn--ghost btn--block"
            disabled
            style={{ whiteSpace: 'normal', height: 'auto', minHeight: 42, padding: '8px 12px', lineHeight: 1.25, fontSize: 10 }}
          >
            Не хватает {fmtInt(short)} WMC
          </button>
        ) : (
          <button className="btn btn--primary btn--block" onClick={() => setOpen(true)}>Обменять</button>
        )}
      </div>

      <Modal open={open} onClose={() => setOpen(false)}>
        <div className="stack" style={{ gap: 14 }}>
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <span className="label">Обмен WMSCoin</span>
            <button className="icon-btn" aria-label="Закрыть" onClick={() => setOpen(false)}><I.x /></button>
          </div>
          <div>
            <h3 className="h2" style={{ fontSize: 26 }}>{item.title}</h3>
            <p className="mute" style={{ marginTop: 6 }}>{item.subtitle}</p>
          </div>
          <div className="card card--raised row" style={{ justifyContent: 'space-between' }}>
            <span className="label">Цена</span>
            <Coins n={item.price} />
          </div>
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <span className="mute">Баланс после покупки</span>
            <Coins n={after} size="sm" />
          </div>
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <span className="label">{DELIVERY[item.delivery]}</span>
            <span className="dim" style={{ fontSize: 12.5 }}>Осталось {fmtInt(left)}</span>
          </div>
          {needShipping && (
            <>
              <div className="divider" />
              <label className="field">
                <span>ФИО</span>
                <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Иван Иванов" />
              </label>
              <label className="field">
                <span>Телефон</span>
                <input className="input" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+7 900 000-00-00" inputMode="tel" />
              </label>
              <label className="field">
                <span>Адрес</span>
                <input className="input" value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Город, улица, дом, квартира" />
              </label>
              <label className="row" style={{ gap: 10, alignItems: 'flex-start', fontSize: 13 }}>
                <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} style={{ marginTop: 3 }} />
                <span className="mute">Согласен на обработку персональных данных</span>
              </label>
            </>
          )}
          <div className="row" style={{ gap: 10, marginTop: 4 }}>
            <button className="btn btn--ghost" style={{ flex: 1 }} onClick={() => setOpen(false)} disabled={busy}>Отмена</button>
            <button className="btn btn--primary" style={{ flex: 1 }} onClick={buy} disabled={busy || !formOk}>
              {busy ? 'Оформляем…' : 'Подтвердить'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

function Orders({ user }: { user: UserProfile | null }) {
  const { state } = useHub();
  return (
    <section className="card">
      <div className="card__head">
        <h2 className="h3">Мои заказы</h2>
        {state.orders.length > 0 && <span className="label">{fmtInt(state.orders.length)}</span>}
      </div>
      {!user ? (
        <p className="mute">Войдите, чтобы видеть свои заказы.</p>
      ) : state.orders.length === 0 ? (
        <p className="mute">Заказов пока нет. Обменяйте WMC на что-нибудь из магазина.</p>
      ) : (
        <div className="stack" style={{ gap: 0 }}>
          {state.orders.map((o) => {
            const st = STATUS[o.status];
            return (
              <div key={o.id} className="row" style={{
                justifyContent: 'space-between', gap: 12, padding: '12px 0',
                borderTop: '1px solid var(--line)', flexWrap: 'wrap',
              }}>
                <div style={{ minWidth: 0 }}>
                  <b style={{ display: 'block', fontSize: 14.5 }}>{o.title}</b>
                  <span className="dim" style={{ fontSize: 12.5 }}>{fmtDayTime(o.createdAt)}</span>
                </div>
                <div className="row" style={{ gap: 10 }}>
                  <Coins n={o.price} size="sm" />
                  <span className={`chip ${st.cls}`}>{st.label}</span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

export default function Store() {
  const { state } = useHub();
  const w = useWorld();
  const [cat, setCat] = useState<Category>('all');

  const filtered = useMemo(
    () => w.store.filter((i) => cat === 'all' || i.category === cat),
    [w.store, cat],
  );
  const featured = filtered.filter((i) => i.featured);
  const rest = filtered.filter((i) => !i.featured);

  return (
    <>
      <PageHead
        kicker="Обмен WMSCoin"
        title="Магазин"
        text="Меняйте заработанные монеты на мерч, билеты и впечатления."
        right={state.user ? (
          <div style={{ display: 'grid', gap: 6, justifyItems: 'start' }}>
            <span className="label">Баланс</span>
            <Coins n={state.user.coins} size="lg" />
          </div>
        ) : undefined}
      />

      <PackShopSection players={w.players} teams={w.teams} />

      <Seg value={cat} onChange={setCat} items={CATEGORIES} />

      {filtered.length === 0 ? (
        <Empty icon={I.bag} title="Категория пуста" text="В этой категории пока нет товаров. Загляните позже." />
      ) : (
        <>
          {featured.length > 0 && (
            <section className="stack">
              <div className="card__head" style={{ marginBottom: 0 }}>
                <h2 className="h3">Рекомендуем</h2>
              </div>
              <div className="grid g2">
                {featured.map((i) => <ItemCard key={i.id} item={i} wide />)}
              </div>
            </section>
          )}
          {rest.length > 0 && (
            <section className="stack">
              {featured.length > 0 && (
                <div className="card__head" style={{ marginBottom: 0 }}>
                  <h2 className="h3">Все товары</h2>
                </div>
              )}
              <div className="grid g4">
                {rest.map((i) => <ItemCard key={i.id} item={i} />)}
              </div>
            </section>
          )}
        </>
      )}

      <Orders user={state.user} />

      <p className="dim" style={{ fontSize: 12.5, maxWidth: '60ch' }}>
        WMC нельзя купить или вывести — только заработать в пикеме, фэнтези и активностях.
      </p>
    </>
  );
}
