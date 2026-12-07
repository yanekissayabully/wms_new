import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import * as THREE from 'three';
import type { FanRow, Match, Team } from '../api/types';
import { I } from './icons';
import { TeamBadge, toast } from './kit';

interface Props {
  match: Match;
  home?: Team;
  away?: Team;
  fans: FanRow[];
  me?: { nickname: string; favTeamId?: string } | null;
}

type Side = 'home' | 'away';
type ArenaCam = 'seat' | 'arena' | 'screen' | 'court';
type ReactionKind = 'fire' | 'clap' | 'horn' | 'wave';

interface ChatMsg {
  id: string;
  user: string;
  side: Side;
  text: string;
  isMe?: boolean;
}

const ROW_LABELS = ['Ряд 1 · VIP Паркет', 'Ряд 2 · Нижний', 'Ряд 3 · Центр', 'Ряд 4 · Верхний'];
const SEATS_PER_ROW = 6;
const DEMO_LINES = [
  'Какая трёха залетела!! 🔥',
  'Защита вообще спит, просыпайтесь!',
  'Судья, где фол?!',
  'ВОТ ЭТО ДАНК, АРЕНА ВЗОРВАЛАСЬ',
  'Тайм-аут срочно нужен',
  'Кэп тащит всю команду сегодня',
  'Давай ещё +2, дожимаем!',
  'Кто в фэнтези его взял — поздравляю 😂',
  'Атмосфера на трибунах просто космос',
  'Классика WMS, валидол в каждой четверти',
];

/* ---------------- Procedural Stadium Textures ---------------- */

function makeFullCourtTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 512;
  const g = c.getContext('2d')!;

  g.fillStyle = '#111116';
  g.fillRect(0, 0, 1024, 512);
  // Subtle dark wood planks
  for (let y = 0; y < 512; y += 12) {
    g.fillStyle = y % 24 === 0 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.2)';
    g.fillRect(0, y, 1024, 11);
  }

  // Painted keys on both ends
  g.fillStyle = 'rgba(255, 69, 0, 0.14)';
  g.fillRect(36, 176, 170, 160);
  g.fillRect(818, 176, 170, 160);

  // Crisp court lines
  g.strokeStyle = 'rgba(245, 245, 243, 0.55)';
  g.lineWidth = 3.5;
  g.strokeRect(36, 36, 952, 440);
  // Center line & circle
  g.beginPath(); g.moveTo(512, 36); g.lineTo(512, 476); g.stroke();
  g.beginPath(); g.arc(512, 256, 66, 0, Math.PI * 2); g.stroke();
  // Keys
  g.strokeRect(36, 176, 170, 160);
  g.strokeRect(818, 176, 170, 160);
  // 3-pt arcs
  g.beginPath(); g.arc(96, 256, 195, -Math.PI * 0.42, Math.PI * 0.42); g.stroke();
  g.beginPath(); g.arc(928, 256, 195, Math.PI * 0.58, Math.PI * 1.42); g.stroke();

  // Center WMS emblem
  g.fillStyle = 'rgba(255, 69, 0, 0.35)';
  g.font = 'italic 900 44px "Fira Sans Extra Condensed", sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('WMS', 512, 256);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function makeRibbonTexture(home?: Team, away?: Team): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 64;
  const g = c.getContext('2d')!;
  g.fillStyle = '#070709';
  g.fillRect(0, 0, 1024, 64);
  g.fillStyle = '#ff4500';
  g.fillRect(0, 0, 1024, 3);
  g.fillRect(0, 61, 1024, 3);
  g.font = 'italic 900 28px "Fira Sans Extra Condensed", sans-serif';
  g.textBaseline = 'middle';
  const segs = [
    { txt: 'WMS LIVE ARENA', col: '#f5f5f3' },
    { txt: `${home?.short ?? 'HOM'} VS ${away?.short ?? 'AWY'}`, col: '#ff4500' },
    { txt: 'ALMATY · BALUAN SHOLAK', col: '#f5f5f3' },
    { txt: 'WATCH PARTY', col: '#ff4500' },
  ];
  segs.forEach((s, i) => {
    g.fillStyle = s.col;
    g.fillText(s.txt, 24 + i * 256, 33);
  });
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function drawScoreWing(
  canvas: HTMLCanvasElement,
  match: Match,
  home: Team | undefined,
  away: Team | undefined,
  score: { home: number; away: number },
  eventText: string,
  hypeHome: number,
  t: number,
) {
  const g = canvas.getContext('2d')!;
  const W = canvas.width;
  const H = canvas.height;
  const hc = home?.color ?? '#ff4500';
  const ac = away?.color ?? '#3de3ff';

  g.fillStyle = '#07070a';
  g.fillRect(0, 0, W, H);

  // Subtle side glow
  const grad = g.createLinearGradient(0, 0, W, 0);
  grad.addColorStop(0, `${hc}36`);
  grad.addColorStop(0.5, 'rgba(7,7,10,0)');
  grad.addColorStop(1, `${ac}36`);
  g.fillStyle = grad;
  g.fillRect(0, 0, W, H);

  // Top bar
  g.fillStyle = '#0e0e14';
  g.fillRect(0, 0, W, 48);
  g.fillStyle = '#ff4500';
  g.fillRect(0, 46, W, 3);

  const blink = Math.floor(t * 2) % 2 === 0;
  g.fillStyle = '#ff1f3d';
  g.fillRect(18, 11, 74, 26);
  g.fillStyle = blink ? '#ffffff' : 'rgba(255,255,255,0.4)';
  g.beginPath(); g.arc(32, 24, 4, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#ffffff';
  g.font = '700 14px "JetBrains Mono", monospace';
  g.textAlign = 'left';
  g.textBaseline = 'middle';
  g.fillText('LIVE', 44, 25);

  g.textAlign = 'right';
  g.fillStyle = '#f5f5f3';
  g.fillText(match.liveClock ?? 'Q3 · 04:12', W - 18, 25);

  // Score
  g.textAlign = 'center';
  g.fillStyle = hc;
  g.font = 'italic 900 44px "Fira Sans Extra Condensed", sans-serif';
  g.fillText((home?.short ?? 'HOM').toUpperCase(), W * 0.2, 118);

  g.fillStyle = ac;
  g.fillText((away?.short ?? 'AWY').toUpperCase(), W * 0.8, 118);

  g.fillStyle = '#ffffff';
  g.font = 'italic 900 84px "Fira Sans Extra Condensed", sans-serif';
  g.fillText(`${score.home}:${score.away}`, W * 0.5, 126);

  // Ticker line
  g.fillStyle = '#121218';
  g.fillRect(18, 188, W - 36, 46);
  g.fillStyle = '#ff4500';
  g.fillRect(18, 188, 5, 46);
  g.fillStyle = '#f5f5f3';
  g.font = '600 18px "Onest", sans-serif';
  g.textAlign = 'left';
  g.fillText(eventText.slice(0, 38), 34, 212);

  // Hype bar
  const bw = W - 36;
  const split = Math.max(0.12, Math.min(0.88, hypeHome / 100));
  g.fillStyle = hc;
  g.fillRect(18, 254, bw * split - 2, 16);
  g.fillStyle = ac;
  g.fillRect(18 + bw * split + 2, 254, bw * (1 - split) - 2, 16);

  g.font = '700 13px "JetBrains Mono", monospace';
  g.fillStyle = '#9e9ea9';
  g.textAlign = 'left';
  g.fillText(`${Math.round(hypeHome)}%`, 18, 286);
  g.textAlign = 'right';
  g.fillText(`${Math.round(100 - hypeHome)}%`, W - 18, 286);
}

/* ---------------- Mini 3D Stadium Hoop ---------------- */
function buildMiniHoop(dir: 1 | -1): THREE.Group {
  const g = new THREE.Group();
  const steel = new THREE.MeshStandardMaterial({ color: 0x1a1a20, metalness: 0.7, roughness: 0.35 });
  const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.2, 0.18), steel);
  post.position.set(0, 1.1, 0);
  g.add(post);

  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.12, 0.12), steel);
  arm.position.set(dir * 0.3, 2.05, 0);
  g.add(arm);

  const board = new THREE.Mesh(
    new THREE.BoxGeometry(0.04, 0.75, 1.25),
    new THREE.MeshBasicMaterial({ color: 0xdce6f5, transparent: true, opacity: 0.32 }),
  );
  board.position.set(dir * 0.58, 2.15, 0);
  g.add(board);

  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(0.17, 0.02, 8, 18),
    new THREE.MeshBasicMaterial({ color: 0xff4500 }),
  );
  rim.rotation.x = Math.PI / 2;
  rim.position.set(dir * 0.76, 1.98, 0);
  g.add(rim);

  return g;
}

/* ---------------- Crowd Avatar + Flashlight ---------------- */
interface CrowdAvatar {
  group: THREE.Group;
  armL: THREE.Mesh;
  armR: THREE.Mesh;
  flash: THREE.Mesh;
  side: Side;
  colGlobal: number;
  baseY: number;
  phase: number;
  row: number;
  col: number;
}

function buildCrowdAvatar(color: string): { group: THREE.Group; armL: THREE.Mesh; armR: THREE.Mesh; flash: THREE.Mesh } {
  const g = new THREE.Group();
  const jerseyMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(color), roughness: 0.55 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xd29c78, roughness: 0.65 });

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.155, 0.48, 10), jerseyMat);
  torso.position.y = 0.44;
  g.add(torso);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), skinMat);
  head.position.y = 0.82;
  g.add(head);

  const armGeo = new THREE.CapsuleGeometry(0.042, 0.24, 4, 8);
  const armL = new THREE.Mesh(armGeo, jerseyMat);
  armL.position.set(-0.23, 0.5, 0.04);
  const armR = new THREE.Mesh(armGeo, jerseyMat);
  armR.position.set(0.23, 0.5, 0.04);
  g.add(armL, armR);

  // Tiny phone flashlight at tip of right hand (visible when flashlights mode is ON)
  const flash = new THREE.Mesh(
    new THREE.SphereGeometry(0.055, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xfff6dc }),
  );
  flash.position.set(0, -0.18, 0.04);
  flash.visible = false;
  armR.add(flash);

  return { group: g, armL, armR, flash };
}

/* ---------------- Optional Web Audio Stadium Synth ---------------- */
function playCheerSound(kind: ReactionKind) {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const gain = ctx.createGain();
    gain.connect(ctx.destination);

    if (kind === 'horn') {
      [220, 277.18, 329.63].forEach((freq) => {
        const osc = ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq, now);
        osc.connect(gain);
        osc.start(now);
        osc.stop(now + 0.55);
      });
      gain.gain.setValueAtTime(0.06, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
    } else {
      const buf = ctx.createBuffer(1, ctx.sampleRate * 0.65, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * 0.6;
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(kind === 'clap' ? 1200 : 650, now);
      src.connect(filter);
      filter.connect(gain);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.09, now + 0.12);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
      src.start(now);
    }
    setTimeout(() => ctx.close().catch(() => {}), 800);
  } catch { /* audio blocked */ }
}

/* ---------------- Helper: seat world coordinates ---------------- */
function seatWorldPos(side: Side, row: number, col: number): THREE.Vector3 {
  const x = side === 'home' ? -7.2 + col * 1.12 : 1.6 + col * 1.12;
  const y = 0.65 + row * 0.88;
  const z = 4.4 + row * 1.55;
  return new THREE.Vector3(x, y, z);
}

/* ---------------- Main Palpitei-Style Full 3D Stadium ---------------- */
export default function LiveArena3D({ match, home, away, fans, me }: Props) {
  const mountRef = useRef<HTMLDivElement>(null);
  const [side, setSide] = useState<Side>(() => (me?.favTeamId && me.favTeamId === away?.id ? 'away' : 'home'));
  const [rowIdx, setRowIdx] = useState(1); // 0..3
  const [colIdx, setColIdx] = useState(2); // 0..5
  const [pickerOpen, setPickerOpen] = useState(true); // Palpitei-style team & seat chooser on entry!
  const [cam, setCam] = useState<ArenaCam>('seat');
  const [soundOn, setSoundOn] = useState(false);
  const [flashlights, setFlashlights] = useState(false);
  const [hypeHome, setHypeHome] = useState(54);
  const [pollIdx, setPollIdx] = useState(0);
  const [pollVotes, setPollVotes] = useState<Record<number, number>>({});
  const flashPolls = useMemo(() => [
    { q: 'Кто забьёт следующим?', opts: [home?.short ?? 'Дом', away?.short ?? 'Гости'], base: [58, 42] },
    { q: 'Будет трёха в этой атаке?', opts: ['Да · +50 WMC', 'Нет · +50 WMC'], base: [64, 36] },
    { q: 'Кто заберёт эту четверть?', opts: [home?.name ?? 'Дом', away?.name ?? 'Гости'], base: [52, 48] },
  ], [home?.short, away?.short, home?.name, away?.name]);
  const curPoll = flashPolls[pollIdx % flashPolls.length];
  const myPollChoice = pollVotes[pollIdx];

  const voteFlash = (optIdx: number) => {
    if (myPollChoice !== undefined) return;
    setPollVotes((v) => ({ ...v, [pollIdx]: optIdx }));
    stateRef.current.cheerEnergy = 0.85;
    toast.ok(`Флеш-прогноз принят: «${curPoll.opts[optIdx]}» (+50 WMC при попадании)`);
    setTimeout(() => setPollIdx((i) => (i + 1) % flashPolls.length), 6500);
  };
  const [bannerText, setBannerText] = useState(
    match.status === 'live' ? `В эфире · ${home?.name ?? 'Дом'} против ${away?.name ?? 'Гости'}` : 'Прямая трансляция · WMS Live Arena',
  );
  const [bursts, setBursts] = useState<{ id: number; emoji: string; x: number }[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [messages, setMessages] = useState<ChatMsg[]>(() =>
    fans.slice(0, 6).map((f, i) => ({
      id: `init-${i}`,
      user: f.nickname,
      side: i % 2 === 0 ? 'home' : 'away',
      text: DEMO_LINES[i % DEMO_LINES.length],
    })),
  );

  const liveScore = useMemo(() => ({
    home: match.score?.home ?? 46,
    away: match.score?.away ?? 43,
  }), [match.score?.home, match.score?.away]);

  const onlineCount = useMemo(() => 340 + fans.length * 16, [fans.length]);

  // Refs synced into WebGL render loop
  const stateRef = useRef({
    side, rowIdx, colIdx, cam, flashlights, hypeHome, liveScore, bannerText,
    waveTime: -10, cheerEnergy: 0, flashColor: home?.color ?? '#ff4500',
  });
  useEffect(() => {
    stateRef.current.side = side;
    stateRef.current.rowIdx = rowIdx;
    stateRef.current.colIdx = colIdx;
    stateRef.current.cam = cam;
    stateRef.current.flashlights = flashlights;
    stateRef.current.hypeHome = hypeHome;
    stateRef.current.liveScore = liveScore;
    stateRef.current.bannerText = bannerText;
  }, [side, rowIdx, colIdx, cam, flashlights, hypeHome, liveScore, bannerText]);

  // Simulated live fan chat
  useEffect(() => {
    const id = setInterval(() => {
      const f = fans[Math.floor(Math.random() * Math.max(1, fans.length))];
      const s: Side = Math.random() > 0.5 ? 'home' : 'away';
      const line = DEMO_LINES[Math.floor(Math.random() * DEMO_LINES.length)];
      setMessages((prev) => [...prev.slice(-28), { id: `${Date.now()}-${Math.random()}`, user: f?.nickname ?? 'fan_wms', side: s, text: line }]);
    }, 4800);
    return () => clearInterval(id);
  }, [fans]);

  const triggerReaction = (kind: ReactionKind) => {
    const emoji = kind === 'fire' ? '🔥' : kind === 'clap' ? '👏' : kind === 'horn' ? '📣' : '🌊';
    const bid = Date.now() + Math.random();
    setBursts((b) => [...b.slice(-8), { id: bid, emoji, x: 16 + Math.random() * 68 }]);
    setTimeout(() => setBursts((b) => b.filter((x) => x.id !== bid)), 1400);

    setHypeHome((h) => Math.max(15, Math.min(85, h + (side === 'home' ? 2.5 : -2.5))));
    stateRef.current.cheerEnergy = 1;
    stateRef.current.flashColor = (side === 'home' ? home?.color : away?.color) ?? '#ff4500';
    if (kind === 'wave') stateRef.current.waveTime = 0;
    setBannerText(`${me?.nickname ?? 'Болельщик'} зажёг сектор ${side === 'home' ? home?.short : away?.short}! ${emoji}`);
    if (soundOn) playCheerSound(kind);
  };

  const sendChat = (e: FormEvent) => {
    e.preventDefault();
    const text = chatInput.trim();
    if (!text) return;
    setMessages((prev) => [
      ...prev.slice(-28),
      { id: `me-${Date.now()}`, user: me?.nickname ?? 'Гость', side, text, isMe: true },
    ]);
    setChatInput('');
    stateRef.current.cheerEnergy = Math.max(stateRef.current.cheerEnergy, 0.55);
  };

  // Full 3D Stadium Scene with Real VideoTexture on the Giant Screen
  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x040406);
    scene.fog = new THREE.FogExp2(0x040406, 0.017);

    const camera = new THREE.PerspectiveCamera(48, el.clientWidth / Math.max(1, el.clientHeight), 0.1, 130);
    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(el.clientWidth, el.clientHeight);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.16;
    el.innerHTML = '';
    el.appendChild(renderer.domElement);

    // Arena Lighting
    scene.add(new THREE.AmbientLight(0xd8e0f0, 0.45));
    const courtSpot = new THREE.SpotLight(0xfff4e6, 130, 48, Math.PI / 2.4, 0.55, 1.3);
    courtSpot.position.set(0, 16, -1.5);
    scene.add(courtSpot);

    const homeLight = new THREE.PointLight(new THREE.Color(home?.color ?? '#ff4500'), 24, 26);
    homeLight.position.set(-8, 6, 5);
    scene.add(homeLight);

    const awayLight = new THREE.PointLight(new THREE.Color(away?.color ?? '#3de3ff'), 24, 26);
    awayLight.position.set(8, 6, 5);
    scene.add(awayLight);

    // Full Basketball Court + 2 Hoops
    const courtTex = makeFullCourtTexture();
    const court = new THREE.Mesh(
      new THREE.PlaneGeometry(18, 9.5),
      new THREE.MeshStandardMaterial({ map: courtTex, roughness: 0.35, metalness: 0.16 }),
    );
    court.rotation.x = -Math.PI / 2;
    court.position.set(0, 0, -2.6);
    scene.add(court);

    const deck = new THREE.Mesh(
      new THREE.PlaneGeometry(90, 90),
      new THREE.MeshStandardMaterial({ color: 0x050507, roughness: 0.92 }),
    );
    deck.rotation.x = -Math.PI / 2;
    deck.position.y = -0.02;
    scene.add(deck);

    const hoopL = buildMiniHoop(1);
    hoopL.position.set(-8.6, 0, -2.6);
    scene.add(hoopL);
    const hoopR = buildMiniHoop(-1);
    hoopR.position.set(8.6, 0, -2.6);
    scene.add(hoopR);

    // Perimeter LED Ribbon Boards wrapping around the court
    const ribbonTex = makeRibbonTexture(home, away);
    const ribbonMat = new THREE.MeshBasicMaterial({ map: ribbonTex });
    const ribBack = new THREE.Mesh(new THREE.BoxGeometry(19.5, 0.65, 0.18), ribbonMat);
    ribBack.position.set(0, 0.325, -7.8);
    scene.add(ribBack);
    const ribFront = new THREE.Mesh(new THREE.BoxGeometry(19.5, 0.55, 0.18), ribbonMat);
    ribFront.position.set(0, 0.275, 2.6);
    scene.add(ribFront);

    // Real Looping Basketball Video for the Giant Center Screen!
    const video = document.createElement('video');
    video.src = '/models/live-demo.mp4';
    video.loop = true;
    video.muted = true;
    video.playsInline = true;
    video.crossOrigin = 'anonymous';
    video.play().catch(() => {});

    const videoTex = new THREE.VideoTexture(video);
    videoTex.colorSpace = THREE.SRGBColorSpace;
    videoTex.minFilter = THREE.LinearFilter;
    videoTex.magFilter = THREE.LinearFilter;

    // Giant Center Main Jumbotron (plays the real basketball video!)
    const mainScreenGroup = new THREE.Group();
    mainScreenGroup.position.set(0, 5.2, -9.2);

    const steelMat = new THREE.MeshStandardMaterial({ color: 0x0b0b0f, roughness: 0.45, metalness: 0.7 });
    const bezel = new THREE.Mesh(new THREE.BoxGeometry(12.8, 6.8, 0.5), steelMat);
    mainScreenGroup.add(bezel);

    const videoMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(12.2, 6.2),
      new THREE.MeshBasicMaterial({ map: videoTex }),
    );
    videoMesh.position.z = 0.27;
    mainScreenGroup.add(videoMesh);

    // Accent LED bars top & bottom of main screen
    const ledStripMat = new THREE.MeshBasicMaterial({ color: 0xff4500 });
    const topBar = new THREE.Mesh(new THREE.BoxGeometry(12.8, 0.11, 0.54), ledStripMat);
    topBar.position.y = 3.45;
    const botBar = new THREE.Mesh(new THREE.BoxGeometry(12.8, 0.11, 0.54), ledStripMat);
    botBar.position.y = -3.45;
    mainScreenGroup.add(topBar, botBar);
    scene.add(mainScreenGroup);

    // Two Angled Side Wing Screens (Live Scoreboard + Hype Meter!)
    const wingCanvas = document.createElement('canvas');
    wingCanvas.width = 512;
    wingCanvas.height = 310;
    const wingTex = new THREE.CanvasTexture(wingCanvas);
    wingTex.colorSpace = THREE.SRGBColorSpace;

    const buildWing = (sideDir: -1 | 1) => {
      const wg = new THREE.Group();
      wg.position.set(sideDir * 9.8, 4.9, -7.2);
      wg.rotation.y = -sideDir * 0.38;
      wg.add(new THREE.Mesh(new THREE.BoxGeometry(5.8, 3.6, 0.35), steelMat));
      const scr = new THREE.Mesh(new THREE.PlaneGeometry(5.45, 3.25), new THREE.MeshBasicMaterial({ map: wingTex }));
      scr.position.z = 0.19;
      wg.add(scr);
      const strip = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.08, 0.38), ledStripMat);
      strip.position.y = 1.84;
      wg.add(strip);
      scene.add(wg);
    };
    buildWing(-1);
    buildWing(1);

    // Overhead Arena Steel Roof Trusses + Floodlight Fixtures + Volumetric Cones
    const trussMat = new THREE.MeshStandardMaterial({ color: 0x121218, metalness: 0.75, roughness: 0.4 });
    for (const tz of [-9.5, -4.5, 1.0, 6.5]) {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(28, 0.35, 0.35), trussMat);
      beam.position.set(0, 11.2, tz);
      scene.add(beam);
    }
    const lampMat = new THREE.MeshBasicMaterial({ color: 0xfff6e5 });
    const coneMat = new THREE.MeshBasicMaterial({
      color: 0xffffff, transparent: true, opacity: 0.025, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    });
    for (const lx of [-7.5, -2.5, 2.5, 7.5]) {
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.18, 0.45), lampMat);
      lamp.position.set(lx, 10.95, -2.6);
      scene.add(lamp);
      const cone = new THREE.Mesh(new THREE.ConeGeometry(3.4, 11.5, 18, 1, true), coneMat);
      cone.position.set(lx, 5.4, -2.6);
      scene.add(cone);
    }

    // Background Upper Stadium Bowl behind the screens (for depth!)
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x09090d, roughness: 0.9 });
    for (let u = 0; u < 4; u++) {
      const tier = new THREE.Mesh(new THREE.BoxGeometry(34, 0.65, 1.2), wallMat);
      tier.position.set(0, 0.8 + u * 0.9, -11.5 - u * 1.25);
      scene.add(tier);
    }

    // Main Fan Bleachers (4 tiered rows × 2 sectors × 6 seats = 48 seats) + Illuminated Center Aisle!
    const stepMat = new THREE.MeshStandardMaterial({ color: 0x101016, roughness: 0.85 });
    const seatMat = new THREE.MeshStandardMaterial({ color: 0x1a1a23, roughness: 0.68 });
    const stairLightMat = new THREE.MeshBasicMaterial({ color: 0xff4500 });
    const crowd: CrowdAvatar[] = [];

    for (let r = 0; r < 4; r++) {
      const base = seatWorldPos('home', r, 0);
      const tier = new THREE.Mesh(new THREE.BoxGeometry(19.5, 0.65, 1.45), stepMat);
      tier.position.set(0, base.y - 0.32, base.z);
      scene.add(tier);

      // Glowing center stair step accent
      const stairLed = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.05, 0.08), stairLightMat);
      stairLed.position.set(0, base.y + 0.01, base.z - 0.72);
      scene.add(stairLed);

      for (const s of ['home', 'away'] as const) {
        const teamCol = (s === 'home' ? home?.color : away?.color) ?? (s === 'home' ? '#ff4500' : '#3de3ff');
        for (let c = 0; c < SEATS_PER_ROW; c++) {
          const pos = seatWorldPos(s, r, c);
          const chair = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.44, 0.5), seatMat);
          chair.position.set(pos.x, pos.y + 0.14, pos.z);
          scene.add(chair);

          // Populate ~80% of seats with animated 3D fans
          if ((r * 11 + c * 5 + (s === 'away' ? 3 : 0)) % 5 !== 0) {
            const av = buildCrowdAvatar(teamCol);
            av.group.position.copy(pos);
            av.group.rotation.y = Math.PI;
            scene.add(av.group);
            crowd.push({
              ...av,
              side: s,
              colGlobal: s === 'home' ? c : c + SEATS_PER_ROW,
              baseY: pos.y,
              phase: (r * 2.7 + c * 1.4) % (Math.PI * 2),
              row: r,
              col: c,
            });
          }
        }
      }
    }

    // YOUR Personal 3D Avatar + Glowing Seat Beacon (moves instantly when you pick a seat!)
    const meAvatar = buildCrowdAvatar(home?.color ?? '#ff4500');
    const meMarker = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.16, 0),
      new THREE.MeshBasicMaterial({ color: 0xff4500 }),
    );
    meMarker.position.y = 1.32;
    meAvatar.group.add(meMarker);
    meAvatar.group.rotation.y = Math.PI;
    scene.add(meAvatar.group);

    // Smooth horizontal drag look-around
    let yawOff = 0;
    let dragging = false;
    let lastX = 0;
    const dom = renderer.domElement;
    dom.style.cursor = 'grab';
    const onDown = (e: PointerEvent) => { dragging = true; lastX = e.clientX; dom.style.cursor = 'grabbing'; };
    const onMove = (e: PointerEvent) => {
      if (!dragging) return;
      yawOff = THREE.MathUtils.clamp(yawOff - (e.clientX - lastX) * 0.005, -0.65, 0.65);
      lastX = e.clientX;
    };
    const onUp = () => { dragging = false; dom.style.cursor = 'grab'; };
    dom.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);

    const ro = new ResizeObserver(() => {
      if (!el.clientWidth || !el.clientHeight) return;
      camera.aspect = el.clientWidth / el.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(el.clientWidth, el.clientHeight);
    });
    ro.observe(el);

    const camPos = new THREE.Vector3(-4.5, 3.2, 7.0);
    const camLook = new THREE.Vector3(0, 4.6, -9.2);
    const goalPos = new THREE.Vector3();
    const goalLook = new THREE.Vector3();

    const clock = new THREE.Clock();
    let raf = 0;
    let t = 0;
    let lastDraw = -1;

    const animate = () => {
      raf = requestAnimationFrame(animate);
      const dt = Math.min(0.05, clock.getDelta());
      t += dt;
      const st = stateRef.current;

      // Scroll perimeter LED ribbon texture gently
      ribbonTex.offset.x = (t * 0.04) % 1;

      // Redraw side wing scoreboards at ~8fps
      if (t - lastDraw > 0.12) {
        lastDraw = t;
        drawScoreWing(wingCanvas, match, home, away, st.liveScore, st.bannerText, st.hypeHome, t);
        wingTex.needsUpdate = true;
      }

      if (st.cheerEnergy > 0) st.cheerEnergy = Math.max(0, st.cheerEnergy - dt * 0.6);
      if (st.waveTime >= 0) {
        st.waveTime += dt * 7.8;
        if (st.waveTime > 16) st.waveTime = -10;
      }

      ledStripMat.color.set(st.cheerEnergy > 0.05 ? st.flashColor : '#ff4500');

      // Update YOUR avatar position to chosen seat & hide conflicting NPC
      const myPos = seatWorldPos(st.side, st.rowIdx, st.colIdx);
      const myCol = (st.side === 'home' ? home?.color : away?.color) ?? '#ff4500';
      (meAvatar.armL.material as THREE.MeshStandardMaterial).color.set(myCol);
      meAvatar.group.position.set(myPos.x, myPos.y + Math.abs(Math.sin(t * 4)) * (0.04 + st.cheerEnergy * 0.32), myPos.z);
      meAvatar.armL.rotation.x = -0.25 - st.cheerEnergy * 2.2;
      meAvatar.armR.rotation.x = st.flashlights ? -2.4 + Math.sin(t * 3.5) * 0.25 : -0.25 - st.cheerEnergy * 2.2;
      meAvatar.flash.visible = st.flashlights;
      meMarker.rotation.y = t * 2.5;
      meMarker.position.y = 1.32 + Math.sin(t * 4) * 0.08;

      // Animate stadium crowd
      for (const av of crowd) {
        const occupiedByMe = av.side === st.side && av.row === st.rowIdx && av.col === st.colIdx;
        av.group.visible = !occupiedByMe;
        if (occupiedByMe) continue;

        const waveDelta = st.waveTime >= 0 ? Math.abs(av.colGlobal - st.waveTime) : 99;
        const inWave = waveDelta < 1.9 ? Math.cos((waveDelta / 1.9) * (Math.PI / 2)) : 0;
        const sideBoost = av.side === st.side ? st.cheerEnergy : st.cheerEnergy * 0.25;
        const energy = Math.min(1, inWave + sideBoost);

        const bounce = Math.abs(Math.sin(t * (3.2 + energy * 7) + av.phase)) * (0.04 + energy * 0.34);
        av.group.position.y = av.baseY + bounce;

        if (st.flashlights) {
          av.armR.rotation.x = -2.45 + Math.sin(t * 3.0 + av.phase) * 0.28;
          av.armL.rotation.x = -0.35;
          av.flash.visible = true;
        } else {
          const armRaise = -0.25 - energy * 2.3 + Math.sin(t * 7 + av.phase) * energy * 0.25;
          av.armL.rotation.x = armRaise;
          av.armR.rotation.x = armRaise;
          av.flash.visible = false;
        }
      }

      // Camera positions
      if (st.cam === 'seat') {
        goalPos.set(myPos.x + yawOff * 2.2, myPos.y + 1.35, myPos.z + 0.55);
        goalLook.set(yawOff * 5.0, 4.7, -9.2);
      } else if (st.cam === 'arena') {
        goalPos.set(Math.sin(t * 0.14 + yawOff) * 10.5, 7.6, 12.6);
        goalLook.set(0, 3.6, -4.5);
      } else if (st.cam === 'court') {
        goalPos.set(Math.sin(t * 0.18 + yawOff) * 6.5, 1.85, 1.6);
        goalLook.set(0, 4.9, -9.2);
      } else {
        // Screen close-up
        goalPos.set(yawOff * 2.0, 5.2, -1.2);
        goalLook.set(0, 5.2, -9.2);
      }
      camPos.lerp(goalPos, Math.min(1, dt * 4.5));
      camLook.lerp(goalLook, Math.min(1, dt * 5));
      camera.position.copy(camPos);
      camera.lookAt(camLook);

      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      dom.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      video.pause();
      video.removeAttribute('src');
      video.load();
      renderer.dispose();
      courtTex.dispose();
      ribbonTex.dispose();
      videoTex.dispose();
      wingTex.dispose();
      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).geometry) (obj as THREE.Mesh).geometry.dispose();
        const mat = (obj as THREE.Mesh).material;
        if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
        else if (mat) mat.dispose();
      });
    };
  }, [match.id, home?.color, away?.color]); // eslint-disable-line react-hooks/exhaustive-deps

  const activeTeam = side === 'home' ? home : away;

  return (
    <section className="arena-wrap rise">
      {/* Left: Full 3D Stadium + Interactive Seat Picker Overlay */}
      <div className="arena-stage">
        <div ref={mountRef} className="arena-canvas" />

        {/* Optional external stream iframe in Screen mode */}
        {cam === 'screen' && match.streamUrl && (
          <iframe
            src={match.streamUrl}
            title="Прямая трансляция матча"
            className="arena-stream"
            allow="autoplay; fullscreen; picture-in-picture"
            allowFullScreen
          />
        )}

        {/* Palpitei-style Team & Seat Picker Modal Overlay */}
        {pickerOpen && (
          <div className="arena-picker-scrim">
            <div className="arena-picker">
              <div className="row row--between">
                <div>
                  <span className="label accent">WMS Live Arena · Baluan Sholak</span>
                  <h3 className="h3" style={{ fontSize: 22, marginTop: 2 }}>Выберите команду и место</h3>
                </div>
                <button type="button" className="icon-btn" onClick={() => setPickerOpen(false)} aria-label="Закрыть"><I.x /></button>
              </div>

              {/* Team selector */}
              <div className="grid g2" style={{ gap: 8 }}>
                <button
                  type="button"
                  className={`arena-team-btn ${side === 'home' ? 'on' : ''}`}
                  style={side === 'home' ? { borderColor: home?.color } : undefined}
                  onClick={() => setSide('home')}
                >
                  <TeamBadge team={home} size={32} />
                  <span style={{ textAlign: 'left', minWidth: 0 }}>
                    <b style={{ display: 'block', fontSize: 13.5 }}>{home?.name ?? 'Команда 1'}</b>
                    <span className="dim" style={{ fontSize: 11 }}>Левый сектор</span>
                  </span>
                </button>
                <button
                  type="button"
                  className={`arena-team-btn ${side === 'away' ? 'on' : ''}`}
                  style={side === 'away' ? { borderColor: away?.color } : undefined}
                  onClick={() => setSide('away')}
                >
                  <TeamBadge team={away} size={32} />
                  <span style={{ textAlign: 'left', minWidth: 0 }}>
                    <b style={{ display: 'block', fontSize: 13.5 }}>{away?.name ?? 'Команда 2'}</b>
                    <span className="dim" style={{ fontSize: 11 }}>Правый сектор</span>
                  </span>
                </button>
              </div>

              {/* Visual 2D Seat Map */}
              <div className="arena-seatmap">
                <div className="arena-seatmap__screen label">ЭКРАН ТРАНСЛЯЦИИ · ПАРКЕТ</div>
                {[0, 1, 2, 3].map((r) => (
                  <div key={r} className="arena-seatmap__row">
                    <span className="mono dim" style={{ fontSize: 10, width: 46 }}>Ряд {r + 1}</span>
                    <div className="arena-seatmap__cols">
                      {Array.from({ length: SEATS_PER_ROW }, (_, c) => {
                        const selected = r === rowIdx && c === colIdx;
                        return (
                          <button
                            key={c}
                            type="button"
                            className={`arena-seat ${selected ? 'on' : ''}`}
                            style={selected ? { background: activeTeam?.color, borderColor: activeTeam?.color } : undefined}
                            onClick={() => { setRowIdx(r); setColIdx(c); }}
                            title={`${ROW_LABELS[r]}, место ${c + 1}`}
                          >
                            {c + 1}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>

              <div className="row row--between wrap" style={{ gap: 10 }}>
                <span className="mono dim" style={{ fontSize: 11.5 }}>
                  Сектор {activeTeam?.short} · {ROW_LABELS[rowIdx]} · Место {colIdx + 1}
                </span>
                <button type="button" className="btn btn--primary btn--sm" onClick={() => { setCam('seat'); setPickerOpen(false); }}>
                  Сесть на трибуну <I.arrow width={14} />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Floating reaction bursts */}
        <div className="arena-bursts" aria-hidden="true">
          {bursts.map((b) => (
            <span key={b.id} className="arena-burst" style={{ left: `${b.x}%` }}>{b.emoji}</span>
          ))}
        </div>

        {/* Top HUD */}
        <div className="arena-top">
          <div className="row" style={{ gap: 8 }}>
            <span className="chip chip--live" style={{ height: 22 }}>LIVE АРЕНА</span>
            <span className="arena-pill mono"><I.users width={12} /> {onlineCount}</span>
            <button type="button" className="arena-pill mono" onClick={() => setPickerOpen(true)}>
              <TeamBadge team={activeTeam} size={15} />
              Р{rowIdx + 1}·М{colIdx + 1} · Сменить
            </button>
          </div>
          <div className="row" style={{ gap: 6 }}>
            <div className="arena-cams">
              {([['seat', 'Моё место'], ['arena', 'Арена'], ['court', 'Паркет'], ['screen', 'Экран']] as const).map(([id, label]) => (
                <button key={id} type="button" className={cam === id ? 'on' : ''} onClick={() => setCam(id)}>{label}</button>
              ))}
            </div>
            <button type="button" className="arena-pill mono" onClick={() => setSoundOn((s) => !s)} title="Звук трибун">
              {soundOn ? '🔊' : '🔇'}
            </button>
          </div>
        </div>

        {/* Bottom HUD: Crowd Reactions & Flashlights */}
        <div className="arena-bot">
          <div className="row wrap" style={{ gap: 6 }}>
            <button type="button" className="arena-react" onClick={() => triggerReaction('fire')}>🔥 Огонь</button>
            <button type="button" className="arena-react" onClick={() => triggerReaction('clap')}>👏 Хлопать</button>
            <button type="button" className="arena-react" onClick={() => triggerReaction('horn')}>📣 Гудок</button>
            <button type="button" className="arena-react" onClick={() => triggerReaction('wave')}>🌊 Волна</button>
            <button
              type="button"
              className="arena-react"
              style={flashlights ? { borderColor: '#fff6dc', color: '#fff6dc', background: 'rgba(255,246,220,0.14)' } : undefined}
              onClick={() => setFlashlights((f) => !f)}
            >
              🔦 Фонарики
            </button>
          </div>
        </div>
      </div>

      {/* Right: Watch-Party Live Chat + Hype Meter */}
      <aside className="arena-chat">
        <div className="whead">
          <span className="whead__t">Чат трибун</span>
          <span className="mono dim" style={{ fontSize: 10.5 }}>{onlineCount} онлайн</span>
        </div>

        <div className="arena-hype">
          <div className="row row--between mono" style={{ fontSize: 10.5 }}>
            <span style={{ color: home?.color }}>{home?.short ?? 'H'} {Math.round(hypeHome)}%</span>
            <span className="dim">ПОДДЕРЖКА</span>
            <span style={{ color: away?.color }}>{Math.round(100 - hypeHome)}% {away?.short ?? 'A'}</span>
          </div>
          <div className="arena-hype__bar">
            <i style={{ width: `${hypeHome}%`, background: home?.color ?? 'var(--accent)' }} />
            <i style={{ width: `${100 - hypeHome}%`, background: away?.color ?? '#3de3ff' }} />
          </div>
        </div>

        {/* Live Flash-Prediction Poll */}
        <div className="arena-poll">
          <div className="row row--between">
            <span className="label accent">Флеш-прогноз · +50 WMC</span>
            <span className="mono dim" style={{ fontSize: 9.5 }}>{pollIdx + 1}/{flashPolls.length}</span>
          </div>
          <div style={{ fontSize: 12.5, fontWeight: 600 }}>{curPoll.q}</div>
          <div className="grid g2" style={{ gap: 6 }}>
            {curPoll.opts.map((opt, idx) => {
              const picked = myPollChoice === idx;
              const pct = myPollChoice !== undefined ? (idx === myPollChoice ? curPoll.base[idx] + 3 : curPoll.base[idx] - 3) : null;
              return (
                <button
                  key={opt}
                  type="button"
                  className={`arena-poll__btn ${picked ? 'on' : ''}`}
                  disabled={myPollChoice !== undefined && !picked}
                  onClick={() => voteFlash(idx)}
                >
                  <span>{opt}</span>
                  {pct !== null && <span className="mono">{pct}%</span>}
                </button>
              );
            })}
          </div>
        </div>

        <div className="arena-msgs">
          {messages.map((msg) => {
            const c = msg.side === 'home' ? (home?.color ?? '#ff4500') : (away?.color ?? '#3de3ff');
            return (
              <div key={msg.id} className={`arena-msg ${msg.isMe ? 'arena-msg--me' : ''}`}>
                <span className="arena-msg__dot" style={{ background: c }} />
                <div style={{ minWidth: 0, flex: 1 }}>
                  <span className="arena-msg__u" style={{ color: c }}>{msg.user}</span>{' '}
                  <span className="arena-msg__t">{msg.text}</span>
                </div>
              </div>
            );
          })}
        </div>

        <form className="arena-form" onSubmit={sendChat}>
          <input
            className="input"
            placeholder={`Сектор ${activeTeam?.short ?? ''} · написать…`}
            value={chatInput}
            onChange={(e) => setChatInput(e.target.value)}
            maxLength={140}
          />
          <button type="submit" className="btn btn--primary btn--sm">→</button>
        </form>
      </aside>
    </section>
  );
}
