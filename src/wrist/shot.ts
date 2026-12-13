import { DISPLAY_FONT, LED_FONT, PALETTE } from '../core/palette';

/**
 * The souvenir photo, drawn on the phone (nothing is uploaded): the visitor's selfie in a frame,
 * a bracelet sticker with their name on its screen, who they were there with, and the date.
 * Without a camera it is the same frame around a bright card.
 */
export const SHOT_W = 1080;
export const SHOT_H = 1350;
const BODY = '"Playpen Sans Arabic"';

export type SouvenirText = { title: string; withLine: string; hello: string; name: string; date: string; site: string };

function fit(ctx: CanvasRenderingContext2D, text: string, weight: number, family: string, start: number, maxW: number): number {
  let size = start;
  ctx.font = `${weight} ${size}px ${family}, sans-serif`;
  while (ctx.measureText(text).width > maxW && size > 18) {
    size -= 3;
    ctx.font = `${weight} ${size}px ${family}, sans-serif`;
  }
  return size;
}

function clip(ctx: CanvasRenderingContext2D, text: string, maxW: number): string {
  if (ctx.measureText(text).width <= maxW) return text;
  let t = text;
  while (t.length > 4 && ctx.measureText(t + '…').width > maxW) t = t.slice(0, -1);
  return t + '…';
}

/** `photo` is the live camera (drawn mirrored, like the preview the visitor saw), or null. */
export async function drawSouvenir(photo: HTMLVideoElement | null, t: SouvenirText): Promise<Blob | null> {
  await Promise.all([`800 60px ${DISPLAY_FONT}`, `700 40px ${BODY}`, `700 40px ${LED_FONT}`].map((f) => document.fonts?.load(f).catch(() => undefined)));
  const c = document.createElement('canvas');
  c.width = SHOT_W;
  c.height = SHOT_H;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // the strap's ink
  const bg = ctx.createLinearGradient(0, 0, SHOT_W, 0);
  bg.addColorStop(0, '#2b36b8');
  bg.addColorStop(0.5, PALETTE.ink);
  bg.addColorStop(1, '#141c78');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, SHOT_W, SHOT_H);

  // the photo window
  const px = 60;
  const py = 60;
  const pw = 960;
  const ph = 960;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(px, py, pw, ph, 56);
  ctx.clip();
  if (photo && photo.videoWidth) {
    const vw = photo.videoWidth;
    const vh = photo.videoHeight;
    const s = Math.max(pw / vw, ph / vh);
    const dw = vw * s;
    const dh = vh * s;
    ctx.translate(px + pw, py);
    ctx.scale(-1, 1); // a mirror, as in the preview
    ctx.drawImage(photo, (pw - dw) / 2, (ph - dh) / 2, dw, dh);
  } else {
    const g = ctx.createLinearGradient(px, py, px + pw, py + ph);
    g.addColorStop(0, PALETTE.mint);
    g.addColorStop(1, PALETTE.sun);
    ctx.fillStyle = g;
    ctx.fillRect(px, py, pw, ph);
    ctx.fillStyle = PALETTE.ink;
    fit(ctx, t.name, 800, DISPLAY_FONT, 200, 760);
    ctx.fillText(t.name, px + pw / 2, py + ph / 2 - 40);
  }
  ctx.restore();
  ctx.lineWidth = 12;
  ctx.strokeStyle = PALETTE.paper;
  ctx.beginPath();
  ctx.roundRect(px, py, pw, ph, 56);
  ctx.stroke();

  // the bracelet sticker over the photo's corner, their name on its screen
  ctx.save();
  ctx.translate(250, 880);
  ctx.rotate(-0.1);
  ctx.fillStyle = PALETTE.ink;
  ctx.fillRect(-55, -260, 110, 520); // a bit of strap above and below
  ctx.fillStyle = '#F2F3F7';
  ctx.beginPath();
  ctx.roundRect(-150, -170, 300, 340, 70);
  ctx.fill();
  ctx.lineWidth = 8;
  ctx.strokeStyle = PALETTE.ink;
  ctx.stroke();
  ctx.fillStyle = PALETTE.screen;
  ctx.beginPath();
  ctx.roundRect(-122, -142, 244, 284, 52);
  ctx.fill();
  ctx.fillStyle = PALETTE.sun;
  ctx.font = `700 42px ${LED_FONT}, sans-serif`;
  ctx.fillText(t.hello, 0, -70);
  ctx.fillStyle = PALETTE.paper;
  fit(ctx, t.name, 800, DISPLAY_FONT, 74, 200);
  ctx.fillText(t.name, 0, 10);
  [PALETTE.mint, PALETTE.sun, PALETTE.coral].forEach((col, i) => {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(-30 + i * 30, 85, 10, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.restore();

  // the words
  ctx.fillStyle = PALETTE.paper;
  fit(ctx, t.title, 800, DISPLAY_FONT, 60, 920);
  ctx.fillText(t.title, SHOT_W / 2, 1110);
  if (t.withLine) {
    ctx.fillStyle = PALETTE.mint;
    ctx.font = `700 36px ${BODY}, sans-serif`;
    ctx.fillText(clip(ctx, t.withLine, 920), SHOT_W / 2, 1185);
  }
  ctx.globalAlpha = 0.7;
  ctx.fillStyle = PALETTE.paper;
  ctx.font = `600 30px ${BODY}, sans-serif`;
  ctx.fillText(t.date, SHOT_W / 2, 1255);
  ctx.direction = 'ltr';
  ctx.fillText(t.site, SHOT_W / 2, 1305);
  ctx.globalAlpha = 1;

  return new Promise((res) => c.toBlob((b) => res(b), 'image/jpeg', 0.92));
}
