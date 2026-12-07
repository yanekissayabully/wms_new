// Studio turntable for the giveaway car.
// Until the real model is announced we render a stylised "mystery coupe"
// built from extruded profiles; pass `modelUrl` (GLB) to show the real car.
import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

function buildCoupe(paint: string) {
  const car = new THREE.Group();
  const L = 4.5, W = 1.92;

  const paintMat = new THREE.MeshPhysicalMaterial({ color: paint, metalness: 0.55, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.06 });
  const glassMat = new THREE.MeshPhysicalMaterial({ color: 0x07080a, metalness: 0.2, roughness: 0.05, clearcoat: 1, transmission: 0, reflectivity: 1 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x0b0b0c, roughness: 0.6, metalness: 0.2 });
  const tyreMat = new THREE.MeshStandardMaterial({ color: 0x0d0d0e, roughness: 0.85 });
  const rimMat = new THREE.MeshPhysicalMaterial({ color: 0x2a2a2e, metalness: 1, roughness: 0.22, clearcoat: 0.6 });
  const lightW = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff3e6, emissiveIntensity: 3 });
  const lightR = new THREE.MeshStandardMaterial({ color: 0xff2020, emissive: 0xff1a1a, emissiveIntensity: 3 });

  // Lower body: side profile with wheel arches, extruded across the width.
  const rA = 0.42, fx = 3.62, rx = 0.98, base = 0.24;
  const s = new THREE.Shape();
  s.moveTo(0.06, base + 0.04);
  s.lineTo(0.0, 0.5);
  s.quadraticCurveTo(0.02, 0.86, 0.32, 0.9);
  s.lineTo(1.2, 0.94);
  s.lineTo(3.25, 0.92);
  s.quadraticCurveTo(4.05, 0.84, 4.42, 0.62);
  s.quadraticCurveTo(4.56, 0.5, 4.48, base + 0.06);
  s.lineTo(fx + rA + 0.02, base);
  s.absarc(fx, base, rA, 0, Math.PI, false);
  s.lineTo(rx + rA, base);
  s.absarc(rx, base, rA, 0, Math.PI, false);
  s.lineTo(0.06, base + 0.04);
  const bodyGeo = new THREE.ExtrudeGeometry(s, { depth: W - 0.24, bevelEnabled: true, bevelThickness: 0.12, bevelSize: 0.1, bevelSegments: 8, curveSegments: 36 });
  bodyGeo.translate(-L / 2, 0, -(W - 0.24) / 2);
  const body = new THREE.Mesh(bodyGeo, paintMat);
  car.add(body);

  // Canopy (glass greenhouse) sitting on the belt line.
  const c = new THREE.Shape();
  c.moveTo(1.05, 0.9);
  c.quadraticCurveTo(1.5, 1.12, 2.0, 1.27);
  c.lineTo(2.55, 1.27);
  c.quadraticCurveTo(3.0, 1.16, 3.35, 0.9);
  c.lineTo(1.05, 0.9);
  const cabGeo = new THREE.ExtrudeGeometry(c, { depth: W - 0.62, bevelEnabled: true, bevelThickness: 0.14, bevelSize: 0.12, bevelSegments: 8, curveSegments: 24 });
  cabGeo.translate(-L / 2, 0, -(W - 0.62) / 2);
  car.add(new THREE.Mesh(cabGeo, glassMat));

  // Roof spine + side skirts in paint/dark trim.
  const skirt = new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.08, W + 0.02), darkMat);
  skirt.position.set(-0.05, 0.3, 0);
  car.add(skirt);
  const diffuser = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.16, W - 0.3), darkMat);
  diffuser.position.set(-L / 2 + 0.06, 0.32, 0);
  car.add(diffuser);
  const spoiler = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.035, W - 0.2), darkMat);
  spoiler.position.set(-L / 2 + 0.3, 1.04, 0);
  car.add(spoiler);

  // Light bars.
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.035, W - 0.5), lightW);
  head.position.set(L / 2 - 0.12, 0.66, 0);
  head.rotation.z = -0.5;
  car.add(head);
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.05, W - 0.1), lightR);
  tail.position.set(-L / 2 - 0.05, 0.78, 0);
  car.add(tail);

  // Wheels with 5-spoke rims.
  const wheel = () => {
    const g = new THREE.Group();
    const tyre = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.1, 18, 48), tyreMat);
    g.add(tyre);
    const rimDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.06, 40), rimMat);
    rimDisc.rotation.x = Math.PI / 2;
    g.add(rimDisc);
    for (let i = 0; i < 5; i++) {
      const sp = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.24, 0.05), rimMat);
      sp.position.set(0, 0.12, 0.04);
      const pivot = new THREE.Group();
      pivot.rotation.z = (i / 5) * Math.PI * 2;
      pivot.add(sp);
      g.add(pivot);
    }
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.08, 20), lightW.clone());
    (hub.material as THREE.MeshStandardMaterial).color.set(0xff6a1f);
    (hub.material as THREE.MeshStandardMaterial).emissive.set(0xff6a1f);
    (hub.material as THREE.MeshStandardMaterial).emissiveIntensity = 1.4;
    hub.rotation.x = Math.PI / 2;
    hub.position.z = 0.06;
    g.add(hub);
    return g;
  };
  const z = W / 2 - 0.08;
  for (const [x, side] of [[fx, 1], [fx, -1], [rx, 1], [rx, -1]] as const) {
    const wgrp = wheel();
    wgrp.position.set(x - L / 2, 0.4, z * side);
    if (side < 0) wgrp.rotation.y = Math.PI;
    car.add(wgrp);
  }
  car.traverse((o) => { if ((o as THREE.Mesh).isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return car;
}

function floorShadowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d')!;
  const grd = g.createRadialGradient(128, 128, 10, 128, 128, 128);
  grd.addColorStop(0, 'rgba(0,0,0,0.85)');
  grd.addColorStop(0.55, 'rgba(0,0,0,0.35)');
  grd.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(c);
}

export function Car3D({ paint = '#ff5a14', modelUrl, height = '62vh' }: { paint?: string; modelUrl?: string; height?: string }) {
  const host = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    } catch { setFailed(true); return; }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.25;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    scene.environmentIntensity = 1.25;

    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
    camera.position.set(6.2, 2.1, 6.4);

    // Balanced automotive showroom lighting so the GLB's true paint color & reflections shine clearly.
    scene.add(new THREE.HemisphereLight(0xf6f8ff, 0x26262e, 1.35));

    const key = new THREE.DirectionalLight(0xffffff, 2.2);
    key.position.set(5, 8, 6);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    scene.add(key);

    const fill = new THREE.DirectionalLight(0xdce8ff, 1.35);
    fill.position.set(-6, 4.5, 5);
    scene.add(fill);

    const rim = new THREE.DirectionalLight(0xfff0e0, 1.1);
    rim.position.set(-4, 4, -7);
    scene.add(rim);

    // Floor: glossy dark disc + soft contact shadow.
    const floor = new THREE.Mesh(new THREE.CircleGeometry(9, 64), new THREE.MeshStandardMaterial({ color: 0x0c0c0e, roughness: 0.72, metalness: 0.25 }));
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(6, 3.2), new THREE.MeshBasicMaterial({ map: floorShadowTexture(), transparent: true, depthWrite: false }));
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.005;
    scene.add(shadow);
    // Light ring on the floor
    const ring = new THREE.Mesh(new THREE.RingGeometry(3.35, 3.38, 128), new THREE.MeshBasicMaterial({ color: 0xff6a1f, transparent: true, opacity: 0.55 }));
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.01;
    scene.add(ring);

    const turntable = new THREE.Group();
    scene.add(turntable);
    if (modelUrl) {
      setProgress(0);
      Promise.all([
        import('three/addons/loaders/GLTFLoader.js'),
        import('three/addons/libs/meshopt_decoder.module.js'),
      ]).then(async ([{ GLTFLoader }, { MeshoptDecoder }]) => {
        await MeshoptDecoder.ready;
        const loader = new GLTFLoader();
        loader.setMeshoptDecoder(MeshoptDecoder);
        loader.load(modelUrl, (gltf) => {
          const m = gltf.scene;
          const box = new THREE.Box3().setFromObject(m);
          const size = box.getSize(new THREE.Vector3());
          const k = 4.5 / Math.max(size.x, size.z);
          m.scale.setScalar(k);
          box.setFromObject(m);
          const c = box.getCenter(new THREE.Vector3());
          m.position.set(-c.x, -box.min.y, -c.z);
          m.traverse((o) => {
            const mesh = o as THREE.Mesh;
            if (mesh.isMesh) {
              mesh.castShadow = true;
              mesh.receiveShadow = true;
              const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
              mats.forEach((mt) => {
                if (mt && 'envMapIntensity' in mt) (mt as THREE.MeshStandardMaterial).envMapIntensity = 1.2;
              });
            }
          });
          turntable.add(m);
          setProgress(null);
        }, (e) => { if (e.total) setProgress(Math.round((e.loaded / e.total) * 100)); },
        () => { turntable.add(buildCoupe(paint)); setProgress(null); });
      });
    } else {
      turntable.add(buildCoupe(paint));
    }

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 0.6, 0);
    controls.enableDamping = true;
    controls.enablePan = false;
    controls.minDistance = 5;
    controls.maxDistance = 20;
    controls.minPolarAngle = 0.6;
    controls.maxPolarAngle = 1.45;
    controls.autoRotate = true;
    controls.autoRotateSpeed = 0.9;
    controls.update();

    const resize = () => {
      const w = el.clientWidth, h = el.clientHeight;
      renderer.setSize(w, h, false);
      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '100%';
      camera.aspect = w / h;
      const aspect = w / h;
      // Portrait screens need the camera further out to fit the car's length.
      camera.position.setLength(aspect < 1 ? 8.6 / Math.max(aspect, 0.45) : 8.4);
      camera.updateProjectionMatrix();
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(el);

    let visible = true;
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; });
    io.observe(el);
    let raf = 0;
    const t0 = performance.now();
    const loop = () => {
      raf = requestAnimationFrame(loop);
      if (!visible) return;
      const t = (performance.now() - t0) / 1000;
      rim.intensity = 1.05 + Math.sin(t * 1.3) * 0.2;
      (ring.material as THREE.MeshBasicMaterial).opacity = 0.4 + Math.sin(t * 2) * 0.15;
      controls.update();
      renderer.render(scene, camera);
    };
    loop();

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect(); io.disconnect();
      controls.dispose();
      renderer.dispose();
      envTex.dispose();
      pmrem.dispose();
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        m.geometry?.dispose();
        const mat = m.material as THREE.Material | THREE.Material[] | undefined;
        (Array.isArray(mat) ? mat : mat ? [mat] : []).forEach((x) => x.dispose());
      });
      renderer.domElement.remove();
    };
  }, [paint, modelUrl]);

  return (
    <div ref={host} style={{ position: 'relative', width: '100%', height, minHeight: 320, touchAction: 'pan-y', cursor: 'grab' }}>
      {failed && <div className="empty" style={{ position: 'absolute', inset: 0 }}>3D недоступно на этом устройстве</div>}
      {progress !== null && (
        <div style={{ position: 'absolute', inset: 0, display: 'grid', placeContent: 'center', justifyItems: 'center', gap: 10, pointerEvents: 'none' }}>
          <span className="label">Выкатываем машину · {progress}%</span>
          <span className="bar" style={{ width: 180 }}><i style={{ width: `${progress}%` }} /></span>
        </div>
      )}
    </div>
  );
}
