import { useEffect, useMemo, useRef, type ReactNode, type RefObject } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { PALETTE } from '../core/palette';
import { onSignal, type SignalEvent } from '../core/signal';
import { DEFAULT_DIMS, EXPLODE, partHome, screenZ, type Dims, bodyCenterZ } from './dims';
import { useClaspTexture, useEngravedTexture, hitName } from './EngravedStrap';
import { accentGeometry, bodyGeometry, buckleGeometry, claspGeometry, glassGeometry, ledRingGeometry, screenGeometry, strapGeometry } from './geometry';

export type BraceletProps = {
  dims?: Dims;
  /** Asleep (dim screen, faint ring) or awake. Animates internally. */
  awake?: boolean;
  /** 0 = assembled, 1 = fully apart; each part moves along its own axis. */
  exploded?: number;
  /** Resting colour of the LED ring (signals flash their own colour on top). */
  ledColor?: string;
  /** What the screen shows (board CanvasTexture). Black when omitted. */
  screenTexture?: THREE.Texture | null;
  /** Names engraved along the strap, supervisor on the clasp. */
  names?: string[];
  supervisor?: string;
  highlightName?: number;
  /** Engrave only this name on the strap (the visitor's own bracelet), instead of `names`. */
  ownerName?: string | null;
  onNameClick?: (index: number) => void;
  onClaspClick?: () => void;
  /** Flash the LED ring on every signal() (default true). */
  reactToSignals?: boolean;
  /** Called every frame with the screen mesh (used to pin the DOM board on it). */
  onScreenFrame?: (screen: THREE.Mesh) => void;
  /** Driven every frame without re-rendering (the scroll story): overrides `awake` / `exploded`. */
  live?: { awake: boolean; exploded: number };
  children?: ReactNode;
};

// ballpoint-blue silicone strap, soft white shell, sun-yellow trim
const STRAP = PALETTE.ink;
const SHELL = PALETTE.shell;
const TRIM = PALETTE.sun;
const LED = PALETTE.paper; // rests white; signals flash their own colour
const METAL = '#C7CCD3';

function vec(part: string, d: Dims, e: number): [number, number, number] {
  const h = partHome(part, d);
  const o = EXPLODE[part] ?? [0, 0, 0];
  return [h[0] + o[0] * e, h[1] + o[1] * e, h[2] + o[2] * e];
}

/** Light envelope of a signal at time t (ms since it fired): one bump per vibration beat. */
function envelope(ev: SignalEvent, t: number): number {
  let v = 0;
  for (const [start, dur] of ev.beats) {
    const x = t - start;
    if (x < 0) continue;
    if (x < 60) v = Math.max(v, x / 60);
    else if (x < dur) v = Math.max(v, 1);
    else v = Math.max(v, Math.max(0, 1 - (x - dur) / 450));
  }
  return v;
}

/**
 * The bracelet, built procedurally in Three.js from basic shapes — no GLB.
 * Every part is a named mesh in one group: strap, accent, body, screen, led_ring,
 * motor, battery, chip, clasp.
 */
export function BraceletModel({
  dims = DEFAULT_DIMS,
  awake = true,
  exploded = 0,
  ledColor = LED,
  screenTexture = null,
  names,
  supervisor,
  highlightName = -1,
  ownerName = null,
  onNameClick,
  onClaspClick,
  reactToSignals = true,
  onScreenFrame,
  live,
  children,
}: BraceletProps) {
  const d = dims;
  const geo = useMemo(
    () => ({
      strap: strapGeometry(d),
      accent: accentGeometry(d),
      body: bodyGeometry(d),
      screen: screenGeometry(d),
      ring: ledRingGeometry(d),
      clasp: claspGeometry(),
      motor: new THREE.CylinderGeometry(0.33, 0.33, 0.2, 40).rotateX(Math.PI / 2),
      battery: new RoundedBoxGeometry(1.5, 0.85, 0.2, 3, 0.07),
      chip: new RoundedBoxGeometry(0.72, 0.62, 0.06, 2, 0.02),
      glass: glassGeometry(d),
      buckle: buckleGeometry(),
      button: new THREE.CapsuleGeometry(0.075, 0.38, 6, 16),
      pin: new THREE.CylinderGeometry(0.07, 0.07, 0.05, 20).rotateX(Math.PI / 2),
      sensor: new THREE.CylinderGeometry(0.34, 0.34, 0.04, 40).rotateX(Math.PI / 2),
      weight: new THREE.CylinderGeometry(0.2, 0.2, 0.08, 24, 1, false, 0, Math.PI).rotateX(Math.PI / 2),
      label: new THREE.PlaneGeometry(1.0, 0.5),
      ic: new RoundedBoxGeometry(0.3, 0.3, 0.06, 2, 0.015),
      pad: new THREE.BoxGeometry(0.07, 0.12, 0.012),
    }),
    [d],
  );
  useEffect(() => () => Object.values(geo).forEach((g) => g.dispose()), [geo]);

  const engraved = useEngravedTexture(names ?? [], d, highlightName, ownerName);
  const claspTex = useClaspTexture(supervisor ?? '');

  const mats = useMemo(
    () => ({
      strap: new THREE.MeshPhysicalMaterial({ color: STRAP, roughness: 0.72, sheen: 0.5, sheenColor: new THREE.Color('#6f7cff') }),
      accent: new THREE.MeshStandardMaterial({ color: TRIM, roughness: 0.5 }),
      body: new THREE.MeshPhysicalMaterial({ color: SHELL, roughness: 0.42, clearcoat: 0.6, clearcoatRoughness: 0.35 }),
      screen: new THREE.MeshPhysicalMaterial({
        color: '#05071a',
        roughness: 0.18,
        specularIntensity: 0.2, // dark glass: a faint sheen, not a grey mirror
        clearcoat: 0,
        clearcoatRoughness: 0.1,
        emissive: new THREE.Color('#ffffff'),
        emissiveIntensity: 0,
        toneMapped: false, // keep the board's colours crisp, like a real display
        envMapIntensity: 0.4,
      }),
      ring: new THREE.MeshStandardMaterial({ color: '#10153a', emissive: new THREE.Color(ledColor), emissiveIntensity: 0.1, roughness: 0.4, toneMapped: false }),
      metal: new THREE.MeshStandardMaterial({ color: METAL, metalness: 0.75, roughness: 0.32 }),
      clasp: new THREE.MeshStandardMaterial({ color: TRIM, metalness: 0.1, roughness: 0.45 }),
      glass: new THREE.MeshPhysicalMaterial({
        color: '#ffffff',
        roughness: 0.04,
        metalness: 0,
        clearcoat: 1,
        clearcoatRoughness: 0.03,
        transparent: true,
        opacity: 0.05,
        envMapIntensity: 1.2,
        depthWrite: false,
      }),
      buckle: new THREE.MeshStandardMaterial({ color: '#E9EDF5', metalness: 0.85, roughness: 0.22 }),
      button: new THREE.MeshStandardMaterial({ color: TRIM, roughness: 0.45 }),
      gold: new THREE.MeshStandardMaterial({ color: '#E8B64A', metalness: 0.9, roughness: 0.25 }),
      sensor: new THREE.MeshPhysicalMaterial({ color: '#1a1f3d', roughness: 0.15, clearcoat: 1 }),
      pcb: new THREE.MeshStandardMaterial({ color: '#126b5e', roughness: 0.55 }),
      ic: new THREE.MeshStandardMaterial({ color: '#15161c', roughness: 0.4 }),
      battery: new THREE.MeshStandardMaterial({ color: '#DADFE8', metalness: 0.55, roughness: 0.35 }),
      label: new THREE.MeshStandardMaterial({ color: PALETTE.mint, roughness: 0.6 }),
    }),
    [], // eslint-disable-line react-hooks/exhaustive-deps
  );
  useEffect(() => () => Object.values(mats).forEach((m) => m.dispose()), [mats]);

  // textures → materials
  useEffect(() => {
    // the strap texture carries the buckle holes too, so it is always on (names or not)
    mats.strap.map = engraved.texture;
    mats.strap.color.set('#ffffff');
    mats.strap.needsUpdate = true;
  }, [mats, engraved.texture]);
  useEffect(() => {
    mats.clasp.map = supervisor ? claspTex : null;
    mats.clasp.color.set(supervisor ? '#ffffff' : TRIM);
    mats.clasp.needsUpdate = true;
  }, [mats, supervisor, claspTex]);
  useEffect(() => {
    mats.screen.emissiveMap = screenTexture;
    // no texture → the screen glows its own dark glass colour, not grey
    mats.screen.emissive.set(screenTexture ? '#ffffff' : PALETTE.screen);
    mats.screen.needsUpdate = true;
  }, [mats, screenTexture]);

  // signals → LED ring
  const lastSignal = useRef<SignalEvent | null>(null);
  useEffect(() => {
    if (!reactToSignals) return;
    return onSignal((e) => (lastSignal.current = e));
  }, [reactToSignals]);

  const refs = {
    screen: useRef<THREE.Mesh>(null),
    ring: useRef<THREE.Mesh>(null),
    body: useRef<THREE.Mesh>(null),
    strap: useRef<THREE.Mesh>(null),
    accent: useRef<THREE.Mesh>(null),
    motor: useRef<THREE.Mesh>(null),
    battery: useRef<THREE.Mesh>(null),
    chip: useRef<THREE.Mesh>(null),
    clasp: useRef<THREE.Mesh>(null),
  };
  const anim = useRef({ wake: awake ? 1 : 0, ex: exploded });
  const restColor = useMemo(() => new THREE.Color(ledColor), [ledColor]);
  const tmpColor = useMemo(() => new THREE.Color(), []);

  useFrame((_, dt) => {
    const a = anim.current;
    a.wake = THREE.MathUtils.damp(a.wake, (live ? live.awake : awake) ? 1 : 0, 3.2, dt);
    a.ex = THREE.MathUtils.damp(a.ex, live ? live.exploded : exploded, 9, dt);
    const e = a.ex;

    const set = (r: RefObject<THREE.Mesh | null>, part: string) => {
      const m = r.current;
      if (!m) return;
      const p = vec(part, d, e);
      m.position.set(p[0], p[1], p[2]);
    };
    // screen & ring are positioned by their centre, not partHome's corner anchor
    const sz = screenZ(d);
    refs.screen.current?.position.set(0, 0, sz + EXPLODE.screen![2] * e);
    refs.ring.current?.position.set(0, 0, sz - 0.006 + EXPLODE.led_ring![2] * e);
    refs.body.current?.position.set(0, 0, bodyCenterZ(d) + EXPLODE.body![2] * e);
    refs.strap.current?.position.set(0, 0, EXPLODE.strap![2] * e);
    refs.accent.current?.position.set(0, 0, EXPLODE.accent![2] * e);
    set(refs.motor, 'motor');
    set(refs.battery, 'battery');
    set(refs.chip, 'chip');
    set(refs.clasp, 'clasp');
    const inner = e > 0.01;
    [refs.motor, refs.battery, refs.chip].forEach((r) => r.current && (r.current.visible = inner));

    mats.screen.emissiveIntensity = 0.04 + 0.96 * a.wake;

    // LED: resting glow + signal envelope in the signal's colour
    let pulse = 0;
    const ev = lastSignal.current;
    if (ev) {
      const t = performance.now() - ev.at;
      if (t > ev.totalMs + 800) lastSignal.current = null;
      else pulse = envelope(ev, t);
    }
    tmpColor.copy(restColor);
    if (ev && pulse > 0) tmpColor.lerp(new THREE.Color(ev.color.hex), Math.min(1, pulse * 1.4));
    mats.ring.emissive.copy(tmpColor);
    mats.ring.emissiveIntensity = 0.08 + 0.5 * a.wake + 0.85 * pulse;

    if (onScreenFrame && refs.screen.current) onScreenFrame(refs.screen.current);
  });

  const strapClick = (ev: ThreeEvent<MouseEvent>) => {
    if (!onNameClick || !ev.uv || ev.delta > 8) return; // a drag is not a tap
    const i = hitName(ev.uv, engraved.boxes);
    if (i >= 0) {
      ev.stopPropagation();
      onNameClick(i);
    }
  };

  const setCursor = (pointer: boolean) => {
    document.body.style.cursor = pointer ? 'pointer' : '';
  };

  return (
    <group name="bracelet">
      <mesh
        ref={refs.strap}
        name="strap"
        geometry={geo.strap}
        material={mats.strap}
        castShadow
        onClick={strapClick}
        onPointerMove={(ev) => {
          if (!onNameClick || !ev.uv || !names?.length) return;
          setCursor(hitName(ev.uv, engraved.boxes) >= 0);
        }}
        onPointerOut={() => setCursor(false)}
      />
      <mesh ref={refs.accent} name="accent" geometry={geo.accent} material={mats.accent} />
      <mesh ref={refs.body} name="body" geometry={geo.body} material={mats.body} castShadow>
        {/* side button, and the charging pins + heart-rate window on the back */}
        <mesh geometry={geo.button} material={mats.button} position={[d.bodyW / 2 - 0.02, 0.35, 0.02]} />
        <mesh geometry={geo.sensor} material={mats.sensor} position={[0, 0.1, -d.bodyD / 2 - 0.005]} />
        <mesh geometry={geo.pin} material={mats.gold} position={[-0.22, -0.75, -d.bodyD / 2 - 0.01]} />
        <mesh geometry={geo.pin} material={mats.gold} position={[0.22, -0.75, -d.bodyD / 2 - 0.01]} />
      </mesh>
      <mesh ref={refs.screen} name="screen" geometry={geo.screen} material={mats.screen}>
        <mesh geometry={geo.glass} material={mats.glass} position={[0, 0, 0.04]} renderOrder={2} />
      </mesh>
      <mesh ref={refs.ring} name="led_ring" geometry={geo.ring} material={mats.ring} />
      <mesh ref={refs.motor} name="motor" geometry={geo.motor} material={mats.metal} visible={false}>
        {/* the off-centre weight that makes it buzz */}
        <mesh geometry={geo.weight} material={mats.gold} position={[0, 0, 0.14]} />
      </mesh>
      <mesh ref={refs.battery} name="battery" geometry={geo.battery} material={mats.battery} visible={false}>
        <mesh geometry={geo.label} material={mats.label} position={[0, 0, 0.101]} />
      </mesh>
      <mesh ref={refs.chip} name="chip" geometry={geo.chip} material={mats.pcb} visible={false}>
        <mesh geometry={geo.ic} material={mats.ic} position={[0.08, 0.04, 0.05]} />
        {[-0.24, -0.12, 0, 0.12, 0.24].map((x) => (
          <mesh key={x} geometry={geo.pad} material={mats.gold} position={[x, -0.24, 0.035]} />
        ))}
      </mesh>
      <mesh
        ref={refs.clasp}
        name="clasp"
        geometry={geo.clasp}
        material={mats.clasp}
        rotation={[0, Math.PI, 0]}
        onClick={(ev) => {
          if (!onClaspClick || ev.delta > 8) return;
          ev.stopPropagation();
          onClaspClick();
        }}
        onPointerOver={() => onClaspClick && setCursor(true)}
        onPointerOut={() => setCursor(false)}
      >
        <mesh geometry={geo.buckle} material={mats.buckle} position={[0, 0, -0.02]} />
      </mesh>
      {children}
    </group>
  );
}

/** World-space anchor of a part for labels, given the current explode amount. */
export function partAnchor(part: string, d: Dims, e: number): [number, number, number] {
  return vec(part, d, e);
}
