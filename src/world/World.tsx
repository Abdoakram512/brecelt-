import { Suspense, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Environment, Lightformer } from '@react-three/drei';
import { Bloom, EffectComposer, HueSaturation, Vignette } from '@react-three/postprocessing';
import type { HueSaturationEffect } from 'postprocessing';
import * as THREE from 'three';
import { PALETTE } from '../core/palette';
import { prefersReducedMotion } from '../core/motion';
import { isShortLandscape, isSideBySide } from '../core/viewport';
import { local, range, story } from '../story/chapters';
import { Crowd } from './Crowd';
import { Hero } from './Hero';
import { Kitchen } from './Kitchen';
import { cameraAt } from './layout';
import { Town } from './Town';

const HUSH = new THREE.Color(PALETTE.hush);
const WARM = new THREE.Color('#ffe9a8');
const DUSK = new THREE.Color('#cfe9ff');

/** How alive the world is: 0 = grey silence (before the bracelet wakes), 1 = full colour. */
export function colourAt(p: number): number {
  return range(local(p, 'light'), 0.0, 0.16);
}

/**
 * Each island is drawn only around its own scenes, so on a tall phone screen one world never
 * peeks in under another. The switch happens while a cut's ripple covers the screen.
 */
const SHOWN = {
  kitchen: (p: number) => p < 2.0 || (p > 4.3 && p < 5.0),
  crowd: (p: number) => (p > 2.0 && p < 3.0) || p > 9.0,
  town: (p: number) => p > 6.0 && p < 7.0,
};

function Shown({ when, children }: { when: (p: number) => boolean; children: React.ReactNode }) {
  const g = useRef<THREE.Group>(null);
  useFrame(() => {
    if (g.current) g.current.visible = when(story.smooth);
  });
  return <group ref={g}>{children}</group>;
}

function Rig({ fx }: { fx: React.RefObject<HueSaturationEffect | null> }) {
  const { camera, scene, size } = useThree();
  const pos = useMemo(() => new THREE.Vector3(), []);
  const look = useMemo(() => new THREE.Vector3(), []);
  const dir = useMemo(() => new THREE.Vector3(), []);
  const bg = useMemo(() => new THREE.Color(), []);
  const sun = useRef<THREE.DirectionalLight>(null);
  const mouse = useRef({ x: 0, y: 0 });
  const reduce = useMemo(() => prefersReducedMotion(), []);
  const coarse = useMemo(() => window.matchMedia?.('(pointer: coarse)').matches ?? false, []);

  useFrame((state, dt) => {
    // ease the scroll position so the camera glides, never jumps (snaps for reduced motion)
    if (reduce) {
      story.smooth = story.p;
    } else {
      story.smooth = THREE.MathUtils.damp(story.smooth, story.p, 6.5, Math.min(dt, 0.05));
      if (Math.abs(story.smooth - story.p) < 1e-4) story.smooth = story.p;
    }
    const p = story.smooth;
    cameraAt(p, pos, look);
    const aspect = size.width / Math.max(1, size.height);
    const side = isSideBySide(size.width, size.height);
    const shortLand = isShortLandscape(size.width, size.height);

    // portrait phones & tablets: back off so the island/bracelet fits comfortably in the upper zone
    if (!side) {
      const pull = aspect < 0.62 ? Math.min(2.05, 0.78 / aspect) : Math.min(1.55, Math.max(1.24, 0.94 / aspect));
      dir.subVectors(pos, look).multiplyScalar(pull);
      pos.copy(look).add(dir);
    } else if (shortLand) {
      // landscape phones (e.g. 844×390): pull slightly back so top/bottom aren't cropped
      dir.subVectors(pos, look).multiplyScalar(1.18);
      pos.copy(look).add(dir);
    } else if (size.width <= 1180) {
      // landscape tablets (1024×768..1180×820): gentle backoff for comfortable framing beside copy
      dir.subVectors(pos, look).multiplyScalar(1.08);
      pos.copy(look).add(dir);
    }

    // subtle pointer parallax on fine-pointer desktop devices only
    if (!coarse && !reduce) {
      mouse.current.x = THREE.MathUtils.damp(mouse.current.x, state.pointer.x, 2, dt);
      mouse.current.y = THREE.MathUtils.damp(mouse.current.y, state.pointer.y, 2, dt);
      pos.x += mouse.current.x * 0.18;
      pos.y += mouse.current.y * 0.12;
    }
    camera.position.copy(pos);
    camera.lookAt(look);

    // frame the subject beside the words in side-by-side mode, or above the words in stacked mode
    const cam = camera as THREE.PerspectiveCamera;
    const ox = side ? size.width * (shortLand ? 0.19 : size.width <= 1180 ? 0.16 : 0.13) : 0;
    const oy = side ? 0 : size.height * (size.height < 700 ? 0.2 : size.width >= 641 ? 0.115 : 0.18);
    if (!cam.view || cam.view.offsetX !== ox || cam.view.offsetY !== oy || cam.view.fullWidth !== size.width || cam.view.fullHeight !== size.height) {
      cam.setViewOffset(size.width, size.height, ox, oy, size.width, size.height);
    }

    const c = colourAt(p);
    const journey = range(local(p, 'journey'), -0.1, 0.1) * (1 - range(local(p, 'journey'), 0.9, 1.1));
    bg.copy(HUSH).lerp(WARM, c).lerp(DUSK, journey * 0.7);
    scene.background = bg;
    if (scene.fog) (scene.fog as THREE.Fog).color.copy(bg);
    if (fx.current) fx.current.saturation = -1 + c;

    if (sun.current) {
      sun.current.position.set(look.x + 4, look.y + 8, look.z + 5);
      sun.current.target.position.copy(look);
      sun.current.target.updateMatrixWorld();
    }
  });

  return (
    <directionalLight
      ref={sun}
      intensity={2.1}
      color="#fff4e0"
      castShadow
      shadow-mapSize={[1024, 1024]}
      shadow-camera-left={-7}
      shadow-camera-right={7}
      shadow-camera-top={7}
      shadow-camera-bottom={-7}
      shadow-camera-near={0.5}
      shadow-camera-far={30}
      shadow-bias={-0.0004}
      shadow-normalBias={0.02}
    />
  );
}

/**
 * The one 3D world behind the whole story: fixed full-screen, read-only to the scroll.
 * Grey until the bracelet wakes; then the colour floods in (HueSaturation) and lights glow (Bloom).
 */
export default function World({ onReady }: { onReady?: () => void }) {
  const fx = useRef<HueSaturationEffect | null>(null);
  return (
    <Canvas
      shadows
      dpr={[1, 1.5]}
      camera={{ fov: 34, near: 0.1, far: 120, position: [5, 4.5, 6] }}
      gl={{ antialias: false, powerPreference: 'high-performance' }}
      onCreated={({ gl, scene }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 1.05;
        scene.fog = new THREE.Fog(PALETTE.hush, 16, 46);
        onReady?.();
      }}
    >
      <ambientLight intensity={0.55} />
      <hemisphereLight args={['#fff7e6', '#c9d2ff', 0.7]} />
      <Environment resolution={64} frames={1}>
        <Lightformer form="rect" intensity={2} color="#fffaf0" position={[0, 5, 4]} scale={[10, 4, 1]} />
        <Lightformer form="rect" intensity={1} color="#e9f0ff" position={[-6, 1, 2]} rotation-y={Math.PI / 2} scale={[8, 4, 1]} />
        <Lightformer form="rect" intensity={0.8} color="#fff1dc" position={[6, 0, 1]} rotation-y={-Math.PI / 2} scale={[8, 4, 1]} />
      </Environment>
      <Rig fx={fx} />
      <Suspense fallback={null}>
        <Shown when={SHOWN.kitchen}>
          <Kitchen />
        </Shown>
        <Shown when={SHOWN.crowd}>
          <Crowd />
        </Shown>
        <Hero />
        <Shown when={SHOWN.town}>
          <Town />
        </Shown>
      </Suspense>
      <EffectComposer multisampling={2}>
        <HueSaturation ref={fx} saturation={-1} />
        <Bloom mipmapBlur intensity={0.9} luminanceThreshold={1} luminanceSmoothing={0.2} />
        <Vignette offset={0.35} darkness={0.35} />
      </EffectComposer>
    </Canvas>
  );
}
