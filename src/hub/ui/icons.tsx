// Minimal stroke icon set (24px grid, currentColor).
import type { SVGProps } from 'react';

const P = (d: string) => (props: SVGProps<SVGSVGElement>) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
    <path d={d} />
  </svg>
);

export const I = {
  home: P('M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z'),
  calendar: P('M4 6h16v14H4zM4 10h16M8 3v4M16 3v4'),
  table: P('M4 5h16v14H4zM4 10h16M4 15h16M10 5v14'),
  shield: P('M12 3 4 6v6c0 4.5 3.4 8 8 9 4.6-1 8-4.5 8-9V6z'),
  user: P('M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-4 3.6-6 8-6s8 2 8 6'),
  users: P('M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21c0-3.5 3-5.5 7-5.5s7 2 7 5.5M16 3.5a4 4 0 0 1 0 7.5M22 21c0-3-2-5-5-5.4'),
  target: P('M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 12h.01'),
  bracket: P('M3 5h5v4H3zM3 15h5v4H3zM16 10h5v4h-5zM8 7h3v10H8M11 12h5'),
  star: P('m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z'),
  car: P('M3 16v-3l2-5h14l2 5v3M3 16h18M3 16v2h3v-2M18 16v2h3v-2M7 13h.01M17 13h.01M6 8l1.5-3h9L18 8'),
  bag: P('M5 8h14l-1 13H6zM9 8V6a3 3 0 0 1 6 0v2'),
  info: P('M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v5M12 8h.01'),
  trophy: P('M7 4h10v5a5 5 0 0 1-10 0zM7 6H4v2a3 3 0 0 0 3 3M17 6h3v2a3 3 0 0 1-3 3M12 14v4M8 21h8M9 18h6'),
  grid: P('M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z'),
  arrow: P('M5 12h14M13 6l6 6-6 6'),
  back: P('M19 12H5M11 6l-6 6 6 6'),
  check: P('m5 12 5 5 9-10'),
  x: P('M6 6l12 12M18 6 6 18'),
  plus: P('M12 5v14M5 12h14'),
  lock: P('M6 11h12v10H6zM8 11V8a4 4 0 0 1 8 0v3'),
  clock: P('M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2'),
  bolt: P('M13 2 4 14h7l-1 8 9-12h-7z'),
  google: P('M21 12.2c0-.7-.1-1.3-.2-1.9H12v3.6h5c-.2 1.2-.9 2.2-1.9 2.8v2.4h3.1c1.8-1.7 2.8-4.1 2.8-6.9zM12 21c2.6 0 4.7-.9 6.3-2.3l-3.1-2.4c-.9.6-2 .9-3.2.9-2.5 0-4.6-1.7-5.3-3.9H3.5v2.4A9.5 9.5 0 0 0 12 21zM6.7 13.3a5.7 5.7 0 0 1 0-3.6V7.3H3.5a9.5 9.5 0 0 0 0 8.4zM12 6.8c1.4 0 2.7.5 3.7 1.4l2.7-2.7A9.5 9.5 0 0 0 3.5 7.3l3.2 2.4C7.4 7.5 9.5 6.8 12 6.8z'),
  logout: P('M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10'),
  edit: P('M4 20h4L19 9l-4-4L4 16zM14 6l4 4'),
  camera: P('M4 8h3l2-3h6l2 3h3v12H4zM12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8z'),
  swap: P('M7 4 3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7'),
  ticket: P('M3 8a2 2 0 0 0 0 4v0a2 2 0 0 1 0 4v2h18v-2a2 2 0 0 1 0-4v0a2 2 0 0 0 0-4V6H3zM14 6v12'),
  pin: P('M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11zM12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z'),
  dots: P('M5 12h.01M12 12h.01M19 12h.01'),
  external: P('M14 4h6v6M20 4l-9 9M18 14v6H4V6h6'),
  play: P('M7 5v14l12-7z'),
  sparkle: P('M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6'),
  news: P('M4 5h12v14H4zM16 9h4v8a2 2 0 0 1-2 2h-2M8 9h4M8 13h4M8 16h2'),
};
export type IconName = keyof typeof I;
