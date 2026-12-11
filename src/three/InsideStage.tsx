import { useMemo, useRef, type RefObject } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { BraceletModel, partAnchor } from './BraceletModel';
import { DEFAULT_DIMS } from './dims';
import { SceneBase } from './SceneBase';
import { useScreenTexture } from './ScreenTexture';

export type PartLabel = { part: string; name: string; chip: string; chipKind: 'v1' | 'later' | 'unknown'; placeholder: boolean };

type Props = {
  exploded: number;
  labels: PartLabel[];
  /** DOM labels (one per entry of `labels`), moved every frame onto their part. */
  labelEls: RefObject<Array<HTMLElement | null>>;
  onReady?: () => void;
};

const d = DEFAULT_DIMS;
/** Nudge each label off its part so it doesn't cover it. */
const LABEL_OFFSET: Record<string, [number, number, number]> = {
  screen: [0, d.screenH / 2 + 0.55, 0],
  led_ring: [-d.screenW / 2 - 0.05, -(d.screenH + 0.75), 0], // anchor is the top corner → label under the ring
  motor: [0, 0.75, 0],
  battery: [0, 0.75, 0],
  chip: [0, 0.6, 0],
  strap: [0, -0.7, 0],
};
const TAN = Math.tan(THREE.MathUtils.degToRad(15));
/** Length of the exploded stack along its axis, and its width across. */
const SPAN_ALONG = 11.5;
const SPAN_ACROSS = 6.6;

/**
 * Lay the explode axis (model Z) along the screen's long side: horizontal on wide screens,
 * vertical on phones — then frame the whole stack.
 */
function usePose() {
  const { size } = useThree();
  const aspect = size.width / size.height;
  const wide = aspect >= 1;
  const rotation: [number, number, number] = wide ? [0.12, Math.PI / 2 - 0.55, 0] : [-Math.PI / 2 + 0.32, 0, 0.12];
  const w = wide ? SPAN_ALONG : SPAN_ACROSS;
  const h = wide ? SPAN_ACROSS : SPAN_ALONG;
  const dist = Math.max(w / (2 * TAN * aspect), h / (2 * TAN)) * 1.08;
  return { rotation, dist };
}

function CameraRig({ dist }: { dist: number }) {
  const { camera } = useThree();
  useFrame(() => {
    const dir = new THREE.Vector3(0.18, 0.16, 1).normalize();
    camera.position.copy(dir).multiplyScalar(dist);
    camera.lookAt(0, 0, 0);
  });
  return null;
}

function Model({ exploded, labels, labelEls }: { exploded: number; labels: PartLabel[]; labelEls: Props['labelEls'] }) {
  const tex = useScreenTexture({ lit: 5 });
  const group = useRef<THREE.Group>(null);
  const eased = useRef(exploded);
  const v = useMemo(() => new THREE.Vector3(), []);
  const { camera, size } = useThree();
  const { rotation } = usePose();

  useFrame((_, dt) => {
    // same easing as the model, so labels ride exactly on their parts
    eased.current = THREE.MathUtils.damp(eased.current, exploded, 9, dt);
    const g = group.current;
    const els = labelEls.current;
    if (!g || !els) return;
    labels.forEach((l, i) => {
      const el = els[i];
      if (!el) return;
      const a = partAnchor(l.part, d, eased.current);
      const o = LABEL_OFFSET[l.part] ?? [0, 0, 0];
      v.set(a[0] + o[0], a[1] + o[1], a[2] + o[2]);
      g.localToWorld(v);
      v.project(camera);
      // keep every label fully inside the stage
      const hw = el.offsetWidth / 2 + 6;
      const hh = el.offsetHeight / 2 + 6;
      const x = THREE.MathUtils.clamp(((v.x + 1) / 2) * size.width, hw, size.width - hw);
      const y = THREE.MathUtils.clamp(((1 - v.y) / 2) * size.height, hh, size.height - hh);
      el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%)`;
    });
  });

  return (
    <group rotation={rotation}>
      {/* centre the stack: its middle sits a little behind the body */}
      <group ref={group} position={[0, 0, -0.35]}>
        <BraceletModel exploded={exploded} screenTexture={tex} awake />
      </group>
    </group>
  );
}

function Framed(props: { exploded: number; labels: PartLabel[]; labelEls: Props['labelEls'] }) {
  const { dist } = usePose();
  return (
    <>
      <CameraRig dist={dist} />
      <Model {...props} />
    </>
  );
}

export default function InsideStage({ exploded, labels, labelEls, onReady }: Props) {
  return (
    <Canvas
      camera={{ fov: 30, near: 0.1, far: 100 }}
      dpr={[1, 2]}
      gl={{ antialias: true, alpha: true }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        onReady?.();
      }}
    >
      <SceneBase shadowY={-(d.A + d.strapT / 2) - 0.6} shadowScale={14} shadowFrames={Infinity} />
      <Framed exploded={exploded} labels={labels} labelEls={labelEls} />
    </Canvas>
  );
}
