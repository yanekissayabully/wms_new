import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';

export interface CourtPlayer {
  id: string;
  nickname: string;
  number: number;
  position: string;
  teamShort?: string;
  color: string;
  color2: string;
  isCaptain: boolean;
}

interface Props {
  players: CourtPlayer[];
  bench?: CourtPlayer | null;
}

type CamMode = 'broadcast' | 'courtside' | 'follow';

const POS_HEIGHT: Record<string, number> = { PG: 1.84, SG: 1.92, SF: 1.98, PF: 2.05, C: 2.12 };
const COURT_SPOTS = [
  new THREE.Vector3(0, 0, 2.8),
  new THREE.Vector3(-3.5, 0, 1.4),
  new THREE.Vector3(3.5, 0, 1.4),
  new THREE.Vector3(-2.2, 0, -1.7),
  new THREE.Vector3(2.2, 0, -1.7),
];
const HOOP_POS = new THREE.Vector3(0, 3.05, -4.45);

/* ---------------- Procedural PBR Court, LED, Shot Clock & Ball Maps ---------------- */

function makeCourtMaps(): { map: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture } {
  const S = 1024;
  const col = document.createElement('canvas');
  col.width = S; col.height = S;
  const g = col.getContext('2d')!;

  const rgh = document.createElement('canvas');
  rgh.width = S; rgh.height = S;
  const rg = rgh.getContext('2d')!;

  g.fillStyle = '#111116';
  g.fillRect(0, 0, S, S);
  rg.fillStyle = '#555555';
  rg.fillRect(0, 0, S, S);

  const plankW = 16;
  for (let i = 0; i < S / plankW; i++) {
    const x = i * plankW;
    const seed = (i * 37 + 11) % 7;
    const lum = 15 + seed * 1.4;
    g.fillStyle = `rgb(${lum}, ${lum}, ${lum + 4})`;
    g.fillRect(x, 0, plankW - 1, S);
    g.fillStyle = 'rgba(0,0,0,0.42)';
    g.fillRect(x + plankW - 1, 0, 1, S);

    const rVal = 68 + seed * 8;
    rg.fillStyle = `rgb(${rVal},${rVal},${rVal})`;
    rg.fillRect(x, 0, plankW - 1, S);

    for (let j = 0; j < 3; j++) {
      const y = ((i * 197 + j * 341) % (S - 80)) + 40;
      g.fillStyle = 'rgba(0,0,0,0.4)';
      g.fillRect(x, y, plankW, 1.5);
    }
  }

  g.fillStyle = 'rgba(255, 69, 0, 0.11)';
  g.fillRect(352, 48, 320, 360);
  rg.fillStyle = '#8e8e8e';
  rg.fillRect(352, 48, 320, 360);

  g.strokeStyle = 'rgba(245, 245, 243, 0.58)';
  g.lineWidth = 4.5;
  g.strokeRect(48, 48, 928, 928);
  g.strokeRect(352, 48, 320, 360);

  g.beginPath(); g.arc(512, 408, 110, 0, Math.PI, false); g.stroke();
  g.save();
  g.setLineDash([12, 12]);
  g.beginPath(); g.arc(512, 408, 110, Math.PI, Math.PI * 2, false); g.stroke();
  g.restore();

  for (const hy of [140, 195, 250, 305]) {
    g.fillStyle = 'rgba(245, 245, 243, 0.55)';
    g.fillRect(340, hy, 12, 4);
    g.fillRect(672, hy, 12, 4);
  }

  g.beginPath(); g.arc(512, 128, 72, 0, Math.PI, false); g.stroke();
  g.beginPath();
  g.moveTo(112, 48); g.lineTo(112, 230);
  g.arc(512, 165, 405, Math.PI - 0.16, 0.16, true);
  g.lineTo(912, 48);
  g.stroke();

  g.beginPath(); g.arc(512, 976, 125, Math.PI, Math.PI * 2, false); g.stroke();
  g.fillStyle = 'rgba(255, 69, 0, 0.18)';
  g.font = 'italic 900 66px "Fira Sans Extra Condensed", sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('WMS BASKETBALL', 512, 690);

  const map = new THREE.CanvasTexture(col);
  map.anisotropy = 8;
  map.colorSpace = THREE.SRGBColorSpace;
  const roughnessMap = new THREE.CanvasTexture(rgh);
  roughnessMap.anisotropy = 4;
  return { map, roughnessMap };
}

function makeLedBoardTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 96;
  const g = c.getContext('2d')!;
  g.fillStyle = '#070709';
  g.fillRect(0, 0, 1024, 96);
  g.fillStyle = '#ff4500';
  g.fillRect(0, 0, 1024, 4);
  g.fillRect(0, 92, 1024, 4);

  g.font = 'italic 900 38px "Fira Sans Extra Condensed", sans-serif';
  g.textBaseline = 'middle';
  const items = ['WMS BASKETBALL', 'SEASON 01', 'ALMATY ARENA', 'FANTASY LEAGUE'];
  items.forEach((txt, i) => {
    g.fillStyle = i % 2 === 0 ? '#f5f5f3' : '#ff4500';
    g.fillText(txt, 28 + i * 255, 50);
  });
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeShotClockTexture(sec: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 96;
  const g = c.getContext('2d')!;
  g.fillStyle = '#08080a';
  g.fillRect(0, 0, 128, 96);
  g.strokeStyle = '#2a2a32';
  g.lineWidth = 4;
  g.strokeRect(4, 4, 120, 88);
  g.fillStyle = sec <= 5 ? '#ff1f3d' : '#ff4500';
  g.font = '700 58px "JetBrains Mono", monospace';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(String(Math.max(0, Math.ceil(sec))).padStart(2, '0'), 64, 52);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeBallMaps(): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 256;
  const g = c.getContext('2d')!;
  const b = document.createElement('canvas');
  b.width = 512; b.height = 256;
  const bg = b.getContext('2d')!;

  g.fillStyle = '#c84819';
  g.fillRect(0, 0, 512, 256);
  bg.fillStyle = '#808080';
  bg.fillRect(0, 0, 512, 256);

  for (let i = 0; i < 3200; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 256;
    const dark = i % 2 === 0;
    g.fillStyle = dark ? 'rgba(0,0,0,0.16)' : 'rgba(255,205,160,0.1)';
    g.fillRect(x, y, 2, 2);
    bg.fillStyle = dark ? '#555555' : '#b8b8b8';
    bg.fillRect(x, y, 2, 2);
  }
  for (const ctx of [g, bg]) {
    ctx.strokeStyle = ctx === g ? '#111114' : '#181818';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(0, 128); ctx.lineTo(512, 128);
    ctx.moveTo(128, 0); ctx.lineTo(128, 256);
    ctx.moveTo(384, 0); ctx.lineTo(384, 256);
    ctx.stroke();
  }
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  const bumpMap = new THREE.CanvasTexture(b);
  return { map, bumpMap };
}

function makeNameSprite(nickname: string, num: number, color: string, isCaptain: boolean): THREE.Sprite {
  const c = document.createElement('canvas');
  c.width = 340; c.height = 64;
  const g = c.getContext('2d')!;

  g.fillStyle = 'rgba(5, 5, 6, 0.88)';
  g.fillRect(10, 10, 320, 44);
  g.strokeStyle = isCaptain ? '#ff4500' : 'rgba(255, 255, 255, 0.24)';
  g.lineWidth = isCaptain ? 2.5 : 1.5;
  g.strokeRect(10, 10, 320, 44);

  // Team color bar on left
  g.fillStyle = isCaptain ? '#ff4500' : color;
  g.fillRect(10, 10, isCaptain ? 34 : 8, 44);

  if (isCaptain) {
    g.fillStyle = '#ffffff';
    g.font = '900 24px "Fira Sans Extra Condensed", sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('C', 27, 33);
  }

  g.fillStyle = '#f5f5f3';
  g.font = '600 22px "Onest", system-ui, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const label = `#${num} ${nickname}`.slice(0, 16);
  g.fillText(label, isCaptain ? 182 : 174, 33);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true });
  const sp = new THREE.Sprite(mat);
  sp.scale.set(1.72, 0.32, 1);
  return sp;
}

/* ---------------- Rigged Mixamo Skinned Player Instance ---------------- */

interface SkinnedPlayer {
  data: CourtPlayer;
  root: THREE.Group;
  modelWrap: THREE.Group;
  mixer: THREE.AnimationMixer;
  actions: { idle: THREE.AnimationAction; walk: THREE.AnimationAction; run: THREE.AnimationAction };
  curAnim: 'idle' | 'walk' | 'run';
  rightArm?: THREE.Object3D;
  rightForeArm?: THREE.Object3D;
  leftArm?: THREE.Object3D;
  leftForeArm?: THREE.Object3D;
  rightHand?: THREE.Object3D;
  home: THREE.Vector3;
  pos: THREE.Vector3;
  target: THREE.Vector3;
  jumpY: number;
  jumpVel: number;
}

function createRiggedPlayer(
  baseScene: THREE.Object3D,
  clips: THREE.AnimationClip[],
  p: CourtPlayer,
  home: THREE.Vector3,
): SkinnedPlayer {
  const root = new THREE.Group();
  root.position.copy(home);

  const modelWrap = new THREE.Group();
  root.add(modelWrap);

  const clone = SkeletonUtils.clone(baseScene);

  // Xbot.glb is natively 1.806 m tall with feet at y = 0; scale directly to position height.
  // (Avoid Box3.setFromObject on un-updated SkinnedMesh, which collapses to Armature's 0.01 scale.)
  const targetH = POS_HEIGHT[p.position] ?? 1.96;
  const s = targetH / 1.806;
  clone.scale.setScalar(s);
  clone.position.y = 0;

  // Apply custom team-colored satin PBR armor/jersey + matte obsidian carbon joints
  const suitMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(p.color),
    roughness: 0.34,
    metalness: 0.22,
    clearcoat: 0.35,
    clearcoatRoughness: 0.3,
  });
  const jointMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(p.color2).lerp(new THREE.Color(0x0d0d11), 0.72),
    roughness: 0.55,
    metalness: 0.35,
  });

  clone.traverse((obj) => {
    const mesh = obj as THREE.SkinnedMesh;
    if (mesh.isMesh) {
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      const matName = (Array.isArray(mesh.material) ? mesh.material[0]?.name : mesh.material?.name) ?? '';
      mesh.material = matName.toLowerCase().includes('joint') ? jointMat : suitMat;
    }
  });

  modelWrap.add(clone);

  // Floor ring (subtle team color ring, bold vermilion for Captain)
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.38, p.isCaptain ? 0.46 : 0.42, 36),
    new THREE.MeshBasicMaterial({
      color: p.isCaptain ? 0xff4500 : p.color,
      transparent: true,
      opacity: p.isCaptain ? 0.92 : 0.35,
      side: THREE.DoubleSide,
    }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.012;
  root.add(ring);

  // Floating broadcast nameplate
  const label = makeNameSprite(p.nickname, p.number, p.color, p.isCaptain);
  label.position.y = targetH + 0.26;
  root.add(label);

  // AnimationMixer with real Mixamo clips (idle, walk, run)
  const mixer = new THREE.AnimationMixer(clone);
  const clipOf = (name: string) => clips.find((c) => c.name.toLowerCase() === name) ?? clips[0];
  const idle = mixer.clipAction(clipOf('idle'));
  const walk = mixer.clipAction(clipOf('walk'));
  const run = mixer.clipAction(clipOf('run'));

  idle.play();
  walk.setEffectiveWeight(0); walk.play();
  run.setEffectiveWeight(0); run.play();

  // Grab key upper-body bones for live dribble & jump-shot poses
  const findBone = (sub: string) => {
    let found: THREE.Object3D | undefined;
    clone.traverse((o) => { if (!found && o.name.endsWith(sub)) found = o; });
    return found;
  };

  return {
    data: p,
    root,
    modelWrap,
    mixer,
    actions: { idle, walk, run },
    curAnim: 'idle',
    rightArm: findBone('RightArm'),
    rightForeArm: findBone('RightForeArm'),
    leftArm: findBone('LeftArm'),
    leftForeArm: findBone('LeftForeArm'),
    rightHand: findBone('RightHand'),
    home: home.clone(),
    pos: home.clone(),
    target: home.clone(),
    jumpY: 0,
    jumpVel: 0,
  };
}

function switchAnim(sp: SkinnedPlayer, next: 'idle' | 'walk' | 'run') {
  if (sp.curAnim === next) return;
  const prev = sp.actions[sp.curAnim];
  const curr = sp.actions[next];
  curr.enabled = true;
  curr.setEffectiveTimeScale(1);
  curr.setEffectiveWeight(1);
  prev.crossFadeTo(curr, 0.22, false);
  sp.curAnim = next;
}

/* ---------------- Main 3D Arena Component ---------------- */

export default function FantasyCourt3D({ players, bench }: Props) {
  const mountRef = useRef<HTMLDivElement>(null);
  const [feed, setFeed] = useState('Загрузка 3D-игроков…');
  const [score, setScore] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const [camMode, setCamMode] = useState<CamMode>('broadcast');
  const camModeRef = useRef<CamMode>('broadcast');
  useEffect(() => { camModeRef.current = camMode; }, [camMode]);

  const key = players.map((p) => `${p.id}:${p.isCaptain ? 1 : 0}`).join('|') + '|' + (bench?.id ?? '');

  useEffect(() => {
    const el = mountRef.current;
    if (!el || players.length === 0) return;

    let disposed = false;
    setLoaded(false);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x050507);
    scene.fog = new THREE.FogExp2(0x050507, 0.024);

    const camera = new THREE.PerspectiveCamera(40, el.clientWidth / Math.max(1, el.clientHeight), 0.1, 90);

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(el.clientWidth, el.clientHeight);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    el.innerHTML = '';
    el.appendChild(renderer.domElement);

    // True PBR Image-Based Lighting
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;
    scene.environmentIntensity = 0.65;
    pmrem.dispose();

    // Arena Studio Lighting + crisp 2048x2048 shadows
    scene.add(new THREE.HemisphereLight(0xf0f4ff, 0x101015, 0.5));

    const keyLight = new THREE.DirectionalLight(0xfff4e8, 2.2);
    keyLight.position.set(3.2, 13, 5.2);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 28;
    const sc = 7.4;
    keyLight.shadow.camera.left = -sc;
    keyLight.shadow.camera.right = sc;
    keyLight.shadow.camera.top = sc;
    keyLight.shadow.camera.bottom = -sc;
    keyLight.shadow.bias = -0.0004;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xff5a22, 1.0);
    rimLight.position.set(-7, 6, -7.5);
    scene.add(rimLight);

    const coolBack = new THREE.DirectionalLight(0x88a8ff, 0.6);
    coolBack.position.set(7, 5, -5);
    scene.add(coolBack);

    // Glossy Dark Maple Court
    const courtMaps = makeCourtMaps();
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(12.6, 12.6),
      new THREE.MeshStandardMaterial({
        map: courtMaps.map,
        roughnessMap: courtMaps.roughnessMap,
        roughness: 0.72,
        metalness: 0.16,
      }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    const surround = new THREE.Mesh(
      new THREE.PlaneGeometry(60, 60),
      new THREE.MeshStandardMaterial({ color: 0x050507, roughness: 0.92 }),
    );
    surround.rotation.x = -Math.PI / 2;
    surround.position.y = -0.02;
    scene.add(surround);

    // Arena Perimeter LED Boards
    const ledTex = makeLedBoardTexture();
    const ledMat = new THREE.MeshBasicMaterial({ map: ledTex });
    const ledBack = new THREE.Mesh(new THREE.BoxGeometry(12.6, 0.75, 0.16), ledMat);
    ledBack.position.set(0, 0.375, -6.5);
    scene.add(ledBack);
    const ledLeft = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.75, 12.6), ledMat);
    ledLeft.position.set(-6.5, 0.375, 0);
    scene.add(ledLeft);
    const ledRight = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.75, 12.6), ledMat);
    ledRight.position.set(6.5, 0.375, 0);
    scene.add(ledRight);

    // Brutalist Dark Stadium Bleachers
    const tierMat = new THREE.MeshStandardMaterial({ color: 0x0b0b0f, roughness: 0.85 });
    for (let t = 0; t < 5; t++) {
      const tier = new THREE.Mesh(new THREE.BoxGeometry(22, 0.55, 1.1), tierMat);
      tier.position.set(0, 0.6 + t * 0.72, -7.8 - t * 1.15);
      scene.add(tier);
    }

    // Subtle Overhead Arena Light Cones
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xffffff, transparent: true, opacity: 0.032, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    });
    for (const bx of [-4.2, 0, 4.2]) {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(2.6, 9.5, 20, 1, true), beamMat);
      cone.position.set(bx, 6.2, -1.8);
      scene.add(cone);
    }

    // Pro Hydraulic Basketball Hoop + Physical Glass Backboard + Live 24s Shot Clock
    const hoop = new THREE.Group();
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x1a1a20, metalness: 0.78, roughness: 0.28 });
    const padMat = new THREE.MeshStandardMaterial({ color: 0x0f0f13, roughness: 0.8 });

    const basePad = new THREE.Mesh(new THREE.BoxGeometry(0.75, 1.3, 1.25), padMat);
    basePad.position.set(0, 0.65, -5.85);
    basePad.castShadow = true;
    hoop.add(basePad);

    const post = new THREE.Mesh(new THREE.BoxGeometry(0.32, 3.65, 0.32), steelMat);
    post.position.set(0, 1.85, -5.6);
    post.castShadow = true;
    hoop.add(post);

    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 1.0), steelMat);
    arm.position.set(0, 3.25, -5.12);
    hoop.add(arm);

    const board = new THREE.Mesh(
      new THREE.BoxGeometry(1.85, 1.1, 0.045),
      new THREE.MeshPhysicalMaterial({ color: 0xe6effa, transparent: true, opacity: 0.24, roughness: 0.06, metalness: 0.1, clearcoat: 1 }),
    );
    board.position.set(0, 3.35, -4.68);
    hoop.add(board);

    const bEdges = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(1.85, 1.1, 0.045)),
      new THREE.LineBasicMaterial({ color: 0xf5f5f3, transparent: true, opacity: 0.85 }),
    );
    bEdges.position.copy(board.position);
    hoop.add(bEdges);

    const sqEdges = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(0.62, 0.48, 0.055)),
      new THREE.LineBasicMaterial({ color: 0xff4500 }),
    );
    sqEdges.position.set(0, 3.22, -4.66);
    hoop.add(sqEdges);

    let shotClockVal = 24;
    let lastShownSec = 24;
    let shotClockTex = makeShotClockTexture(24);
    const shotClockMat = new THREE.MeshBasicMaterial({ map: shotClockTex });
    const shotClockBox = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.48, 0.24), [
      steelMat, steelMat, steelMat, steelMat, shotClockMat, steelMat,
    ]);
    shotClockBox.position.set(0, 4.22, -4.72);
    hoop.add(shotClockBox);

    const rimMat = new THREE.MeshStandardMaterial({ color: 0xff4500, metalness: 0.55, roughness: 0.25, emissive: 0x000000 });
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.024, 12, 28), rimMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.copy(HOOP_POS);
    hoop.add(rim);

    const net = new THREE.Mesh(
      new THREE.CylinderGeometry(0.25, 0.145, 0.46, 14, 4, true),
      new THREE.MeshBasicMaterial({ color: 0xf5f5f3, wireframe: true, transparent: true, opacity: 0.62 }),
    );
    net.position.set(HOOP_POS.x, HOOP_POS.y - 0.24, HOOP_POS.z);
    hoop.add(net);
    scene.add(hoop);

    // PBR Pebbled Basketball
    const ballMaps = makeBallMaps();
    const ball = new THREE.Mesh(
      new THREE.SphereGeometry(0.145, 28, 22),
      new THREE.MeshStandardMaterial({ map: ballMaps.map, bumpMap: ballMaps.bumpMap, bumpScale: 0.012, roughness: 0.48 }),
    );
    ball.castShadow = true;
    ball.position.set(0, 0.15, 2.8);
    scene.add(ball);

    // State populated once GLB loads
    const rigs: SkinnedPlayer[] = [];
    let benchRig: SkinnedPlayer | null = null;

    const pickTargetAround = (rig: SkinnedPlayer) => {
      rig.target.set(
        THREE.MathUtils.clamp(rig.home.x + (Math.random() - 0.5) * 2.1, -4.5, 4.5),
        0,
        THREE.MathUtils.clamp(rig.home.z + (Math.random() - 0.5) * 1.8, -3.1, 4.3),
      );
    };

    // Load real rigged Mixamo GLB once & clone for every player
    const loader = new GLTFLoader();
    loader.load(
      '/models/player-rig.glb',
      (gltf) => {
        if (disposed) return;
        players.slice(0, 5).forEach((p, i) => {
          const sp = createRiggedPlayer(gltf.scene, gltf.animations, p, COURT_SPOTS[i % COURT_SPOTS.length]);
          pickTargetAround(sp);
          scene.add(sp.root);
          rigs.push(sp);
        });
        if (bench) {
          benchRig = createRiggedPlayer(gltf.scene, gltf.animations, bench, new THREE.Vector3(5.5, 0, 2.2));
          benchRig.root.rotation.y = -Math.PI / 2;
          scene.add(benchRig.root);
        }
        setLoaded(true);
        setFeed('Разминка команды');
      },
      undefined,
      () => { if (!disposed) setFeed('Не удалось загрузить 3D-модель'); },
    );

    // Scrimmage state machine
    type Mode = 'dribble' | 'pass' | 'shoot' | 'drop';
    let mode: Mode = 'dribble';
    let holder = 0;
    let receiver = players.length > 1 ? 1 : 0;
    let timer = 0;
    let dribbleDuration = 1.45;
    let passCount = 0;
    let arcStart = new THREE.Vector3();
    let arcEnd = new THREE.Vector3();
    let arcDur = 0.55;
    let arcPeak = 2.2;
    let rimFlash = 0;
    let netSwish = 0;
    const handWorld = new THREE.Vector3();

    // Camera orbit + smooth interpolation
    let yaw = 0;
    let targetYaw = 0;
    let dragging = false;
    let lastX = 0;
    const camPosCur = new THREE.Vector3(0, 5.1, 10.6);
    const camLookCur = new THREE.Vector3(0, 1.35, -1.0);
    const camPosGoal = new THREE.Vector3();
    const camLookGoal = new THREE.Vector3();

    const onDown = (e: PointerEvent) => { dragging = true; lastX = e.clientX; dom.style.cursor = 'grabbing'; };
    const onMove = (e: PointerEvent) => {
      if (!dragging) return;
      targetYaw = THREE.MathUtils.clamp(targetYaw - (e.clientX - lastX) * 0.008, -1.25, 1.25);
      lastX = e.clientX;
    };
    const onUp = () => { dragging = false; dom.style.cursor = 'grab'; };
    const dom = renderer.domElement;
    dom.style.cursor = 'grab';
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

    const clock = new THREE.Clock();
    let raf = 0;
    let totalTime = 0;

    const animate = () => {
      raf = requestAnimationFrame(animate);
      const dt = Math.min(0.05, clock.getDelta());
      totalTime += dt;

      if (rigs.length > 0) {
        timer += dt;

        // Live 24s shot clock
        shotClockVal = Math.max(0, shotClockVal - dt);
        const secInt = Math.ceil(shotClockVal);
        if (secInt !== lastShownSec) {
          lastShownSec = secInt;
          const nextTex = makeShotClockTexture(secInt);
          shotClockMat.map = nextTex;
          shotClockMat.needsUpdate = true;
          shotClockTex.dispose();
          shotClockTex = nextTex;
        }

        // Update skeletal players
        rigs.forEach((rig, idx) => {
          const toTarget = rig.target.clone().sub(rig.pos);
          const d = toTarget.length();
          const moving = d > 0.16;

          if (moving) {
            const speed = idx === holder ? 2.1 : 2.75;
            toTarget.normalize();
            rig.pos.addScaledVector(toTarget, Math.min(d, speed * dt));
            switchAnim(rig, d > 1.0 ? 'run' : 'walk');
          } else {
            switchAnim(rig, 'idle');
            if (Math.random() < dt * 0.7) pickTargetAround(rig);
          }

          if (rig.jumpY > 0 || rig.jumpVel > 0) {
            rig.jumpY += rig.jumpVel * dt;
            rig.jumpVel -= 14.5 * dt;
            if (rig.jumpY <= 0) { rig.jumpY = 0; rig.jumpVel = 0; }
          }

          rig.root.position.set(rig.pos.x, 0, rig.pos.z);
          rig.modelWrap.position.y = rig.jumpY;

          // Smooth facing
          const lookPt = idx === holder && mode === 'shoot'
            ? HOOP_POS
            : idx === holder && mode === 'dribble'
              ? (rigs.length > 1 ? rigs[(holder + 1) % rigs.length].pos : HOOP_POS)
              : ball.position;
          const desiredAngle = Math.atan2(lookPt.x - rig.pos.x, lookPt.z - rig.pos.z);
          let diff = desiredAngle - rig.root.rotation.y;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          rig.root.rotation.y += diff * Math.min(1, dt * 9);

          // Advance real Mixamo skeletal animation
          rig.mixer.update(dt);

          // Procedural upper-body bone overlay for basketball dribbling & jump-shot!
          const isDribbling = idx === holder && mode === 'dribble';
          const isShooting = idx === holder && mode === 'shoot' && timer < 0.5;
          if (isShooting && rig.rightArm && rig.leftArm) {
            const k = Math.min(1, timer / 0.2);
            rig.rightArm.rotation.x = THREE.MathUtils.lerp(-1.2, -2.4, k);
            rig.leftArm.rotation.x = THREE.MathUtils.lerp(-1.1, -2.1, k);
            if (rig.rightForeArm) rig.rightForeArm.rotation.x = THREE.MathUtils.lerp(-0.9, -0.1, k);
          } else if (isDribbling && rig.rightArm && rig.rightForeArm) {
            const db = Math.abs(Math.sin(totalTime * 9.2));
            rig.rightArm.rotation.x = -0.55 - db * 0.25;
            rig.rightForeArm.rotation.x = -0.85 + db * 0.55;
          }
        });

        if (benchRig) benchRig.mixer.update(dt);

        // Ball & Scrimmage State Machine
        const hRig = rigs[holder];
        if (mode === 'dribble') {
          const bounce = Math.abs(Math.sin(totalTime * 9.2));
          if (hRig.rightHand) {
            hRig.rightHand.getWorldPosition(handWorld);
            const fwd = new THREE.Vector3(Math.sin(hRig.root.rotation.y), 0, Math.cos(hRig.root.rotation.y));
            ball.position.set(
              handWorld.x + fwd.x * 0.16,
              0.15 + bounce * Math.max(0.72, handWorld.y - 0.2),
              handWorld.z + fwd.z * 0.16,
            );
          } else {
            const fwd = new THREE.Vector3(Math.sin(hRig.root.rotation.y), 0, Math.cos(hRig.root.rotation.y));
            ball.position.set(hRig.pos.x + fwd.x * 0.45, 0.15 + bounce * 0.9, hRig.pos.z + fwd.z * 0.45);
          }
          ball.rotation.x += dt * 7;

          if (timer >= dribbleDuration) {
            timer = 0;
            const shouldShoot = rigs.length === 1 || passCount >= 2;
            if (shouldShoot) {
              mode = 'shoot';
              passCount = 0;
              hRig.jumpVel = 3.8;
              arcStart.copy(ball.position);
              arcEnd.copy(HOOP_POS);
              arcDur = 0.84;
              const distToHoop = hRig.pos.distanceTo(new THREE.Vector3(HOOP_POS.x, 0, HOOP_POS.z));
              arcPeak = Math.max(4.45, 3.65 + distToHoop * 0.25);
              const pts = distToHoop > 5.4 ? 3 : 2;
              setFeed(`${hRig.data.nickname} · бросок (+${pts})`);
            } else {
              const candidates = rigs.map((_, i) => i).filter((i) => i !== holder);
              receiver = candidates[Math.floor(Math.random() * candidates.length)];
              mode = 'pass';
              passCount++;
              arcStart.copy(ball.position);
              arcEnd.set(rigs[receiver].pos.x, 1.35, rigs[receiver].pos.z);
              arcDur = Math.max(0.38, arcStart.distanceTo(arcEnd) * 0.09);
              arcPeak = 1.9;
              setFeed(`${hRig.data.nickname} → ${rigs[receiver].data.nickname}`);
            }
          }
        } else if (mode === 'pass') {
          const t = Math.min(1, timer / arcDur);
          const rRig = rigs[receiver];
          arcEnd.set(rRig.pos.x, 1.35, rRig.pos.z);
          ball.position.lerpVectors(arcStart, arcEnd, t);
          ball.position.y += Math.sin(t * Math.PI) * (arcPeak - 1.25);
          ball.rotation.x += dt * 10;
          ball.rotation.z += dt * 6;
          if (t >= 1) {
            holder = receiver;
            mode = 'dribble';
            timer = 0;
            dribbleDuration = 1.0 + Math.random() * 0.9;
          }
        } else if (mode === 'shoot') {
          const t = Math.min(1, timer / arcDur);
          ball.position.lerpVectors(arcStart, arcEnd, t);
          const linearY = THREE.MathUtils.lerp(arcStart.y, arcEnd.y, t);
          ball.position.y = linearY + Math.sin(t * Math.PI) * (arcPeak - linearY);
          ball.rotation.x -= dt * 12;
          if (t >= 1) {
            rimFlash = 1;
            netSwish = 1;
            shotClockVal = 24;
            const distToHoop = hRig.pos.distanceTo(new THREE.Vector3(HOOP_POS.x, 0, HOOP_POS.z));
            const pts = distToHoop > 5.4 ? 3 : 2;
            setScore((s) => s + pts);
            setFeed(`ТОЧНО! ${hRig.data.nickname} +${pts}`);
            mode = 'drop';
            timer = 0;
            receiver = (holder + 1) % rigs.length;
            arcStart.copy(HOOP_POS);
            arcEnd.set(rigs[receiver].pos.x, 1.2, rigs[receiver].pos.z);
            arcDur = 0.75;
          }
        } else if (mode === 'drop') {
          const t = Math.min(1, timer / arcDur);
          const rRig = rigs[receiver];
          arcEnd.set(rRig.pos.x, 1.2, rRig.pos.z);
          if (t < 0.32) {
            const k = t / 0.32;
            ball.position.set(HOOP_POS.x, THREE.MathUtils.lerp(HOOP_POS.y, 0.18, k * k), HOOP_POS.z);
          } else {
            const k = (t - 0.32) / 0.68;
            const groundStart = new THREE.Vector3(HOOP_POS.x, 0.18, HOOP_POS.z);
            ball.position.lerpVectors(groundStart, arcEnd, k);
            ball.position.y += Math.sin(k * Math.PI) * 1.1;
          }
          if (t >= 1) {
            holder = receiver;
            mode = 'dribble';
            timer = 0;
            dribbleDuration = 1.1 + Math.random() * 0.8;
          }
        }
      }

      // Dynamic camera modes
      const cm = camModeRef.current;
      if (!dragging) targetYaw = Math.sin(totalTime * 0.2) * (cm === 'courtside' ? 0.45 : 0.28);
      yaw += (targetYaw - yaw) * Math.min(1, dt * 4);

      if (cm === 'broadcast') {
        camPosGoal.set(Math.sin(yaw) * 10.4, 5.1, Math.cos(yaw) * 10.4 + 0.4);
        camLookGoal.set(0, 1.35, -1.1);
      } else if (cm === 'courtside') {
        camPosGoal.set(Math.sin(yaw) * 6.4, 2.0, Math.cos(yaw) * 6.4 + 0.3);
        camLookGoal.set(ball.position.x * 0.35, 1.35, Math.min(0.5, ball.position.z * 0.35 - 0.8));
      } else {
        camPosGoal.set(ball.position.x * 0.6 + Math.sin(yaw) * 5.0, 2.8, ball.position.z + 5.0);
        camLookGoal.set(ball.position.x, Math.max(1.2, ball.position.y * 0.6), ball.position.z - 1.2);
      }
      camPosCur.lerp(camPosGoal, Math.min(1, dt * 4.5));
      camLookCur.lerp(camLookGoal, Math.min(1, dt * 5.5));
      camera.position.copy(camPosCur);
      camera.lookAt(camLookCur);

      if (rimFlash > 0) {
        rimFlash = Math.max(0, rimFlash - dt * 2.5);
        rimMat.emissive.setRGB(rimFlash * 0.9, rimFlash * 0.25, 0);
      }
      if (netSwish > 0) {
        netSwish = Math.max(0, netSwish - dt * 2.8);
        const s = 1 + Math.sin(netSwish * Math.PI * 3) * 0.18 * netSwish;
        net.scale.set(s, 1 / s, s);
      }

      renderer.render(scene, camera);
    };

    animate();

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      dom.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      renderer.dispose();
      envRT.dispose();
      courtMaps.map.dispose();
      courtMaps.roughnessMap.dispose();
      ballMaps.map.dispose();
      ballMaps.bumpMap.dispose();
      ledTex.dispose();
      shotClockTex.dispose();
      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).geometry) (obj as THREE.Mesh).geometry.dispose();
        const mat = (obj as THREE.Mesh).material;
        if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
        else if (mat) mat.dispose();
      });
    };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="court3d">
      <div ref={mountRef} className="court3d__canvas" />
      <div className="court3d__hud">
        <span className="chip chip--live" style={{ height: 22 }}>{loaded ? '3D АРЕНА' : 'ЗАГРУЗКА…'}</span>
        <span className="court3d__feed mono">{feed}</span>
        <span className="court3d__score mono">{score} PTS</span>
      </div>
      <div className="court3d__cams">
        {([['broadcast', 'Эфир'], ['courtside', 'Паркет'], ['follow', 'Мяч']] as const).map(([id, label]) => (
          <button key={id} type="button" className={camMode === id ? 'on' : ''} onClick={() => setCamMode(id)}>{label}</button>
        ))}
      </div>
      <span className="court3d__hint label">Тяните чтобы вращать</span>
    </div>
  );
}
