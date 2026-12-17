import * as THREE from 'three';
import { arriveAfter as A, holdBefore as B, range, smooth } from '../story/chapters';

/**
 * Where everything sits in the one 3D world, and where the camera is at every point of the story.
 * Three toy islands float in a coloured void:
 *   kitchen (origin)  ·  bracelet (HERO, above it)  ·  town (TOWN, off to the side)
 */
export const HERO = new THREE.Vector3(0, 12, 0);
export const HERO_SCALE = 0.5;
export const TOWN = new THREE.Vector3(34, 0, 0);
/** The crowd of the «number» chapter, on the way up from the kitchen to the bracelet. */
export const CROWD = new THREE.Vector3(0, 6, 0);

/** Kitchen (local = world, the island sits at the origin). */
export const MOTHER = new THREE.Vector3(-0.95, 0, -0.55);
export const BOY = new THREE.Vector3(0.95, 0, 0.72);
/** The boy sits with his back to his mother; once the light reaches him he turns to her. */
export const BOY_AWAY = Math.PI / 2 - 0.45;
export const BOY_TURNED = Math.atan2(MOTHER.x - BOY.x, MOTHER.z - BOY.z);
export const CALL_Y = 0.6;

/** Town (local, relative to TOWN). */
export const SCHOOL_KID = new THREE.Vector3(-4.1, 0, -0.62);
export const HOME_MOM = new THREE.Vector3(4.1, 0, -0.62);

type Key = { p: number; pos: [number, number, number]; look: [number, number, number] };

const h = (x: number, y: number, z: number): [number, number, number] => [HERO.x + x, HERO.y + y, HERO.z + z];
const t = (x: number, y: number, z: number): [number, number, number] => [TOWN.x + x, TOWN.y + y, TOWN.z + z];

/**
 * Camera keyframes, by story position p (chapter index + progress).
 *   0 silence · 1 call · 2 number · 3 build · 4 light · 5 haptics · 6 journey · 7 inside · 8 team · 9 together
 */
export const KEYS: Key[] = [
  { p: 0.0, pos: [5.2, 4.6, 6.2], look: [0, 0.35, 0] },
  { p: 0.85, pos: [4.2, 3.2, 5.0], look: [0, 0.4, 0] },
  { p: 1.25, pos: [2.9, 2.0, 3.6], look: [-0.1, 0.5, -0.1] },
  { p: 1.85, pos: [2.3, 1.15, 2.35], look: [0.2, 0.45, 0.1] },
  // cut 2.0 → the crowd (jump while the ripple covers the screen: 1.95 … 2.06)
  { p: B(2.0), pos: [2.15, 1.05, 2.2], look: [0.2, 0.45, 0.1] },
  { p: A(2.0), pos: [4.25, 8.8, 5.13], look: [1.45, 6.0, -0.67] }, // slid right so the crowd sits left of the statistic
  { p: 2.8, pos: [3.38, 7.6, 3.99], look: [1.48, 6.1, -0.61] },
  // cut 3.0 → the bracelet (2.91 … 3.05)
  { p: B(3.0), pos: [3.3, 7.5, 3.9], look: [1.48, 6.1, -0.61] },
  { p: A(3.0), pos: h(2.0, 0.6, 11.0), look: h(0, 0, 0) },
  { p: 3.9, pos: h(0, 0.3, 9.2), look: h(0, 0, 0) },
  { p: 4.18, pos: h(0, 0.2, 7.6), look: h(0, 0, 0) },
  // cut 4.3 → the kitchen, the bracelet now on his wrist (4.25 … 4.34)
  { p: B(4.3), pos: h(0, 0.2, 7.2), look: h(0, 0, 0) },
  { p: A(4.3), pos: [3.6, 2.6, 4.4], look: [0, 0.4, 0] },
  { p: 4.7, pos: [2.5, 1.35, 2.7], look: [0.3, 0.45, 0.2] },
  { p: 4.92, pos: [3.0, 1.9, 3.4], look: [0, 0.45, 0] },
  // cut 5.0 → the bracelet, for its language (4.95 … 5.06)
  { p: B(5.0), pos: [3.1, 1.95, 3.5], look: [0, 0.45, 0] },
  { p: A(5.0), pos: h(0, 0.4, 8.2), look: h(0, 0, 0) },
  { p: 5.85, pos: h(0, 0.4, 8.2), look: h(0, 0, 0) },
  // cut 6.0 → the town (5.91 … 6.02)
  { p: B(6.0), pos: h(0, 0.4, 8.0), look: h(0, 0, 0) },
  { p: A(6.0), pos: t(-3.0, 2.4, 3.6), look: t(-4.0, 0.55, -0.5) },
  { p: 6.17, pos: t(-3.2, 2.1, 3.2), look: t(-4.0, 0.6, -0.5) },
  { p: 6.3, pos: t(-1.5, 4.2, 7.5), look: t(-1.0, 1.0, 0) },
  { p: 6.46, pos: t(2.4, 3.0, 5.6), look: t(3.4, 0.8, -0.3) },
  { p: 6.56, pos: t(3.2, 2.1, 3.2), look: t(4.0, 0.6, -0.5) },
  { p: 6.72, pos: t(3.1, 2.2, 3.4), look: t(4.0, 0.6, -0.5) },
  { p: 6.86, pos: t(0.5, 5.0, 8.2), look: t(0, 1.0, 0) },
  { p: 6.96, pos: t(-3.1, 2.2, 3.4), look: t(-4.0, 0.6, -0.5) },
  // cut 7.0 → inside the bracelet (6.97 … 7.05)
  { p: B(7.0), pos: t(-3.1, 2.2, 3.4), look: t(-4.0, 0.6, -0.5) },
  { p: A(7.0), pos: h(0, 0.8, 10), look: h(0, 0, 0) },
  { p: 7.9, pos: h(0, 1.0, 10.5), look: h(0, 0, 0) },
  { p: 8.1, pos: h(0, 1.6, 9.2), look: h(0, 0, 0) },
  // cut 9.0 → the crowd again, now to be lit by everyone (8.93 … 9.04)
  { p: B(9.0), pos: h(0, 1.6, 9.0), look: h(0, 0, 0) },
  { p: A(9.0), pos: [4.6, 10.0, 6.6], look: [1.5, 6.0, -0.4] }, // the island left of the words, like «number»
  { p: 9.6, pos: [4.1, 9.3, 5.8], look: [1.5, 6.1, -0.5] },
  { p: 10.0, pos: [5.1, 10.6, 7.3], look: [1.6, 6.0, -0.4] },
];

const va = new THREE.Vector3();
const vb = new THREE.Vector3();

/** Camera position and look target at story position p (eased between keys). */
export function cameraAt(p: number, pos: THREE.Vector3, look: THREE.Vector3): void {
  let i = 0;
  while (i < KEYS.length - 2 && p > KEYS[i + 1]!.p) i++;
  const a = KEYS[i]!;
  const b = KEYS[i + 1]!;
  const k = smooth(range(p, a.p, b.p));
  pos.lerpVectors(va.set(...a.pos), vb.set(...b.pos), k);
  look.lerpVectors(va.set(...a.look), vb.set(...b.look), k);
}

/** Thread from the boy's wrist at school, over the street, to his mother's phone at home. */
export function threadCurve(back = false): THREE.CatmullRomCurve3 {
  const lift = back ? 0.75 : 1;
  const pts = [
    [SCHOOL_KID.x + 0.15, 0.55, SCHOOL_KID.z],
    [-2.8, 1.7 * lift, back ? 0.1 : -0.4],
    [-0.9, 2.7 * lift, back ? 0.5 : -0.2],
    [0.9, 2.7 * lift, back ? 0.5 : -0.2],
    [2.8, 1.7 * lift, back ? 0.1 : -0.4],
    [HOME_MOM.x - 0.15, 0.62, HOME_MOM.z],
  ].map(([x, y, z]) => new THREE.Vector3(x, y, z));
  if (back) pts.reverse();
  return new THREE.CatmullRomCurve3(pts, false, 'centripetal');
}
