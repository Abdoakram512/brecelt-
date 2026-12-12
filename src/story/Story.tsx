import { Suspense, lazy, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { ErrorBoundary } from '../components/ErrorBoundary';
import { Icon } from '../components/Icon';
import { T } from '../components/Text';
import { site } from '../content/site';
import { team } from '../content/team';
import type { Txt } from '../content/types';
import { onSoundChange, isSoundOn, playSound, setMuffle, setSoundOn } from '../core/sound';
import { chapterKeys, scrollToChapter, startScroll, trackChapters } from '../core/scroll';
import Haptics from '../sections/Haptics';
import { CHAPTER_VH, CHAPTERS, HASH_TO_CHAPTER, local, range, story, type ChapterId } from './chapters';
import { MiniBoard } from './MiniBoard';
import { getStory, partLabels, setStory, useStory } from './state';
import styles from './Story.module.css';

const World = lazy(() => import('../world/World'));

const isTodo = (t: Txt) => t.text.startsWith('[[TODO');

/** A line of the story, shown while its chapter's progress is inside [from, to]. */
function Beat({ ch, from, to, className, children }: { ch: ChapterId; from: number; to: number; className?: string; children: ReactNode }) {
  return (
    <div className={`${styles.beat} ${className ?? ''}`} data-beat={ch} data-from={from} data-to={to}>
      {children}
    </div>
  );
}

/** One loop moves every beat (no React re-render while scrolling). */
function useBeats() {
  useEffect(() => {
    let raf = 0;
    let s = story.p;
    let prevLc = local(s, 'call');
    let prevLl = local(s, 'light');
    const beats = Array.from(document.querySelectorAll<HTMLElement>('[data-beat]')).map((el) => ({
      el,
      ch: el.dataset.beat as ChapterId,
      from: Number(el.dataset.from),
      to: Number(el.dataset.to),
    }));
    const frame = () => {
      s += (story.p - s) * 0.2;
      for (const b of beats) {
        const l = local(s, b.ch);
        const f = Math.min(0.06, (b.to - b.from) / 4);
        const a = range(l, b.from, b.from + f);
        const z = 1 - range(l, b.to - f, b.to);
        const o = Math.min(a, z);
        b.el.style.opacity = o.toFixed(3);
        b.el.style.setProperty('--shift', `${((1 - a) * 28 - (1 - z) * 28).toFixed(1)}px`);
        b.el.dataset.on = o > 0.5 ? 'true' : 'false';
      }
      // hearing loss, made audible: the «call» chapter muffles every sound; the bracelet clears it
      // the mother's voice (A10): muffled twice in «call», then clear in «light» once he wears the bracelet
      const lc = local(s, 'call');
      const ll = local(s, 'light');
      const muffle = 0.8 * range(lc, 0.1, 0.35) * (1 - range(ll, 0.0, 0.12));
      setMuffle(muffle);
      const crossed = (from: number, to: number, at: number) => from < at && to >= at && to - from < 0.25;
      if (crossed(prevLc, lc, 0.4) || crossed(prevLc, lc, 0.72) || crossed(prevLl, ll, 0.32)) playSound('A10');
      prevLc = lc;
      prevLl = ll;
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, []);
}

function Sticker({ children, tone, tilt = -2, big = false }: { children: ReactNode; tone: string; tilt?: number; big?: boolean }) {
  return (
    <div className={`${styles.sticker} ${big ? styles.big : ''}`} style={{ '--tone': tone, '--tilt': `${tilt}deg` } as CSSProperties}>
      {children}
    </div>
  );
}

function SoundHint() {
  const [on, setOn] = useState(isSoundOn);
  useEffect(() => onSoundChange(setOn), []);
  if (on) return null;
  return (
    <button type="button" className={styles.soundHint} onClick={() => setSoundOn(true)}>
      <T t={site.story.silence.soundHint} />
    </button>
  );
}

function Statistic() {
  const raw = site.problem.statistic.value.text;
  const num = raw.match(/\(([^)]+)\)/)?.[1] ?? '';
  const sentence = raw.replace(/\s*\([^)]*\)/, '');
  return (
    <figure className={styles.stat} data-placeholder={import.meta.env.DEV && site.problem.statistic.value.placeholder ? 'true' : undefined}>
      <span className={styles.statNum}>{num}</span>
      <figcaption>
        <p className={styles.statLine}>{sentence}</p>
        <a className={styles.source} href={site.problem.statistic.sourceUrl.text} target="_blank" rel="noreferrer">
          <T t={site.problem.statistic.sourceName} />
        </a>
      </figcaption>
    </figure>
  );
}

const NEEDS = site.journey.needs.filter((n) => !isTodo(n.label));

function NeedPicker() {
  const need = useStory((s) => s.need);
  return (
    <div className={styles.choices} role="group">
      {NEEDS.map((n, i) => (
        <button key={i} type="button" className={styles.choice} aria-pressed={need === i} onClick={() => setStory({ need: i })}>
          <Icon name={n.icon} size={26} strokeWidth={2.2} />
          <T t={n.label} />
        </button>
      ))}
    </div>
  );
}

function ReplyPicker() {
  const reply = useStory((s) => s.reply);
  return (
    <div className={styles.choices} role="group">
      {site.journey.replies.map((r, i) => (
        <button key={i} type="button" className={`${styles.choice} ${styles.reply}`} aria-pressed={reply === i} aria-label={r.label.text} onClick={() => setStory({ reply: i })}>
          <Icon name={r.icon} size={30} strokeWidth={2.4} />
        </button>
      ))}
    </div>
  );
}

function PhoneCard() {
  const need = useStory((s) => NEEDS[s.need] ?? NEEDS[0]);
  if (!need) return null;
  return (
    <div className={styles.phone}>
      <div className={styles.notice}>
        <span className={styles.noticeIcon}>
          <Icon name={need.icon} size={24} strokeWidth={2.2} />
        </span>
        <span>
          <T t={site.journey.childName} as="strong" />
          <T t={need.label} as="span" className={styles.noticeText} />
        </span>
      </div>
      <ul className={styles.features}>
        <li>
          <Icon name="home" size={18} strokeWidth={2.2} />
          <T t={site.journey.features.dashboard} />
        </li>
        <li>
          <Icon name="pin" size={18} strokeWidth={2.2} />
          <T t={site.journey.features.location} />
        </li>
      </ul>
    </div>
  );
}

function SentChip() {
  const need = useStory((s) => NEEDS[s.need] ?? NEEDS[0]);
  if (!need) return null;
  return (
    <span className={styles.chip}>
      <Icon name={need.icon} size={20} strokeWidth={2.2} />
      <T t={need.label} />
    </span>
  );
}

function ReplyChip() {
  const r = useStory((s) => site.journey.replies[s.reply] ?? site.journey.replies[0]);
  return (
    <span className={`${styles.chip} ${styles.chipSun}`} aria-label={r.label.text}>
      <Icon name={r.icon} size={22} strokeWidth={2.4} />
    </span>
  );
}

function PartLabels() {
  return (
    <div className={styles.labels} aria-hidden="true">
      {site.inside.parts.map((p, i) => (
        <span
          key={p.mesh}
          ref={(el) => {
            partLabels[i] = el;
          }}
          className={styles.partLabel}
        >
          <T t={p.name} />
        </span>
      ))}
    </div>
  );
}

function Names() {
  const pick = useStory((s) => s.name);
  return (
    <div className={styles.team}>
      <ul className={styles.names}>
        {team.students.map((n, i) => (
          <li key={i}>
            <button type="button" className={styles.name} aria-pressed={pick === i} onClick={() => setStory({ name: pick === i ? -1 : i })}>
              <T t={n} />
            </button>
          </li>
        ))}
      </ul>
      <p className={styles.supervisor}>
        <T t={team.supervisor.role} />
        <T t={team.supervisor.name} as="strong" />
      </p>
    </div>
  );
}

function Closing() {
  return (
    <div className={styles.closing}>
      <T t={site.support.note} as="p" className={styles.note} />
      <a className="btn" href={`mailto:${site.contact.email.text}`} data-placeholder={import.meta.env.DEV && site.contact.email.placeholder ? 'true' : undefined}>
        <Icon name="contact" size={20} strokeWidth={2.2} />
        {site.contact.email.text}
      </a>
    </div>
  );
}

const TONE = { coral: '#FF9E95', mint: 'var(--mint)', sky: '#A9BCFF', sun: 'var(--sun)', paper: 'var(--paper)' };

/**
 * The whole site as one scroll story (PLAN.md v2). Nine tall sections drive one fixed 3D world;
 * each section's words appear as stickers while its part of the story plays.
 */
export function Story() {
  const [worldReady, setWorldReady] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  useBeats();

  useEffect(() => {
    const stopScroll = startScroll();
    const stopTrack = trackChapters((id) => setStory({ chapter: id }));
    const stopKeys = chapterKeys();
    const target = HASH_TO_CHAPTER[decodeURIComponent(window.location.hash.slice(1))];
    if (target) requestAnimationFrame(() => scrollToChapter(target, 0.05, true));
    return () => {
      stopScroll();
      stopTrack();
      stopKeys();
    };
  }, []);

  const callAgain = () => {
    setStory({ calls: getStory().calls + 1 });
    playSound('A10');
  };

  return (
    <div ref={root} className={styles.root} data-world={worldReady ? 'ready' : 'loading'}>
      <div className={styles.world} aria-hidden="true">
        <ErrorBoundary fallback={null}>
          <Suspense fallback={null}>
            <World onReady={() => setWorldReady(true)} />
          </Suspense>
        </ErrorBoundary>
      </div>
      <PartLabels />

      <main className={styles.chapters}>
        {CHAPTERS.map((id) => (
          <section key={id} data-chapter={id} className={styles.chapter} style={{ height: `${CHAPTER_VH[id]}vh` }} aria-labelledby={`ch-${id}`}>
            <div className={styles.stage}>{CONTENT[id]({ callAgain })}</div>
          </section>
        ))}
      </main>

      <MiniBoard />
    </div>
  );
}

type Ctx = { callAgain: () => void };

const CONTENT: Record<ChapterId, (c: Ctx) => ReactNode> = {
  silence: () => (
    <>
      <Beat ch="silence" from={-1} to={0.7} className={styles.hero}>
        <h1 id="ch-silence" className={styles.title}>
          <T t={site.project.name} />
        </h1>
        <T t={site.project.slogan} as="p" className={styles.slogan} />
      </Beat>
      <Beat ch="silence" from={-1} to={0.45} className={styles.foot}>
        <span className={styles.cue}>
          <T t={site.story.silence.hint} />
          <span className={styles.wheel} aria-hidden="true" />
        </span>
        <SoundHint />
      </Beat>
    </>
  ),
  call: () => (
    <>
      <Beat ch="call" from={0.08} to={0.5} className={styles.side}>
        <h2 id="ch-call">
          <Sticker tone={TONE.paper} big>
            <T t={site.story.call.first} />
          </Sticker>
        </h2>
      </Beat>
      <Beat ch="call" from={0.45} to={0.97} className={styles.side}>
        <Sticker tone={TONE.coral} tilt={1.5} big>
          <T t={site.story.call.second} />
        </Sticker>
      </Beat>
      <Beat ch="call" from={0.55} to={0.97} className={styles.foot}>
        <span className={styles.ear}>
          <T t={site.story.call.muffled} />
        </span>
      </Beat>
    </>
  ),
  number: () => (
    <Beat ch="number" from={0.12} to={0.92} className={styles.center}>
      <h2 id="ch-number" className="visually-hidden">
        <T t={site.board.tiles.why} />
      </h2>
      <Statistic />
    </Beat>
  ),
  build: () => (
    <Beat ch="build" from={0.1} to={0.95} className={styles.side}>
      <h2 id="ch-build">
        <Sticker tone={TONE.sun} big>
          <T t={site.story.build.line} />
        </Sticker>
      </h2>
      <ul className={styles.parts} data-placeholder={import.meta.env.DEV && site.story.build.parts.placeholder ? 'true' : undefined}>
        {site.story.build.parts.text.split('، ').map((p) => (
          <li key={p}>{p}</li>
        ))}
      </ul>
    </Beat>
  ),
  light: ({ callAgain }) => (
    <>
      <Beat ch="light" from={0.24} to={0.6} className={styles.side}>
        <h2 id="ch-light">
          <Sticker tone={TONE.mint} big>
            <T t={site.story.light.line} />
          </Sticker>
        </h2>
      </Beat>
      <Beat ch="light" from={0.6} to={0.98} className={styles.side}>
        <button type="button" className={styles.again} onClick={callAgain}>
          <Icon name="again" size={24} strokeWidth={2.4} />
          <T t={site.story.light.replay} />
        </button>
        <T t={site.story.light.phone} as="p" className={styles.small} />
      </Beat>
    </>
  ),
  haptics: () => (
    <Beat ch="haptics" from={0.06} to={0.96} className={styles.hapticsBeat}>
      <h2 id="ch-haptics">
        <Sticker tone={TONE.paper}>
          <T t={site.story.haptics.title} />
        </Sticker>
      </h2>
      <T t={site.story.haptics.hint} as="p" className={styles.small} />
      <div className={styles.haptics}>
        <Haptics />
      </div>
    </Beat>
  ),
  journey: () => (
    <>
      <Beat ch="journey" from={0.0} to={0.18} className={styles.side}>
        <h2 id="ch-journey">
          <Sticker tone={TONE.mint}>
            <T t={site.story.journey.pick} />
          </Sticker>
        </h2>
        <NeedPicker />
      </Beat>
      <Beat ch="journey" from={0.19} to={0.48} className={styles.side}>
        <Sticker tone={TONE.paper} tilt={1.5}>
          <T t={site.story.journey.sent} />
        </Sticker>
        <SentChip />
      </Beat>
      <Beat ch="journey" from={0.5} to={0.74} className={styles.side}>
        <Sticker tone={TONE.sun}>
          <T t={site.story.journey.arrived} />
        </Sticker>
        <PhoneCard />
      </Beat>
      <Beat ch="journey" from={0.62} to={0.76} className={styles.foot}>
        <T t={site.story.journey.reply} as="p" className={styles.small} />
        <ReplyPicker />
      </Beat>
      <Beat ch="journey" from={0.77} to={0.93} className={styles.side}>
        <ReplyChip />
      </Beat>
      <Beat ch="journey" from={0.93} to={1.06} className={styles.side}>
        <Sticker tone={TONE.mint} tilt={1.5}>
          <T t={site.story.journey.back} />
        </Sticker>
      </Beat>
    </>
  ),
  inside: () => (
    <Beat ch="inside" from={0.0} to={0.35} className={styles.side}>
      <h2 id="ch-inside">
        <Sticker tone={TONE.sky} big>
          <T t={site.story.inside.title} />
        </Sticker>
      </h2>
      <T t={site.story.inside.hint} as="p" className={styles.small} />
    </Beat>
  ),
  team: () => (
    <>
      <Beat ch="team" from={0.08} to={0.72} className={styles.side}>
        <h2 id="ch-team">
          <Sticker tone={TONE.paper} big>
            <T t={site.story.team.title} />
          </Sticker>
        </h2>
        <T t={site.story.team.hint} as="p" className={styles.small} />
        <Names />
      </Beat>
      <Beat ch="team" from={0.7} to={1.2} className={styles.foot}>
        <Closing />
      </Beat>
    </>
  ),
};
