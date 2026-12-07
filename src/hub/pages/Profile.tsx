import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { Link } from 'react-router';
import { NICK_RE } from '../api/adapter';
import { useHub, useWorld } from '../api/hub';
import type { OrderStatus } from '../api/types';
import { I } from '../ui/icons';
import { Coins, PageHead, SignInCard, TeamBadge, UserAvatar, fmtDayTime, fmtInt, toast, useAction } from '../ui/kit';
import { HoloCard, loadCards } from '../ui/HoloCard';

const ORDER_STATUS: Record<OrderStatus, { label: string; cls: string }> = {
  new: { label: 'Новый', cls: 'chip--accent' },
  confirmed: { label: 'Подтверждён', cls: '' },
  ready: { label: 'Готов к выдаче', cls: 'chip--good' },
  shipped: { label: 'Отправлен', cls: '' },
  done: { label: 'Получен', cls: 'chip--good' },
  cancelled: { label: 'Отменён', cls: 'chip--bad' },
};

const BADGE_LABEL: Record<string, string> = {
  early: 'Ранний болельщик',
  pickem: 'Первый прогноз',
  perfect: 'Идеальная группа',
  arena: 'Был на арене',
};
const FUTURE_BADGES = ['Первый прогноз', 'Идеальная группа', 'Был на арене'];

const MAX_AVATAR = 5 * 1024 * 1024;
const BIO_MAX = 160;

export default function Profile() {
  const { state, api } = useHub();
  const w = useWorld();
  const { busy, run } = useAction();

  const u = state.user;
  const uid = u?.uid ?? null;
  const [editingNick, setEditingNick] = useState(false);
  const [nickDraft, setNickDraft] = useState('');
  const [bio, setBio] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setBio(state.user?.bio ?? '');
    setEditingNick(false);
  }, [uid]);

  const onAvatar = (e: ChangeEvent<HTMLInputElement>) => {
    const input = e.target;
    const f = input.files?.[0];
    input.value = '';
    if (!f || !api) return;
    if (f.size > MAX_AVATAR) { toast.err('Файл больше 5 МБ — выберите фото поменьше'); return; }
    const reader = new FileReader();
    reader.onerror = () => toast.err('Не удалось прочитать файл');
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => toast.err('Это не изображение');
      img.onload = () => {
        const c = document.createElement('canvas');
        c.width = 256;
        c.height = 256;
        const ctx = c.getContext('2d');
        if (!ctx) { toast.err('Браузер не смог обработать фото'); return; }
        const side = Math.min(img.naturalWidth, img.naturalHeight);
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, 256, 256);
        void run(() => api.updateProfile({ avatarUrl: c.toDataURL('image/jpeg', 0.85) }), 'Фото обновлено');
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(f);
  };

  if (!u) {
    return (
      <SignInCard
        title="Личный кабинет"
        text="Войдите через Google — и получите +500 WMC на первый прогноз. Здесь живут ваш баланс, история монет, заказы и ачивки."
      />
    );
  }

  const earned = state.ledger.filter((e) => e.amount > 0).reduce((a, e) => a + e.amount, 0);
  const spent = state.ledger.filter((e) => e.amount < 0).reduce((a, e) => a - e.amount, 0);
  const myCards = loadCards();
  const profileDone = !!u.avatarUrl && !!u.bio.trim();
  const myBadges = u.badges.map((b) => BADGE_LABEL[b] ?? b);
  const futureBadges = FUTURE_BADGES.filter((b) => !myBadges.includes(b));

  const saveNick = () => {
    const n = nickDraft.trim();
    if (!NICK_RE.test(n)) { toast.err('Ник: 3–20 символов — буквы, цифры и _'); return; }
    void run(async () => { await api!.setNickname(n); setEditingNick(false); }, 'Ник обновлён');
  };
  const saveBio = () => {
    void run(async () => { await api!.updateProfile({ bio: bio.trim() }); }, 'Био сохранено');
  };
  const setFav = (id: string) => { void run(() => api!.updateProfile({ favTeamId: id }), 'Любимая команда сохранена'); };

  return (
    <>
      <PageHead kicker="Аккаунт" title="Личный кабинет" right={<Coins n={u.coins} />} />

      <div className="grid g-main">
        {/* ------- левая колонка: профиль ------- */}
        <section className="card" style={{ display: 'grid', gap: 20, alignContent: 'start' }}>
          <div className="row" style={{ gap: 18, flexWrap: 'wrap' }}>
            <UserAvatar url={u.avatarUrl} name={u.nickname} size={112} />
            <div className="stack" style={{ gap: 8 }}>
              <span className="label">Фото профиля</span>
              <button className="btn btn--light btn--sm" onClick={() => fileRef.current?.click()}>
                <I.camera width={14} /> Сменить фото
              </button>
              <span className="dim" style={{ fontSize: 12, maxWidth: '26ch' }}>JPG или PNG до 5 МБ — обрежем в квадрат 256×256</span>
            </div>
            <input ref={fileRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={onAvatar} />
          </div>

          {!profileDone && (
            <div className="row" style={{
              justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', padding: '12px 14px', borderRadius: 14,
              background: 'linear-gradient(120deg, rgba(255,176,32,.16), transparent 60%), var(--s2)', border: '1px solid rgba(255,176,32,.32)',
            }}>
              <span className="row" style={{ gap: 10 }}>
                <span className="num" style={{ fontSize: 22, color: 'var(--accent)' }}>+100</span>
                <span style={{ fontSize: 13.5 }}><b>WMC за заполненный профиль</b><br /><span className="mute">Добавьте фото и био</span></span>
              </span>
              <span className="chip chip--accent">Не получено</span>
            </div>
          )}

          <div>
            <div className="label" style={{ marginBottom: 6 }}>Ник</div>
            {editingNick ? (
              <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
                <input
                  className="input" autoFocus maxLength={20} value={nickDraft}
                  onChange={(e) => setNickDraft(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') saveNick(); if (e.key === 'Escape') setEditingNick(false); }}
                  style={{ maxWidth: 240, height: 40 }}
                />
                <button className="btn btn--primary btn--sm" disabled={busy || !NICK_RE.test(nickDraft.trim())} onClick={saveNick}>Сохранить</button>
                <button className="btn btn--ghost btn--sm" onClick={() => setEditingNick(false)}>Отмена</button>
              </div>
            ) : (
              <div className="row" style={{ gap: 10, flexWrap: 'wrap' }}>
                <b style={{ fontSize: 20 }}>{u.nickname}</b>
                <button className="btn btn--ghost btn--sm" onClick={() => { setNickDraft(u.nickname); setEditingNick(true); }}>
                  <I.edit width={13} /> Изменить
                </button>
              </div>
            )}
            <div className="dim" style={{ fontSize: 12, marginTop: 6 }}>3–20 символов, раз в 30 дней</div>
          </div>

          <div className="field">
            <span>Био</span>
            <textarea
              className="input" maxLength={BIO_MAX} value={bio} onChange={(e) => setBio(e.target.value)}
              placeholder="Расскажите о себе — например, за кого болеете"
              style={{ height: 'auto', minHeight: 96, padding: '10px 14px', resize: 'vertical', lineHeight: 1.45, fontSize: 14, fontFamily: 'inherit' }}
            />
            <div className="row" style={{ justifyContent: 'space-between' }}>
              <span className="mono dim">{bio.length}/{BIO_MAX}</span>
              <button className="btn btn--primary btn--sm" disabled={busy || bio.trim() === u.bio} onClick={saveBio}>Сохранить</button>
            </div>
          </div>

          <div className="field">
            <span>Любимая команда</span>
            <div className="grid g4" style={{ gap: 10 }}>
              {w.teams.map((t) => {
                const sel = u.favTeamId === t.id;
                return (
                  <button key={t.id} disabled={busy} onClick={() => setFav(t.id)} aria-pressed={sel}
                    style={{
                      display: 'grid', justifyItems: 'center', gap: 6, padding: '10px 4px', borderRadius: 14, cursor: 'pointer',
                      background: sel ? 'var(--s2)' : 'transparent', border: `1px solid ${sel ? 'var(--line2)' : 'var(--line)'}`,
                      outline: sel ? '2px solid var(--accent)' : 'none',
                    }}>
                    <TeamBadge team={t} size={44} />
                    <span className="label" style={{ fontSize: 9.5 }}>{t.short}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <Link to={`/u/${u.nickname}`} className="row" style={{ gap: 8, color: 'var(--accent)', fontWeight: 600, fontSize: 14 }}>
            Публичный профиль <I.external width={15} />
          </Link>

          <div className="divider" />
          <button className="btn btn--ghost btn--block" disabled={busy} onClick={() => void run(() => api!.signOut(), 'Вы вышли')}>
            <I.logout width={15} /> Выйти
          </button>
        </section>

        {/* ------- правая колонка ------- */}
        <div className="stack">
          <section className="card" style={{ display: 'grid', gap: 12, background: 'linear-gradient(160deg, rgba(255,176,32,.14), transparent 55%), var(--s1)' }}>
            <span className="label">Баланс WMC</span>
            <Coins n={u.coins} size="lg" />
            <div className="row" style={{ justifyContent: 'space-between', fontSize: 13.5 }}>
              <span className="mute">Заработано</span>
              <span className="mono" style={{ color: 'var(--good)' }}>+{fmtInt(earned)}</span>
            </div>
            <div className="row" style={{ justifyContent: 'space-between', fontSize: 13.5 }}>
              <span className="mute">Потрачено</span>
              <span className="mono">−{fmtInt(spent)}</span>
            </div>
            <div className="row" style={{ gap: 8 }}>
              <Link to="/store" className="btn btn--light btn--sm" style={{ flex: 1 }}>Магазин <I.arrow /></Link>
              <Link to="/checkin" className="btn btn--ghost btn--sm" style={{ flex: 1 }}>QR-чек-ин</Link>
            </div>
          </section>

          <section className="card" style={{ display: 'grid', gap: 12, borderTop: '2px solid var(--accent)' }}>
            <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
              <span className="label">Приведи друга</span>
              <span className="chip chip--accent">+250 WMC каждому</span>
            </div>
            <p className="mute" style={{ fontSize: 13 }}>
              Скинь другу свою ссылку — как только он войдёт через Google, вы оба получите по <b>+250 WMC</b> на прогнозы и магазин.
            </p>
            <div className="row" style={{ gap: 8 }}>
              <input
                className="input mono"
                readOnly
                style={{ flex: 1, fontSize: 12 }}
                value={`${window.location.origin}/hub/?ref=${u.uid}`}
                onFocus={(e) => e.currentTarget.select()}
              />
              <button
                type="button"
                className="btn btn--primary btn--sm"
                onClick={() => {
                  const link = `${window.location.origin}/hub/?ref=${u.uid}`;
                  navigator.clipboard?.writeText(link).then(() => toast.ok('Ссылка скопирована!')).catch(() => toast.err('Не удалось скопировать'));
                }}
              >
                Копировать
              </button>
            </div>
            <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', fontSize: 13 }}>
              <span className="mute">Приглашено друзей: <b className="mono">{fmtInt(u.referralsCount ?? 0)}</b></span>
              <a
                className="btn btn--sm btn--ghost"
                href={`https://t.me/share/url?url=${encodeURIComponent(`${window.location.origin}/hub/?ref=${u.uid}`)}&text=${encodeURIComponent('Залетай в WMS Hub — забирай +750 WMC на старте, прогнозы, фэнтези и розыгрыш KIA K4!')}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                Поделиться в Telegram
              </a>
            </div>
          </section>

          <section className="card">
            <div className="card__head"><h2 className="h3">История монет</h2></div>
            {state.ledger.length === 0 ? (
              <p className="mute">Операций пока нет — сделайте прогноз или соберите фэнтези-состав.</p>
            ) : (
              <div className="stack" style={{ gap: 0, maxHeight: 320, overflowY: 'auto' }}>
                {state.ledger.map((e) => (
                  <div key={e.id} className="row" style={{ justifyContent: 'space-between', gap: 10, padding: '9px 0', borderBottom: '1px solid var(--line)' }}>
                    <span style={{ display: 'grid', gap: 2, minWidth: 0 }}>
                      <span style={{ fontWeight: 600, fontSize: 13.5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{e.title}</span>
                      <span className="label" style={{ fontSize: 9.5 }}>{fmtDayTime(e.createdAt)}</span>
                    </span>
                    <span className="mono" style={{ flex: 'none', fontSize: 13.5, color: e.amount > 0 ? 'var(--good)' : 'var(--text)' }}>
                      {e.amount > 0 ? '+' : '−'}{fmtInt(Math.abs(e.amount))}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="card">
            <div className="card__head">
              <h2 className="h3">Мои заказы</h2>
              <Link to="/store" className="card__more">Магазин <I.arrow width={14} /></Link>
            </div>
            {state.orders.length === 0 ? (
              <p className="mute">Заказов пока нет.</p>
            ) : (
              <div className="stack">
                {state.orders.map((o) => {
                  const st = ORDER_STATUS[o.status];
                  return (
                    <div key={o.id} className="row" style={{ justifyContent: 'space-between', gap: 10, alignItems: 'flex-start' }}>
                      <span style={{ display: 'grid', gap: 3, minWidth: 0 }}>
                        <b style={{ fontSize: 14 }}>{o.title}</b>
                        <span className="label" style={{ fontSize: 9.5 }}>{fmtDayTime(o.createdAt)}</span>
                      </span>
                      <span className="row" style={{ gap: 8, flex: 'none' }}>
                        <span className="mono" style={{ fontSize: 13 }}>{fmtInt(o.price)} <span className="dim">WMC</span></span>
                        <span className={`chip ${st.cls}`} style={{ fontSize: 9.5 }}>{st.label}</span>
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <section className="card">
            <div className="card__head">
              <h2 className="h3">Коллекция 3D-карточек · {myCards.length}</h2>
              <Link to="/store" className="card__more">Открыть паки <I.arrow width={14} /></Link>
            </div>
            {myCards.length === 0 ? (
              <p className="mute">Карточек пока нет — откройте бесплатный стартовый пак в магазине.</p>
            ) : (
              <div className="grid g3" style={{ gap: 10 }}>
                {myCards.slice(0, 6).map((c) => {
                  const p = w.player(c.playerId);
                  return p ? <HoloCard key={c.uid} player={p} team={w.team(p.teamId)} rarity={c.rarity} compact /> : null;
                })}
              </div>
            )}
          </section>

          <section className="card">
            <div className="card__head"><h2 className="h3">Ачивки</h2></div>
            {myBadges.length === 0 ? (
              <p className="mute">Ачивок пока нет — начните с пикема.</p>
            ) : (
              <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
                {myBadges.map((b) => (
                  <span key={b} className="chip chip--good"><I.check width={12} /> {b}</span>
                ))}
              </div>
            )}
            {futureBadges.length > 0 && (
              <>
                <div className="label" style={{ margin: '16px 0 8px' }}>Скоро</div>
                <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
                  {futureBadges.map((b) => (
                    <span key={b} className="chip dim" style={{ opacity: 0.55 }}><I.lock width={12} /> {b}</span>
                  ))}
                </div>
              </>
            )}
          </section>
        </div>
      </div>
    </>
  );
}
