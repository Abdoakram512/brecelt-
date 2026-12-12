import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Dims } from './dims';

/** Closed elliptical path of the strap (YZ plane), as a CatmullRomCurve3 sampled by arc length. */
export function strapCurve(d: Dims): THREE.CatmullRomCurve3 {
  const pts: THREE.Vector3[] = [];
  const K = 96;
  for (let k = 0; k < K; k++) {
    const th = (k / K) * Math.PI * 2;
    pts.push(new THREE.Vector3(0, d.A * Math.cos(th), d.B * Math.sin(th)));
  }
  return new THREE.CatmullRomCurve3(pts, true, 'centripetal');
}

/** Outward normal of the ellipse at a point (in the YZ plane). */
function outward(p: THREE.Vector3, d: Dims): THREE.Vector3 {
  return new THREE.Vector3(0, p.y / (d.A * d.A), p.z / (d.B * d.B)).normalize();
}

/**
 * The strap: a flattened tube (≈4:1) swept along the closed curve, built by hand so the
 * UVs are known exactly — u runs along the strap's length (0..1, arc length),
 * v runs around the cross-section (arc length) with the centre of the OUTER face at v = 0.5;
 * the flat outer face spans v ∈ 0.5 ± outerFaceHalfV(d).
 * Names are drawn on a CanvasTexture in that (u, v) space.
 */
export function strapGeometry(d: Dims, segs = 240, around = 64): THREE.BufferGeometry {
  const curve = strapCurve(d);
  const X = new THREE.Vector3(1, 0, 0);
  const ht = d.strapT / 2;
  const pos: number[] = [];
  const nor: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];

  // Stadium cross-section (flat outer & inner faces, round edges), parameterised by
  // arc length so text on the outer face is not distorted.
  const L = Math.max(0, d.strapW - d.strapT); // length of the flat faces
  const P = 2 * L + Math.PI * d.strapT; // cross-section perimeter
  const s1 = L / 2 + (Math.PI * d.strapT) / 2; // where the inner face starts
  const section = (v: number): { r: number; x: number; nr: number; nx: number } => {
    const sArc = (v - 0.5) * P;
    const a = Math.abs(sArc);
    const sg = sArc < 0 ? -1 : 1;
    if (a <= L / 2) return { r: ht, x: sArc, nr: 1, nx: 0 };
    if (a <= s1) {
      const al = (a - L / 2) / ht;
      return { r: ht * Math.cos(al), x: sg * (L / 2 + ht * Math.sin(al)), nr: Math.cos(al), nx: sg * Math.sin(al) };
    }
    return { r: -ht, x: sg * (L / 2 - (a - s1)), nr: -1, nx: 0 };
  };

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const p = curve.getPointAt(u % 1);
    const n = outward(p, d);
    for (let j = 0; j <= around; j++) {
      const v = j / around;
      const c = section(v);
      const off = n.clone().multiplyScalar(c.r).add(X.clone().multiplyScalar(c.x));
      pos.push(p.x + off.x, p.y + off.y, p.z + off.z);
      const nn = n.clone().multiplyScalar(c.nr).add(X.clone().multiplyScalar(c.nx)).normalize();
      nor.push(nn.x, nn.y, nn.z);
      uv.push(u, v);
    }
  }
  const row = around + 1;
  for (let i = 0; i < segs; i++) {
    for (let j = 0; j < around; j++) {
      const a = i * row + j;
      const b = (i + 1) * row + j;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

/** Thin teal tube along the strap's outer edge. */
export function accentGeometry(d: Dims): THREE.TubeGeometry {
  const base = strapCurve(d);
  const pts: THREE.Vector3[] = [];
  const K = 160;
  for (let k = 0; k < K; k++) {
    const p = base.getPointAt(k / K);
    const n = outward(p, d);
    pts.push(p.clone().add(n.multiplyScalar(d.strapT * 0.27)).add(new THREE.Vector3(d.strapW * 0.43, 0, 0)));
  }
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 320, 0.045, 10, true);
}

export function roundedRectShape(w: number, h: number, r: number): THREE.Shape {
  const s = new THREE.Shape();
  const x = -w / 2;
  const y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

/** Flat rounded-rectangle screen with UVs normalised to 0..1 over its bounds. */
export function screenGeometry(d: Dims): THREE.ShapeGeometry {
  const g = new THREE.ShapeGeometry(roundedRectShape(d.screenW, d.screenH, d.screenR), 16);
  const p = g.attributes.position as THREE.BufferAttribute;
  const uv = g.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    uv.setXY(i, (p.getX(i) + d.screenW / 2) / d.screenW, (p.getY(i) + d.screenH / 2) / d.screenH);
  }
  uv.needsUpdate = true;
  return g;
}

/** Thin ring around the screen (rounded-rect outline). */
export function ledRingGeometry(d: Dims): THREE.ShapeGeometry {
  const outer = roundedRectShape(d.screenW + 0.17, d.screenH + 0.17, d.screenR + 0.085);
  const inner = roundedRectShape(d.screenW + 0.05, d.screenH + 0.05, d.screenR + 0.025);
  outer.holes.push(new THREE.Path(inner.getPoints(16).reverse()));
  return new THREE.ShapeGeometry(outer, 16);
}

/** Smooth (merged) vertex normals for an extruded shape, so bevels read as soft curves. */
function smoothExtrude(shape: THREE.Shape, depth: number, bevel: number, bevelT: number, segs: number): THREE.BufferGeometry {
  const raw = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelSize: bevel,
    bevelThickness: bevelT,
    bevelSegments: segs,
    curveSegments: 28,
  });
  raw.deleteAttribute('uv');
  raw.deleteAttribute('normal');
  const g = mergeVertices(raw, 1e-4);
  raw.dispose();
  g.translate(0, 0, -depth / 2);
  g.computeVertexNormals();
  return g;
}

/**
 * Body: a soft pebble (squircle outline, deep rounded bevel all round), bent slightly
 * along Y to follow the wrist. Centred on the origin like the old rounded box.
 */
export function bodyGeometry(d: Dims): THREE.BufferGeometry {
  const bevel = 0.32;
  const bevelT = Math.min(0.3, d.bodyD * 0.42);
  const shape = roundedRectShape(d.bodyW - bevel * 2, d.bodyH - bevel * 2, 0.62);
  const g = smoothExtrude(shape, Math.max(0.02, d.bodyD - bevelT * 2), bevel, bevelT, 10);
  const p = g.attributes.position as THREE.BufferAttribute;
  const R = 14; // bend radius (larger = flatter)
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    p.setZ(i, p.getZ(i) - (y * y) / (2 * R));
  }
  g.computeVertexNormals();
  return g;
}

/** Domed cover glass over the screen (a thin pillow, thicker in the middle). */
export function glassGeometry(d: Dims): THREE.BufferGeometry {
  const shape = roundedRectShape(d.screenW + 0.02, d.screenH + 0.02, d.screenR + 0.01);
  return smoothExtrude(shape, 0.01, 0.06, 0.06, 6);
}

/** Buckle plate: long along the strap (Y at the back of the wrist), narrow across it. */
export function claspGeometry(): THREE.BufferGeometry {
  return new RoundedBoxGeometry(0.9, 1.5, 0.24, 4, 0.11);
}

/** Buckle frame around the plate (a rounded-rect loop). */
export function buckleGeometry(): THREE.BufferGeometry {
  const outer = roundedRectShape(1.34, 1.86, 0.3);
  const inner = roundedRectShape(1.06, 1.58, 0.18);
  outer.holes.push(new THREE.Path(inner.getPoints(20).reverse()));
  return smoothExtrude(outer, 0.06, 0.04, 0.04, 4);
}

/** Half-height, in v, of the strap's flat outer face (text must stay inside 0.5 ± this). */
export function outerFaceHalfV(d: Dims): number {
  const L = Math.max(0, d.strapW - d.strapT);
  return L / 2 / (2 * L + Math.PI * d.strapT);
}

/** Strap length (arc length of its centre line). */
export function strapLength(d: Dims): number {
  return strapCurve(d).getLength();
}
