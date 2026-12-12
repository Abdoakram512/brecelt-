import { useEffect, useMemo, useRef } from 'react';
import { useAnimations } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { PALETTE } from '../core/palette';
import { local, range, story } from '../story/chapters';
import { MODEL, useCharacter } from './kenney';
import { CROWD } from './layout';

const MODELS = ['male-a', 'female-f', 'male-e', 'female-a'] as const;
const COLS = 6;
const ROWS = 4;
const GAP = 0.62;

/** One of the crowd, idling; `lit` ones get a glowing ring under their feet. */
function Kid({ i, lit }: { i: number; lit: boolean }) {
  const { scene, animations } = useCharacter(MODEL.char(MODELS[i % MODELS.length]!));
  const { actions } = useAnimations(animations, scene);
  useEffect(() => {
    const a = actions.idle;
    if (!a) return;
    a.reset().play();
    a.time = (i * 0.37) % a.getClip().duration; // not all in step
  }, [actions, i]);
  const ring = useRef<THREE.Mesh>(null);
  useFrame(() => {
    if (!ring.current) return;
    const k = range(local(story.smooth, 'number'), 0.18 + (i % 5) * 0.04, 0.5 + (i % 5) * 0.04);
    const m = ring.current.material as THREE.MeshBasicMaterial;
    m.opacity = k;
    ring.current.scale.setScalar(0.6 + 0.4 * k);
  });
  const col = i % COLS;
  const row = Math.floor(i / COLS);
  const x = (col - (COLS - 1) / 2) * GAP + (row % 2 ? GAP / 2 : 0);
  const z = (row - (ROWS - 1) / 2) * GAP;
  return (
    <group position={[x, 0, z]} rotation-y={Math.sin(i * 12.9) * 0.5}>
      <primitive object={scene} scale={0.78} />
      {lit && (
        <mesh ref={ring} rotation-x={-Math.PI / 2} position-y={0.02}>
          <ringGeometry args={[0.2, 0.27, 40]} />
          <meshBasicMaterial color={new THREE.Color(PALETTE.paper).multiplyScalar(2.4)} transparent opacity={0} toneMapped={false} />
        </mesh>
      )}
    </group>
  );
}

/** «من كل ٤…»: a little crowd on its own island; one in every four lights up as the number lands. */
export function Crowd() {
  const kids = useMemo(() => Array.from({ length: COLS * ROWS }, (_, i) => ({ i, lit: i % 4 === 1 })), []);
  return (
    <group position={CROWD.toArray()}>
      <mesh position={[0, -0.18, 0]} receiveShadow>
        <cylinderGeometry args={[2.35, 2.45, 0.36, 64]} />
        <meshStandardMaterial color={PALETTE.coral} roughness={0.75} />
      </mesh>
      {kids.map((k) => (
        <Kid key={k.i} i={k.i} lit={k.lit} />
      ))}
    </group>
  );
}
