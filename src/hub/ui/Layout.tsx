import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, ScrollRestoration, useLocation } from 'react-router';
import { useHub } from '../api/hub';
import { DEMO_PHASES } from '../api/demo-data';
import { I, type IconName } from './icons';
import { Coin, Logo, Seg, SignInButton, Toasts, UserAvatar, fmtInt, useAction } from './kit';

interface NavItem { to: string; label: string; icon: IconName; end?: boolean }
const NAV: { title: string; items: NavItem[] }[] = [
  { title: 'Обзор', items: [
    { to: '/', label: 'Главная', icon: 'home', end: true },
    { to: '/matches', label: 'Матчи', icon: 'calendar' },
    { to: '/standings', label: 'Таблицы', icon: 'table' },
    { to: '/teams', label: 'Команды', icon: 'shield' },
    { to: '/players', label: 'Игроки', icon: 'users' },
  ] },
  { title: 'Играть', items: [
    { to: '/pickem', label: 'Пикем', icon: 'bracket' },
    { to: '/fantasy', label: 'Фэнтези', icon: 'star' },
    { to: '/giveaway', label: 'Розыгрыш авто', icon: 'car' },
    { to: '/store', label: 'Магазин', icon: 'bag' },
  ] },
  { title: 'Ивент', items: [
    { to: '/about', label: 'Об игре', icon: 'info' },
    { to: '/leaderboard', label: 'Рейтинг фанатов', icon: 'trophy' },
  ] },
];
const ALL = NAV.flatMap((g) => g.items);
const TABS: NavItem[] = [ALL[0], ALL[1], ALL[5], ALL[6]];

function useTitle() {
  const { pathname } = useLocation();
  const p = pathname.replace(/^\/hub/, '') || '/';
  if (p.startsWith('/me')) return 'Личный кабинет';
  if (p.startsWith('/admin')) return 'Админка';
  if (p.startsWith('/u/')) return 'Профиль болельщика';
  const hit = [...ALL].sort((a, b) => b.to.length - a.to.length).find((n) => (n.to === '/' ? p === '/' : p.startsWith(n.to)));
  return hit?.label ?? 'WMS Hub';
}

function DemoBar() {
  const { state, api } = useHub();
  const { busy, run } = useAction();
  if (api?.mode !== 'demo' || !state.demo) return null;
  const d = state.demo;
  const setPhase = (v: typeof d.phase) => {
    if (d.customized && !window.confirm('Смена этапа пересоберёт данные и сбросит правки из админки. Продолжить?')) return;
    api.setDemoPhase?.(v);
  };
  return (
    <div className="demobar">
      <b>Демо</b>
      <span>Данные вымышленные и хранятся в этом браузере. Этап:</span>
      <Seg value={d.phase} onChange={setPhase} items={DEMO_PHASES.map((x) => ({ id: x.id, label: x.label }))} />
      <label className="chip" style={{ cursor: 'pointer', gap: 8 }} title="Снимает дедлайны и даёт права админа">
        <input type="checkbox" checked={d.unlocked} onChange={(e) => api.setUnlocked?.(e.target.checked)} style={{ accentColor: 'var(--accent)' }} />
        Открыть всё
      </label>
      {state.user && d.unlocked && (
        <button className="btn btn--sm btn--ghost" disabled={busy} onClick={() => run(() => api.admin!.grantCoins(10000, 'Тестовое пополнение'), '+10 000 WMC')}>+10 000 WMC</button>
      )}
      <button className="btn btn--sm btn--ghost" onClick={() => window.confirm('Сбросить демо полностью: профиль, монеты, прогнозы, правки админки?') && api.resetDemo?.()}>Сбросить демо</button>
    </div>
  );
}

function UserCorner() {
  const { state } = useHub();
  if (!state.user) return <SignInButton label="Войти" />;
  return (
    <>
      <Link to="/me" className="coin-pill" aria-label={`Баланс ${state.user.coins} WMC`}>
        <Coin /> <b>{fmtInt(state.user.coins)}</b>
      </Link>
      <Link to="/me" aria-label="Личный кабинет"><UserAvatar url={state.user.avatarUrl} name={state.user.nickname} size={38} /></Link>
    </>
  );
}

export function Layout() {
  const { state } = useHub();
  const title = useTitle();
  const [more, setMore] = useState(false);
  const { pathname } = useLocation();
  useEffect(() => setMore(false), [pathname]);
  useEffect(() => { document.title = `${title} · WMS Hub`; }, [title]);

  const live = state.world?.matches.some((m) => m.status === 'live');
  const pickemOpen = state.world?.pickem.some((s) => Date.now() >= Date.parse(s.opensAt) && Date.now() < Date.parse(s.locksAt));

  const tag = (to: string) => (to === '/matches' && live ? <span className="tag live">LIVE</span>
    : to === '/pickem' && pickemOpen ? <span className="tag">ОТКРЫТ</span> : null);

  return (
    <div className="shell">
      <aside className="side">
        <Link to="/" className="side__brand" aria-label="WMS Hub"><Logo /><span>Hub</span></Link>
        {state.world && (
          <div className="side__event">
            <span className="label">Текущий ивент</span>
            <b>{state.world.event.name}</b>
            <span className="dim" style={{ fontSize: 12.5 }}>{state.world.event.season}</span>
          </div>
        )}
        {NAV.map((g) => (
          <nav key={g.title} className="side__group" aria-label={g.title}>
            <span className="label">{g.title}</span>
            {g.items.map((n) => {
              const Icon = I[n.icon];
              return (
                <NavLink key={n.to} to={n.to} end={n.end} className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
                  <Icon /> {n.label} {tag(n.to)}
                </NavLink>
              );
            })}
          </nav>
        ))}
        {state.user?.role === 'admin' && (
          <nav className="side__group" aria-label="Управление">
            <span className="label">Управление</span>
            <NavLink to="/admin" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}><I.edit /> Админка</NavLink>
          </nav>
        )}
        <div className="side__foot">
          <a href="/" className="side__back"><I.back width={16} /> На сайт WMS</a>
        </div>
      </aside>

      <div className="main">
        <header className="top">
          <Link to="/" className="top__brand" aria-label="WMS Hub"><Logo /></Link>
          <h1 className="top__title">{title}</h1>
          <div className="top__right"><UserCorner /></div>
        </header>
        <DemoBar />
        <main className="page" key={pathname}>
          <Outlet />
        </main>
      </div>

      <nav className="tabbar" aria-label="Навигация">
        {TABS.map((n) => {
          const Icon = I[n.icon];
          return <NavLink key={n.to} to={n.to} end={n.end} className={({ isActive }) => (isActive ? 'active' : '')}><Icon />{n.label}</NavLink>;
        })}
        <button onClick={() => setMore(true)} className={more ? 'active' : ''}><I.grid />Ещё</button>
      </nav>
      {more && (
        <>
          <div className="sheet-scrim" onClick={() => setMore(false)} />
          <div className="sheet" role="dialog" aria-label="Все разделы">
            <div className="sheet__grab" />
            <div className="sheet__grid">
              {ALL.filter((n) => !TABS.includes(n)).map((n) => {
                const Icon = I[n.icon];
                return <Link key={n.to} to={n.to}><Icon />{n.label}</Link>;
              })}
              <Link to="/me"><I.user />Кабинет</Link>
              {state.user?.role === 'admin' && <Link to="/admin"><I.edit />Админка</Link>}
              <a href="/"><I.back />Сайт WMS</a>
            </div>
          </div>
        </>
      )}
      <Toasts />
      <ScrollRestoration />
    </div>
  );
}
