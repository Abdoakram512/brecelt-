import { useEffect, useRef, useState } from 'react';
import { Icon } from '../components/Icon';
import { T } from '../components/Text';
import { site } from '../content/site';
import { mic, muteMic, onMicState, onShout, startMic, stopMic, type MicState } from '../core/mic';
import { onSignal } from '../core/signal';
import type { ChapterId } from './chapters';
import { fill } from './fill';
import { getStory, setStory } from './state';
import styles from './Story.module.css';

/**
 * Every signal is felt, not only seen on the bracelet: the screen's edges glow in the
 * signal's colour and the world trembles to the same rhythm as the vibration
 * (which itself fires on Android). Soft edges, no full-screen flash.
 */
export function SignalFlash() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    let raf = 0;
    const off = onSignal((e) => {
      const el = ref.current;
      if (!el) return;
      cancelAnimationFrame(raf);
      const world = document.querySelector<HTMLElement>(`.${styles.world}`);
      el.style.setProperty('--flash', e.color.css);
      let v = 0;
      const tick = () => {
        const t = performance.now() - e.at;
        const on = e.beats.some(([s, d]) => t >= s && t < s + d);
        v += ((on ? 1 : 0) - v) * (on ? 0.5 : 0.16);
        el.style.opacity = (v * (reduce ? 0.4 : 0.95)).toFixed(3);
        if (world && !reduce) {
          const a = v * 6;
          world.style.translate = `${(Math.sin(t / 17) * a).toFixed(1)}px ${(Math.cos(t / 23) * a * 0.6).toFixed(1)}px`;
        }
        if (t < e.totalMs + 600) {
          raf = requestAnimationFrame(tick);
        } else {
          el.style.opacity = '0';
          if (world) world.style.translate = '';
        }
      };
      raf = requestAnimationFrame(tick);
    });
    return () => {
      off();
      cancelAnimationFrame(raf);
    };
  }, []);
  return <div ref={ref} className={styles.flash} aria-hidden="true" />;
}

/**
 * «Call him with your own voice». The visitor's call sends one more wave across the kitchen:
 * in «call» it dies halfway (he can't hear), in «light» it reaches the bracelet, which lights
 * and vibrates, and he turns. Without a microphone the mother's recording calls instead.
 */
export function VoiceCall({ mode, fallback }: { mode: Extract<ChapterId, 'call' | 'light'>; fallback: () => void }) {
  const [state, setState] = useState<MicState>(mic.state);
  const [result, setResult] = useState(false);
  const meter = useRef<HTMLButtonElement>(null);
  const copy = mode === 'call' ? site.story.call : site.story.light;
  useEffect(() => onMicState(setState), []);

  useEffect(() => {
    if (state !== 'on') return;
    let timer = 0;
    let lastShout = 0;
    const show = (delay: number) => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        setResult(true);
        timer = window.setTimeout(() => setResult(false), 4200);
      }, delay);
    };
    const offShout = onShout(() => {
      if (getStory().chapter !== mode) return; // only the chapter on screen answers
      lastShout = performance.now();
      setStory({ calls: getStory().calls + 1 });
      // in «call» the wave fades out halfway after ~1.2 s; in «light» the bracelet's signal shows it
      if (mode === 'call') show(1200);
    });
    // the site's own sounds (the bracelet's chime) must never count as the visitor's call
    const offSignal = onSignal((e) => {
      muteMic(e.totalMs + 700);
      // only the visitor's own call earns «وصل!», not the mother's
      if (mode === 'light' && getStory().chapter === 'light' && performance.now() - lastShout < 4500) show(0);
    });
    let raf = 0;
    const tick = () => {
      meter.current?.style.setProperty('--level', mic.level.toFixed(3));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      offShout();
      offSignal();
      cancelAnimationFrame(raf);
      window.clearTimeout(timer);
      setResult(false);
    };
  }, [state, mode]);

  if (state === 'denied' || state === 'unsupported') {
    return (
      <div className={styles.voice}>
        <button type="button" className={styles.again} onClick={fallback}>
          <Icon name={mode === 'call' ? 'call' : 'again'} size={24} strokeWidth={2.4} />
          <span>{fill(mode === 'call' ? site.story.call.try : site.story.light.replay, '')}</span>
        </button>
        {state === 'denied' && <T t={site.story.call.denied} as="p" className={styles.voiceNote} />}
      </div>
    );
  }

  const listening = state === 'on';
  const line = listening ? (result ? (mode === 'call' ? site.story.call.missed : site.story.light.heard) : site.story.call.say) : copy.voice;
  return (
    <div className={styles.voice}>
      <div className={styles.voiceRow}>
        <button
          ref={meter}
          type="button"
          className={`${styles.again} ${styles.mic}`}
          data-listening={listening}
          data-result={result}
          aria-pressed={listening}
          disabled={state === 'asking'}
          onClick={() => (listening ? stopMic() : void startMic())}
        >
          <span className={styles.micIcon}>
            <Icon name="mic" size={24} strokeWidth={2.4} />
          </span>
          <span aria-live="polite">{fill(line, '')}</span>
        </button>
        {!listening && (
          <button type="button" className={styles.voiceAlt} onClick={fallback}>
            <T t={site.story.call.noMic} />
          </button>
        )}
      </div>
      <T t={site.story.call.privacy} as="p" className={styles.voiceNote} />
    </div>
  );
}
