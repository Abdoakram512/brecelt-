import { useEffect, useMemo, useRef } from 'react';
import { RoundedBox } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { PALETTE } from '../core/palette';
import { signal } from '../core/signal';
import { playSound } from '../core/sound';
import { local, range, story } from '../story/chapters';
import { ADAM_LOOK, MOTHER_LOOK } from './Kitchen';
import { MODEL, useProp } from './kenney';
import { keepWorldSize, playClip, usePerson, wristOf, type Body, type Look } from './people';
import { HOME_MOM, SCHOOL_KID, threadCurve, TOWN } from './layout';

type V3 = [number, number, number];

function Prop({ url, position, rotation = 0, tint, scale = 1 }: { url: string; position: V3; rotation?: number; tint?: string; scale?: number }) {
  const obj = useProp(url, tint);
  return <primitive object={obj} position={position} rotation-y={rotation} scale={scale} />;
}

/** One street between the school (west) and home (east), Cairo colours: sand, terracotta, teal shutters. */
function Street() {
  const road: V3[] = [];
  for (let x = -5; x <= 5; x++) road.push([x, 0.002, 0]);
  return (
    <group>
      <RoundedBox args={[11.6, 0.7, 5.6]} radius={0.18} smoothness={4} position={[0, -0.36, 0]} receiveShadow>
        <meshStandardMaterial color={PALETTE.mint} roughness={0.75} />
      </RoundedBox>
      {road.map((p, i) => (
        <Prop key={i} url={MODEL.road(i === 5 ? 'road-crossroad' : 'road-straight')} position={p} rotation={Math.PI / 2} />
      ))}
      {/* back row — the school on the left, home on the right */}
      <Prop url={MODEL.town('building-l')} position={[-4.1, 0, -1.65]} tint="#ffe08a" />
      <Prop url={MODEL.town('building-a')} position={[-2.75, 0, -1.5]} tint="#f2d7b6" />
      <Prop url={MODEL.town('building-h')} position={[-1.8, 0, -1.5]} tint="#ffffff" />
      <Prop url={MODEL.town('building-c')} position={[-0.85, 0, -1.55]} tint="#e9c9a3" />
      <Prop url={MODEL.town('building-g')} position={[0.15, 0, -1.5]} tint="#f6e3c8" />
      <Prop url={MODEL.town('building-d')} position={[1.1, 0, -1.5]} tint="#d8e8ff" />
      <Prop url={MODEL.town('building-b')} position={[2.1, 0, -1.5]} tint="#f2d7b6" />
      <Prop url={MODEL.town('building-f')} position={[4.1, 0, -1.55]} tint="#ffb3a8" />
      {/* front row */}
      <Prop url={MODEL.town('low-detail-building-a')} position={[-1.9, 0, 1.75]} tint="#ffe2b8" />
      <Prop url={MODEL.town('low-detail-building-c')} position={[-1.3, 0, 1.8]} tint="#d8e8ff" />
      <Prop url={MODEL.town('building-e')} position={[0.6, 0, 1.55]} rotation={Math.PI} tint="#ffffff" />
      <Prop url={MODEL.town('low-detail-building-b')} position={[2.2, 0, 1.8]} tint="#f6e3c8" />
      <Prop url={MODEL.town('low-detail-building-d')} position={[2.8, 0, 1.75]} tint="#ffd2c7" />
      {[-5.1, -3.0, -0.4, 2.9, 5.1].map((x) => (
        <Prop key={x} url={MODEL.tree('tree-large')} position={[x, 0, -0.75]} scale={1.1} />
      ))}
      {[-4.9, -2.4, 0, 2.4, 4.9].map((x) => (
        <Prop key={x} url={MODEL.road('light-square')} position={[x, 0, 0.68]} />
      ))}
      {[-0.9, 1.5].map((x) => (
        <Prop key={x} url={MODEL.tree('tree-small')} position={[x, 0, 0.82]} />
      ))}
    </group>
  );
}

function Person({ body, look, height, child = false, at, clip, bead }: { body: Body; look: Look; height: number; child?: boolean; at: THREE.Vector3; clip: string; bead?: THREE.Mesh }) {
  const { scene, actions } = usePerson(body, look, height, child);
  useEffect(() => {
    playClip(actions, clip);
    if (!bead) return;
    const wrist = wristOf(scene);
    wrist?.add(bead);
    return () => void wrist?.remove(bead);
  }, [actions, clip, scene, bead]);
  useFrame(() => bead && keepWorldSize(bead));
  return <primitive object={scene} position={at.toArray()} />;
}

const SEG = 180;
const RAD = 8;

function useThread(back: boolean, color: string) {
  return useMemo(() => {
    const curve = threadCurve(back);
    const geo = new THREE.TubeGeometry(curve, SEG, 0.035, RAD, false);
    geo.setDrawRange(0, 0);
    const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(2.4), toneMapped: false });
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.09, 20, 14), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(3), toneMapped: false }));
    return { curve, mesh: new THREE.Mesh(geo, mat), head };
  }, [back, color]);
}

/** Reveal f (0..1) of a thread; its glowing head rides at the tip. */
function reveal(t: ReturnType<typeof useThread>, f: number) {
  const n = Math.round(f * SEG) * RAD * 6;
  t.mesh.geometry.setDrawRange(0, n);
  t.mesh.visible = f > 0.001;
  t.head.visible = f > 0.001 && f < 0.999;
  t.head.position.copy(t.curve.getPointAt(Math.min(1, f)));
}

/**
 * The journey. A light thread leaves the boy's wrist at school, crosses the street and lands on his
 * mother's phone at home; her reply travels back the same way and buzzes on his wrist.
 */
export function Town() {
  const out = useThread(false, PALETTE.mint);
  const back = useThread(true, PALETTE.sun);
  const kidBead = useMemo(() => {
    const m = new THREE.Mesh(
      new THREE.TorusGeometry(0.03, 0.013, 10, 24),
      new THREE.MeshStandardMaterial({ color: PALETTE.ink, emissive: new THREE.Color(PALETTE.mint), emissiveIntensity: 0.6, toneMapped: false }),
    );
    m.rotation.x = Math.PI / 2;
    return m;
  }, []);
  const ping = useRef<THREE.Mesh>(null);
  const prev = useRef(0);

  useFrame(() => {
    const lj = local(story.smooth, 'journey');
    reveal(out, range(lj, 0.18, 0.5));
    reveal(back, range(lj, 0.74, 0.93));
    const arrived = range(lj, 0.5, 0.56) * (1 - range(lj, 0.95, 1.05));
    if (ping.current) {
      const s = 0.2 + ((performance.now() / 900) % 1) * 0.6;
      ping.current.scale.setScalar(s);
      (ping.current.material as THREE.MeshBasicMaterial).opacity = arrived * (1 - (s - 0.2) / 0.6);
    }
    const home = range(lj, 0.93, 0.97);
    (kidBead.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.6 + home * 2.4 * (0.6 + 0.4 * Math.sin(performance.now() / 150));

    // moments that make a sound (only while scrolling forward through them)
    const was = prev.current;
    const cross = (at: number) => was < at && lj >= at && lj - was < 0.2;
    if (cross(0.18)) playSound('A3');
    if (cross(0.5)) playSound('A4');
    if (cross(0.93)) signal('parent');
    prev.current = lj;
  });

  return (
    <group position={TOWN.toArray()}>
      <Street />
      <Person body="boy" look={ADAM_LOOK} height={0.56} child at={SCHOOL_KID} clip="idle" bead={kidBead} />
      <Person body="woman" look={MOTHER_LOOK} height={0.74} at={HOME_MOM} clip="idle" />
      <primitive object={out.mesh} />
      <primitive object={out.head} />
      <primitive object={back.mesh} />
      <primitive object={back.head} />
      <mesh ref={ping} position={[HOME_MOM.x, 0.85, HOME_MOM.z]} rotation-x={-Math.PI / 2}>
        <torusGeometry args={[1, 0.03, 8, 64]} />
        <meshBasicMaterial color={new THREE.Color(PALETTE.sun).multiplyScalar(2)} transparent opacity={0} depthWrite={false} toneMapped={false} />
      </mesh>
    </group>
  );
}
