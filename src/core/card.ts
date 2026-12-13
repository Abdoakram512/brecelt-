import { DISPLAY_FONT, LED_FONT, PALETTE } from './palette';

/**
 * The visitor's bracelet card (1080×1350, the portrait size social apps show whole):
 * their name engraved on the strap and greeting them on the screen, drawn in the browser.
 */
export const CARD_W = 1080;
export const CARD_H = 1350;
const BODY_FONT = '"Playpen Sans Arabic"';

/** strap: the child's name engraved on the band · hello + screen: what the bracelet's screen shows. */
type CardText = { strap: string; hello: string; screen: string; title: string; line: string; brand: string; site: string; badge?: string };

function fit(ctx: CanvasRenderingContext2D, text: string, weight: number, family: string, start: number, maxW: number): number {
  let size = start;
  ctx.font = `${weight} ${size}px ${family}, sans-serif`;
  while (ctx.measureText(text).width > maxW && size > 16) {
    size -= 4;
    ctx.font = `${weight} ${size}px ${family}, sans-serif`;
  }
  return size;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

export async function drawCard(t: CardText): Promise<Blob | null> {
  await Promise.all(
    [`800 80px ${DISPLAY_FONT}`, `700 80px ${DISPLAY_FONT}`, `600 40px ${BODY_FONT}`, `700 40px ${LED_FONT}`].map((f) => document.fonts?.load(f).catch(() => undefined)),
  );
  const c = document.createElement('canvas');
  c.width = CARD_W;
  c.height = CARD_H;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const cx = CARD_W / 2;
  const cy = 600;

  // sun-yellow ground with a soft light behind the bracelet
  ctx.fillStyle = PALETTE.sun;
  ctx.fillRect(0, 0, CARD_W, CARD_H);
  const halo = ctx.createRadialGradient(cx, cy, 40, cx, cy, 520);
  halo.addColorStop(0, 'rgba(255,255,255,0.75)');
  halo.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, CARD_W, CARD_H);

  // brand
  ctx.fillStyle = PALETTE.ink;
  fit(ctx, t.brand, 700, DISPLAY_FONT, 46, 700);
  ctx.fillText(t.brand, cx, 96);

  // strap, running top to bottom behind the body
  const sw = 250;
  const strap = ctx.createLinearGradient(cx - sw / 2, 0, cx + sw / 2, 0);
  strap.addColorStop(0, '#2B36B8');
  strap.addColorStop(0.5, PALETTE.ink);
  strap.addColorStop(1, '#141C78');
  ctx.fillStyle = strap;
  roundRect(ctx, cx - sw / 2, 170, sw, 860, 110);
  ctx.fill();

  // the name engraved along the strap, above and below the body
  for (const [y, rot] of [
    [262, -Math.PI / 2],
    [940, -Math.PI / 2],
  ] as const) {
    ctx.save();
    ctx.translate(cx, y);
    ctx.rotate(rot);
    const size = fit(ctx, t.strap, 700, DISPLAY_FONT, 80, 150);
    ctx.font = `700 ${size}px ${DISPLAY_FONT}, sans-serif`;
    ctx.fillStyle = 'rgba(8,12,60,0.7)';
    ctx.fillText(t.strap, -2, -3);
    ctx.fillStyle = 'rgba(255,255,255,0.2)';
    ctx.fillText(t.strap, 2, 3);
    ctx.fillStyle = '#E4E7FF';
    ctx.fillText(t.strap, 0, 0);
    ctx.restore();
  }

  // body: white shell, sticker outline with a solid ink drop
  const bw = 420;
  const bh = 460;
  ctx.fillStyle = PALETTE.ink;
  roundRect(ctx, cx - bw / 2, cy - bh / 2 + 16, bw, bh, 120);
  ctx.fill();
  ctx.fillStyle = PALETTE.shell;
  roundRect(ctx, cx - bw / 2, cy - bh / 2, bw, bh, 120);
  ctx.fill();
  ctx.lineWidth = 10;
  ctx.strokeStyle = PALETTE.ink;
  ctx.stroke();
  // side button
  ctx.fillStyle = PALETTE.sun;
  roundRect(ctx, cx + bw / 2 - 4, cy - 70, 22, 110, 11);
  ctx.fill();
  ctx.stroke();

  // LED ring glowing mint around the screen
  const scw = 330;
  const sch = 370;
  ctx.save();
  ctx.shadowColor = PALETTE.mint;
  ctx.shadowBlur = 46;
  ctx.strokeStyle = PALETTE.mint;
  ctx.lineWidth = 12;
  roundRect(ctx, cx - scw / 2 - 10, cy - sch / 2 - 10, scw + 20, sch + 20, 84);
  ctx.stroke();
  ctx.restore();

  // screen greeting its owner
  ctx.fillStyle = PALETTE.screen;
  roundRect(ctx, cx - scw / 2, cy - sch / 2, scw, sch, 74);
  ctx.fill();
  ctx.fillStyle = PALETTE.sun;
  ctx.font = `700 48px ${LED_FONT}, sans-serif`;
  ctx.fillText(t.hello, cx, cy - 90);
  ctx.fillStyle = '#FFFFFF';
  fit(ctx, t.screen, 700, DISPLAY_FONT, 96, scw - 60);
  ctx.fillText(t.screen, cx, cy + 4);
  [PALETTE.mint, PALETTE.sun, PALETTE.coral].forEach((col, i) => {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(cx + (1 - i) * 34, cy + 100, 11, 0, Math.PI * 2);
    ctx.fill();
  });

  // words
  ctx.fillStyle = PALETTE.ink;
  fit(ctx, t.title, 700, DISPLAY_FONT, 104, 940);
  ctx.fillText(t.title, cx, 1132);
  fit(ctx, t.line, 600, BODY_FONT, 50, 900);
  ctx.fillText(t.line, cx, 1218);
  if (t.badge) {
    // a sticker under the words: the sign they learned
    const size = fit(ctx, t.badge, 700, BODY_FONT, 38, 700);
    const w = ctx.measureText(t.badge).width + 56;
    ctx.fillStyle = PALETTE.mint;
    roundRect(ctx, cx - w / 2, 1252, w, size + 26, (size + 26) / 2);
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = PALETTE.ink;
    ctx.stroke();
    ctx.fillStyle = PALETTE.ink;
    ctx.fillText(t.badge, cx, 1252 + (size + 26) / 2 + 2);
  }
  ctx.globalAlpha = 0.65;
  fit(ctx, t.site, 600, BODY_FONT, 30, 900);
  ctx.direction = 'ltr';
  ctx.fillText(t.site, cx, t.badge ? 1325 : 1290);
  ctx.globalAlpha = 1;

  return new Promise((resolve) => c.toBlob(resolve, 'image/png'));
}
