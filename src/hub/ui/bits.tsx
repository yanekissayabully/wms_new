// ReactBits-inspired micro-interactions tuned for WMS dark broadcast aesthetic.
// Self-contained module — respects prefers-reduced-motion and never alters layout structure.
import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react';

const prefersReduced = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------------- 1. CountUp (smooth tabular numbers) ---------------- */
export function CountUp({
  value,
  duration = 520,
  format = (n: number) => Math.round(n).toLocaleString('ru-RU'),
  className,
}: {
  value: number;
  duration?: number;
  format?: (n: number) => string;
  className?: string;
}) {
  const [display, setDisplay] = useState(value);
  const fromRef = useRef(value);

  useEffect(() => {
    const startVal = fromRef.current;
    if (startVal === value || prefersReduced()) {
      fromRef.current = value;
      setDisplay(value);
      return;
    }
    let raf = 0;
    const t0 = performance.now();
    const step = (now: number) => {
      const p = Math.min(1, (now - t0) / duration);
      // easeOutExpo for snappy broadcast counter feel
      const eased = p === 1 ? 1 : 1 - Math.pow(2, -10 * p);
      const cur = startVal + (value - startVal) * eased;
      setDisplay(cur);
      if (p < 1) {
        raf = requestAnimationFrame(step);
      } else {
        fromRef.current = value;
        setDisplay(value);
      }
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value, duration]);

  return <span className={`rb-countup ${className ?? ''}`}>{format(display)}</span>;
}

/* ---------------- 2. DecryptedText (sports scoreboard scramble) ---------------- */
const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789/·';

export function DecryptedText({ text, className }: { text: string; className?: string }) {
  const [out, setOut] = useState(text);

  useEffect(() => {
    if (prefersReduced() || !text) {
      setOut(text);
      return;
    }
    let frame = 0;
    const total = Math.min(16, Math.max(8, text.length));
    let raf = 0;
    let last = 0;
    const tick = (now: number) => {
      if (now - last >= 26) {
        last = now;
        frame++;
        const revealed = Math.floor((frame / total) * text.length);
        let next = '';
        for (let i = 0; i < text.length; i++) {
          const ch = text[i];
          if (i < revealed || ch === ' ' || ch === '·' || ch === '—') {
            next += ch;
          } else {
            next += GLYPHS[(i * 7 + frame * 3) % GLYPHS.length];
          }
        }
        setOut(next);
      }
      if (frame < total) {
        raf = requestAnimationFrame(tick);
      } else {
        setOut(text);
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [text]);

  return <span className={className}>{out}</span>;
}

/* ---------------- 3. ShinyText (metallic broadcast light sweep) ---------------- */
export function ShinyText({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={`rb-shiny ${className ?? ''}`}>{children}</span>;
}

/* ---------------- 4. SpotlightOverlay (cursor-tracking radial glow) ---------------- */
export function useSpotlight() {
  const onMouseMove = (e: MouseEvent<HTMLElement>) => {
    const el = e.currentTarget;
    const r = el.getBoundingClientRect();
    el.style.setProperty('--mx', `${e.clientX - r.left}px`);
    el.style.setProperty('--my', `${e.clientY - r.top}px`);
  };
  return { onMouseMove };
}

/* ---------------- 5. ClickSpark (crisp micro-sparks on click) ---------------- */
interface Spark {
  x: number;
  y: number;
  angle: number;
  t0: number;
  color: string;
}

export function ClickSpark() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (prefersReduced()) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const sparks: Spark[] = [];
    let raf = 0;
    const DURATION = 320;
    const RAYS = 8;
    const RADIUS = 22;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = window.innerWidth * dpr;
      canvas.height = window.innerHeight * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const draw = (now: number) => {
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      for (let i = sparks.length - 1; i >= 0; i--) {
        const sp = sparks[i];
        const elapsed = now - sp.t0;
        if (elapsed >= DURATION) {
          sparks.splice(i, 1);
          continue;
        }
        const p = elapsed / DURATION;
        const eased = 1 - Math.pow(1 - p, 3);
        const dist = eased * RADIUS;
        const len = (1 - eased) * 7;
        const x1 = sp.x + Math.cos(sp.angle) * dist;
        const y1 = sp.y + Math.sin(sp.angle) * dist;
        const x2 = sp.x + Math.cos(sp.angle) * (dist + len);
        const y2 = sp.y + Math.sin(sp.angle) * (dist + len);
        ctx.strokeStyle = sp.color;
        ctx.globalAlpha = 1 - p;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      if (sparks.length > 0) {
        raf = requestAnimationFrame(draw);
      } else {
        raf = 0;
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      // Only spark on interactive elements so reading/selecting text stays calm
      const target = e.target as HTMLElement | null;
      if (!target?.closest('button, a, [role="tab"], .chip, .pick-slot, .store-card')) return;
      const now = performance.now();
      const colors = ['#ff4500', '#ff7b3b', '#ffb020', '#ece8e1'];
      for (let i = 0; i < RAYS; i++) {
        sparks.push({
          x: e.clientX,
          y: e.clientY,
          angle: (Math.PI * 2 * i) / RAYS + (Math.random() - 0.5) * 0.25,
          t0: now,
          color: colors[i % colors.length],
        });
      }
      if (!raf) raf = requestAnimationFrame(draw);
    };

    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    return () => {
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointerdown', onPointerDown);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  return <canvas ref={canvasRef} className="rb-sparks" aria-hidden="true" />;
}
