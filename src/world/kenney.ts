import { useEffect, useMemo } from 'react';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';

/**
 * Kenney CC0 kits (public/models, see LICENSE-kenney.txt). Every model is loaded once and
 * cloned per use. Materials are cloned too, so one tint never leaks into another copy.
 */
export const MODEL = {
  home: (n: string) => `/models/home/${n}.glb`,
  town: (n: string) => `/models/town/${n}.glb`,
  road: (n: string) => `/models/roads/${n}.glb`,
  tree: (n: string) => `/models/trees/${n}.glb`,
};

export type Tint = string | Record<string, string> | undefined;

function prepare(root: THREE.Object3D, tint: Tint, shadows: boolean) {
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    m.castShadow = shadows;
    m.receiveShadow = true;
    const one = (mat: THREE.Material) => {
      const c = mat.clone() as THREE.MeshStandardMaterial;
      if (typeof tint === 'string') c.color.multiply(new THREE.Color(tint));
      else if (tint && tint[mat.name]) c.color.set(tint[mat.name]!);
      if (c.map) c.map.colorSpace = THREE.SRGBColorSpace;
      c.roughness = Math.max(c.roughness ?? 0.8, 0.6);
      return c;
    };
    m.material = Array.isArray(m.material) ? m.material.map(one) : one(m.material);
  });
}

/** A static prop: a fresh clone of the model, optionally tinted (whole model or per material name). */
export function useProp(url: string, tint?: Tint, shadows = true): THREE.Object3D {
  const { scene } = useGLTF(url);
  const key = typeof tint === 'string' ? tint : JSON.stringify(tint ?? null);
  const obj = useMemo(() => {
    const c = scene.clone(true);
    prepare(c, tint, shadows);
    return c;
  }, [scene, key, shadows]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(
    () => () =>
      obj.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh) (Array.isArray(m.material) ? m.material : [m.material]).forEach((x) => x.dispose());
      }),
    [obj],
  );
  return obj;
}
