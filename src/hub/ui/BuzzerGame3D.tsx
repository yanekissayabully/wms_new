import { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { useHub } from '../api/hub';
import { I } from './icons';
import { PageHead, fmtInt, toast } from './kit';

interface BuzzerSave {
  lastDay: string;
  streak: number;
  bestScore: number;
  totalMade: number;
}

const KEY = 'wms-hub-buzzer-v1';
const todayKey = () => new Date().toISOString().slice(0, 10);

function loadSave(): BuzzerSave {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return JSON.parse(raw) as BuzzerSave;
  } catch { /* ignore */ }
  return { lastDay: '', streak: 0, bestScore: 0, totalMade: 0 };
}

function writeSave(s: BuzzerSave) {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* ignore */ }
}

// 5 classic 3-point arc shooting spots around the hoop at (0, 3.05, -4.4)
const SPOTS = [
  { name: 'Левый угол', pos: new THREE.Vector3(-4.4, 0, -2.2) },
  { name: 'Левое крыло', pos: new THREE.Vector3(-3.6, 0, 1.2) },
  { name: 'Топ дуги', pos: new THREE.Vector3(0, 0, 2.5) },
  { name: 'Правое крыло', pos: new THREE.Vector3(3.6, 0, 1.2) },
  { name: 'Правый угол', pos: new THREE.Vector3(4.4, 0, -2.2) },
];
const HOOP = new THREE.Vector3(0, 3.05, -4.4);

type ShotResult = 'swish' | 'rim' | 'miss';

function makeBallTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 128;
  const g = c.getContext('2d')!;
  g.fillStyle = '#cf4d1b';
  g.fillRect(0, 0, 256, 128);
  g.strokeStyle = '#121216';
  g.lineWidth = 4;
  g.beginPath();
  g.moveTo(0, 64); g.lineTo(256, 64);
  g.moveTo(64, 0); g.lineTo(64, 128);
  g.moveTo(192, 0); g.lineTo(192, 128);
  g.stroke();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export default function BuzzerGame3D() {
  const { state, api } = useHub();
  const mountRef = useRef<HTMLDivElement>(null);
  const [save, setSave] = useState<BuzzerSave>(() => loadSave());
  const [shotIdx, setShotIdx] = useState(0); // 0..4, 5 = finished
  const [results, setResults] = useState<ShotResult[]>([]);
  const [earned, setEarned] = useState(0);
  const [banner, setBanner] = useState('Поймай зелёную зону и жми БРОСОК (или Пробел)');
  const [meterPct, setMeterPct] = useState(50);
  const [flying, setFlying] = useState(false);

  const alreadyClaimedToday = save.lastDay === todayKey();

  // Shared animation refs for Three.js loop
  const gameRef = useRef({
    spotIdx: 0,
    flying: false,
    t: 0,
    dur: 0.9,
    start: new THREE.Vector3(),
    end: new THREE.Vector3(),
    peak: 4.9,
    outcome: 'swish' as ShotResult,
    rimFlash: 0,
    rimCol: new THREE.Color(0xff4500),
    netSwish: 0,
    meterPhase: 0,
    meterVal: 0.5, // 0..1
  });

  // Oscillate timing needle smoothly via requestAnimationFrame inside Three loop
  const finishRound = useCallback((finalResults: ShotResult[], totalWmc: number) => {
    const made = finalResults.filter((r) => r !== 'miss').length;
    const today = todayKey();
    setSave((prev) => {
      const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
      const isNewDay = prev.lastDay !== today;
      const streak = isNewDay ? (prev.lastDay === yesterday ? prev.streak + 1 : 1) : Math.max(1, prev.streak);
      const next: BuzzerSave = {
        lastDay: today,
        streak,
        bestScore: Math.max(prev.bestScore, totalWmc),
        totalMade: prev.totalMade + made,
      };
      writeSave(next);
      return next;
    });
    if (!alreadyClaimedToday && totalWmc > 0 && state.user && api?.mode === 'demo' && api.admin) {
      api.admin.grantCoins(totalWmc, `3D Баззер-битер (${made}/5)`).catch(() => {});
      toast.ok(`Серия завершена! +${fmtInt(totalWmc)} WMC на баланс`);
    } else if (totalWmc > 0) {
      toast.ok(`Отличная серия: ${made}/5 · ${fmtInt(totalWmc)} WMC (тренировка)`);
    } else {
      toast.info('0 из 5 — попробуй ещё раз поймать центр шкалы!');
    }
  }, [alreadyClaimedToday, api, state.user]);

  const shoot = useCallback(() => {
    const gr = gameRef.current;
    if (gr.flying || shotIdx >= 5) return;

    const distFromCenter = Math.abs(gr.meterVal - 0.5);
    const outcome: ShotResult = distFromCenter <= 0.085 ? 'swish' : distFromCenter <= 0.19 ? 'rim' : 'miss';
    const wmc = outcome === 'swish' ? 40 : outcome === 'rim' ? 20 : 0;

    const spot = SPOTS[shotIdx];
    gr.flying = true;
    gr.t = 0;
    gr.dur = 0.88;
    gr.outcome = outcome;
    gr.start.set(spot.pos.x, 1.55, spot.pos.z);
    gr.end.copy(HOOP);
    if (outcome === 'miss') {
      // Slight realistic brick off the front/side rim
      gr.end.x += (gr.meterVal < 0.5 ? -0.42 : 0.42);
      gr.end.z += 0.28;
    }
    gr.peak = 4.95;
    setFlying(true);
    setBanner(outcome === 'swish' ? 'ЧИСТЫЙ СВИШ! +40 WMC' : outcome === 'rim' ? 'ОТ ДУЖКИ — В КОЛЬЦО! +20 WMC' : 'МИМО…');

    setTimeout(() => {
      const nextRes = [...results, outcome];
      const nextEarned = earned + wmc;
      setResults(nextRes);
      setEarned(nextEarned);
      const nextIdx = shotIdx + 1;
      setShotIdx(nextIdx);
      gr.spotIdx = Math.min(4, nextIdx);
      gr.flying = false;
      setFlying(false);
      if (nextIdx >= 5) {
        finishRound(nextRes, nextEarned);
      } else {
        setBanner(`Точка ${nextIdx + 1}/5 · ${SPOTS[nextIdx].name}`);
      }
    }, 1050);
  }, [earned, finishRound, results, shotIdx]);

  // Spacebar shortcut to shoot!
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Space' && document.activeElement?.tagName !== 'INPUT') {
        e.preventDefault();
        shoot();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [shoot]);

  const restart = () => {
    setShotIdx(0);
    setResults([]);
    setEarned(0);
    gameRef.current.spotIdx = 0;
    gameRef.current.flying = false;
    setFlying(false);
    setBanner('Точка 1/5 · Левый угол — лови зелёную зону!');
  };

  // Three.js 3D Shooting Range
  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x060608);
    scene.fog = new THREE.FogExp2(0x060608, 0.032);

    const camera = new THREE.PerspectiveCamera(46, el.clientWidth / Math.max(1, el.clientHeight), 0.1, 80);
    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(el.clientWidth, el.clientHeight);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    el.innerHTML = '';
    el.appendChild(renderer.domElement);

    scene.add(new THREE.AmbientLight(0xdce2f0, 0.6));
    const spot = new THREE.SpotLight(0xfff4e6, 95, 36, Math.PI / 3, 0.55, 1.3);
    spot.position.set(0, 11, 2);
    scene.add(spot);
    const rimLight = new THREE.DirectionalLight(0xff4500, 0.85);
    rimLight.position.set(-6, 5, -7);
    scene.add(rimLight);

    // Dark matte floor + 3-pt arc
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(16, 16),
      new THREE.MeshStandardMaterial({ color: 0x101015, roughness: 0.42, metalness: 0.12 }),
    );
    floor.rotation.x = -Math.PI / 2;
    scene.add(floor);

    const arcPts: THREE.Vector3[] = [];
    for (let i = 0; i <= 48; i++) {
      const a = -Math.PI * 0.12 + (i / 48) * (Math.PI * 1.24);
      arcPts.push(new THREE.Vector3(Math.cos(a) * 5.2, 0.02, -4.4 + Math.sin(a) * 5.2));
    }
    const arcLine = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(arcPts),
      new THREE.LineBasicMaterial({ color: 0xff4500 }),
    );
    scene.add(arcLine);

    // Spot markers on floor
    SPOTS.forEach((s) => {
      const m = new THREE.Mesh(
        new THREE.RingGeometry(0.24, 0.32, 24),
        new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.3, side: THREE.DoubleSide }),
      );
      m.rotation.x = -Math.PI / 2;
      m.position.set(s.pos.x, 0.015, s.pos.z);
      scene.add(m);
    });

    // Basketball Hoop
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x1a1a20, metalness: 0.75, roughness: 0.3 });
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.3, 3.65, 0.3), steelMat);
    post.position.set(0, 1.82, -5.55);
    scene.add(post);

    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.95), steelMat);
    arm.position.set(0, 3.25, -5.08);
    scene.add(arm);

    const board = new THREE.Mesh(
      new THREE.BoxGeometry(1.9, 1.12, 0.05),
      new THREE.MeshStandardMaterial({ color: 0xe2ecf8, transparent: true, opacity: 0.24, roughness: 0.08 }),
    );
    board.position.set(0, 3.35, -4.64);
    scene.add(board);

    const bEdges = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(1.9, 1.12, 0.05)),
      new THREE.LineBasicMaterial({ color: 0xf5f5f3 }),
    );
    bEdges.position.copy(board.position);
    scene.add(bEdges);

    const sqEdges = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(0.62, 0.48, 0.06)),
      new THREE.LineBasicMaterial({ color: 0xff4500 }),
    );
    sqEdges.position.set(0, 3.22, -4.62);
    scene.add(sqEdges);

    const rimMat = new THREE.MeshStandardMaterial({ color: 0xff4500, metalness: 0.5, roughness: 0.28, emissive: 0x000000 });
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.024, 10, 26), rimMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.copy(HOOP);
    scene.add(rim);

    const net = new THREE.Mesh(
      new THREE.CylinderGeometry(0.25, 0.145, 0.46, 12, 3, true),
      new THREE.MeshBasicMaterial({ color: 0xf5f5f3, wireframe: true, transparent: true, opacity: 0.6 }),
    );
    net.position.set(HOOP.x, HOOP.y - 0.24, HOOP.z);
    scene.add(net);

    // Basketball
    const ballTex = makeBallTexture();
    const ball = new THREE.Mesh(
      new THREE.SphereGeometry(0.15, 22, 18),
      new THREE.MeshStandardMaterial({ map: ballTex, roughness: 0.5 }),
    );
    scene.add(ball);

    const ro = new ResizeObserver(() => {
      if (!el.clientWidth || !el.clientHeight) return;
      camera.aspect = el.clientWidth / el.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(el.clientWidth, el.clientHeight);
    });
    ro.observe(el);

    const camPos = new THREE.Vector3(-4.4, 2.2, 0.5);
    const goalCam = new THREE.Vector3();
    const clock = new THREE.Clock();
    let raf = 0;

    const animate = () => {
      raf = requestAnimationFrame(animate);
      const dt = Math.min(0.05, clock.getDelta());
      const gr = gameRef.current;

      // Timing bar oscillation (faster slightly on later spots!)
      if (!gr.flying) {
        const speed = 2.1 + gr.spotIdx * 0.22;
        gr.meterPhase += dt * speed;
        gr.meterVal = 0.5 + 0.5 * Math.sin(gr.meterPhase);
        setMeterPct(gr.meterVal * 100);
      }

      // Camera behind current shooting spot looking straight at the hoop
      const sp = SPOTS[gr.spotIdx];
      const toSpot = sp.pos.clone().sub(new THREE.Vector3(HOOP.x, 0, HOOP.z)).normalize();
      goalCam.set(sp.pos.x + toSpot.x * 2.5, 2.25, sp.pos.z + toSpot.z * 2.5);
      camPos.lerp(goalCam, Math.min(1, dt * 4.5));
      camera.position.copy(camPos);
      camera.lookAt(0, 2.85, -4.4);

      if (gr.flying) {
        gr.t += dt;
        const k = Math.min(1, gr.t / gr.dur);
        ball.position.lerpVectors(gr.start, gr.end, k);
        const linY = THREE.MathUtils.lerp(gr.start.y, gr.end.y, k);
        ball.position.y = linY + Math.sin(k * Math.PI) * (gr.peak - linY);
        ball.rotation.x -= dt * 13;

        if (k >= 1 && gr.t - dt < gr.dur) {
          if (gr.outcome !== 'miss') {
            gr.rimFlash = 1;
            gr.rimCol.set(gr.outcome === 'swish' ? 0x18d87e : 0xffb830);
            gr.netSwish = 1;
          } else {
            gr.rimFlash = 0.8;
            gr.rimCol.set(0xff2a42);
          }
        }
        // Drop through net or bounce off rim
        if (gr.t > gr.dur) {
          const dropT = gr.t - gr.dur;
          if (gr.outcome !== 'miss') {
            ball.position.set(HOOP.x, Math.max(0.15, HOOP.y - dropT * dropT * 9), HOOP.z);
          } else {
            ball.position.x += (gr.end.x > 0 ? 1 : -1) * dt * 2.2;
            ball.position.y = Math.max(0.15, ball.position.y - dt * 5.5);
            ball.position.z += dt * 2.4;
          }
        }
      } else {
        // Ball hovering in shooter's hands
        ball.position.set(sp.pos.x, 1.52 + Math.sin(gr.meterPhase * 2) * 0.04, sp.pos.z);
        ball.rotation.y += dt * 1.4;
      }

      if (gr.rimFlash > 0) {
        gr.rimFlash = Math.max(0, gr.rimFlash - dt * 2.4);
        rimMat.emissive.copy(gr.rimCol).multiplyScalar(gr.rimFlash * 0.9);
      }
      if (gr.netSwish > 0) {
        gr.netSwish = Math.max(0, gr.netSwish - dt * 2.8);
        const s = 1 + Math.sin(gr.netSwish * Math.PI * 3) * 0.2 * gr.netSwish;
        net.scale.set(s, 1 / s, s);
      }

      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      renderer.dispose();
      ballTex.dispose();
      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).geometry) (obj as THREE.Mesh).geometry.dispose();
        const mat = (obj as THREE.Mesh).material;
        if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
        else if (mat) mat.dispose();
      });
    };
  }, []);

  return (
    <>
      <PageHead
        kicker="Ежедневная мини-игра · 5 бросков на WMC"
        title={<>3D <span className="accent">Баззер-битер</span></>}
        text="5 точек вокруг трёхочковой дуги. Попади в зелёную зону шкалы тайминга для чистого свиша (+40 WMC) и держи дневной стрик."
        right={
          <div className="row" style={{ gap: 10 }}>
            <span className="chip chip--accent">🔥 Стрик: {save.streak} дн.</span>
            <span className="chip">Рекорд: {fmtInt(save.bestScore)} WMC</span>
          </div>
        }
      />

      <section className="buzzer-wrap rise">
        <div className="buzzer-stage">
          <div ref={mountRef} className="arena-canvas" />

          {/* Top HUD */}
          <div className="arena-top">
            <span className="chip chip--live" style={{ height: 24 }}>{shotIdx < 5 ? `БРОСОК ${shotIdx + 1}/5` : 'СЕРИЯ ЗАВЕРШЕНА'}</span>
            <span className="arena-pill mono">{banner}</span>
            <span className="arena-pill mono" style={{ color: 'var(--coin)', borderColor: 'rgba(229,184,75,0.45)' }}>+{fmtInt(earned)} WMC</span>
          </div>

          {/* Shot result dots */}
          <div className="buzzer-dots">
            {[0, 1, 2, 3, 4].map((i) => {
              const r = results[i];
              return (
                <span key={i} className={`buzzer-dot ${r ? `buzzer-dot--${r}` : i === shotIdx ? 'buzzer-dot--cur' : ''}`}>
                  {r === 'swish' ? '★' : r === 'rim' ? '✓' : r === 'miss' ? '×' : i + 1}
                </span>
              );
            })}
          </div>

          {/* Timing Meter + Shoot Button */}
          <div className="buzzer-controls">
            {shotIdx < 5 ? (
              <>
                <div className="buzzer-meter">
                  <div className="buzzer-meter__rim" />
                  <div className="buzzer-meter__swish" />
                  <div className="buzzer-meter__needle" style={{ left: `${meterPct}%` }} />
                </div>
                <button type="button" className="btn btn--primary" disabled={flying} onClick={shoot} style={{ minWidth: 180 }}>
                  {flying ? 'В полёте…' : 'БРОСОК (Пробел)'}
                </button>
              </>
            ) : (
              <div className="row wrap" style={{ gap: 12, justifyContent: 'center' }}>
                <span className="h3">Итог: {results.filter((r) => r !== 'miss').length}/5 · +{fmtInt(earned)} WMC</span>
                <button type="button" className="btn btn--light" onClick={restart}>
                  <I.play width={14} /> Сыграть ещё раз
                </button>
              </div>
            )}
          </div>
        </div>
      </section>
    </>
  );
}
