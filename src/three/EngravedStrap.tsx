import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { DISPLAY_FONT, DISPLAY_WEIGHT, PALETTE } from '../core/palette';
import type { Dims } from './dims';
import { outerFaceHalfV } from './geometry';

/**
 * Names "engraved" on the strap: drawn on a CanvasTexture in the strap's (u, v) space.
 * u = along the strap (0..1), v = across it (outer face centred on 0.5).
 * The body sits at u = 0.25 and the clasp at u = 0.75, so names fill the two free arcs,
 * in two rows across the band.
 */
const TW = 4096;
const TH = 1024;
const STRAP_COLOR = PALETTE.ink;

export type NameBox = { index: number; u0: number; u1: number; v0: number; v1: number };

/** Free arcs of the strap (between body and clasp), in u. */
const ARCS: Array<[number, number]> = [
  [0.32, 0.675],
  [0.868, 1.18],
];

/** Buckle holes, just past the clasp (u), on the band's centre line. */
const HOLES = [0.818, 0.834, 0.85];

/**
 * Balanced distribution across both free arcs and two rows per arc:
 * e.g. 10 names → 5 on each arc (3 on the upper row, 2 on the lower row), zero empty gaps.
 */
export function layoutNames(count: number, d: Dims): NameBox[] {
  const half = outerFaceHalfV(d);
  const rowH = Math.min(0.088, half * 0.47);
  const rows: Array<[number, number]> = [
    [0.5 + half * 0.06, 0.5 + half * 0.06 + rowH],
    [0.5 - half * 0.06 - rowH, 0.5 - half * 0.06],
  ];
  const boxes: NameBox[] = [];
  let i = 0;
  ARCS.forEach(([a0, a1], arcIdx) => {
    const arcTotal = Math.floor(count / ARCS.length) + (arcIdx < count % ARCS.length ? 1 : 0);
    rows.forEach(([v0, v1], rowIdx) => {
      const rowCount = Math.floor(arcTotal / rows.length) + (rowIdx < arcTotal % rows.length ? 1 : 0);
      if (rowCount <= 0) return;
      const span = (a1 - a0) / rowCount;
      for (let c = 0; c < rowCount && i < count; c++) {
        boxes.push({ index: i, u0: a0 + c * span, u1: a0 + (c + 1) * span, v0, v1 });
        i++;
      }
    });
  });
  return boxes;
}

/** Target Y rotation (radians) that brings the supervisor's clasp (u = 0.75) to face the camera. */
export function claspFocusAngle(): number {
  return Math.PI;
}

/** Target Y rotation (radians) that brings name `index` to face the camera in the Team chapter. */
export function nameFocusAngle(index: number, count: number, d: Dims): number | null {
  if (index === count) return claspFocusAngle();
  if (index < 0 || index > count) return null;
  const box = layoutNames(count, d)[index];
  if (!box) return null;
  const cu = ((box.u0 + box.u1) / 2) % 1;
  const th = cu * Math.PI * 2;
  // In Team, lay.rotation.z = +PI/2 maps (0, A cos th, B sin th) → (-A cos th, 0, B sin th).
  // Rotating around Y by atan2(A cos th, B sin th) aligns that outward normal toward +Z (camera).
  return Math.atan2(d.A * Math.cos(th), d.B * Math.sin(th));
}

/** Which name (index) a strap uv lands on, or -1. */
export function hitName(uv: THREE.Vector2, boxes: NameBox[]): number {
  const v = uv.y;
  for (const b of boxes) {
    for (const shift of [0, 1, -1]) {
      const u = uv.x + shift;
      if (u >= b.u0 && u <= b.u1 && v >= b.v0 - 0.02 && v <= b.v1 + 0.02) return b.index;
    }
  }
  return -1;
}

function drawEngraved(
  ctx: CanvasRenderingContext2D,
  text: string,
  cx: number,
  cy: number,
  maxW: number,
  sizePx: number,
  highlight: boolean,
) {
  ctx.save();
  let size = sizePx;
  ctx.font = `${DISPLAY_WEIGHT} ${size}px ${DISPLAY_FONT}, "IBM Plex Sans Arabic", sans-serif`;
  while (ctx.measureText(text).width > maxW && size > 20) {
    size -= 4;
    ctx.font = `${DISPLAY_WEIGHT} ${size}px ${DISPLAY_FONT}, "IBM Plex Sans Arabic", sans-serif`;
  }
  // engraving: dark groove offset + light edge, then the face (soft glow when highlighted)
  if (highlight) {
    ctx.shadowColor = 'rgba(255, 210, 63, 0.65)';
    ctx.shadowBlur = 14;
  }
  ctx.fillStyle = 'rgba(8, 12, 60, 0.78)';
  ctx.fillText(text, cx - 2, cy - 3);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.fillText(text, cx + 2, cy + 3);
  ctx.fillStyle = highlight ? PALETTE.sun : '#EEF0FF';
  ctx.fillText(text, cx, cy);
  ctx.restore();
}

/** Plain band: silicone colour, faint texture lines, buckle holes. */
function drawBand(ctx: CanvasRenderingContext2D) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = STRAP_COLOR;
  ctx.fillRect(0, 0, TW, TH);
  // faint silicone texture lines along the band edges
  ctx.fillStyle = 'rgba(255,255,255,0.035)';
  for (let y = 0; y < TH; y += 16) ctx.fillRect(0, y, TW, 1);
  // buckle holes: a dark well with a soft lit lower lip
  const r = TH * 0.03;
  for (const u of HOLES) {
    const x = u * TW;
    const y = TH * 0.5;
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.beginPath();
    ctx.ellipse(x, y + 3, r * 1.25, r * 1.25, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#070b35';
    ctx.beginPath();
    ctx.ellipse(x, y, r, r, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Names that straddle u = 1 are drawn twice (at u and u − 1) so the seam is invisible. */
function drawStrap(canvas: HTMLCanvasElement, names: string[], boxes: NameBox[], highlight: number) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  drawBand(ctx);
  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  boxes.forEach((b) => {
    const name = names[b.index];
    if (!name) return;
    const cu = (b.u0 + b.u1) / 2;
    const cv = (b.v0 + b.v1) / 2;
    const sizePx = (b.v1 - b.v0) * TH * 0.9;
    const maxW = (b.u1 - b.u0) * TW * 0.9;
    for (const u of [cu, cu - 1]) {
      if (u < -0.2 || u > 1.2) continue;
      drawEngraved(ctx, name, u * TW, (1 - cv) * TH, maxW, sizePx, b.index === highlight);
    }
  });
}

/**
 * The owner's name, one big line on each free arc, written by a "laser" from the first letter
 * to the last (progress 0..1). Arabic reads right to left, so the reveal moves leftwards.
 */
function drawOwner(canvas: HTMLCanvasElement, name: string, d: Dims, progress: number) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  drawBand(ctx);
  const half = outerFaceHalfV(d);
  const sizePx = 2 * half * TH * 0.44;
  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  // right beside the body on both sides: the stretch of strap the camera sees above and below the screen
  for (const cu of OWNER_U) {
    const maxW = 0.19 * TW;
    for (const u of [cu, cu - 1]) {
      if (u < -0.2 || u > 1.2) continue;
      const cx = u * TW;
      const cy = TH * 0.5;
      ctx.save();
      ctx.font = `${DISPLAY_WEIGHT} ${sizePx}px ${DISPLAY_FONT}, sans-serif`;
      let size = sizePx;
      while (ctx.measureText(name).width > maxW && size > 40) {
        size -= 6;
        ctx.font = `${DISPLAY_WEIGHT} ${size}px ${DISPLAY_FONT}, sans-serif`;
      }
      const w = ctx.measureText(name).width;
      const right = cx + w / 2;
      const edge = right - w * progress; // the laser's position
      ctx.beginPath();
      ctx.rect(edge, 0, right - edge + 8, TH);
      ctx.clip();
      drawEngraved(ctx, name, cx, cy, maxW, size, progress < 1);
      ctx.restore();
      if (progress > 0 && progress < 1) {
        // the laser spot: a hot white core in a sun-yellow glow
        const g = ctx.createRadialGradient(edge, cy, 0, edge, cy, size * 0.55);
        g.addColorStop(0, 'rgba(255,255,255,0.95)');
        g.addColorStop(0.25, 'rgba(255,210,63,0.75)');
        g.addColorStop(1, 'rgba(255,210,63,0)');
        ctx.fillStyle = g;
        ctx.fillRect(edge - size, cy - size, size * 2, size * 2);
      }
    }
  }
}

const ENGRAVE_MS = 1700;
/** Where the owner's name sits along the strap (u): just past the body, on either side. */
const OWNER_U = [0.43, 1.075];

/**
 * Strap texture. With `owner`, the strap carries only that name (engraved live the first time
 * it appears); otherwise the team's names, one of them highlighted.
 */
export function useEngravedTexture(names: string[], d: Dims, highlight: number, owner: string | null = null) {
  const boxes = useMemo(() => layoutNames(names.length, d), [names.length, d]);
  const { canvas, texture } = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = TW;
    c.height = TH;
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = THREE.RepeatWrapping;
    t.anisotropy = 8;
    return { canvas: c, texture: t };
  }, []);
  const key = names.join('|');

  useEffect(() => {
    let alive = true;
    let raf = 0;
    if (owner !== null) {
      // engrave: repaint ~15 times a second while the laser runs, then once more at the end
      const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      const t0 = performance.now();
      let last = -1;
      const step = () => {
        if (!alive) return;
        const p = reduce ? 1 : Math.min(1, (performance.now() - t0) / ENGRAVE_MS);
        if (p === 1 || performance.now() - last > 66) {
          last = performance.now();
          drawOwner(canvas, owner, d, p);
          texture.needsUpdate = true;
        }
        if (p < 1) raf = requestAnimationFrame(step);
      };
      document.fonts?.load(`${DISPLAY_WEIGHT} 64px ${DISPLAY_FONT}`).then(step, step) ?? step();
      return () => {
        alive = false;
        cancelAnimationFrame(raf);
      };
    }
    const paint = () => {
      if (!alive) return;
      drawStrap(canvas, names, boxes, highlight);
      texture.needsUpdate = true;
    };
    paint();
    document.fonts?.load(`${DISPLAY_WEIGHT} 64px ${DISPLAY_FONT}`).then(paint, () => undefined);
    return () => {
      alive = false;
    };
  }, [canvas, texture, key, boxes, highlight, owner, d]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => () => texture.dispose(), [texture]);
  return { texture, boxes };
}

/** Plain plate texture for the clasp: supervisor's name on sun yellow. */
export function useClaspTexture(text: string) {
  const texture = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 512; // plate across the band
    c.height = 1280; // plate along the strap
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, []);

  useEffect(() => {
    let alive = true;
    const paint = () => {
      if (!alive) return;
      const c = texture.image as HTMLCanvasElement;
      const ctx = c.getContext('2d');
      if (!ctx) return;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = PALETTE.sun;
      ctx.fillRect(0, 0, c.width, c.height);
      // the clasp's long side runs along the strap (the plate's v axis): write along it
      ctx.translate(c.width / 2, c.height / 2);
      ctx.rotate(-Math.PI / 2);
      ctx.translate(-c.height / 2, -c.width / 2);
      if (text) {
        ctx.direction = 'rtl';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        let size = 120;
        ctx.font = `${DISPLAY_WEIGHT} ${size}px ${DISPLAY_FONT}, sans-serif`;
        while (ctx.measureText(text).width > c.height * 0.88 && size > 30) {
          size -= 6;
          ctx.font = `${DISPLAY_WEIGHT} ${size}px ${DISPLAY_FONT}, sans-serif`;
        }
        ctx.fillStyle = 'rgba(255,248,210,0.7)';
        ctx.fillText(text, c.height / 2 + 3, c.width / 2 + 4);
        ctx.fillStyle = PALETTE.ink;
        ctx.fillText(text, c.height / 2, c.width / 2);
      }
      texture.needsUpdate = true;
    };
    paint();
    document.fonts?.load(`${DISPLAY_WEIGHT} 64px ${DISPLAY_FONT}`).then(paint, () => undefined);
    return () => {
      alive = false;
    };
  }, [texture, text]);

  useEffect(() => () => texture.dispose(), [texture]);
  return texture;
}
