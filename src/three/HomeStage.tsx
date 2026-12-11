import { useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { gsap } from 'gsap';
import * as THREE from 'three';
import { DUR, prefersReducedMotion } from '../core/motion';
import { BraceletModel } from './BraceletModel';
import { DEFAULT_DIMS, screenZ } from './dims';
import { SceneBase } from './SceneBase';

export type ScreenRect = { x: number; y: number; w: number; h: number; radius: number };

type Props = {
  awake: boolean;
  /** Stop rendering while a section covers the board. */
  paused: boolean;
  onReady: () => void;
  /** The screen's rectangle in canvas pixels once the bracelet faces the camera; null while moving. */
  onScreenRect: (r: ScreenRect | null) => void;
};

const FOV = 30;
const TAN = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
const d = DEFAULT_DIMS;
const SZ = screenZ(d);
const ASLEEP_ROT = new THREE.Euler(0.38, -0.6, 0.06);
const PHONE = 600;

/** Camera distance (from the screen plane) for each pose, for the current viewport. */
function poses(width: number, height: number) {
  const aspect = width / height;
  const phone = width < PHONE;
  // asleep: the whole bracelet in view, about 55% of the height
  const objH = 2 * d.A + d.strapT + 0.6;
  const objW = 4.2;
  const asleep = Math.max(objH / (2 * TAN * 0.55), objW / (2 * TAN * aspect * (phone ? 0.85 : 0.5)));
  // awake: the screen becomes the page — on phones it fills the viewport
  let awake: number;
  if (phone) {
    awake = Math.max(d.screenW / (2 * TAN * aspect * 0.94), d.screenH / (2 * TAN * 0.74));
  } else {
    const targetPx = THREE.MathUtils.clamp(height * 0.62, 330, 560);
    awake = (d.screenH * height) / (2 * TAN * targetPx);
    awake = Math.max(awake, d.screenW / (2 * TAN * aspect * 0.9));
  }
  return { asleep, awake, phone };
}

function Rig({ awake, onScreenRect }: { awake: boolean; onScreenRect: Props['onScreenRect'] }) {
  const group = useRef<THREE.Group>(null);
  const { camera, size } = useThree();
  const state = useRef({ p: awake ? 1 : 0 });
  const last = useRef<string>('');
  const corners = useMemo(
    () => [
      new THREE.Vector3(-d.screenW / 2, d.screenH / 2, 0),
      new THREE.Vector3(d.screenW / 2, -d.screenH / 2, 0),
    ],
    [],
  );
  const tmp = useMemo(() => new THREE.Vector3(), []);

  useEffect(() => {
    const tween = gsap.to(state.current, {
      p: awake ? 1 : 0,
      duration: prefersReducedMotion() ? DUR.press : DUR.zoom,
      ease: 'power3.inOut',
    });
    return () => {
      tween.kill();
    };
  }, [awake]);

  useFrame(({ clock }) => {
    const g = group.current;
    if (!g) return;
    const { p } = state.current;
    const { asleep, awake: near } = poses(size.width, size.height);
    const float = (1 - p) * Math.sin(clock.elapsedTime * 1.1) * 0.08;
    g.rotation.set(ASLEEP_ROT.x * (1 - p), ASLEEP_ROT.y * (1 - p) + (1 - p) * Math.sin(clock.elapsedTime * 0.35) * 0.06, ASLEEP_ROT.z * (1 - p));
    g.position.y = float;
    const focusZ = THREE.MathUtils.lerp(0.4, SZ, p);
    const dist = THREE.MathUtils.lerp(asleep, near, p);
    camera.position.set(0, 0, focusZ + dist);
    camera.lookAt(0, 0, focusZ);
  });

  const onScreenFrame = (screen: THREE.Mesh) => {
    if (state.current.p < 0.999) {
      if (last.current !== 'none') {
        last.current = 'none';
        onScreenRect(null);
      }
      return;
    }
    const pts = corners.map((c) => {
      tmp.copy(c);
      screen.localToWorld(tmp);
      tmp.project(camera);
      return { x: ((tmp.x + 1) / 2) * size.width, y: ((1 - tmp.y) / 2) * size.height };
    });
    const [a, b] = pts as [{ x: number; y: number }, { x: number; y: number }];
    const r: ScreenRect = { x: a.x, y: a.y, w: b.x - a.x, h: b.y - a.y, radius: 0 };
    r.radius = (d.screenR / d.screenW) * r.w;
    const key = `${Math.round(r.x)}|${Math.round(r.y)}|${Math.round(r.w)}|${Math.round(r.h)}`;
    if (key !== last.current) {
      last.current = key;
      onScreenRect(r);
    }
  };

  return (
    <group ref={group}>
      <BraceletModel awake={awake} onScreenFrame={onScreenFrame} />
    </group>
  );
}

export default function HomeStage({ awake, paused, onReady, onScreenRect }: Props) {
  return (
    <Canvas
      camera={{ fov: FOV, near: 0.1, far: 100, position: [0, 0, 20] }}
      dpr={[1, 2]}
      frameloop={paused ? 'never' : 'always'}
      gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 1.05;
        requestAnimationFrame(() => onReady());
      }}
      aria-hidden="true"
    >
      <SceneBase shadowY={-(d.A + d.strapT / 2) - 0.25} />
      <Rig awake={awake} onScreenRect={onScreenRect} />
    </Canvas>
  );
}
