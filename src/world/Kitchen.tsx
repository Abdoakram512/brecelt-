import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { PALETTE } from '../core/palette';
import { signal } from '../core/signal';
import { local, range, story } from '../story/chapters';
import { getStory } from '../story/state';
import { MODEL, useProp } from './kenney';
import { keepWorldSize, playClip, usePerson, wristOf } from './people';
import { BOY, BOY_AWAY, BOY_TURNED, CALL_Y, MOTHER } from './layout';

type V3 = [number, number, number];

function Prop({ url, position, rotation = 0, tint, scale = 1 }: { url: string; position: V3; rotation?: number; tint?: string; scale?: number }) {
  const obj = useProp(url, tint);
  return <primitive object={obj} position={position} rotation-y={rotation} scale={scale} />;
}

/** Floor 4×3 tiles (x −2…2, z −1.5…1.5), back wall along z = −1.5, side wall along x = −2. */
function Room() {
  const tiles: V3[] = [];
  for (let x = -2; x < 2; x++) for (const z of [-0.5, 0.5, 1.5]) tiles.push([x, 0, z]);
  return (
    <group>
      <RoundedBox args={[4.5, 0.7, 3.5]} radius={0.16} smoothness={4} position={[0, -0.36, 0]} receiveShadow>
        <meshStandardMaterial color={PALETTE.sun} roughness={0.7} />
      </RoundedBox>
      {tiles.map((p, i) => (
        <Prop key={i} url={MODEL.home('floorFull')} position={p} tint="#f3e6d2" />
      ))}
      <Prop url={MODEL.home('wall')} position={[-2, 0, -1.5]} tint="#f7d9c4" />
      <Prop url={MODEL.home('wallWindow')} position={[-1, 0, -1.5]} tint="#f7d9c4" />
      <Prop url={MODEL.home('wall')} position={[0, 0, -1.5]} tint="#f7d9c4" />
      <Prop url={MODEL.home('wallWindow')} position={[1, 0, -1.5]} tint="#f7d9c4" />
      <Prop url={MODEL.home('wall')} position={[-2, 0, 1.5]} rotation={Math.PI / 2} tint="#d6e6ff" />
      <Prop url={MODEL.home('wallDoorway')} position={[-2, 0, 0.5]} rotation={Math.PI / 2} tint="#d6e6ff" />
      <Prop url={MODEL.home('wall')} position={[-2, 0, -0.5]} rotation={Math.PI / 2} tint="#d6e6ff" />

      {/* kitchen run along the back wall */}
      <Prop url={MODEL.home('kitchenFridge')} position={[-1.98, 0, -1.22]} />
      <Prop url={MODEL.home('kitchenCabinet')} position={[-1.55, 0, -1.05]} />
      <Prop url={MODEL.home('kitchenSink')} position={[-1.12, 0, -1.05]} />
      <Prop url={MODEL.home('kitchenStove')} position={[-0.69, 0, -1.05]} />
      <Prop url={MODEL.home('kitchenCabinet')} position={[-0.26, 0, -1.05]} />
      <Prop url={MODEL.home('kitchenCabinetUpper')} position={[-1.55, 0.78, -1.29]} />
      <Prop url={MODEL.home('kitchenCabinetUpper')} position={[-0.69, 0.78, -1.29]} />

      {/* living corner */}
      <Prop url={MODEL.home('loungeSofa')} position={[0.95, 0, -1.05]} tint="#ff8f86" />
      <Prop url={MODEL.home('sideTable')} position={[0.4, 0, -1.1]} />
      <Prop url={MODEL.home('lampRoundFloor')} position={[1.82, 0, -1.25]} />
      <Prop url={MODEL.home('rugRound')} position={[0.49, 0.005, 1.18]} tint="#a9bcff" />
      <Prop url={MODEL.home('table')} position={[-1.55, 0, 1.1]} />
      <Prop url={MODEL.home('chair')} position={[-1.3, 0, 0.55]} rotation={Math.PI} />
      <Prop url={MODEL.home('pottedPlant')} position={[-1.8, 0, -0.3]} />
      <Prop url={MODEL.home('bear')} position={[1.25, 0, 1.05]} rotation={-0.5} tint="#ffd9a8" />
    </group>
  );
}

/** The mother: a soft teal dress, calling him from the kitchen. */
export const MOTHER_LOOK = { skin: '#c08a5e', shirt: '#2a9d8f', hair: '#2a1a10', shoes: '#3b2416' };
/** آدم: white school shirt, navy trousers. */
export const ADAM_LOOK = { skin: '#b9825a', shirt: '#f4f1ea', pants: '#1d2799', hair: '#1b1410', shoes: '#2b2b2b' };

function Mother() {
  const { scene, actions } = usePerson('woman', MOTHER_LOOK, 0.74);
  useEffect(() => {
    playClip(actions, 'idle');
  }, [actions]);
  return <primitive object={scene} position={MOTHER.toArray()} rotation-y={Math.atan2(BOY.x - MOTHER.x, BOY.z - MOTHER.z) - 0.35} />;
}

/**
 * When a call reaches him with the bracelet on (the mother's, or the visitor's own voice),
 * he turns to her until this time (performance.now() ms), then goes back to playing.
 */
let heardUntil = 0;

/** How high the chair's seat is: where his sitting pose rests. */
const SEAT_Y = 0.17;

/** The boy on the rug, back to his mother; after the build he wears the bracelet (a mint bead on his wrist). */
function Boy() {
  const { scene, actions } = usePerson('boy', ADAM_LOOK, 0.56, true);
  const group = useRef<THREE.Group>(null);
  const bead = useMemo(() => {
    const m = new THREE.Mesh(
      new THREE.TorusGeometry(0.03, 0.013, 10, 24),
      new THREE.MeshStandardMaterial({ color: PALETTE.ink, emissive: new THREE.Color(PALETTE.mint), emissiveIntensity: 0, toneMapped: false }),
    );
    m.rotation.x = Math.PI / 2;
    return m;
  }, []);
  useEffect(() => {
    playClip(actions, 'sit');
    const wrist = wristOf(scene);
    wrist?.add(bead);
    return () => void wrist?.remove(bead);
  }, [actions, scene, bead]);

  const turn = useRef(0);
  useFrame((_, dt) => {
    const p = story.smooth;
    const wearing = p > 3.5;
    bead.visible = wearing;
    keepWorldSize(bead);
    const l = local(p, 'light');
    // the mother's call reaches him once (light 0.45–0.62); after that only a new call turns him again
    const reached = (l > 0.45 && l < 0.62) || performance.now() < heardUntil;
    turn.current = THREE.MathUtils.damp(turn.current, reached ? 1 : 0, 4, dt);
    const mat = bead.material as THREE.MeshStandardMaterial;
    mat.emissiveIntensity = wearing ? 0.4 + (reached ? 2.6 * (0.6 + 0.4 * Math.sin(performance.now() / 160)) : 0) : 0;
    if (group.current) group.current.rotation.y = THREE.MathUtils.lerp(BOY_AWAY, BOY_TURNED, turn.current);
  });
  return (
    <group ref={group} position={BOY.toArray()}>
      {/* he sits on a little chair, back to the kitchen */}
      <Prop url={MODEL.home('chair')} position={[0, 0, -0.04]} rotation={Math.PI} scale={0.8} tint="#ffd9a8" />
      <group position={[0, SEAT_Y, 0.02]}>
        <primitive object={scene} />
      </group>
    </group>
  );
}

const RING_COUNT = 5;
const RING_EVERY = 0.9; // s between waves

/**
 * The mother's voice as rings of sound. Without the bracelet they fade halfway to him;
 * with it they reach him (and light his wrist).
 */
function CallRings() {
  const reach = MOTHER.distanceTo(BOY) * 1.05;
  const rings = useMemo(
    () =>
      Array.from({ length: RING_COUNT }, () => {
        const m = new THREE.Mesh(
          new THREE.TorusGeometry(1, 0.008, 8, 96),
          new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false, toneMapped: false }),
        );
        m.rotation.x = Math.PI / 2;
        return m;
      }),
    [],
  );
  const group = useRef<THREE.Group>(null);
  const clock = useRef(0);
  const burst = useRef(0);
  const lastCalls = useRef(getStory().calls);
  const firedReach = useRef(false);
  const colour = useMemo(() => new THREE.Color(), []);

  useFrame((_, dt) => {
    const p = story.smooth;
    const lc = local(p, 'call');
    const ll = local(p, 'light');
    const calling = (lc > 0.12 && lc < 1.0) || (ll > 0.3 && ll < 1.0) || burst.current > 0;
    const withBracelet = p > 3.5;
    // a press of «نادي تاني» sends one more burst of waves
    const calls = getStory().calls;
    if (calls !== lastCalls.current) {
      lastCalls.current = calls;
      burst.current = 3.2;
      firedReach.current = false;
    }
    burst.current = Math.max(0, burst.current - dt);
    if (calling) clock.current += dt;
    const max = withBracelet ? reach : reach * 0.55;
    colour.set(withBracelet ? PALETTE.mint : '#ffffff');

    let reachedNow = false;
    rings.forEach((m, i) => {
      const t = (clock.current - i * RING_EVERY) / (RING_EVERY * RING_COUNT);
      const f = t < 0 ? -1 : t % 1;
      const mat = m.material as THREE.MeshBasicMaterial;
      if (!calling || f < 0) {
        mat.opacity = THREE.MathUtils.damp(mat.opacity, 0, 6, dt);
        return;
      }
      const r = 0.15 + f * (withBracelet ? reach * 1.12 : reach);
      m.scale.setScalar(r);
      const fade = withBracelet ? 1 - range(r, reach * 0.95, reach * 1.12) : 1 - range(r, max * 0.35, max);
      mat.opacity = fade * 0.7;
      mat.color.copy(colour).multiplyScalar(withBracelet ? 1.3 : 1);
      if (withBracelet && r > reach * 0.95) reachedNow = true;
    });
    if (group.current) group.current.visible = p < 5.2;
    // the first wave that reaches him with the bracelet on fires the real signal (sound + vibration)
    if (reachedNow && !firedReach.current && (ll > 0.3 || burst.current > 0)) {
      firedReach.current = true;
      signal('parent');
      heardUntil = performance.now() + 3800;
    }
    if (ll < 0.2 && burst.current === 0) firedReach.current = false;
  });

  return (
    <group ref={group} position={[MOTHER.x, CALL_Y, MOTHER.z]}>
      {rings.map((m, i) => (
        <primitive key={i} object={m} />
      ))}
    </group>
  );
}

export function Kitchen() {
  return (
    <group>
      <Room />
      <Mother />
      <Boy />
      <CallRings />
    </group>
  );
}
