import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { KIDS, crowd } from '../core/crowd';
import { PALETTE } from '../core/palette';
import { local, range, story } from '../story/chapters';
import { kidLook, playClip, usePerson, type Body } from './people';
import { CROWD } from './layout';

const BODIES: Body[] = ['boy', 'girl', 'boy2', 'girlDress'];
const COLS = 6;
const ROWS = 4;
const GAP = 0.62;

/** The order the shared light reaches the children: scattered over the island, not row by row. */
const ORDER = (() => {
  const idx = Array.from({ length: COLS * ROWS }, (_, i) => i);
  let seed = 7;
  for (let i = idx.length - 1; i > 0; i--) {
    seed = (seed * 9301 + 49297) % 233280;
    const j = Math.floor((seed / 233280) * (i + 1));
    [idx[i], idx[j]] = [idx[j]!, idx[i]!];
  }
  const rank: number[] = [];
  idx.forEach((kid, k) => (rank[kid] = k));
  return rank;
})();

const WHITE = new THREE.Color(PALETTE.paper).multiplyScalar(2.4);
const MINT = new THREE.Color(PALETTE.mint).multiplyScalar(2.2);
const SUN = new THREE.Color(PALETTE.sun).multiplyScalar(2.2);

/**
 * One of the crowd, idling. In «number», one in four gets a glowing ring as the statistic lands.
 * In «together», each light anyone sends lights one more child: a beam drops on them, a ring
 * opens at their feet and they nod; when all are lit they jump together.
 */
function Kid({ i }: { i: number }) {
  const body = BODIES[i % BODIES.length]!;
  const look = useMemo(() => kidLook(i), [i]);
  const { scene, actions } = usePerson(body, look, 0.64, true);
  // the boys' bodies clap and jump; the girls' wave
  const cheer = body === 'boy' ? 'clap' : 'wave';
  const party = body === 'boy' ? 'jump' : 'wave';
  const hop = useRef<THREE.Group>(null);
  const statLit = i % 4 === 1;
  const rank = ORDER[i]!;
  const now = useRef<'idle' | 'yes' | 'jump'>('idle');
  const wasLit = useRef(false);
  const beamT = useRef(1);

  const play = (name: string) => playClip(actions, name);

  useEffect(() => {
    const a = actions.idle;
    if (!a) return;
    a.reset().play();
    a.time = (i * 0.37) % a.getClip().duration; // not all in step
  }, [actions, i]);

  const ring = useRef<THREE.Mesh>(null);
  const beam = useRef<THREE.Mesh>(null);
  useFrame((_, dt) => {
    const p = story.smooth;
    const together = local(p, 'together') > -0.1;
    const lit = together && rank < crowd.lit;
    // reactions: a nod when the light reaches them, a jump for the bloom
    if (together) {
      if (lit && !wasLit.current) {
        beamT.current = 0;
        if (!crowd.blooming) {
          play(cheer);
          now.current = 'yes';
          window.setTimeout(() => {
            if (now.current === 'yes') {
              play('idle');
              now.current = 'idle';
            }
          }, 2200);
        }
      }
      if (crowd.blooming && now.current !== 'jump') {
        play(party);
        now.current = 'jump';
      } else if (!crowd.blooming && now.current === 'jump') {
        play('idle');
        now.current = 'idle';
      }
    } else if (now.current !== 'idle') {
      play('idle');
      now.current = 'idle';
    }
    wasLit.current = lit;
    // the bloom: everyone bounces, whatever their body can do
    if (hop.current) hop.current.position.y = crowd.blooming && together ? Math.abs(Math.sin(performance.now() / 180 + i)) * 0.12 : 0;

    if (ring.current) {
      const m = ring.current.material as THREE.MeshBasicMaterial;
      if (together) {
        m.color.copy(crowd.blooming ? SUN : MINT);
        m.opacity = THREE.MathUtils.damp(m.opacity, lit ? 1 : 0, 8, dt);
        ring.current.scale.setScalar(0.6 + 0.4 * m.opacity);
      } else {
        const k = statLit ? range(local(p, 'number'), 0.18 + (i % 5) * 0.04, 0.5 + (i % 5) * 0.04) : 0;
        m.color.copy(WHITE);
        m.opacity = k;
        ring.current.scale.setScalar(0.6 + 0.4 * k);
      }
    }
    if (beam.current) {
      beamT.current = Math.min(1, beamT.current + dt / 0.9);
      const b = beamT.current;
      const m = beam.current.material as THREE.MeshBasicMaterial;
      m.opacity = together ? (1 - b) * 0.85 : 0;
      beam.current.visible = m.opacity > 0.01;
      beam.current.scale.set(1 - b * 0.6, 1, 1 - b * 0.6);
    }
  });
  const col = i % COLS;
  const row = Math.floor(i / COLS);
  const x = (col - (COLS - 1) / 2) * GAP + (row % 2 ? GAP / 2 : 0);
  const z = (row - (ROWS - 1) / 2) * GAP;
  return (
    <group position={[x, 0, z]} rotation-y={Math.sin(i * 12.9) * 0.5}>
      <group ref={hop}>
        <primitive object={scene} />
      </group>
      <mesh ref={ring} rotation-x={-Math.PI / 2} position-y={0.02}>
        <ringGeometry args={[0.2, 0.27, 40]} />
        <meshBasicMaterial color={WHITE} transparent opacity={0} toneMapped={false} depthWrite={false} />
      </mesh>
      <mesh ref={beam} position-y={1.6} visible={false}>
        <cylinderGeometry args={[0.07, 0.16, 3.2, 16, 1, true]} />
        <meshBasicMaterial color={SUN} transparent opacity={0} toneMapped={false} depthWrite={false} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
}

/**
 * «من كل ٤…»: a little crowd on its own island; one in every four lights up as the number lands.
 * At the end («together») the same children are lit, one by one, by everyone on the site.
 */
export function Crowd() {
  const kids = useMemo(() => Array.from({ length: Math.min(KIDS, COLS * ROWS) }, (_, i) => i), []);
  return (
    <group position={CROWD.toArray()}>
      <mesh position={[0, -0.18, 0]} receiveShadow>
        <cylinderGeometry args={[2.35, 2.45, 0.36, 64]} />
        <meshStandardMaterial color={PALETTE.coral} roughness={0.75} />
      </mesh>
      {kids.map((i) => (
        <Kid key={i} i={i} />
      ))}
    </group>
  );
}
