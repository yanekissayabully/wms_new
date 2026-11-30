// Scroll-scrubbed image sequence.
//
// - Frames load in strided passes (every 8th, then 4th, 2nd, 1st), so the
//   sequence is scrubbable almost immediately and sharpens as it loads.
// - Playback is damped: the shown position eases toward the scroll position,
//   and the two neighbouring frames are cross-blended, so motion stays fluid
//   even between frames.
// - Rendering goes through a small WebGL shader ("broadcast signal"):
//   scroll speed adds RGB split, line tearing and scanlines; the cursor
//   carries a soft stadium spotlight. Falls back to 2D canvas.

const BASE = import.meta.env.BASE_URL + 'seq/';
const PASSES = [8, 4, 2, 1];

export function pickVariant() {
  return window.innerHeight > window.innerWidth * 1.05 ? 'm' : 'd';
}

/* ---------------- shader ---------------- */
const VERT = `
attribute vec2 p;
varying vec2 vUv;
void main() { vUv = p * 0.5 + 0.5; gl_Position = vec4(p, 0.0, 1.0); }`;

const FRAG = `
precision mediump float;
varying vec2 vUv;
uniform sampler2D uA, uB;
uniform float uMix, uZoom, uFocus, uVel, uLight, uTime, uDim;
uniform vec2 uRes, uImg, uMouse;

float hash(float n) { return fract(sin(n) * 43758.5453); }

vec2 cover(vec2 uv) {
  float ca = uRes.x / uRes.y, ia = uImg.x / uImg.y;
  vec2 s = ca > ia ? vec2(1.0, ia / ca) : vec2(ca / ia, 1.0);
  s /= uZoom;
  vec2 off = vec2((1.0 - s.x) * uFocus, (1.0 - s.y) * 0.5);
  return off + uv * s;
}
vec3 tex(vec2 uv) {
  return mix(texture2D(uA, uv).rgb, texture2D(uB, uv).rgb, uMix);
}

void main() {
  vec2 uv = vUv;
  float v = clamp(abs(uVel), 0.0, 1.0);
  float dir = sign(uVel);

  // signal tearing: random horizontal bands shift while scrolling fast
  float band = floor(uv.y * 48.0 + floor(uTime * 18.0) * 7.0);
  float tear = step(0.86, hash(band)) * (hash(band + 3.1) - 0.5);
  uv.x += tear * v * v * 0.09;
  // slight vertical smear in the scroll direction
  uv.y += dir * v * 0.012 * (0.5 - vUv.y);

  vec2 c = cover(uv);
  vec2 sh = vec2(0.0, dir * 0.011 * v) + vec2(0.006 * v, 0.0);
  vec3 col;
  col.r = tex(c + sh).r;
  col.g = tex(c).g;
  col.b = tex(c - sh).b;

  // scanlines + slight lift of blacks while the signal is "live"
  col *= 1.0 - v * 0.14 * (0.5 + 0.5 * sin(vUv.y * uRes.y * 1.6));
  col += v * 0.025;

  // stadium spotlight following the cursor
  vec2 asp = vec2(uRes.x / uRes.y, 1.0);
  float d = distance(vUv * asp, uMouse * asp);
  float spot = smoothstep(0.62, 0.0, d);
  col *= mix(1.0, 0.8 + 0.34 * spot, uLight);

  col *= 1.0 - uDim;
  gl_FragColor = vec4(col, 1.0);
}`;

function makeGL(canvas) {
  let gl;
  try {
    gl = canvas.getContext('webgl', { alpha: false, antialias: false, premultipliedAlpha: false, powerPreference: 'high-performance' });
  } catch { gl = null; }
  if (!gl) return null;
  const sh = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  };
  try {
    const prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
    gl.useProgram(prog);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'p');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    const mkTex = (unit) => {
      const t = gl.createTexture();
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array([10, 10, 11]));
      return t;
    };
    const u = {};
    ['uA', 'uB', 'uMix', 'uZoom', 'uFocus', 'uVel', 'uLight', 'uTime', 'uDim', 'uRes', 'uImg', 'uMouse']
      .forEach((n) => (u[n] = gl.getUniformLocation(prog, n)));
    const texA = mkTex(0), texB = mkTex(1);
    gl.uniform1i(u.uA, 0);
    gl.uniform1i(u.uB, 1);
    return { gl, u, tex: [texA, texB], slot: [-1, -1] };
  } catch (e) {
    console.warn('[seq] WebGL init failed, using 2D', e);
    return null;
  }
}

/* ---------------- sequence ---------------- */
export class FrameSequence {
  constructor(canvas, name, count, opts = {}) {
    this.canvas = canvas;
    this.name = name;
    this.count = count;
    this.variant = pickVariant();
    this.frames = new Array(count);
    this.loaded = new Uint8Array(count);
    this.loadedCount = 0;
    this.target = 0;      // where scroll wants us
    this.pos = 0;         // where we are (damped)
    this.zoom = 1;
    this.dim = 0;
    this.focusX = opts.focusX ?? 0.5;
    this.damping = opts.damping ?? 7;
    this.started = false;
    this.onProgress = opts.onProgress;
    this.dirty = true;
    this.glr = opts.webgl === false ? null : makeGL(canvas);
    this.ctx = this.glr ? null : canvas.getContext('2d', { alpha: false });
    this.resize();
  }

  get progress() { return this.target; }

  url(i) {
    return `${BASE}${this.name}/${this.variant}/${String(i + 1).padStart(4, '0')}.webp`;
  }

  // Starts loading; resolves once the first (coarse) pass is in.
  load() {
    if (this.started) return this._first;
    this.started = true;
    const order = [];
    const seen = new Set();
    for (const step of PASSES) {
      for (let i = 0; i < this.count; i += step) if (!seen.has(i)) { seen.add(i); order.push(i); }
    }
    if (!seen.has(this.count - 1)) order.push(this.count - 1);

    const firstPassLen = Math.ceil(this.count / PASSES[0]);
    let cursor = 0;
    let resolveFirst;
    this._first = new Promise((r) => (resolveFirst = r));
    const gen = this._gen = (this._gen || 0) + 1;

    const next = () => {
      if (cursor >= order.length || gen !== this._gen) return Promise.resolve();
      const i = order[cursor++];
      return this._loadOne(i, gen).then(() => {
        if (this.loadedCount >= firstPassLen) resolveFirst();
        this.onProgress?.(this.loadedCount / this.count, this.loadedCount / firstPassLen);
        return next();
      });
    };
    Promise.all(Array.from({ length: 6 }, next)).then(() => resolveFirst());
    return this._first;
  }

  _loadOne(i, gen) {
    return new Promise((resolve) => {
      const img = new Image();
      img.decoding = 'async';
      img.src = this.url(i);
      const done = () => {
        if (gen !== this._gen) return resolve();
        this.frames[i] = img;
        this.loaded[i] = 1;
        this.loadedCount++;
        this.dirty = true;
        resolve();
      };
      if (img.decode) img.decode().then(done, () => resolve());
      else { img.onload = done; img.onerror = resolve; }
    });
  }

  _nearestLoaded(i) {
    if (this.loaded[i]) return i;
    for (let d = 1; d < this.count; d++) {
      if (i - d >= 0 && this.loaded[i - d]) return i - d;
      if (i + d < this.count && this.loaded[i + d]) return i + d;
    }
    return -1;
  }

  // Called from scroll: sets the target position (0..1).
  set(progress, zoom = this.zoom) {
    const p = Math.min(1, Math.max(0, progress));
    if (p !== this.target) { this.target = p; this.dirty = true; }
    if (zoom !== this.zoom) { this.zoom = zoom; this.dirty = true; }
  }

  // Jump without easing (initial state, reduced motion).
  snap(progress) { this.set(progress); this.pos = this.target; this.dirty = true; }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, this.glr ? 1.5 : 2);
    const r = this.canvas.getBoundingClientRect();
    const w = Math.max(1, Math.round(r.width * dpr));
    const h = Math.max(1, Math.round(r.height * dpr));
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
    const v = pickVariant();
    if (v !== this.variant && this.started) {
      this.variant = v;
      this.frames = new Array(this.count);
      this.loaded = new Uint8Array(this.count);
      this.loadedCount = 0;
      this.started = false;
      if (this.glr) this.glr.slot = [-1, -1];
      this.load();
    } else {
      this.variant = v;
    }
    this.dirty = true;
  }

  // Per-frame update. fx = { dt, vel (-1..1), mouse:{x,y} client px, light (0..1), time }
  tick(fx) {
    const diff = this.target - this.pos;
    if (Math.abs(diff) > 0.00005) {
      this.pos += diff * (1 - Math.exp(-fx.dt * this.damping));
      this.dirty = true;
    } else if (this.pos !== this.target) {
      this.pos = this.target;
      this.dirty = true;
    }
    const live = this.glr && (Math.abs(fx.vel) > 0.002 || fx.light > 0.002);
    if (!this.dirty && !live) return;
    this.dirty = false;
    this.draw(fx);
  }

  draw(fx = { vel: 0, light: 0, time: 0, mouse: null }) {
    const f = this.pos * (this.count - 1);
    let i0 = Math.floor(f), i1 = Math.min(this.count - 1, i0 + 1);
    let mix = f - i0;
    const a = this._nearestLoaded(i0);
    if (a < 0) return;
    let b = this.loaded[i1] ? i1 : a;
    if (a !== i0) { b = a; mix = 0; }
    const imgA = this.frames[a], imgB = this.frames[b];
    const { width: cw, height: ch } = this.canvas;
    const fx0 = this.variant === 'd' ? this.focusX : 0.5;

    if (this.glr) {
      const { gl, u, tex, slot } = this.glr;
      gl.viewport(0, 0, cw, ch);
      // keep two textures; reuse when the neighbour pair just shifted
      const upload = (unit, idx, img) => {
        if (slot[unit] === idx) return;
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, tex[unit]);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
        slot[unit] = idx;
      };
      if (slot[0] !== a && (slot[1] === a || slot[0] === b)) {
        // swap roles instead of re-uploading
        [tex[0], tex[1]] = [tex[1], tex[0]];
        [slot[0], slot[1]] = [slot[1], slot[0]];
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex[0]);
        gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tex[1]);
      }
      upload(0, a, imgA);
      upload(1, b, imgB);

      let mx = 0.5, my = 0.5;
      if (fx.mouse) {
        const r = this.canvas.getBoundingClientRect();
        mx = (fx.mouse.x - r.left) / r.width;
        my = 1 - (fx.mouse.y - r.top) / r.height;
      }
      gl.uniform1f(u.uMix, mix);
      gl.uniform1f(u.uZoom, this.zoom);
      gl.uniform1f(u.uFocus, fx0);
      gl.uniform1f(u.uVel, fx.vel || 0);
      gl.uniform1f(u.uLight, fx.light || 0);
      gl.uniform1f(u.uTime, fx.time || 0);
      gl.uniform1f(u.uDim, this.dim);
      gl.uniform2f(u.uRes, cw, ch);
      gl.uniform2f(u.uImg, imgA.naturalWidth, imgA.naturalHeight);
      gl.uniform2f(u.uMouse, mx, my);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      return;
    }

    // 2D fallback: cover-fit + cross-blend
    const ctx = this.ctx;
    const iw = imgA.naturalWidth, ih = imgA.naturalHeight;
    const s = Math.max(cw / iw, ch / ih) * this.zoom;
    const dw = iw * s, dh = ih * s;
    const dx = (cw - dw) * fx0, dy = (ch - dh) / 2;
    ctx.globalAlpha = 1;
    ctx.drawImage(imgA, dx, dy, dw, dh);
    if (b !== a && mix > 0.01) {
      ctx.globalAlpha = mix;
      ctx.drawImage(imgB, dx, dy, dw, dh);
      ctx.globalAlpha = 1;
    }
  }
}
