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
  [0.335, 0.66],
  [0.865, 1.165],
];

/** Buckle holes, just past the clasp (u), on the band's centre line. */
const HOLES = [0.818, 0.834, 0.85];

export function layoutNames(count: number, d: Dims): NameBox[] {
  const half = outerFaceHalfV(d);
  const rowH = Math.min(0.085, half * 0.46);
  const rows: Array<[number, number]> = [
    [0.5 + half * 0.08, 0.5 + half * 0.08 + rowH],
    [0.5 - half * 0.08 - rowH, 0.5 - half * 0.08],
  ];
  // slots: arc × row × per-arc columns, filled in reading order
  const perArcPerRow = Math.max(1, Math.ceil(count / (ARCS.length * rows.length)));
  const boxes: NameBox[] = [];
  let i = 0;
  for (const [a0, a1] of ARCS) {
    for (const [v0, v1] of rows) {
      const span = (a1 - a0) / perArcPerRow;
      for (let c = 0; c < perArcPerRow && i < count; c++) {
        boxes.push({ index: i, u0: a0 + c * span, u1: a0 + (c + 1) * span, v0, v1 });
        i++;
      }
    }
  }
  return boxes;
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
  // engraving: dark groove offset + light edge, then the face
  ctx.fillStyle = 'rgba(8, 12, 60, 0.7)';
  ctx.fillText(text, cx - 2, cy - 3);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
  ctx.fillText(text, cx + 2, cy + 3);
  ctx.fillStyle = highlight ? PALETTE.sun : '#E4E7FF';
  ctx.fillText(text, cx, cy);
  ctx.restore();
}

/** Names that straddle u = 1 are drawn twice (at u and u − 1) so the seam is invisible. */
function drawStrap(canvas: HTMLCanvasElement, names: string[], boxes: NameBox[], highlight: number) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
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

export function useEngravedTexture(names: string[], d: Dims, highlight: number) {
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
  }, [canvas, texture, key, boxes, highlight]); // eslint-disable-line react-hooks/exhaustive-deps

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
