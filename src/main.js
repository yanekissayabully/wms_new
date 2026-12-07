import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import { ScrambleTextPlugin } from 'gsap/ScrambleTextPlugin';
import Lenis from 'lenis';
import { FrameSequence, pickVariant } from './sequence.js';

gsap.registerPlugin(ScrollTrigger, SplitText, ScrambleTextPlugin);
ScrollTrigger.config({ ignoreMobileResize: true });

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const FINE_POINTER = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
const vh = () => window.innerHeight;
const SEQ_BASE = import.meta.env.BASE_URL + 'seq/';
const GATE = { cx: 91, cy: 50, fx: 164, fy: 50, w: 236 };
let gateP = 0;
const pointer = { x: window.innerWidth / 2, y: window.innerHeight / 2, overStage: false, moved: 0 };

/* ---------------------------------------------------------------
   Smooth scroll
---------------------------------------------------------------- */
let lenis = null;
if (!REDUCED) {
  lenis = new Lenis({ lerp: 0.085, wheelMultiplier: 0.95, anchors: false });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
  lenis.stop();
}
const scrollTo = (target, opts = {}) => {
  if (lenis) lenis.scrollTo(target, { duration: 1.8, easing: (t) => 1 - Math.pow(1 - t, 4), ...opts });
  else (typeof target === 'number' ? window.scrollTo(0, target) : target.scrollIntoView());
};
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
window.scrollTo(0, 0);

/* ---------------------------------------------------------------
   Sequences
---------------------------------------------------------------- */
const manifest = await fetch(SEQ_BASE + 'manifest.json').then((r) => r.json());
const scenes = $$('.scene[data-seq]').map((el) => {
  const name = el.dataset.seq;
  const seq = new FrameSequence($('.stage__canvas', el), name, manifest[name], {
    focusX: parseFloat(el.dataset.focus || '0.5'),
  });
  return { el, name, seq, stage: $('.stage', el) };
});
const hero = scenes[0];

// Lazy-load the other sequences as they approach.
const io = new IntersectionObserver(
  (entries) => entries.forEach((e) => {
    if (!e.isIntersecting) return;
    const s = scenes.find((x) => x.el === e.target);
    s?.seq.load();
    io.unobserve(e.target);
  }),
  { rootMargin: '150% 0px 150% 0px' }
);
scenes.slice(1).forEach((s) => io.observe(s.el));

/* ---------------------------------------------------------------
   Loader → intro
---------------------------------------------------------------- */
const counter = $('.loader__count');
const loadLine = $('.loader__line i');
const leader = $('.leader');
const leaderNum = $('.leader__num');
const loadState = { shown: 0, target: 0, t: 0 };
const loaderTick = (time, dt) => {
  loadState.shown += (loadState.target - loadState.shown) * 0.12;
  const v = Math.min(100, Math.round(loadState.shown));
  counter.textContent = String(v).padStart(3, '0');
  loadLine.style.transform = `scaleX(${loadState.shown / 100})`;
  // film leader: one sweep per second, counting 3-2-1 with the load
  loadState.t += dt / 1000;
  leader.style.setProperty('--a', ((loadState.t % 1) * 360).toFixed(1) + 'deg');
  const n = String(Math.max(1, 3 - Math.floor(loadState.shown / 34)));
  if (leaderNum.textContent !== n) leaderNum.textContent = n;
};
gsap.ticker.add(loaderTick);
hero.seq.onProgress = (_, firstPass) => { loadState.target = Math.max(loadState.target, Math.min(100, firstPass * 100)); };

const minTime = new Promise((r) => setTimeout(r, 2100));
await Promise.all([hero.seq.load(), document.fonts.ready, minTime]);
loadState.target = 100;
await new Promise((r) => setTimeout(r, 450));

buildAll();
playIntro();

function playIntro() {
  const tl = gsap.timeline({
    defaults: { ease: 'expo.out' },
    onComplete: () => {
      gsap.ticker.remove(loaderTick);
      $('.loader').remove();
      document.body.classList.remove('is-loading');
      lenis?.start();
      ScrollTrigger.refresh();
    },
  });
  tl.to('.loader__inner', { opacity: 0, y: -20, duration: 0.6, ease: 'power2.in' })
    .to('.loader__bar--top', { yPercent: -100, duration: 1.4, ease: 'expo.inOut' }, '-=0.1')
    .to('.loader__bar--bottom', { yPercent: 100, duration: 1.4, ease: 'expo.inOut' }, '<')
    .from(hero.stage.querySelector('.stage__canvas'), { scale: 1.25, duration: 2.6 }, '<')
    .from('.gate', { scale: 1.12, transformOrigin: '50% 50%', duration: 2.4 }, '<')
    .from('.gate__caption > *', { opacity: 0, y: 14, duration: 1.2, stagger: 0.1 }, '-=1.4')
    .from(['.hero__top', '.scroll-cue', '.play-badge'], { opacity: 0, y: 16, duration: 1.2, stagger: 0.08 }, '-=1.1')
    .from(['.hud', '.frame'], { opacity: 0, duration: 1.2 }, '-=1.2');
}

/* Logo gate geometry: the mark is a hole in a black plate; scrolling zooms
   it around a point inside the S's middle bar until video fills the screen. */
function layoutGate(p = gateP) {
  gateP = p;
  const g = $('.gate__logo');
  if (!g) return;
  const W = window.innerWidth, H = window.innerHeight;
  const s0 = (W * (W < 760 ? 0.84 : 0.6)) / GATE.w;
  const k = Math.pow(p, 3.6);                // accelerate into the letter
  const s = s0 * (1 + k * 48);
  const fsx = W / 2 + (GATE.fx - GATE.cx) * s0;
  const fsy = H / 2 + (GATE.fy - GATE.cy) * s0;
  g.setAttribute('transform', `translate(${fsx} ${fsy}) scale(${s}) translate(${-GATE.fx} ${-GATE.fy})`);
  document.documentElement.style.setProperty('--gate-h', 100 * s0 + 'px');
}

/* ---------------------------------------------------------------
   Build all scroll-driven behaviour
---------------------------------------------------------------- */
function buildAll() {
  buildSequences();
  buildStacks();
  buildHero();
  buildManifesto();
  buildChapters();
  buildFormat();
  buildJoin();
  buildFooter();
  buildHUD();
  buildIndexPreview();
  buildMenu();
  buildAnchors();
  buildMagnetic();
  buildForm();
  buildCursor();
  buildTicker();
  buildTrailer();

  let rt;
  window.addEventListener('resize', () => {
    clearTimeout(rt);
    rt = setTimeout(() => { scenes.forEach((s) => s.seq.resize()); ScrollTrigger.refresh(); }, 150);
  });
}

// Each scene scrubs its frames across the whole time its stage is on screen.
// One render loop drives every visible stage: damped playback, scroll-speed
// "signal" distortion and the cursor spotlight.
function buildSequences() {
  scenes.forEach((s) => {
    const { el, seq } = s;
    const stacked = el.classList.contains('stack');
    ScrollTrigger.create({
      trigger: el, start: 'top bottom', end: 'bottom top',
      onToggle: (st) => { s.active = st.isActive; seq.dirty = true; },
    });
    if (REDUCED) { seq.snap(0.5); return; }
    ScrollTrigger.create({
      trigger: el,
      start: stacked ? 'top bottom' : 'top top',
      end: 'bottom bottom',
      onUpdate: (st) => seq.set(st.progress),
      onRefresh: (st) => { seq.resize(); seq.snap(st.progress); },
    });
    seq.snap(0);
  });
  hero.active = true;

  if (FINE_POINTER) {
    window.addEventListener('pointermove', (e) => {
      pointer.x = e.clientX; pointer.y = e.clientY; pointer.moved = performance.now();
      pointer.overStage = !!e.target.closest?.('.stage');
    }, { passive: true });
    document.addEventListener('pointerleave', () => { pointer.overStage = false; });
    window.addEventListener('scroll', () => {
      pointer.overStage = !!document.elementFromPoint(pointer.x, pointer.y)?.closest('.stage');
    }, { passive: true });
  }

  const fx = { dt: 0.016, vel: 0, light: 0, time: 0, mouse: pointer };
  gsap.ticker.add((time, dtMs) => {
    fx.dt = Math.min(0.05, dtMs / 1000);
    fx.time = time;
    const rawVel = REDUCED || !lenis ? 0 : gsap.utils.clamp(-1, 1, lenis.velocity / 55);
    fx.vel += (rawVel - fx.vel) * (1 - Math.exp(-fx.dt * 9));
    if (Math.abs(fx.vel) < 0.001) fx.vel = 0;
    const lightTarget = FINE_POINTER && !REDUCED && pointer.overStage && !document.body.classList.contains('menu-open') ? 1 : 0;
    fx.light += (lightTarget - fx.light) * (1 - Math.exp(-fx.dt * 3));
    if (fx.light < 0.002 && lightTarget === 0) fx.light = 0;
    for (const s of scenes) if (s.active) s.seq.tick(fx);
  });
}

// A .stack section slides up over the previous sticky stage; that stage
// sinks back (scale + dim) while the new one opens from a rounded card.
function buildStacks() {
  if (REDUCED) return;
  $$('main > .stack').forEach((el) => {
    const prev = el.previousElementSibling;
    const prevStage = prev && $('.stage', prev);
    const incoming = $('.stage', el) || el;
    const tl = gsap.timeline({
      scrollTrigger: { trigger: el, start: 'top bottom', end: 'top top', scrub: true },
    });
    if (el.classList.contains('chapter')) {
      // broadcast-style diagonal wipe
      tl.fromTo(incoming,
        { clipPath: 'polygon(0% 22%, 100% 0%, 100% 100%, 0% 100%)' },
        { clipPath: 'polygon(0% 0%, 100% 0%, 100% 100%, 0% 100%)', ease: 'power1.in' }, 0);
    } else {
      tl.fromTo(incoming,
        { clipPath: 'inset(0% 4% 0% 4% round 28px)' },
        { clipPath: 'inset(0% 0% 0% 0% round 0px)', ease: 'none' }, 0);
    }
    if (prevStage) {
      let dim = $('.stage__dim', prevStage);
      if (!dim) { dim = document.createElement('div'); dim.className = 'stage__dim'; prevStage.appendChild(dim); }
      tl.fromTo(prevStage, { scale: 1 }, { scale: 0.9, ease: 'none' }, 0)
        .fromTo(dim, { opacity: 0 }, { opacity: 0.75, ease: 'none' }, 0);
    }
  });
}

function buildHero() {
  const el = hero.el;
  const own = () => '+=' + Math.max(vh(), el.offsetHeight - 2 * vh());
  layoutGate(0);
  window.addEventListener('resize', () => layoutGate());
  if (REDUCED) {
    gsap.set(['.gate', '.gate__caption', '.hero__second'], { autoAlpha: 0 });
    return;
  }

  gsap.set('.hero__big > span', { opacity: 0, yPercent: 40, filter: 'blur(12px)' });
  gsap.set('.hero__line > span', { yPercent: 110, opacity: 0 });
  gsap.set(['.hero__serif', '.hero__lead'], { opacity: 0 });

  const tl = gsap.timeline({
    defaults: { ease: 'none' },
    scrollTrigger: { trigger: el, start: 'top top', end: own, scrub: 0.8, invalidateOnRefresh: true },
  });
  const z = { v: 1.28 };
  const gate = { p: 0 };
  tl
    // 1 — fly through the logo
    .to(gate, { p: 1, duration: 0.3, onUpdate: () => layoutGate(gate.p) }, 0)
    .to(z, { v: 1, duration: 0.32, ease: 'power2.out', onUpdate: () => hero.seq.set(hero.seq.progress, z.v) }, 0)
    .to('.gate__caption', { opacity: 0, y: -20, duration: 0.08 }, 0)
    .to('.gate', { opacity: 0, duration: 0.05 }, 0.25)
    // 2 — the headline lands
    .to('.hero__line > span', { yPercent: 0, opacity: 1, stagger: 0.025, duration: 0.12, ease: 'power3.out' }, 0.3)
    .to(['.hero__serif', '.hero__lead'], { opacity: 1, stagger: 0.02, duration: 0.08 }, 0.36)
    // 3 — headline leaves, letterbox closes, second line
    .to(z, { v: 1.16, duration: 0.45, onUpdate: () => hero.seq.set(hero.seq.progress, z.v) }, 0.55)
    .to('.hero__line:nth-child(1) > span', { yPercent: -60, opacity: 0, ease: 'power1.in', duration: 0.13 }, 0.55)
    .to('.hero__line:nth-child(2) > span', { yPercent: -45, opacity: 0, ease: 'power1.in', duration: 0.13 }, 0.565)
    .to('.hero__line:nth-child(3) > span', { yPercent: -30, opacity: 0, ease: 'power1.in', duration: 0.13 }, 0.58)
    .to('.hero__serif', { opacity: 0, duration: 0.06 }, 0.55)
    .to(['.hero__top', '.hero__bottom'], { opacity: 0, y: -20, duration: 0.08 }, 0.55)
    .to('.letterbox i', { scaleY: 1, ease: 'power2.inOut', duration: 0.12 }, 0.62)
    .to('.hero__big > span',
      { opacity: 1, yPercent: 0, filter: 'blur(0px)', stagger: 0.03, duration: 0.12, ease: 'power3.out' }, 0.72)
    .to({}, { duration: 0.12 });

  // Letterbox opens again as the manifesto slides over.
  gsap.to('.letterbox i', {
    scaleY: 0, ease: 'none',
    scrollTrigger: { trigger: '#manifesto', start: 'top 85%', end: 'top 30%', scrub: true },
  });
}

function buildManifesto() {
  const p = $('.manifesto__text');
  // Wrap words, keeping <em> styling.
  const split = SplitText.create(p, { type: 'words', wordsClass: 'w' });
  if (REDUCED) return;
  gsap.to(split.words, {
    opacity: 1, ease: 'none', stagger: 0.1,
    scrollTrigger: { trigger: p, start: 'top 78%', end: 'bottom 42%', scrub: true },
  });
  gsap.from('.manifesto__sign', {
    opacity: 0, x: -30, duration: 1.2, ease: 'expo.out',
    scrollTrigger: { trigger: '.manifesto__sign', start: 'top 90%' },
  });
  gsap.from('.index__head > *', {
    opacity: 0, y: 40, duration: 1.4, ease: 'expo.out', stagger: 0.1,
    scrollTrigger: { trigger: '.index__head', start: 'top 85%' },
  });
  gsap.from('.index__list li', {
    opacity: 0, y: 50, duration: 1.4, ease: 'expo.out', stagger: 0.08,
    scrollTrigger: { trigger: '.index__list', start: 'top 85%' },
  });
}

function buildChapters() {
  $$('.chapter').forEach((el) => {
    const title = $('.chapter__title', el);
    const scramble = title.hasAttribute('data-scramble');
    const parts = [$('.chapter__index', el), $('.chapter__tag', el), ...$$('.chapter__facts > div', el)];
    let chars;

    if (!scramble) {
      chars = SplitText.create(title, { type: 'chars', charsClass: 'char', mask: 'chars' }).chars;
    }
    if (REDUCED) return;

    const tl = gsap.timeline({
      scrollTrigger: { trigger: el, start: 'top 55%', end: 'top -25%', scrub: 0.8 },
    });
    if (chars) {
      tl.from(chars, { yPercent: 115, rotate: 6, ease: 'power3.out', stagger: 0.04, duration: 0.6 }, 0);
    } else {
      tl.from(title, { clipPath: 'inset(0% 0% 100% 0%)', yPercent: 40, ease: 'power3.out', duration: 0.6 }, 0);
      ScrollTrigger.create({
        trigger: el, start: 'top 20%',
        onEnter: () => gsap.to(title, { duration: 1.6, scrambleText: { text: title.textContent, chars: '01<>/\\_—=+#', speed: 0.5, revealDelay: 0.2 } }),
      });
    }
    tl.from(parts, { opacity: 0, y: 30, ease: 'power2.out', stagger: 0.06, duration: 0.5 }, 0.2);

    // Broadcast progress line in the chapter colour.
    const bar = document.createElement('div');
    bar.className = 'chapter__progress';
    bar.innerHTML = '<i></i>';
    $('.stage', el).appendChild(bar);
    gsap.fromTo($('i', bar), { scaleX: 0 }, {
      scaleX: 1, ease: 'none',
      scrollTrigger: { trigger: el, start: el.classList.contains('stack') ? 'top bottom' : 'top top', end: 'bottom bottom', scrub: true },
    });

    // Slow drift of the title while the chapter plays.
    gsap.to(title, {
      xPercent: el.classList.contains('chapter--c') ? 4 : -4, ease: 'none',
      scrollTrigger: { trigger: el, start: 'top top', end: 'bottom top', scrub: true },
    });
  });
}

function buildFormat() {
  const sec = $('#format');
  const track = $('.format__track', sec);
  const pin = $('.format__pin', sec);
  const mm = gsap.matchMedia();

  mm.add('(min-width: 761px)', () => {
    pin.style.position = 'sticky';
    pin.style.top = '0';
    const dist = () => Math.max(0, track.scrollWidth - window.innerWidth);
    const setH = () => { sec.style.height = vh() + dist() + 'px'; };
    setH();
    ScrollTrigger.addEventListener('refreshInit', setH);
    const tween = gsap.to(track, {
      x: () => -dist(), ease: 'none',
      scrollTrigger: { trigger: sec, start: 'top top', end: () => '+=' + dist(), scrub: 0.6, invalidateOnRefresh: true },
    });
    $$('.fcard__media img', sec).forEach((img) => {
      gsap.fromTo(img, { xPercent: -6 }, {
        xPercent: 6, ease: 'none',
        scrollTrigger: { trigger: sec, start: 'top top', end: () => '+=' + dist(), scrub: true, invalidateOnRefresh: true },
      });
    });
    return () => {
      ScrollTrigger.removeEventListener('refreshInit', setH);
      sec.style.height = '';
      pin.style.position = '';
      tween.kill();
      gsap.set(track, { x: 0 });
    };
  });

  if (!REDUCED) {
    gsap.from('.format__head > *', {
      opacity: 0, y: 40, duration: 1.4, ease: 'expo.out', stagger: 0.1,
      scrollTrigger: { trigger: sec, start: 'top 70%' },
    });
    mm.add('(max-width: 760px)', () => {
      $$('.fcard', sec).forEach((card) => gsap.from(card, {
        opacity: 0, y: 60, duration: 1.3, ease: 'expo.out',
        scrollTrigger: { trigger: card, start: 'top 88%' },
      }));
    });
  }
}

function buildJoin() {
  if (REDUCED) return;
  const split = SplitText.create('.join__title', { type: 'lines', mask: 'lines', linesClass: 'jl' });
  gsap.from(split.lines, {
    yPercent: 130, duration: 1.5, ease: 'expo.out', stagger: 0.1,
    scrollTrigger: { trigger: '.join__title', start: 'top 82%' },
  });
  gsap.from('.join__rows li', {
    opacity: 0, y: 40, duration: 1.3, ease: 'expo.out', stagger: 0.08,
    scrollTrigger: { trigger: '.join__rows', start: 'top 85%' },
  });
  gsap.from('.signup', {
    opacity: 0, y: 30, duration: 1.3, ease: 'expo.out',
    scrollTrigger: { trigger: '.signup', start: 'top 90%' },
  });
}

function buildFooter() {
  if (REDUCED) return;
  gsap.fromTo('.footer__mark svg',
    { clipPath: 'inset(100% 0% 0% 0%)', yPercent: 18 },
    { clipPath: 'inset(0% 0% 0% 0%)', yPercent: 0, ease: 'none',
      scrollTrigger: { trigger: '.footer__mark', start: 'top bottom', end: 'bottom bottom', scrub: 0.6 } });
}

/* ---------------------------------------------------------------
   HUD: timecode + chapter label
---------------------------------------------------------------- */
function buildHUD() {
  const tc = $('.tc');
  const RUNTIME = 6 * 60; // the page "plays" like a 6-minute film
  const pad = (n) => String(n).padStart(2, '0');
  let last = '';
  gsap.ticker.add(() => {
    const max = document.documentElement.scrollHeight - vh();
    const p = max > 0 ? window.scrollY / max : 0;
    const t = p * RUNTIME;
    const s = `00:${pad(Math.floor(t / 60))}:${pad(Math.floor(t % 60))}:${pad(Math.floor((t % 1) * 25))}`;
    if (s !== last) { tc.textContent = s; last = s; }
  });

  const num = $('.chapter-num');
  const name = $('.chapter-name');
  let current = '';
  const setLabel = (val) => {
    if (val === current) return;
    current = val;
    const [n, t] = val.split('|');
    // scoreboard-style flicker into the new label
    gsap.to(num, { duration: 0.5, scrambleText: { text: n, chars: '0123456789', speed: 1 } });
    gsap.to(name, { duration: 0.8, scrambleText: { text: t, chars: 'АБВГДЕЖЗИКЛМНОПРСТУФХЦЧШЭЮЯ', speed: 0.8, revealDelay: 0.1 } });
  };
  $$('[data-chapter]').forEach((el) => {
    ScrollTrigger.create({
      trigger: el,
      start: el.classList.contains('stack') ? 'top 50%' : 'top 50%',
      end: 'bottom 50%',
      onToggle: (st) => {
        if (!st.isActive) return;
        setLabel(el.dataset.chapter);
        document.documentElement.style.setProperty('--accent', el.dataset.color || '#ff5b22');
        // Text sections get a soft shade behind the header; film scenes stay clean.
        document.documentElement.style.setProperty('--hud-bg', el.classList.contains('scene') ? '0' : '1');
      },
    });
  });
  ScrollTrigger.create({ trigger: '.footer', start: 'top 85%', toggleClass: { targets: document.body, className: 'at-footer' } });
}

/* ---------------------------------------------------------------
   Discipline index: cursor-following preview that plays the clip
---------------------------------------------------------------- */
const previewCache = {};
function previewFrames(name) {
  if (previewCache[name]) return previewCache[name];
  const total = manifest[name];
  const list = [];
  for (let i = 0; i < total; i += 2) {
    const img = new Image();
    img.src = `${SEQ_BASE}${name}/d/${String(i + 1).padStart(4, '0')}.webp`;
    list.push(img);
  }
  return (previewCache[name] = list);
}

function buildIndexPreview() {
  // Hovering a discipline turns the whole section into that sport's footage.
  const sec = $('.index');
  const list = $('.index__list');
  const bg = $('.index__bg');
  const img = $('img', bg);
  if (!FINE_POINTER || !list || REDUCED) return;
  let timer = null, frames = [], fi = 0, cur = '';

  const play = (name) => {
    if (name === cur) return;
    cur = name;
    frames = previewFrames(name);
    fi = 0;
    clearInterval(timer);
    timer = setInterval(() => {
      const f = frames[fi % frames.length];
      if (f.complete && f.naturalWidth) img.src = f.src;
      fi++;
    }, 1000 / 9);
  };
  $$('a', list).forEach((a) => a.addEventListener('mouseenter', () => {
    play(a.dataset.seq);
    sec.style.setProperty('--c', getComputedStyle(a).getPropertyValue('--c'));
    sec.classList.add('is-previewing');
    gsap.fromTo(img, { scale: 1.08 }, { scale: 1, duration: 1.6, ease: 'expo.out' });
  }));
  list.addEventListener('mouseleave', () => {
    sec.classList.remove('is-previewing');
    clearInterval(timer);
    cur = '';
  });
}

/* ---------------------------------------------------------------
   Menu
---------------------------------------------------------------- */
function buildMenu() {
  const btn = $('.menu-btn');
  const menu = $('#menu');
  const label = $('.menu-btn__label');
  const prev = $('.menu__preview img');
  let open = false;

  const tl = gsap.timeline({ paused: true, defaults: { ease: 'expo.inOut' } })
    .set(menu, { visibility: 'visible' })
    .to('.menu__bg', { clipPath: 'inset(0 0 0% 0)', duration: 1 })
    .fromTo('.menu__t', { yPercent: 110 }, { yPercent: 0, duration: 1.1, stagger: 0.05, ease: 'expo.out' }, '-=0.45')
    .from('.menu__n, .menu__side', { opacity: 0, duration: 0.8, ease: 'power2.out' }, '-=0.9');

  const setOpen = (v) => {
    open = v;
    document.body.classList.toggle('menu-open', v);
    btn.setAttribute('aria-expanded', String(v));
    menu.setAttribute('aria-hidden', String(!v));
    label.textContent = v ? 'Закрыть' : 'Меню';
    if (v) { lenis?.stop(); tl.timeScale(1).play(); }
    else { lenis?.start(); tl.timeScale(1.6).reverse(); }
  };
  btn.addEventListener('click', () => setOpen(!open));
  window.addEventListener('keydown', (e) => e.key === 'Escape' && open && setOpen(false));

  const variant = pickVariant();
  $$('.menu__list a').forEach((a, i) => {
    a.addEventListener('mouseenter', () => {
      prev.src = `${SEQ_BASE}${a.dataset.seq}/d/0050.webp`;
      gsap.fromTo(prev, { scale: 1.15 }, { scale: 1.04, duration: 1.2, ease: 'expo.out' });
    });
    if (i === 0) prev.src = `${SEQ_BASE}${a.dataset.seq}/${variant === 'm' ? 'd' : 'd'}/0050.webp`;
  });
  $$('#menu a[href^="#"]').forEach((a) => a.addEventListener('click', (e) => {
    e.preventDefault();
    const target = $(a.getAttribute('href'));
    setOpen(false);
    setTimeout(() => target && scrollTo(target, { immediate: false }), 350);
  }));
}

/* ---------------------------------------------------------------
   Anchors, magnetic buttons, form
---------------------------------------------------------------- */
function buildAnchors() {
  $$('a[href^="#"]').forEach((a) => {
    if (a.closest('#menu') || a.closest('.trailer')) return;
    a.addEventListener('click', (e) => {
      const href = a.getAttribute('href');
      if (href === '#') { e.preventDefault(); return; }
      const target = href === '#top' ? 0 : $(href);
      if (target === null) return;
      e.preventDefault();
      scrollTo(target);
    });
  });
}

function buildMagnetic() {
  if (!FINE_POINTER || REDUCED) return;
  $$('.magnetic').forEach((el) => {
    const xTo = gsap.quickTo(el, 'x', { duration: 0.6, ease: 'power3' });
    const yTo = gsap.quickTo(el, 'y', { duration: 0.6, ease: 'power3' });
    el.addEventListener('mousemove', (e) => {
      const r = el.getBoundingClientRect();
      xTo((e.clientX - r.left - r.width / 2) * 0.3);
      yTo((e.clientY - r.top - r.height / 2) * 0.4);
    });
    el.addEventListener('mouseleave', () => { xTo(0); yTo(0); });
  });
}

function buildForm() {
  const form = $('#contact');
  const input = $('input', form);
  const btn = $('button[type="submit"]', form);
  const note = $('.signup__note', form);
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const v = input.value.trim();
    const ok = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) || /^@?[a-zA-Z0-9_]{4,32}$/.test(v);
    note.classList.toggle('is-ok', ok);
    note.classList.toggle('is-err', !ok);
    if (!ok) { note.textContent = 'Проверьте адрес: нужна почта или ник в телеграме.'; return; }

    if (btn) btn.disabled = true;
    note.classList.remove('is-err', 'is-ok');
    note.textContent = 'Отправляем заявку…';
    try {
      const r = await fetch('/api/lead', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contact: v, source: 'Лендинг WMS' }),
      });
      const data = await r.json().catch(() => ({}));
      if (r.ok && data.ok) {
        note.classList.add('is-ok');
        note.textContent = 'Готово! Заявка улетела в Telegram. Напишем, как только назовём дату первого матча.';
        input.value = '';
      } else {
        note.classList.add('is-err');
        note.textContent = data.error || 'Не удалось отправить. Попробуйте чуть позже.';
      }
    } catch {
      note.classList.add('is-err');
      note.textContent = 'Ошибка сети. Проверьте подключение и попробуйте ещё раз.';
    } finally {
      if (btn) btn.disabled = false;
    }
  });
}

/* ---------------------------------------------------------------
   Viewfinder cursor
---------------------------------------------------------------- */
function buildCursor() {
  if (!FINE_POINTER || REDUCED) return;
  document.documentElement.classList.add('has-cursor');
  const c = $('.cursor');
  const box = $('.cursor__box', c);
  const label = $('.cursor__label', c);
  const xTo = gsap.quickTo(c, 'x', { duration: 0.18, ease: 'power3' });
  const yTo = gsap.quickTo(c, 'y', { duration: 0.18, ease: 'power3' });
  const defaults = [
    ['.index__list a', 'Смотреть'],
    ['.menu__list a', 'Перейти'],
    ['.jrow', 'Оставить заявку'],
  ];
  let state = '';

  const setState = (size, text, rec = false) => {
    const key = size + '|' + text + '|' + rec;
    if (key === state) return;
    state = key;
    gsap.to(box, { width: size, height: size, duration: 0.5, ease: 'expo.out' });
    label.textContent = text || '';
    c.classList.toggle('has-label', !!text);
    c.classList.toggle('is-rec', rec);
  };

  let lx = -100, ly = -100;
  const evaluate = (t) => {
    if (!t) return;
    const interactive = t.closest?.('a, button, [data-cursor], input, label');
    if (interactive) {
      let text = interactive.dataset.cursor || '';
      if (!text) for (const [sel, l] of defaults) if (interactive.matches(sel)) text = l;
      setState(interactive.matches('input') ? 0 : 54, text);
    } else if (t.closest?.('.stage') || t.closest?.('.trailer')) {
      setState(84, 'REC', true);
    } else {
      setState(34, '');
    }
  };
  const recheck = () => evaluate(document.elementFromPoint(lx, ly));
  window.addEventListener('pointermove', (e) => {
    lx = e.clientX; ly = e.clientY;
    xTo(lx); yTo(ly);
    evaluate(e.target);
  }, { passive: true });
  window.addEventListener('scroll', recheck, { passive: true });
  window.addEventListener('click', () => setTimeout(recheck, 60));
  window.addEventListener('wheel', () => requestAnimationFrame(recheck), { passive: true });
  window.addEventListener('pointerdown', () => c.classList.add('is-down'));
  window.addEventListener('pointerup', () => c.classList.remove('is-down'));
  document.addEventListener('pointerleave', () => gsap.to(c, { opacity: 0, duration: 0.3 }));
  document.addEventListener('pointerenter', () => gsap.to(c, { opacity: 1, duration: 0.3 }));
}

/* ---------------------------------------------------------------
   Broadcast ticker: speed and direction follow the scroll
---------------------------------------------------------------- */
function buildTicker() {
  const track = $('.ticker__track');
  if (!track) return;
  track.innerHTML += track.innerHTML; // two copies for a seamless loop
  if (REDUCED) return;
  let x = 0, dir = -1, speed = 0;
  gsap.ticker.add((_, dtMs) => {
    const dt = Math.min(0.05, dtMs / 1000);
    const v = lenis ? lenis.velocity : 0;
    if (Math.abs(v) > 0.5) dir = v > 0 ? -1 : 1;
    const target = 60 + Math.min(900, Math.abs(v) * 28);
    speed += (target - speed) * (1 - Math.exp(-dt * 4));
    const half = track.scrollWidth / 2;
    x += dir * speed * dt;
    if (x <= -half) x += half;
    if (x > 0) x -= half;
    track.style.transform = `translate3d(${x.toFixed(2)}px,0,0)`;
  });
}

/* ---------------------------------------------------------------
   Season trailer: a montage cut live from the site's own frames
---------------------------------------------------------------- */
function buildTrailer() {
  const root = $('.trailer');
  const canvas = $('.trailer__canvas', root);
  const ctx = canvas.getContext('2d', { alpha: false });
  const word = $('.trailer__word span', root);
  const end = $('.trailer__end', root);
  const flash = $('.trailer__flash', root);
  const bar = $('.trailer__bar i', root);
  const tcEl = $('.trailer__tc', root);
  const shotEl = $('.trailer__shot', root);
  const byName = Object.fromEntries(scenes.map((s) => [s.name, s.seq]));

  // seq, from..to (0..1 of the clip), duration (s), word
  const SHOTS = [
    // ranges are kept short so footage plays close to real time
    ['stadium', 0.1, 0.4, 3.2, 'Сезон 01'],
    ['basketball', 0.3, 0.6, 2.9, 'Скорость'],
    ['football', 0.1, 0.38, 2.9, 'Драма'],
    ['tennis', 0.55, 0.78, 2.9, 'Дуэль'],
    ['rugby', 0.45, 0.75, 2.9, 'Контакт'],
    ['esports', 0.3, 0.55, 2.9, 'Реакция'],
    ['stadium', 0.62, 1.0, 4.2, ''],
  ];
  const total = SHOTS.reduce((a, s) => a + s[3], 0);
  const st = { shot: 0, p: 0, zoom: 1, shake: 0 };
  let tl = null, open = false;

  const size = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(window.innerWidth * dpr);
    canvas.height = Math.round(window.innerHeight * dpr);
  };
  const draw = () => {
    const seq = byName[SHOTS[st.shot][0]];
    const idx = seq._nearestLoaded(Math.round(st.p * (seq.count - 1)));
    if (idx < 0) return;
    const img = seq.frames[idx];
    const cw = canvas.width, ch = canvas.height;
    const s = Math.max(cw / img.naturalWidth, ch / img.naturalHeight) * st.zoom;
    const dw = img.naturalWidth * s, dh = img.naturalHeight * s;
    const jx = (Math.random() - 0.5) * st.shake * cw * 0.02;
    const jy = (Math.random() - 0.5) * st.shake * ch * 0.02;
    ctx.drawImage(img, (cw - dw) / 2 + jx, (ch - dh) / 2 + jy, dw, dh);
  };
  const fmt = (t) => {
    const pad = (n) => String(n).padStart(2, '0');
    return `00:${pad(Math.floor(t))}:${pad(Math.floor((t % 1) * 25))}`;
  };

  const build = () => {
    tl?.kill();
    tl = gsap.timeline({
      paused: true,
      onUpdate: () => {
        bar.style.transform = `scaleX(${tl.time() / total})`;
        tcEl.textContent = fmt(tl.time());
        draw();
      },
    });
    let t = 0;
    SHOTS.forEach(([, a, b, dur, w], i) => {
      tl.add(() => {
        st.shot = i;
        shotEl.textContent = `${String(i + 1).padStart(2, '0')}/${String(SHOTS.length).padStart(2, '0')}`;
        if (i > 0) {
          gsap.fromTo(flash, { opacity: 0.85 }, { opacity: 0, duration: 0.35, ease: 'power2.out' });
          gsap.fromTo(st, { shake: 1 }, { shake: 0, duration: 0.4, ease: 'power2.out' });
        }
      }, t);
      tl.fromTo(st, { p: a, zoom: 1.12 }, { p: b, zoom: 1, duration: dur, ease: 'none', immediateRender: false }, t);
      if (w) {
        tl.add(() => { word.textContent = w; word.classList.toggle('outline', i % 2 === 0 && i > 0); }, t + 0.12)
          .fromTo(word, { opacity: 0, scale: 1.25, letterSpacing: '0.08em' },
            { opacity: 1, scale: 1, letterSpacing: '-0.01em', duration: 0.5, ease: 'expo.out', immediateRender: false }, t + 0.12)
          .to(word, { opacity: 0, duration: 0.2, ease: 'power1.in' }, t + dur - 0.25);
      }
      t += dur;
    });
    const last = total - SHOTS[SHOTS.length - 1][3];
    gsap.set(end, { autoAlpha: 0 });
    tl.fromTo(end, { autoAlpha: 0, y: 30 }, { autoAlpha: 1, y: 0, duration: 1, ease: 'expo.out', immediateRender: false }, last + 0.4);
    return tl;
  };

  const show = async () => {
    if (open) return;
    open = true;
    lenis?.stop();
    root.setAttribute('aria-hidden', 'false');
    size();
    const ready = Promise.all(scenes.map((s) => s.seq.load()));
    gsap.timeline()
      .set(root, { visibility: 'visible' })
      .to(root, { clipPath: 'inset(0% 0 0% 0)', duration: 0.9, ease: 'expo.inOut' });
    await Promise.race([ready, new Promise((r) => setTimeout(r, 2500))]);
    if (!open) return;
    build().play(0);
  };
  const hide = () => {
    if (!open) return;
    open = false;
    tl?.pause();
    root.setAttribute('aria-hidden', 'true');
    gsap.to(root, {
      clipPath: 'inset(50% 0 50% 0)', duration: 0.7, ease: 'expo.inOut',
      onComplete: () => { gsap.set(root, { visibility: 'hidden' }); word.textContent = ''; },
    });
    lenis?.start();
  };

  $('.play-badge').addEventListener('click', show);
  $('.trailer__close', root).addEventListener('click', hide);
  $('.trailer__replay', root).addEventListener('click', () => build().play(0));
  $('.trailer__cta', root).addEventListener('click', (e) => {
    e.preventDefault();
    hide();
    setTimeout(() => scrollTo($('#join')), 500);
  });
  window.addEventListener('keydown', (e) => e.key === 'Escape' && hide());
  window.addEventListener('resize', () => { if (open) { size(); draw(); } });
}
