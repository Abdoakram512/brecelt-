import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { DISPLAY_FONT, DISPLAY_WEIGHT, LED_FONT, PALETTE } from '../core/palette';
import { ICONS } from '../components/icons';
import { BOARD, SCREEN_BG, TILE_RADIUS, type SectionId } from '../sections/boardLayout';

const W = 1000;
const H = 1200;

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawIcon(ctx: CanvasRenderingContext2D, name: keyof typeof ICONS, cx: number, cy: number, size: number, color: string) {
  ctx.save();
  ctx.translate(cx - size / 2, cy - size / 2);
  ctx.scale(size / 24, size / 24);
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.2;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ICONS[name].forEach((d) => ctx.stroke(new Path2D(d)));
  ctx.restore();
}

export type BoardDrawState = {
  /** How many board items are lit (0 = asleep/blank, 5 = all). */
  lit: number;
  pressed?: SectionId | null;
  /** Shown instead of the board: the bracelet greeting its owner by name. */
  greeting?: { hello: string; name: string } | null;
};

/** The wake-up screen: a small LED «hello», the owner's name big, three signature dots. */
function drawGreeting(ctx: CanvasRenderingContext2D, g: { hello: string; name: string }) {
  ctx.fillStyle = PALETTE.sun;
  ctx.font = `700 ${Math.round(W * 0.1)}px ${LED_FONT}, monospace`;
  ctx.fillText(g.hello, W / 2, H * 0.3);
  let size = Math.round(W * 0.2);
  ctx.font = `${DISPLAY_WEIGHT} ${size}px ${DISPLAY_FONT}, sans-serif`;
  while (ctx.measureText(g.name).width > W * 0.84 && size > 60) {
    size -= 8;
    ctx.font = `${DISPLAY_WEIGHT} ${size}px ${DISPLAY_FONT}, sans-serif`;
  }
  ctx.fillStyle = PALETTE.paper;
  ctx.fillText(g.name, W / 2, H * 0.52);
  [PALETTE.mint, PALETTE.sun, PALETTE.coral].forEach((c, i) => {
    ctx.beginPath();
    ctx.arc(W / 2 + (i - 1) * W * 0.09, H * 0.74, W * 0.028, 0, Math.PI * 2);
    ctx.fillStyle = c;
    ctx.fill();
  });
}

/** Draws the needs-board exactly like the DOM board (same boxes, same symbols). */
export function drawBoard(canvas: HTMLCanvasElement, state: BoardDrawState) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = SCREEN_BG;
  ctx.fillRect(0, 0, W, H);
  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (state.greeting) {
    drawGreeting(ctx, state.greeting);
    return;
  }

  BOARD.forEach((item, i) => {
    if (i >= state.lit) return;
    const [l, t, w, h] = item.box;
    const x = l * W;
    const y = t * H;
    const bw = w * W;
    const bh = h * H;
    const isBar = item.id === 'support';
    roundRect(ctx, x, y, bw, bh, TILE_RADIUS * W);
    ctx.fillStyle = item.tone;
    ctx.fill();
    if (state.pressed === item.id) {
      ctx.lineWidth = 12;
      ctx.strokeStyle = PALETTE.paper;
      ctx.stroke();
    }
    ctx.fillStyle = PALETTE.ink;
    ctx.font = `${DISPLAY_WEIGHT} ${Math.round(W * 0.088)}px ${DISPLAY_FONT}, "IBM Plex Sans Arabic", sans-serif`;
    if (isBar) {
      drawIcon(ctx, item.icon, x + bw - bh * 0.55, y + bh / 2, bh * 0.46, PALETTE.ink);
      ctx.fillText(item.label.text, x + bw / 2 - bh * 0.2, y + bh / 2 + 6);
    } else {
      drawIcon(ctx, item.icon, x + bw / 2, y + bh * 0.36, bh * 0.36, PALETTE.ink);
      ctx.fillText(item.label.text, x + bw / 2, y + bh * 0.76);
    }
  });
}

/** CanvasTexture of the board, redrawn when the state changes (and once fonts are ready). */
export function useScreenTexture(state: BoardDrawState): THREE.CanvasTexture {
  const { canvas, texture } = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return { canvas: c, texture: t };
  }, []);

  useEffect(() => {
    let alive = true;
    const paint = () => {
      if (!alive) return;
      drawBoard(canvas, state);
      texture.needsUpdate = true;
    };
    paint();
    Promise.all([document.fonts?.load(`${DISPLAY_WEIGHT} 64px ${DISPLAY_FONT}`), document.fonts?.load(`700 64px ${LED_FONT}`)]).then(paint, () => undefined);
    return () => {
      alive = false;
    };
  }, [canvas, texture, state.lit, state.pressed, state.greeting?.hello, state.greeting?.name]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => () => texture.dispose(), [texture]);
  return texture;
}
