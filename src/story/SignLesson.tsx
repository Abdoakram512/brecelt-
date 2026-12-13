import { useEffect, useRef, useState } from 'react';
import type { HandLandmarker, NormalizedLandmark } from '@mediapipe/tasks-vision';
import { site } from '../content/site';
import { signal } from '../core/signal';
import { Dialog } from './Panels';
import { fill } from './fill';
import { SIGNS } from './signs';
import { getStory, setStory, type SignId } from './state';
import styles from './Panels.module.css';

/**
 * A sign before leaving — the easiest first: 👋 «أهلاً» (an open hand), 👍 «تمام», then 🤟 «بحبك».
 * The camera picture never leaves the device: MediaPipe's hand model runs in the browser and only
 * reads 21 points of the hand. A sign is not judged on one frame: a bar fills while the hand
 * matches and drains slowly when it doesn't, so a shaky camera or a flicker doesn't reset it.
 */
const VERSION = '1.4.0'; // keep equal to the installed @mediapipe/tasks-vision
const WASM = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${VERSION}/wasm`;
const MODEL = 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';

const FILL_MS = 900; // matching this long fills the bar
const DRAIN_MS = 1600;

type Phase = 'loading' | 'running' | 'done' | 'denied' | 'noCamera' | 'failed';
/** Per finger (thumb, index, middle, ring, pinky): 'out', 'in', 'up' (thumb only) or 'any'. */
type Want = 'out' | 'in' | 'up' | 'any';

const WANT: Record<SignId, Want[]> = {
  hello: ['any', 'out', 'out', 'out', 'out'],
  ok: ['up', 'in', 'in', 'in', 'in'],
  love: ['out', 'out', 'in', 'in', 'out'],
};

const dist = (a: NormalizedLandmark, b: NormalizedLandmark) => Math.hypot(a.x - b.x, a.y - b.y);

/** What each finger is doing, from the 21 hand points (wrist 0; tips 4, 8, 12, 16, 20). */
function readHand(l: NormalizedLandmark[]) {
  const w = l[0]!;
  const palm = dist(l[0]!, l[9]!);
  // a finger is out when its tip is clearly farther from the wrist than its middle joint
  const out = (tip: number, pip: number) => dist(w, l[tip]!) > dist(w, l[pip]!) * 1.1;
  // the thumb is out when it stands away from the index knuckle and the palm
  const thumbOut = dist(l[4]!, l[5]!) > palm * 0.45 && dist(l[4]!, l[9]!) > dist(l[3]!, l[9]!);
  // …and up when its joints climb (smaller y is higher) to well above the index knuckle
  const thumbUp = l[4]!.y < l[3]!.y && l[3]!.y < l[2]!.y && l[5]!.y - l[4]!.y > palm * 0.35;
  return { thumbOut, thumbUp, fingers: [out(8, 6), out(12, 10), out(16, 14), out(20, 18)] };
}

function check(sign: SignId, l: NormalizedLandmark[]): boolean[] {
  const h = readHand(l);
  return WANT[sign].map((want, i) => {
    if (want === 'any') return true;
    if (i === 0) return want === 'up' ? h.thumbUp : want === 'out' ? h.thumbOut : !h.thumbOut;
    const isOut = h.fingers[i - 1]!;
    return want === 'out' ? isOut : !isOut;
  });
}

async function makeLandmarker(): Promise<HandLandmarker> {
  const { FilesetResolver, HandLandmarker } = await import('@mediapipe/tasks-vision');
  const files = await FilesetResolver.forVisionTasks(WASM);
  const options = (delegate: 'GPU' | 'CPU') => ({
    baseOptions: { modelAssetPath: MODEL, delegate },
    runningMode: 'VIDEO' as const,
    numHands: 2,
  });
  try {
    return await HandLandmarker.createFromOptions(files, options('GPU'));
  } catch {
    return await HandLandmarker.createFromOptions(files, options('CPU'));
  }
}

const WANT_MARK: Record<Want, string> = { out: '☝', in: '✊', up: '👍', any: '' };

export function SignLesson({ onClose }: { onClose: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const bar = useRef<HTMLSpanElement>(null);
  const learned = useRef(getStory().learned);
  const [sign, setSign] = useState<SignId>(() => SIGNS.find((s) => !learned.current.includes(s)) ?? 'hello');
  const signRef = useRef(sign);
  const [run, setRun] = useState(0);
  const [phase, setPhase] = useState<Phase>('loading');
  const [match, setMatch] = useState<boolean[] | null>(null);
  const [close, setClose] = useState(false);
  const visitor = getStory().visitor.trim();
  const t = site.story.sign;

  useEffect(() => {
    signRef.current = sign;
    setMatch(null);
    if (bar.current) bar.current.style.transform = 'scaleX(0)';
  }, [sign]);

  useEffect(() => {
    let alive = true;
    let raf = 0;
    let stream: MediaStream | null = null;
    let landmarker: HandLandmarker | null = null;
    const stop = () => {
      cancelAnimationFrame(raf);
      stream?.getTracks().forEach((tr) => tr.stop());
      stream = null;
      landmarker?.close();
      landmarker = null;
    };
    setPhase('loading');

    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } }, audio: false });
      } catch (e) {
        const name = (e as DOMException)?.name;
        if (alive) setPhase(name === 'NotAllowedError' ? 'denied' : name === 'NotFoundError' || name === 'OverconstrainedError' ? 'noCamera' : 'failed');
        return;
      }
      if (!alive) return stop();
      const v = video.current!;
      v.srcObject = stream;
      await v.play().catch(() => undefined);
      try {
        landmarker = await makeLandmarker();
      } catch {
        if (alive) setPhase('failed');
        return stop();
      }
      if (!alive) return stop();
      const { HandLandmarker: HL } = await import('@mediapipe/tasks-vision');
      setPhase('running');

      let progress = 0;
      let last = performance.now();
      let lastKey = '';
      let wasClose = false;
      const c = canvas.current!;
      const ctx = c.getContext('2d')!;
      const tick = () => {
        if (!alive || !landmarker) return;
        const now = performance.now();
        const dt = Math.min(100, now - last);
        last = now;
        if (v.readyState >= 2 && v.videoWidth) {
          if (c.width !== v.videoWidth) {
            c.width = v.videoWidth;
            c.height = v.videoHeight;
          }
          const res = landmarker.detectForVideo(v, now);
          ctx.clearRect(0, 0, c.width, c.height);
          // the hand that matches best counts (either hand will do)
          let best: boolean[] | null = null;
          for (const l of res.landmarks) {
            ctx.strokeStyle = '#14C8A0';
            ctx.lineWidth = 5;
            for (const { start, end } of HL.HAND_CONNECTIONS) {
              ctx.beginPath();
              ctx.moveTo(l[start]!.x * c.width, l[start]!.y * c.height);
              ctx.lineTo(l[end]!.x * c.width, l[end]!.y * c.height);
              ctx.stroke();
            }
            ctx.fillStyle = '#FFFFFF';
            for (const p of l) {
              ctx.beginPath();
              ctx.arc(p.x * c.width, p.y * c.height, 5, 0, Math.PI * 2);
              ctx.fill();
            }
            const ok = check(signRef.current, l);
            if (!best || ok.filter(Boolean).length > best.filter(Boolean).length) best = ok;
          }
          const key = best ? best.join() : '';
          if (key !== lastKey) {
            lastKey = key;
            setMatch(best);
          }
          const all = !!best && best.every(Boolean);
          progress = Math.min(1, Math.max(0, progress + (all ? dt / FILL_MS : -dt / DRAIN_MS)));
          if (bar.current) bar.current.style.transform = `scaleX(${progress.toFixed(3)})`;
          const isClose = progress > 0.15;
          if (isClose !== wasClose) {
            wasClose = isClose;
            setClose(isClose);
          }
          if (progress >= 1) {
            v.pause(); // keep the winning frame on screen once the camera is off
            stop();
            setPhase('done');
            const s = signRef.current;
            const list = getStory().learned.includes(s) ? getStory().learned : [...getStory().learned, s];
            learned.current = list;
            setStory({ learned: list });
            signal('parent'); // the bracelet's own "well done": light + vibration (+ the linked phone)
            return;
          }
        }
        raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    })();

    return () => {
      alive = false;
      stop();
    };
  }, [run]);

  const pick = (s: SignId) => {
    setSign(s);
    if (phase === 'done') setRun((n) => n + 1);
  };

  const info = t.signs[sign];
  const message =
    phase === 'loading' ? t.loading.text : phase === 'denied' ? t.denied.text : phase === 'noCamera' ? t.noCamera.text : phase === 'failed' ? t.failed.text : '';
  const doneLine = fill(t.done, visitor, t.doneAnon).replace('{sign}', info.name.text);

  return (
    <Dialog title={t.title.text} onClose={onClose}>
      <div className={styles.picker} role="radiogroup" aria-label={t.title.text}>
        {SIGNS.map((s) => (
          <button key={s} type="button" role="radio" aria-checked={s === sign} className={styles.pick} data-learned={learned.current.includes(s)} onClick={() => pick(s)}>
            <span className={styles.pickEmoji} aria-hidden="true">
              {t.signs[s].emoji}
            </span>
            <span>
              <strong>{t.signs[s].name.text}</strong>
              <small>{learned.current.includes(s) ? '✓' : t.signs[s].level.text}</small>
            </span>
          </button>
        ))}
      </div>
      <div className={styles.sign}>
        <div className={styles.camera} data-done={phase === 'done'}>
          <video ref={video} muted playsInline aria-hidden="true" />
          <canvas ref={canvas} aria-hidden="true" />
          {message && <p className={styles.cameraMsg}>{message}</p>}
          <span className={styles.progress} aria-hidden="true">
            <span ref={bar} />
          </span>
        </div>
        <div className={styles.target}>
          <span className={styles.emoji} role="img" aria-label={info.name.text}>
            {info.emoji}
          </span>
          <ul className={styles.fingers}>
            {t.fingers.map((f, i) => (
              <li key={i} className={styles.finger} data-ok={WANT[sign][i] === 'any' || (match ? match[i] : false)}>
                <span>{f.text}</span>
                <span>{WANT[sign][i] === 'any' ? t.any.text : WANT_MARK[WANT[sign][i]!]}</span>
              </li>
            ))}
          </ul>
        </div>
        {phase === 'done' ? (
          <div className={styles.done} role="status">
            <strong>{doneLine}</strong>
            <p>{fill(t.doneNote, visitor)}</p>
            {SIGNS.some((s) => !learned.current.includes(s)) && <p className={styles.doneNext}>{t.next.text}</p>}
          </div>
        ) : (
          <p className={styles.signHow}>
            {phase === 'running' ? (close ? t.hold.text : match ? info.how.text : t.show.text) : info.how.text}
            <br />
            <small className={styles.note}>{t.privacy.text}</small>
          </p>
        )}
      </div>
    </Dialog>
  );
}
