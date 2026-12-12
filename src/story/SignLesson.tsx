import { useEffect, useRef, useState } from 'react';
import type { HandLandmarker, NormalizedLandmark } from '@mediapipe/tasks-vision';
import { site } from '../content/site';
import { signal } from '../core/signal';
import { Dialog } from './Panels';
import { fill } from './fill';
import { getStory, setStory } from './state';
import styles from './Panels.module.css';

/**
 * One sign before leaving: «I love you» (🤟). The camera picture never leaves the device:
 * MediaPipe's hand model runs in the browser and only reads 21 points of the hand.
 */
const VERSION = '1.4.0'; // keep equal to the installed @mediapipe/tasks-vision
const WASM = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${VERSION}/wasm`;
const MODEL = 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';

/** thumb, index, middle, ring, pinky — extended (true) or folded (false) for 🤟 */
const TARGET = [true, true, false, false, true] as const;
const HOLD_MS = 700;

type Phase = 'loading' | 'running' | 'done' | 'denied' | 'noCamera' | 'failed';

const dist = (a: NormalizedLandmark, b: NormalizedLandmark) => Math.hypot(a.x - b.x, a.y - b.y);

/** Which fingers are extended, from the 21 hand points (wrist = 0, fingertips = 4, 8, 12, 16, 20). */
function fingerStates(l: NormalizedLandmark[]): boolean[] {
  const w = l[0]!;
  const palm = dist(l[0]!, l[9]!);
  // a finger is out when its tip is clearly farther from the wrist than its middle joint
  const out = (tip: number, pip: number) => dist(w, l[tip]!) > dist(w, l[pip]!) * 1.12;
  // the thumb is out when its tip stands away from the index finger's base and the palm
  const thumb = dist(l[4]!, l[5]!) > palm * 0.55 && dist(l[4]!, l[9]!) > dist(l[3]!, l[9]!) * 1.04;
  return [thumb, out(8, 6), out(12, 10), out(16, 14), out(20, 18)];
}

async function makeLandmarker(): Promise<HandLandmarker> {
  const { FilesetResolver, HandLandmarker } = await import('@mediapipe/tasks-vision');
  const files = await FilesetResolver.forVisionTasks(WASM);
  const options = (delegate: 'GPU' | 'CPU') => ({
    baseOptions: { modelAssetPath: MODEL, delegate },
    runningMode: 'VIDEO' as const,
    numHands: 1,
  });
  try {
    return await HandLandmarker.createFromOptions(files, options('GPU'));
  } catch {
    return await HandLandmarker.createFromOptions(files, options('CPU'));
  }
}

export function SignLesson({ onClose }: { onClose: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [phase, setPhase] = useState<Phase>('loading');
  const [match, setMatch] = useState<boolean[] | null>(null);
  const [holding, setHolding] = useState(false);
  const visitor = getStory().visitor.trim();
  const t = site.story.sign;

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

      let okSince = 0;
      let lastKey = '';
      const c = canvas.current!;
      const ctx = c.getContext('2d')!;
      const tick = () => {
        if (!alive || !landmarker) return;
        if (v.readyState >= 2 && v.videoWidth) {
          if (c.width !== v.videoWidth) {
            c.width = v.videoWidth;
            c.height = v.videoHeight;
          }
          const res = landmarker.detectForVideo(v, performance.now());
          const l = res.landmarks[0];
          ctx.clearRect(0, 0, c.width, c.height);
          if (l) {
            // the hand's skeleton, so the visitor sees what the camera reads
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
            const ok = fingerStates(l).map((s, i) => s === TARGET[i]);
            const key = ok.join();
            if (key !== lastKey) {
              lastKey = key;
              setMatch(ok);
            }
            const now = performance.now();
            if (ok.every(Boolean)) {
              okSince ||= now;
              setHolding(true);
              if (now - okSince > HOLD_MS) {
                v.pause(); // keep the winning frame on screen once the camera is off
                stop();
                setPhase('done');
                setStory({ learned: true });
                signal('parent'); // the bracelet's own "well done": light + vibration (+ the linked phone)
                return;
              }
            } else {
              okSince = 0;
              setHolding(false);
            }
          } else if (lastKey) {
            lastKey = '';
            setMatch(null);
            setHolding(false);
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
  }, []);

  const message =
    phase === 'loading' ? t.loading.text : phase === 'denied' ? t.denied.text : phase === 'noCamera' ? t.noCamera.text : phase === 'failed' ? t.failed.text : '';

  return (
    <Dialog title={t.title.text} onClose={onClose}>
      <div className={styles.sign}>
        <div className={styles.camera} data-done={phase === 'done'}>
          <video ref={video} muted playsInline aria-hidden="true" />
          <canvas ref={canvas} aria-hidden="true" />
          {message && <p className={styles.cameraMsg}>{message}</p>}
        </div>
        <div className={styles.target}>
          <span className={styles.emoji} role="img" aria-label={t.title.text}>
            🤟
          </span>
          <ul className={styles.fingers}>
            {t.fingers.map((f, i) => (
              <li key={i} className={styles.finger} data-ok={match ? match[i] : false}>
                <span>{f.text}</span>
                <span>{TARGET[i] ? '☝' : '✊'}</span>
              </li>
            ))}
          </ul>
        </div>
        {phase === 'done' ? (
          <div className={styles.done} role="status">
            <strong>{fill(t.done, visitor, t.doneAnon)}</strong>
            <p>{fill(t.doneNote, visitor)}</p>
          </div>
        ) : (
          <p className={styles.signHow}>
            {holding ? t.hold.text : t.how.text}
            <br />
            <small className={styles.note}>{t.privacy.text}</small>
          </p>
        )}
      </div>
    </Dialog>
  );
}
