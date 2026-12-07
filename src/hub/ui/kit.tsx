import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useHub } from '../api/hub';
import type { Player, Team } from '../api/types';
import { CountUp, DecryptedText } from './bits';
import { I } from './icons';

/* ---------------- formatting ---------------- */
export const fmtInt = (n: number) => Math.round(n).toLocaleString('ru-RU');
export const fmt1 = (n: number) => (Math.round(n * 10) / 10).toLocaleString('ru-RU', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const DAYS = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];
const MONTHS = ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
export const fmtTime = (iso: string) => new Date(iso).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
export const fmtDay = (iso: string) => { const d = new Date(iso); return `${d.getDate()} ${MONTHS[d.getMonth()]}, ${DAYS[d.getDay()]}`; };
export const fmtDayTime = (iso: string) => `${fmtDay(iso)} · ${fmtTime(iso)}`;
export function plural(n: number, one: string, few: string, many: string) {
  const a = Math.abs(n) % 100, b = a % 10;
  if (a > 10 && a < 20) return many;
  if (b > 1 && b < 5) return few;
  if (b === 1) return one;
  return many;
}

/* ---------------- brand ---------------- */
export function Logo({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="-27 0 236 100" aria-label="WMS">
      <defs><clipPath id="wms-c"><rect x="-60" y="0" width="340" height="100" /></clipPath></defs>
      <g transform="skewX(-14)" clipPath="url(#wms-c)" fill="none" stroke="currentColor" strokeWidth={14}>
        <polyline points="2,-16 21,116 40,30 59,116 78,-16 97,70 116,-16 135,116" strokeLinejoin="miter" strokeMiterlimit={14} />
        <polyline points="204,7 156,7 156,50 197,50 197,93 149,93" strokeLinejoin="bevel" />
      </g>
    </svg>
  );
}

/** WMSCoin glyph: hexagonal token with the signal wave. */
export function Coin({ size, className }: { size?: number; className?: string }) {
  return (
    <svg className={`coin ${className ?? ''}`} viewBox="0 0 32 32" style={size ? { width: size, height: size } : undefined} aria-hidden="true">
      <defs>
        <linearGradient id="coin-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffd36b" /><stop offset="0.55" stopColor="#ffb020" /><stop offset="1" stopColor="#e07a00" />
        </linearGradient>
      </defs>
      <path d="M16 1.5 28.6 8.75v14.5L16 30.5 3.4 23.25V8.75z" fill="url(#coin-g)" />
      <path d="M16 4.6 25.9 10.3v11.4L16 27.4 6.1 21.7V10.3z" fill="none" stroke="#7a3f00" strokeOpacity=".35" />
      <polyline points="8.5,12 11,20 13.5,14 16,20 18.5,12 21,20 23.5,12" fill="none" stroke="#3a1e00" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

export function Coins({ n, size = 'md' }: { n: number; size?: 'sm' | 'md' | 'lg' }) {
  const fs = size === 'lg' ? 'clamp(36px,4vw,56px)' : size === 'sm' ? '15px' : '20px';
  return (
    <span className="row" style={{ gap: 6, display: 'inline-flex' }}>
      <Coin />
      <span className="num" style={{ fontSize: fs, lineHeight: 1 }}><CountUp value={n} /></span>
    </span>
  );
}

/* ---------------- teams & players ---------------- */
export function TeamBadge({ team, size = 32 }: { team?: Team; size?: number }) {
  if (!team) return <span className="tbadge" style={{ width: size, height: size, background: 'var(--s3)', color: 'var(--dim)', fontSize: size * 0.34 }}>?</span>;
  if (team.logoUrl) {
    return (
      <span className="tbadge" style={{ width: size, height: size, background: team.color2 }}>
        <img src={team.logoUrl} alt="" style={{ width: '100%', height: '100%', objectFit: 'contain', padding: size * 0.08 }} />
      </span>
    );
  }
  return (
    <span className="tbadge" style={{ width: size, height: size, background: team.color, color: team.color2, fontSize: size * 0.36 }}>
      {team.short}
    </span>
  );
}

export function TeamName({ team, size = 28, short }: { team?: Team; size?: number; short?: boolean }) {
  return (
    <span className="trow">
      <TeamBadge team={team} size={size} />
      <span className="trow__name">{team ? (short ? team.short : team.name) : 'TBD'}</span>
    </span>
  );
}

export function PlayerAvatar({ player, team, size = 40 }: { player?: Player; team?: Team; size?: number }) {
  if (player?.photoUrl) {
    return (
      <span className="pav" style={{ width: size, height: size, background: team?.color ?? 'var(--s3)' }}>
        <img src={player.photoUrl} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: '50% 18%', position: 'relative' }} />
      </span>
    );
  }
  return (
    <span className="pav" style={{ width: size, height: size, background: team?.color ?? 'var(--s3)', color: team?.color2 ?? 'var(--bone)' }}>
      <span className="pav__n" style={{ fontSize: size * 0.46 }}>{player?.number ?? '?'}</span>
    </span>
  );
}

export function UserAvatar({ url, name, size = 36 }: { url?: string; name?: string; size?: number }) {
  if (url) return <img className="uav" src={url} alt="" width={size} height={size} style={{ width: size, height: size }} />;
  return <span className="uav" style={{ width: size, height: size, fontSize: size * 0.42 }}>{(name ?? '?').slice(0, 1).toUpperCase()}</span>;
}

/* ---------------- countdown ---------------- */
export function useNow(ms = 1000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), ms); return () => clearInterval(t); }, [ms]);
  return now;
}

export function Countdown({ to, compact }: { to: string; compact?: boolean }) {
  const now = useNow();
  let s = Math.max(0, Math.floor((Date.parse(to) - now) / 1000));
  const d = Math.floor(s / 86400); s -= d * 86400;
  const h = Math.floor(s / 3600); s -= h * 3600;
  const m = Math.floor(s / 60); s -= m * 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  if (compact) return <span className="mono">{d > 0 ? `${d}д ` : ''}{pad(h)}:{pad(m)}:{pad(s)}</span>;
  const cells = [[d, 'дн'], [h, 'ч'], [m, 'мин'], [s, 'сек']] as const;
  return (
    <span className="row" style={{ gap: 8 }}>
      {cells.map(([v, l]) => (
        <span key={l} style={{ display: 'grid', justifyItems: 'center', minWidth: 46, padding: '8px 6px', borderRadius: 2, background: 'var(--s2)', border: '1px solid var(--line2)' }}>
          <span className="num" style={{ fontSize: 26, lineHeight: 1 }}>{pad(v)}</span>
          <span className="label" style={{ fontSize: 9 }}>{l}</span>
        </span>
      ))}
    </span>
  );
}

/* ---------------- toasts ---------------- */
type Toast = { id: number; text: string; kind: 'ok' | 'err' | 'info' };
let pushToast: (t: Omit<Toast, 'id'>) => void = () => {};
export const toast = {
  ok: (text: string) => pushToast({ text, kind: 'ok' }),
  err: (text: string) => pushToast({ text, kind: 'err' }),
  info: (text: string) => pushToast({ text, kind: 'info' }),
};
export function Toasts() {
  const [items, setItems] = useState<Toast[]>([]);
  useEffect(() => {
    pushToast = (t) => {
      const id = Date.now() + Math.random();
      setItems((x) => [...x, { ...t, id }]);
      setTimeout(() => setItems((x) => x.filter((i) => i.id !== id)), 4200);
    };
  }, []);
  return createPortal(
    <div className="toasts" role="status" aria-live="polite">
      {items.map((t) => (
        <div key={t.id} className={`toast toast--${t.kind}`}>
          <span style={{ color: t.kind === 'err' ? 'var(--bad)' : t.kind === 'ok' ? 'var(--good)' : 'var(--accent)' }}>
            {t.kind === 'err' ? <I.x width={18} /> : t.kind === 'ok' ? <I.check width={18} /> : <I.info width={18} />}
          </span>
          <span>{t.text}</span>
        </div>
      ))}
    </div>,
    document.body,
  );
}

/** Wrap an async action: shows a toast on error, returns a busy flag. */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const run = async <T,>(fn: () => Promise<T>, okText?: string): Promise<T | undefined> => {
    setBusy(true);
    try { const r = await fn(); if (okText) toast.ok(okText); return r; }
    catch (e) { toast.err((e as Error).message || 'Что-то пошло не так'); return undefined; }
    finally { setBusy(false); }
  };
  return { busy, run };
}

/* ---------------- modal ---------------- */
export function Modal({ open, onClose, children, width }: { open: boolean; onClose: () => void; children: ReactNode; width?: number }) {
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', k); document.body.style.overflow = prev; };
  }, [open, onClose]);
  if (!open) return null;
  return createPortal(
    <div className="modal-scrim" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" style={width ? { width: `min(${width}px, 100%)` } : undefined}>{children}</div>
    </div>,
    document.body,
  );
}

/* ---------------- auth gate ---------------- */
export function SignInButton({ label = 'Войти через Google', block }: { label?: string; block?: boolean }) {
  const { api } = useHub();
  const { busy, run } = useAction();
  return (
    <button className={`btn btn--light ${block ? 'btn--block' : ''}`} disabled={busy} onClick={() => run(() => api!.signIn(), 'Вы вошли. +500 WMC за регистрацию')}>
      <I.google /> {busy ? 'Входим…' : label}
    </button>
  );
}

export function SignInCard({ title, text }: { title: string; text: string }) {
  return (
    <div className="card" style={{ display: 'grid', gap: 14, justifyItems: 'start', borderTop: '2px solid var(--accent)' }}>
      <span className="chip chip--accent"><I.lock width={12} /> Нужен вход</span>
      <h3 className="h2">{title}</h3>
      <p className="mute" style={{ maxWidth: '52ch' }}>{text}</p>
      <SignInButton />
    </div>
  );
}

/* ---------------- section head ---------------- */
export function PageHead({ kicker, title, text, right }: { kicker: string; title: ReactNode; text?: ReactNode; right?: ReactNode }) {
  return (
    <header className="phead rise">
      <div>
        <div className="phead__k label"><DecryptedText text={kicker} /></div>
        <h1 className="h1 rb-blur-in">{title}</h1>
        {text && <p>{text}</p>}
      </div>
      {right}
    </header>
  );
}

export function Seg<T extends string>({ value, onChange, items }: { value: T; onChange: (v: T) => void; items: { id: T; label: ReactNode }[] }) {
  return (
    <div className="seg" role="tablist">
      {items.map((i) => (
        <button key={i.id} role="tab" aria-selected={value === i.id} className={value === i.id ? 'on' : ''} onClick={() => onChange(i.id)}>{i.label}</button>
      ))}
    </div>
  );
}

/* ---------------- single-series bar chart with hover tooltip ---------------- */
export function Bars({ data, height = 150, unit = '', color = 'var(--accent)' }: {
  data: { label: string; value: number; sub?: string }[]; height?: number; unit?: string; color?: string;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const max = Math.max(1, ...data.map((d) => d.value));
  const ticks = [0, 0.5, 1].map((t) => Math.round(max * t));
  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <div style={{ display: 'grid', gridTemplateColumns: `28px repeat(${data.length}, minmax(0,1fr))`, alignItems: 'end', gap: 8, height }}>
        <div style={{ position: 'relative', height: '100%' }}>
          {ticks.map((t, i) => (
            <span key={i} className="mono dim" style={{ position: 'absolute', right: 0, bottom: `calc(${(t / max) * 100}% - 7px)`, fontSize: 10 }}>{t}</span>
          ))}
        </div>
        {data.map((d, i) => (
          <div key={d.label} style={{ position: 'relative', height: '100%', display: 'flex', alignItems: 'flex-end', cursor: 'default' }}
            onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} onFocus={() => setHover(i)} onBlur={() => setHover(null)} tabIndex={0}
            aria-label={`${d.label}: ${d.value}${unit}`}>
            <div style={{
              width: '100%', maxWidth: 56, margin: '0 auto', height: `${Math.max(2, (d.value / max) * 100)}%`, background: color,
              borderRadius: '2px 2px 0 0', opacity: hover === null || hover === i ? 1 : 0.45, transition: 'opacity .2s, height .6s var(--ease)',
            }} />
            {hover === i && (
              <div style={{
                position: 'absolute', bottom: `calc(${(d.value / max) * 100}% + 8px)`, left: '50%', transform: 'translateX(-50%)', zIndex: 2,
                background: 'var(--s3)', border: '1px solid var(--line2)', borderRadius: 2, padding: '6px 9px', whiteSpace: 'nowrap', pointerEvents: 'none',
              }}>
                <div className="mono" style={{ fontSize: 12, fontWeight: 700 }}>{fmt1(d.value)}{unit}</div>
                <div className="dim" style={{ fontSize: 11 }}>{d.sub ?? d.label}</div>
              </div>
            )}
          </div>
        ))}
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: `28px repeat(${data.length}, minmax(0,1fr))`, gap: 8, marginTop: 8, borderTop: '1px solid var(--line)', paddingTop: 8 }}>
        <span />
        {data.map((d) => <span key={d.label} className="label" style={{ textAlign: 'center', fontSize: 9.5 }}>{d.label}</span>)}
      </div>
    </div>
  );
}

export function Empty({ icon: Icon = I.info, title, text, action }: { icon?: (p: object) => ReactNode; title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="empty">
      <Icon />
      <div className="h3" style={{ color: 'var(--text)' }}>{title}</div>
      {text && <p style={{ maxWidth: '44ch' }}>{text}</p>}
      {action}
    </div>
  );
}
