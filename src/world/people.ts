import { useEffect, useMemo } from 'react';
import { useAnimations, useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';

/**
 * The people of the story: low-poly but human-proportioned characters by Quaternius (public domain,
 * via poly.pizza; see public/models/people/LICENSE.txt), meshopt-compressed. Every copy gets its own
 * skeleton, its own colours (Egyptian skin tones, school clothes…) and a normalised set of clips:
 *
 *   idle · wave · walk · sit · clap · jump · yes
 *
 * Children are the same bodies at a child's height with a bigger head, which is what reads as "a kid".
 */
export type Body = 'boy' | 'boy2' | 'girl' | 'girlDress' | 'woman';

const FILE: Record<Body, string> = {
  boy: '/models/people/man.glb',
  boy2: '/models/people/casual.glb',
  girl: '/models/people/woman1.glb',
  girlDress: '/models/people/woman3.glb',
  woman: '/models/people/woman3.glb',
};

/** Standing height of each file, in its own units. */
const RAW_HEIGHT: Record<Body, number> = { boy: 4.83, boy2: 1.82, girl: 1.81, girlDress: 1.8, woman: 1.8 };

/** Which material is which part, per file. */
const PARTS: Record<Body, { skin: string[]; shirt: string[]; pants: string[]; hair: string[]; shoes: string[] }> = {
  boy: { skin: ['Skin'], shirt: ['Shirt'], pants: ['Pants'], hair: ['Hair'], shoes: ['Socks'] },
  boy2: { skin: ['Skin', 'Skin_Darker'], shirt: ['LightBrown'], pants: ['LightBlue'], hair: ['Hair', 'Eyebrows'], shoes: ['White', 'Red_Dark'] },
  girl: { skin: ['Skin'], shirt: ['White'], pants: ['Orange'], hair: ['Hair_Blond', 'Hair_Brown', 'Brown'], shoes: ['Grey'] },
  girlDress: { skin: ['Skin'], shirt: ['LimeGreen'], pants: [], hair: ['Brown'], shoes: ['Red'] },
  woman: { skin: ['Skin'], shirt: ['LimeGreen'], pants: [], hair: ['Brown'], shoes: ['Red'] },
};

/** Clip names in the files → the story's names. */
const CLIPS: Array<[RegExp, string]> = [
  [/\|Idle_Neutral$|\|Man_Idle$/, 'idle'],
  [/\|Wave$/, 'wave'],
  [/\|Walk$|\|Man_Walk$/, 'walk'],
  [/\|Man_Sitting$/, 'sit'],
  [/\|Man_Clapping$/, 'clap'],
  [/\|Man_Jump$/, 'jump'],
  [/\|Interact$/, 'yes'],
];

export type Look = { skin: string; shirt: string; pants?: string; hair: string; shoes?: string };

/** Egyptian skin tones, light to deep. */
export const SKIN = ['#e3b48b', '#cf9a6e', '#b9825a', '#9a6744', '#7d5136'] as const;
const HAIR = ['#1b1410', '#2a1a10', '#3b2416', '#14100d'] as const;
const SHIRTS = ['#14c8a0', '#ffd23f', '#ff8a7a', '#a9bcff', '#f4f1ea', '#6fd3ff', '#ffb347'] as const;
const PANTS = ['#1d2799', '#2f3a4f', '#5b6b8c', '#3a2f2a'] as const;

/** A varied, repeatable outfit for the i-th child of the crowd. */
export function kidLook(i: number): Look {
  return {
    skin: SKIN[(i * 3) % SKIN.length]!,
    shirt: SHIRTS[(i * 5 + 1) % SHIRTS.length]!,
    pants: PANTS[(i * 7) % PANTS.length]!,
    hair: HAIR[i % HAIR.length]!,
    shoes: i % 2 ? '#f4f1ea' : '#2b2b2b',
  };
}

const clipCache = new Map<string, THREE.AnimationClip[]>();

/** The file's clips under the story's names, without scale tracks (so a child's bigger head stays big). */
function storyClips(url: string, clips: THREE.AnimationClip[]): THREE.AnimationClip[] {
  let out = clipCache.get(url);
  if (out) return out;
  out = [];
  for (const c of clips) {
    const hit = CLIPS.find(([re]) => re.test(c.name));
    if (!hit) continue;
    const copy = c.clone();
    copy.name = hit[1];
    copy.tracks = copy.tracks.filter((t) => !t.name.endsWith('.scale'));
    out.push(copy);
  }
  clipCache.set(url, out);
  return out;
}

function dressed(root: THREE.Object3D, body: Body, look: Look): void {
  const parts = PARTS[body];
  const colourOf = (name: string): string | undefined => {
    if (parts.skin.includes(name)) return look.skin;
    if (parts.shirt.includes(name)) return look.shirt;
    if (parts.pants.includes(name)) return look.pants ?? look.shirt;
    if (parts.hair.includes(name)) return look.hair;
    if (parts.shoes.includes(name)) return look.shoes ?? '#2b2b2b';
    return undefined;
  };
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    m.castShadow = true;
    m.receiveShadow = true;
    m.frustumCulled = false; // skinned bounds don't follow the pose
    const one = (mat: THREE.Material) => {
      const c = mat.clone() as THREE.MeshStandardMaterial;
      const col = colourOf(mat.name);
      if (col) c.color.set(col);
      c.roughness = 0.75;
      c.metalness = 0;
      return c;
    };
    m.material = Array.isArray(m.material) ? m.material.map(one) : one(m.material);
  });
}

/**
 * One person: a fresh clone of `body`, dressed in `look`, scaled to `height` (scene units),
 * with a child's head when `child` is set. Returns the scene and its normalised animation actions.
 */
export function usePerson(body: Body, look: Look, height: number, child = false) {
  const url = FILE[body];
  const gltf = useGLTF(url);
  const key = JSON.stringify(look);
  const scene = useMemo(() => {
    const c = cloneSkinned(gltf.scene) as THREE.Object3D;
    dressed(c, body, look);
    // the asked height (the files' feet stand at 0; their own heights were measured once on the
    // uncompressed models — the compressed geometry is quantised, so it can't be measured here)
    c.scale.setScalar(height / RAW_HEIGHT[body]);
    if (child) c.getObjectByName('Head')?.scale.setScalar(1.32);
    const wrap = new THREE.Group();
    wrap.add(c);
    return wrap;
  }, [gltf.scene, key, height, child, body]); // eslint-disable-line react-hooks/exhaustive-deps
  const clips = useMemo(() => storyClips(url, gltf.animations), [url, gltf.animations]);
  const { actions } = useAnimations(clips, scene);
  useEffect(
    () => () =>
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh) (Array.isArray(m.material) ? m.material : [m.material]).forEach((x) => x.dispose());
      }),
    [scene],
  );
  return { scene, actions };
}

/** Cross-fade to a clip (once, or looping). */
export function playClip(actions: Record<string, THREE.AnimationAction | null>, name: string, once = false, fallback = 'idle'): void {
  const next = actions[name] ?? actions[fallback];
  if (!next) return;
  for (const a of Object.values(actions)) if (a && a !== next) a.fadeOut(0.25);
  next.reset().fadeIn(0.25).play();
  next.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, Infinity);
  next.clampWhenFinished = once;
}

/** The left wrist bone (where the bracelet goes), whichever skeleton it is. */
export function wristOf(scene: THREE.Object3D): THREE.Object3D | undefined {
  return scene.getObjectByName('Wrist.L') ?? scene.getObjectByName('Palm.L') ?? scene.getObjectByName('LowerArm.L');
}

const ws = new THREE.Vector3();
/** Keep a mesh hung on a bone at its own world size (bones carry the model's scale). */
export function keepWorldSize(mesh: THREE.Object3D): void {
  mesh.parent?.getWorldScale(ws);
  if (ws.x > 0) mesh.scale.setScalar(1 / ws.x);
}

export function preloadPeople(): void {
  for (const u of new Set(Object.values(FILE))) useGLTF.preload(u);
}
