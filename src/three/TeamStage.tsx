import { useEffect, useMemo, useRef, type RefObject } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { gsap } from 'gsap';
import * as THREE from 'three';
import { DUR } from '../core/motion';
import { BraceletModel } from './BraceletModel';
import { DEFAULT_DIMS } from './dims';
import { layoutNames } from './EngravedStrap';
import { SceneBase } from './SceneBase';
import { useScreenTexture } from './ScreenTexture';

export type Pick = number | 'supervisor';

type Props = {
  names: string[];
  supervisor: string;
  highlight: number;
  /** Bring this name (or the clasp) to the front, then keep turning slowly. */
  focus: { target: Pick; seq: number } | null;
  onPick: (p: Pick) => void;
  /** The visitor is dragging — owned by the section so the DOM can capture the pointer. */
  dragDelta: RefObject<number>;
  dragging: RefObject<boolean>;
  paused: boolean;
  onReady?: () => void;
};

const d = DEFAULT_DIMS;
const SPIN = 0.22; // rad/s — a full turn ≈ 28 s; every name passes the front each turn

/** Spin angle that brings strap position u (0..1) to face the camera. */
function angleForU(u: number): number {
  const th = u * Math.PI * 2;
  // after laying the wrist axis vertical, a strap point sits at (−A cosθ, 0, B sinθ)
  return -Math.atan2(-d.A * Math.cos(th), d.B * Math.sin(th));
}

function Spinner(props: Props) {
  const { names, supervisor, highlight, focus, onPick, dragDelta, dragging, paused } = props;
  const spin = useRef<THREE.Group>(null);
  const angle = useRef(-0.9); // start with the first names turning into view
  const auto = useRef(true);
  const tex = useScreenTexture({ lit: 5 });
  const boxes = useMemo(() => layoutNames(names.length, d), [names.length]);
  const { size, camera } = useThree();

  useEffect(() => {
    if (!focus) return;
    const u = focus.target === 'supervisor' ? 0.75 : (() => {
      const b = boxes.find((x) => x.index === focus.target);
      return b ? ((b.u0 + b.u1) / 2) % 1 : 0;
    })();
    let to = angleForU(u);
    // shortest way round
    const now = angle.current;
    to = now + ((((to - now) % (Math.PI * 2)) + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    auto.current = false;
    const tw = gsap.to(angle, { current: to, duration: DUR.zoom, ease: 'power3.inOut', onComplete: () => void gsap.delayedCall(2.5, () => (auto.current = true)) });
    return () => {
      tw.kill();
    };
  }, [focus, boxes]);

  useFrame((_, dt) => {
    if (dragging.current) {
      angle.current += dragDelta.current;
      dragDelta.current = 0;
    } else if (auto.current && !paused) {
      angle.current += SPIN * dt;
    }
    if (spin.current) spin.current.rotation.y = angle.current;
    // frame: the ring fills ~70% of the width (phones) or height (desktop)
    const aspect = size.width / size.height;
    const fit = Math.max((2 * d.A + 1.2) / (2 * Math.tan(THREE.MathUtils.degToRad(15)) * aspect * 0.86), 6.2 / (2 * Math.tan(THREE.MathUtils.degToRad(15)) * 0.72));
    camera.position.set(0, fit * 0.2, fit);
    camera.lookAt(0, -0.2, 0);
  });

  return (
    <group ref={spin}>
      {/* lay the wrist axis vertical so the strap runs round like a ring on a stand */}
      <group rotation={[0, 0, Math.PI / 2]}>
        <BraceletModel
          awake
          screenTexture={tex}
          names={names}
          supervisor={supervisor}
          highlightName={highlight}
          onNameClick={(i) => onPick(i)}
          onClaspClick={() => onPick('supervisor')}
        />
      </group>
    </group>
  );
}

export default function TeamStage(props: Props) {
  return (
    <Canvas
      camera={{ fov: 30, near: 0.1, far: 100, position: [0, 3, 16] }}
      dpr={[1, 2]}
      gl={{ antialias: true, alpha: true }}
      frameloop={props.paused ? 'demand' : 'always'}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        props.onReady?.();
      }}
    >
      <SceneBase shadowY={-(d.bodyW / 2) - 0.25} shadowScale={10} shadowFrames={Infinity} />
      <Spinner {...props} />
    </Canvas>
  );
}
