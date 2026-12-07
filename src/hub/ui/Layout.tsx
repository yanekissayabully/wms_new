import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, ScrollRestoration, useLocation } from 'react-router';
import { useHub } from '../api/hub';
import { DEMO_PHASES } from '../api/demo-data';
import { I, type IconName } from './icons';
import { ClickSpark, CountUp } from './bits';
import { Coin, Logo, Seg, SignInButton, TeamBadge, Toasts, UserAvatar, fmtInt, useAction } from './kit';

interface NavItem { to: string; label: string; icon: IconName; end?: boolean }

const TOP_NAV: NavItem[] = [
  { to: '/news', label: 'Новости', icon: 'news' },
  { to: '/matches', label: 'Матчи', icon: 'calendar' },
  { to: '/standings', label: 'Таблицы', icon: 'table' },
  { to: '/teams', label: 'Команды', icon: 'shield' },
  { to: '/players', label: 'Игроки', icon: 'users' },
  { to: '/pickem', label: 'Пикем', icon: 'bracket' },
  { to: '/fantasy', label: 'Фэнтези', icon: 'star' },
  { to: '/giveaway', label: 'Розыгрыш', icon: 'car' },
  { to: '/store', label: 'Магазин', icon: 'bag' },
];

const EXTRA_NAV: NavItem[] = [
  { to: '/buzzer', label: '3D Броски', icon: 'target' },
  { to: '/compare', label: 'Сравнение 1v1', icon: 'swap' },
  { to: '/checkin', label: 'QR-чек-ин арены', icon: 'check' },
  { to: '/about', label: 'Об игре', icon: 'info' },
  { to: '/leaderboard', label: 'Рейтинг', icon: 'trophy' },
];

const ALL: NavItem[] = [{ to: '/', label: 'Главная', icon: 'home', end: true }, ...TOP_NAV, ...EXTRA_NAV];
const TABS: NavItem[] = [ALL[0], TOP_NAV[1], TOP_NAV[5], TOP_NAV[6]];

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
      <div className="demobar__in">
        <b>Демо</b>
        <span>Этап:</span>
        <Seg value={d.phase} onChange={setPhase} items={DEMO_PHASES.map((x) => ({ id: x.id, label: x.label }))} />
        <label className="chip" style={{ cursor: 'pointer', gap: 8 }} title="Снимает дедлайны и даёт права админа">
          <input type="checkbox" checked={d.unlocked} onChange={(e) => api.setUnlocked?.(e.target.checked)} style={{ accentColor: 'var(--accent)' }} />
          Открыть всё
        </label>
        {state.user && d.unlocked && (
          <button className="btn btn--sm btn--ghost" disabled={busy} onClick={() => run(() => api.admin!.grantCoins(10000, 'Тестовое пополнение'), '+10 000 WMC')}>+10 000 WMC</button>
        )}
        <button className="btn btn--sm btn--ghost" onClick={() => window.confirm('Сбросить демо полностью: профиль, монеты, прогнозы, правки админки?') && api.resetDemo?.()}>Сбросить</button>
      </div>
    </div>
  );
}

function UserCorner() {
  const { state } = useHub();
  if (!state.user) return <SignInButton label="Войти" />;
  return (
    <>
      <Link to="/me" className="coin-pill" aria-label={`Баланс ${state.user.coins} WMC`}>
        <Coin /> <b><CountUp value={state.user.coins} /></b>
      </Link>
      <Link to="/me" aria-label="Личный кабинет"><UserAvatar url={state.user.avatarUrl} name={state.user.nickname} size={36} /></Link>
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

  const w = state.world;
  const liveMatch = w?.matches.find((m) => m.status === 'live');
  const pickemOpen = w?.pickem.some((s) => Date.now() >= Date.parse(s.opensAt) && Date.now() < Date.parse(s.locksAt));
  const teamOf = (id?: string | null) => w?.teams.find((t) => t.id === id);

  return (
    <div className="shell">
      <ClickSpark />
      <header className="nav">
        <div className="nav__in">
          <Link to="/" className="nav__brand" aria-label="WMS Hub">
            <Logo />
            <span>Hub</span>
          </Link>

          <nav className="nav__links" aria-label="Разделы хаба">
            {TOP_NAV.map((n) => (
              <NavLink key={n.to} to={n.to} end={n.end} className={({ isActive }) => `nav__a ${isActive ? 'active' : ''}`}>
                <span>{n.label}</span>
                {n.to === '/matches' && liveMatch && <i className="nav__dot nav__dot--live" aria-label="Идёт матч" />}
                {n.to === '/pickem' && pickemOpen && <i className="nav__dot" aria-label="Открыт" />}
              </NavLink>
            ))}
          </nav>

          <div className="nav__right">
            {state.user?.role === 'admin' && (
              <NavLink to="/admin" className={({ isActive }) => `nav__util ${isActive ? 'active' : ''}`} title="Админка">
                <I.edit width={16} />
                <span>Админ</span>
              </NavLink>
            )}
            <UserCorner />
          </div>
        </div>
      </header>

      {w && (
        <div className="subbar">
          <div className="subbar__in">
            <div className="subbar__left">
              <Link to="/about" className="subbar__event">
                <span className="subbar__dot" />
                <b>{w.event.name}</b>
                <span className="dim">· {w.event.season} · {w.event.venue.city}</span>
              </Link>
              {liveMatch && (
                <Link to={`/matches/${liveMatch.id}`} className="subbar__live">
                  <span className="chip chip--live" style={{ height: 22, padding: '0 8px' }}>LIVE</span>
                  <TeamBadge team={teamOf(liveMatch.homeId)} size={18} />
                  <b>{teamOf(liveMatch.homeId)?.short}</b>
                  <span className="mono">{liveMatch.score?.home ?? 0}:{liveMatch.score?.away ?? 0}</span>
                  <b>{teamOf(liveMatch.awayId)?.short}</b>
                  <TeamBadge team={teamOf(liveMatch.awayId)} size={18} />
                  {liveMatch.liveClock && <span className="dim mono">{liveMatch.liveClock}</span>}
                </Link>
              )}
            </div>
            <div className="subbar__right">
              <NavLink to="/buzzer" className={({ isActive }) => `subbar__a ${isActive ? 'active' : ''}`} style={{ color: 'var(--accent)' }}>3D Броски</NavLink>
              <NavLink to="/compare" className={({ isActive }) => `subbar__a ${isActive ? 'active' : ''}`}>VS Игроки</NavLink>
              <NavLink to="/leaderboard" className={({ isActive }) => `subbar__a ${isActive ? 'active' : ''}`}>Рейтинг</NavLink>
              <NavLink to="/about" className={({ isActive }) => `subbar__a ${isActive ? 'active' : ''}`}>Об игре</NavLink>
              <a href="/" className="subbar__a subbar__back"><I.back width={13} /> Сайт WMS</a>
            </div>
          </div>
        </div>
      )}

      <DemoBar />

      <main className="page" key={pathname}>
        <Outlet />
      </main>

      <footer className="hfoot">
        <div className="hfoot__in">
          <span className="row" style={{ gap: 10 }}>
            <Logo className="hfoot__logo" />
            <span className="dim" style={{ fontSize: 12.5 }}>World Media Sport · {w?.event.name}</span>
          </span>
          <span className="hfoot__links">
            <Link to="/news">Новости</Link>
            <Link to="/matches">Матчи</Link>
            <Link to="/standings">Таблицы</Link>
            <Link to="/about">Об игре</Link>
            <a href="/">Лендинг WMS</a>
          </span>
        </div>
      </footer>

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
