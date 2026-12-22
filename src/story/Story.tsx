import { Suspense, lazy, useEffect, useRef, useState, type CSSProperties, type FormEvent, type ReactNode } from 'react';
import { ErrorBoundary } from '../components/ErrorBoundary';
import { Icon } from '../components/Icon';
import { T } from '../components/Text';
import { site } from '../content/site';
import { developers, team } from '../content/team';
import type { Txt } from '../content/types';
import type { AudioCode } from '../content/assets';
import { CARD_H, CARD_W, drawCard } from '../core/card';
import { muteMic, stopMic } from '../core/mic';
import { prefersReducedMotion } from '../core/motion';
import { ensurePlaying, playSound, setAmbience, setMuffle, setSoundOn, stopSound } from '../core/sound';
import { chapterKeys, scrollToChapter, setScrollLocked, startScroll, trackChapters } from '../core/scroll';
import Haptics from '../sections/Haptics';
import {
  CHAPTER_VH,
  CHAPTERS,
  CUTS,
  cutHalf,
  HASH_TO_CHAPTER,
  local,
  range,
  smooth as smoothstep,
  story,
  TEAM_SPOT_END,
  TEAM_SPOT_START,
  teamSlotAt,
  type ChapterId,
} from './chapters';
import { SignalFlash, VoiceCall } from './Feel';
import { Autoplay, setAutoplay } from './Autoplay';
import { Together } from './Together';
import { Wipe } from './Wipe';
import { PhoneLink, openLinkPanel } from './Panels';
import { setStage } from '../core/link';
import { CHILD, fill } from './fill';
import { MiniBoard } from './MiniBoard';
import { getStory, partDots, partLabels, partLines, setStory, useStory, type SignId } from './state';
import { SIGNS } from './signs';
import styles from './Story.module.css';

const World = lazy(() => import('../world/World'));
const SignLesson = lazy(() => import('./SignLesson').then((m) => ({ default: m.SignLesson })));

/** The visitor's name ('' when they skipped it). */
function useVisitor(): string {
  return useStory((s) => s.visitor.trim());
}

/** A copy line with {child} / {name} filled in. */
function Fill({ t, anon, as: Tag = 'span', className }: { t: Txt; anon?: Txt; as?: 'span' | 'p' | 'strong'; className?: string }) {
  const visitor = useVisitor();
  return <Tag className={className}>{fill(t, visitor, anon)}</Tag>;
}

/** A line of the story, shown while its chapter's progress is inside [from, to]. */
function Beat({ ch, from, to, className, children }: { ch: ChapterId; from: number; to: number; className?: string; children: ReactNode }) {
  return (
    <div className={`${styles.beat} ${className ?? ''}`} data-beat={ch} data-from={from} data-to={to}>
      {children}
    </div>
  );
}

/**
 * Sounds tied to what happens on screen (only when scrolling forward through them): the parts
 * clicking together, the signature once it is whole, the wake, the coming apart, the reply leaving.
 */
const CUES: Array<[number, AudioCode]> = [
  // one click per part, as its name lights up (BuildParts: 0.18 + i × 0.12)
  [3.18, 'A16'],
  [3.3, 'A16'],
  [3.42, 'A16'],
  [3.54, 'A16'],
  [3.66, 'A16'],
  [3.78, 'A11'],
  [4.02, 'A1'],
  [6.74, 'A3'],
  [7.05, 'A9'],
  [8.14, 'A11'],
];

const TEAM_TOTAL = team.students.length + 1; // 10 students + 1 supervisor

/** One loop moves every beat and keeps sound locked to the 3D scene's exact position. */
function useBeats() {
  useEffect(() => {
    let raf = 0;
    let s = story.p;
    let prevW = story.smooth;
    let prevLc = local(prevW, 'call');
    let prevLl = local(prevW, 'light');
    let prevTeamSlot = -1;
    let voiceWindow = false;
    let lastLine = 0;
    let lastT = performance.now();
    const reduce = prefersReducedMotion();
    const cutHalves = CUTS.map((c) => cutHalf(c.at));
    const beats = Array.from(document.querySelectorAll<HTMLElement>('[data-beat]')).map((el) => ({
      el,
      ch: el.dataset.beat as ChapterId,
      from: Number(el.dataset.from),
      to: Number(el.dataset.to),
    }));
    const frame = () => {
      const now = performance.now();
      const dt = Math.min(0.1, Math.max(0.001, (now - lastT) / 1000));
      lastT = now;
      if (reduce) {
        s = story.p;
        story.smooth = story.p;
      } else {
        const k = 1 - Math.exp(-14 * dt);
        s += (story.p - s) * k;
        if (Math.abs(story.p - s) < 1e-4) s = story.p;
      }
      // w tracks the 3D world's exact smooth camera position so audio never leads or lags the visuals
      const w = story.smooth || s;
      for (const b of beats) {
        const l = local(s, b.ch);
        const f = Math.min(0.06, (b.to - b.from) / 4);
        const a = range(l, b.from, b.from + f);
        const z = 1 - range(l, b.to - f, b.to);
        const o = Math.min(a, z);
        b.el.style.opacity = o.toFixed(3);
        b.el.style.setProperty('--shift', `${((1 - a) * 28 - (1 - z) * 28).toFixed(1)}px`);
        const on = o > 0.5;
        // a new line arrives with one soft note (not more than one every half second)
        if (on && b.el.dataset.on === 'false' && w > prevW && performance.now() - lastLine > 500) {
          lastLine = performance.now();
          playSound('A15');
        }
        b.el.dataset.on = on ? 'true' : 'false';
      }
      // hearing loss, made audible: «call» muffles every sound smoothly as the waves fail to reach him; «light» clears it
      const lc = local(w, 'call');
      const ll = local(w, 'light');
      const muffleAmount = range(lc, 0.14, 0.42) * (1 - range(ll, 0.0, 0.14));
      setMuffle(0.82 * muffleAmount);
      document.documentElement.style.setProperty('--muffle', muffleAmount.toFixed(3));

      // fade ambience cleanly down during ripple cuts so transitions feel cinematic
      let cutDip = 1;
      for (let i = 0; i < CUTS.length; i++) {
        const at = CUTS[i]!.at;
        const h = cutHalves[i]!;
        if (w > at - h.before && w < at + h.after) {
          const dist = Math.abs(w - at) / (w < at ? h.before : h.after);
          cutDip = Math.min(cutDip, Math.max(0, (dist - 0.35) / 0.65));
        }
      }
      // the places, by ear: kitchen around home scenes, schoolyard in the town
      const atKitchen = ((1 - range(w, 1.88, 1.98)) + range(w, 4.32, 4.4) * (1 - range(w, 4.92, 5.0))) * cutDip;
      const atTown = range(w, 6.02, 6.1) * (1 - range(w, 6.92, 7.0)) * cutDip;
      setAmbience(Math.min(1, atKitchen), atTown);

      // the phones follow the story: the shared light, then the souvenir
      setStage(w > 9.45 ? 'end' : w > 8.97 ? 'together' : 'story');

      // mother's call (A10): synced directly to the call & light waves, and stopped cleanly if scrolling away
      const inCallVoice = lc > 0.06 && lc < 0.94;
      const inLightVoice = ll > 0.28 && ll < 0.94;
      const canSpeak = inCallVoice || inLightVoice;
      if (!canSpeak && voiceWindow) stopSound('A10');
      voiceWindow = canSpeak;

      const crossed = (from: number, to: number, at: number) => from < at && to >= at && to - from < 0.25;
      if (crossed(prevLc, lc, 0.16) || crossed(prevLc, lc, 0.56) || crossed(prevLl, ll, 0.36)) {
        ensurePlaying('A10');
        muteMic(5600); // the mother's recording is not the visitor's call
      }

      // one-by-one team spotlight: scrolling steps through each of the 10 students, then the supervisor
      const lTeam = local(w, 'team');
      if (lTeam >= 0.02 && lTeam <= 0.96) {
        const tNorm = range(lTeam, TEAM_SPOT_START, TEAM_SPOT_END);
        const slot = Math.min(TEAM_TOTAL - 1, Math.floor(tNorm * TEAM_TOTAL));
        if (slot !== prevTeamSlot) {
          prevTeamSlot = slot;
          if (getStory().name !== slot) setStory({ name: slot });
          if (w > prevW && performance.now() - lastLine > 350) {
            lastLine = performance.now();
            playSound('A15');
          }
        }
      } else {
        prevTeamSlot = -1;
      }

      for (const [at, code] of CUES) if (prevW < at && w >= at && w - prevW < 0.25) playSound(code);
      prevW = w;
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

/**
 * The opening screen: the visitor gives their name (the bracelet in the story becomes theirs)
 * and chooses sound — that tap is also the gesture browsers need before audio can play.
 */
function Intro({ onStart }: { onStart: (name: string, sound: boolean, auto?: boolean) => void }) {
  const [name, setName] = useState(() => getStory().visitor);
  const [leaving, setLeaving] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    input.current?.focus({ preventScroll: true });
  }, []);
  const go = (sound: boolean, auto = false) => {
    if (leaving) return;
    setLeaving(true);
    window.setTimeout(() => onStart(name.trim().slice(0, 24), sound, auto), 650);
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    go(true);
  };
  return (
    <div className={styles.intro} data-leaving={leaving} role="dialog" aria-modal="true" aria-labelledby="intro-ask">
      <form className={styles.introForm} onSubmit={submit}>
        <h1 id="intro-ask" className={styles.introAsk}>
          <T t={site.story.intro.ask} />
        </h1>
        <Fill t={site.story.intro.promise} as="p" className={styles.introPromise} />
        <label className={styles.field}>
          <span className="visually-hidden">{site.story.intro.field.text}</span>
          <input
            ref={input}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={site.story.intro.field.text}
            maxLength={24}
            autoComplete="given-name"
            enterKeyHint="go"
          />
        </label>
        <div className={styles.introActions}>
          <button type="submit" className={styles.start}>
            <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true">
              <path d="M4 14v-2a8 8 0 0 1 16 0v2" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
              <rect x="3" y="13" width="4.5" height="7" rx="2" fill="currentColor" />
              <rect x="16.5" y="13" width="4.5" height="7" rx="2" fill="currentColor" />
            </svg>
            <T t={site.story.intro.withSound} />
          </button>
          <button type="button" className={styles.silent} onClick={() => go(false)}>
            <T t={site.story.intro.silent} />
          </button>
          <button type="button" className={styles.silent} onClick={() => go(true, true)}>
            <T t={site.story.intro.auto} />
          </button>
        </div>
        <T t={site.story.intro.headphones} as="p" className={styles.introNote} />
      </form>
    </div>
  );
}

/** «٢٣٫٦٪» → 23.6 */
function parseArabicNumber(s: string): number {
  const ascii = s.replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))).replace('٫', '.');
  return Number.parseFloat(ascii.replace(/[^\d.]/g, ''));
}

/** The parts named as they fly into place (in step with the 3D build and its clicks). */
function BuildParts() {
  const list = useRef<HTMLUListElement>(null);
  useEffect(() => {
    let raf = 0;
    const tick = () => {
      const lb = local(story.p, 'build');
      list.current?.querySelectorAll('li').forEach((li, i) => {
        const on = lb > 0.18 + i * 0.12 ? 'true' : 'false';
        if (li.dataset.in !== on) li.dataset.in = on;
      });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);
  return (
    <ul ref={list} className={styles.parts}>
      {site.story.build.parts.text.split('، ').map((p) => (
        <li key={p} data-in="false">
          {p}
        </li>
      ))}
    </ul>
  );
}

function Statistic() {
  const raw = site.problem.statistic.value.text;
  const num = raw.match(/\(([^)]+)\)/)?.[1] ?? '';
  const sentence = raw.replace(/\s*\([^)]*\)/, '');
  // the number counts up as the crowd lights, and settles on the sourced figure
  const out = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const target = parseArabicNumber(num);
    if (!Number.isFinite(target)) return;
    const digits = num.includes('٫') ? 1 : 0;
    let raf = 0;
    let shown = '';
    const tick = () => {
      const k = smoothstep(range(local(story.p, 'number'), 0.1, 0.4));
      const text = k >= 1 ? num : (target * k).toLocaleString('ar-EG', { minimumFractionDigits: digits, maximumFractionDigits: digits }) + '٪';
      if (text !== shown && out.current) {
        shown = text;
        out.current.textContent = text;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [num]);
  return (
    <figure className={styles.stat} data-placeholder={import.meta.env.DEV && site.problem.statistic.value.placeholder ? 'true' : undefined}>
      <span ref={out} className={styles.statNum} aria-label={num}>
        {num}
      </span>
      <figcaption>
        <p className={styles.statLine}>{sentence}</p>
        <a className={styles.source} href={site.problem.statistic.sourceUrl.text} target="_blank" rel="noreferrer">
          <T t={site.problem.statistic.sourceName} />
        </a>
      </figcaption>
    </figure>
  );
}

const NEEDS = site.journey.needs;

function NeedPicker() {
  const need = useStory((s) => s.need);
  return (
    <div className={styles.choices} role="group">
      {NEEDS.map((n, i) => (
        <button
          key={i}
          type="button"
          className={styles.choice}
          aria-pressed={need === i}
          onClick={() => {
            playSound('A2');
            setStory({ need: i });
          }}
        >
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
        <button
          key={i}
          type="button"
          className={`${styles.choice} ${styles.reply}`}
          aria-pressed={reply === i}
          aria-label={r.label.text}
          onClick={() => {
            playSound('A2');
            setStory({ reply: i });
          }}
        >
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
          <strong>{CHILD}</strong>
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
      <svg className={styles.leaders} width="100%" height="100%">
        {site.inside.parts.map((p, i) => (
          <g key={p.mesh}>
            <line
              ref={(el) => {
                partLines[i] = el;
              }}
              opacity="0"
            />
            <circle
              ref={(el) => {
                partDots[i] = el;
              }}
              r="5"
              opacity="0"
            />
          </g>
        ))}
      </svg>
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

const toArabicDigits = (n: number) => String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)]!);

/** Grand standalone credit section for the site developers (distinct from the students team). */
function Developers() {
  return (
    <aside className={styles.developers} aria-label={developers.title.text}>
      <h2 className={styles.devBanner}>
        <Sticker tone={TONE.sun} tilt={-1.5} big>
          <T t={developers.title} />
        </Sticker>
      </h2>
      <ul className={styles.devList}>
        {developers.members.map((dev, i) => (
          <li key={i} className={styles.devCard}>
            <span className={styles.devAvatarWrap}>
              <img
                className={styles.devAvatar}
                src={dev.avatar}
                width={480}
                height={640}
                loading="eager"
                decoding="async"
                alt={dev.name.text}
              />
            </span>
            <strong className={styles.devName}>
              <T t={dev.name} />
            </strong>
          </li>
        ))}
      </ul>
      <a className={styles.devPhone} href={`tel:${developers.phone}`}>
        <span className={styles.devPhoneIcon} aria-hidden="true">
          <Icon name="phone" size={24} strokeWidth={2.4} />
        </span>
        <span className={styles.devPhoneLabel}>تواصل مع فريق التطوير</span>
        <span className={styles.devPhoneNum} dir="ltr">
          {developers.phone}
        </span>
      </a>
    </aside>
  );
}

/**
 * One-by-one spotlight for the 10 students + academic supervisor.
 * Driven by scroll (and autoplay) so every student gets her own proud moment on screen
 * while the 3D bracelet rotates to highlight her engraved name; Prev / Next / dots / «عرض الكل»
 * let the visitor step or jump to any student immediately.
 */
function Names() {
  const raw = useStory((s) => s.name);
  const [showAll, setShowAll] = useState(false);
  const totalStudents = team.students.length;
  const slot = raw >= 0 && raw < TEAM_TOTAL ? raw : 0;
  const isSupervisor = slot === totalStudents;
  const student = !isSupervisor ? team.students[slot]! : null;

  const jumpTo = (next: number) => {
    const clamped = Math.max(0, Math.min(TEAM_TOTAL - 1, next));
    playSound('A2');
    setStory({ name: clamped });
    scrollToChapter('team', teamSlotAt(clamped, TEAM_TOTAL));
  };

  return (
    <div className={styles.team}>
      <div
        key={slot}
        className={`${styles.spotlight} ${isSupervisor ? styles.spotlightSup : ''}`}
        role="status"
        aria-live="polite"
      >
        <div className={styles.spotMeta}>
          <span className={styles.spotBadge}>
            {isSupervisor
              ? team.supervisor.role.text
              : `${toArabicDigits(slot + 1)} / ${toArabicDigits(totalStudents)}`}
          </span>
          {!isSupervisor && <span className={styles.spotTag}>فريق المشروع</span>}
        </div>
        <strong className={styles.spotName}>
          {isSupervisor ? <T t={team.supervisor.name} /> : <T t={student!} />}
        </strong>
        <div className={styles.spotBar} aria-hidden="true">
          <span style={{ transform: `scaleX(${((slot + 1) / TEAM_TOTAL).toFixed(4)})` }} />
        </div>
      </div>

      <div className={styles.spotControls}>
        <button
          type="button"
          className={styles.spotNav}
          disabled={slot <= 0}
          onClick={() => jumpTo(slot - 1)}
        >
          السابق
        </button>
        <div className={styles.spotDots} role="tablist" aria-label="أسماء الفريق">
          {Array.from({ length: TEAM_TOTAL }, (_, i) => {
            const sup = i === totalStudents;
            return (
              <button
                key={i}
                type="button"
                role="tab"
                aria-selected={slot === i}
                aria-label={sup ? team.supervisor.name.text : team.students[i]!.text}
                title={sup ? team.supervisor.name.text : team.students[i]!.text}
                className={`${styles.spotDot} ${sup ? styles.spotDotSup : ''}`}
                onClick={() => jumpTo(i)}
              />
            );
          })}
        </div>
        <button
          type="button"
          className={styles.spotNav}
          disabled={slot >= TEAM_TOTAL - 1}
          onClick={() => jumpTo(slot + 1)}
        >
          التالي
        </button>
      </div>

      <p className={styles.spotHint}>اسكرول أو دوس على أي اسم على الإسورة عشان تلفّ ناحيته</p>
      <button
        type="button"
        className={styles.spotAllBtn}
        aria-expanded={showAll}
        onClick={() => {
          playSound('A2');
          setShowAll((v) => !v);
        }}
      >
        {showAll ? 'إخفاء القائمة' : `عرض كل الأسماء (${toArabicDigits(totalStudents)})`}
      </button>

      {showAll && (
        <ul className={styles.names} data-lenis-prevent>
          {team.students.map((n, i) => (
            <li key={i}>
              <button
                type="button"
                className={styles.name}
                aria-pressed={slot === i}
                onClick={() => jumpTo(i)}
              >
                <span className={styles.nameNum}>{toArabicDigits(i + 1)}</span>
                <T t={n} />
              </button>
            </li>
          ))}
          <li>
            <button
              type="button"
              className={`${styles.name} ${styles.nameSup}`}
              aria-pressed={isSupervisor}
              onClick={() => jumpTo(totalStudents)}
            >
              <T t={team.supervisor.name} />
            </button>
          </li>
        </ul>
      )}
    </div>
  );
}

/**
 * The visitor's own bracelet card: drawn once their name is known, shown as a small preview,
 * shared through the phone's share sheet where it can take files, otherwise saved as a PNG.
 */
function ShareCard() {
  const name = useVisitor();
  const learned = useStory((s) => s.learned);
  const [img, setImg] = useState<{ url: string; file: File; shareable: boolean } | null>(null);
  const [saved, setSaved] = useState(false);
  useEffect(() => {
    let alive = true;
    let url = '';
    void drawCard({
      strap: CHILD,
      // the bracelet shows who is calling, like a real call; without a name it just greets him
      hello: name ? site.story.card.from.text : site.story.light.screenHello.text,
      screen: name || CHILD,
      title: fill(site.story.card.title, name, site.story.card.titleAnon),
      line: site.story.card.line.text,
      brand: site.project.name.text,
      badge: signBadge(learned),
      site: window.location.host,
    }).then((blob) => {
      if (!alive || !blob) return;
      const file = new File([blob], 'smart-bracelet-card.png', { type: 'image/png' });
      url = URL.createObjectURL(blob);
      const shareable = typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] });
      setImg({ url, file, shareable });
    });
    return () => {
      alive = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [name, learned]);
  if (!img) return null;

  const share = () => {
    void navigator.share({ files: [img.file], title: site.project.name.text, text: site.story.card.text.text }).catch(() => undefined);
  };
  const save = () => {
    const a = document.createElement('a');
    a.href = img.url;
    a.download = img.file.name;
    a.click();
    setSaved(true);
  };
  return (
    <div className={styles.card}>
      <img className={styles.cardPreview} src={img.url} width={CARD_W} height={CARD_H} alt={fill(site.story.card.title, name, site.story.card.titleAnon)} />
      <div className={styles.cardActions}>
        <Fill t={site.story.card.about} as="p" className={styles.featureHint} />
        <button type="button" className={styles.again} onClick={img.shareable ? share : save}>
          <Icon name="share" size={24} strokeWidth={2.4} />
          <T t={img.shareable ? site.story.card.share : site.story.card.save} />
        </button>
        <p className={styles.voiceNote} aria-live="polite">
          {saved ? site.story.card.saved.text : ''}
        </p>
      </div>
    </div>
  );
}

/** The card's badge for the signs the visitor made: one sign by name, more by count. */
function signBadge(learned: readonly SignId[]): string | undefined {
  const t = site.story.sign;
  if (!learned.length) return undefined;
  const emoji = learned.map((s) => t.signs[s].emoji).join(' ');
  if (learned.length === 1) return t.badge.text.replace('{emoji}', emoji).replace('{sign}', t.signs[learned[0]!].name.text);
  return t.badgeMany.text.replace('{emoji}', emoji).replace('{n}', learned.length.toLocaleString('ar-EG'));
}

function Closing() {
  const [lesson, setLesson] = useState(false);
  const learned = useStory((s) => s.learned);
  return (
    <div className={styles.closing}>
      <T t={site.support.note} as="p" className={styles.note} />
      <ShareCard />
      {learned.length < SIGNS.length && (
        <div className={styles.signBox}>
          <button type="button" className={`${styles.again} ${styles.signBtn}`} onClick={() => setLesson(true)}>
            <span className={styles.signEmoji} aria-hidden="true">
              👋
            </span>
            <T t={site.story.sign.open} />
          </button>
          <T t={site.story.sign.about} as="p" className={styles.featureHint} />
        </div>
      )}
      {lesson && (
        <Suspense fallback={null}>
          <SignLesson onClose={() => setLesson(false)} />
        </Suspense>
      )}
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
  const started = useStory((st) => st.started);
  useBeats();

  // deep links (#journey …) skip the opening screen; otherwise the page waits for it
  useEffect(() => {
    if (HASH_TO_CHAPTER[decodeURIComponent(window.location.hash.slice(1))]) setStory({ started: true });
  }, []);
  useEffect(() => {
    setScrollLocked(!started);
  }, [started]);
  // the microphone is only ever on in «call» and «light»; anywhere else it is switched off
  const chapter = useStory((st) => st.chapter);
  useEffect(() => {
    if (chapter !== 'call' && chapter !== 'light') stopMic();
  }, [chapter]);

  useEffect(() => {
    const stopScroll = startScroll();
    const stopTrack = trackChapters((id) => setStory({ chapter: id }));
    const stopKeys = chapterKeys();
    const target = HASH_TO_CHAPTER[decodeURIComponent(window.location.hash.slice(1))];
    // the story always opens at its start (a reload mid-story would put the opening screen over a later chapter)
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
    if (target) requestAnimationFrame(() => scrollToChapter(target, 0.05, true));
    else window.scrollTo(0, 0);
    return () => {
      stopScroll();
      stopTrack();
      stopKeys();
    };
  }, []);

  const callAgain = () => {
    setStory({ calls: getStory().calls + 1 });
    playSound('A10');
    muteMic(5600);
  };

  return (
    <div ref={root} className={styles.root} data-world={worldReady ? 'ready' : 'loading'} data-started={started}>
      <div className={styles.world} aria-hidden="true">
        <ErrorBoundary fallback={null}>
          <Suspense fallback={null}>
            <World onReady={() => setWorldReady(true)} />
          </Suspense>
        </ErrorBoundary>
      </div>
      <PartLabels />
      <SignalFlash />
      <Wipe />
      {started && <PhoneLink />}
      {started && <Autoplay />}
      {!started && (
        <Intro
          onStart={(name, sound, auto) => {
            setStory({ visitor: name, started: true });
            setSoundOn(sound);
            if (auto) window.setTimeout(() => setAutoplay(true), 1200);
          }}
        />
      )}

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
        <Fill t={site.story.silence.hello} anon={site.story.silence.helloAnon} as="p" className={styles.hello} />
        <h1 id="ch-silence" className={styles.title}>
          <T t={site.project.name} />
        </h1>
        <T t={site.project.slogan} as="p" className={styles.slogan} />
      </Beat>
      <Beat ch="silence" from={-1} to={0.5} className={styles.foot}>
        <span className={styles.cue}>
          <T t={site.story.silence.hint} />
          <span className={styles.wheel} aria-hidden="true" />
        </span>
      </Beat>
    </>
  ),
  call: ({ callAgain }) => (
    <>
      <Beat ch="call" from={0.06} to={0.46} className={`${styles.side} ${styles.top}`}>
        <h2 id="ch-call">
          <Sticker tone={TONE.paper} big>
            <Fill t={site.story.call.first} />
          </Sticker>
        </h2>
      </Beat>
      <Beat ch="call" from={0.46} to={0.86} className={`${styles.side} ${styles.top} ${styles.muffled}`}>
        <Sticker tone={TONE.coral} tilt={1.5} big>
          <T t={site.story.call.second} />
        </Sticker>
        <T t={site.story.call.muffled} as="p" className={styles.small} />
      </Beat>
      <Beat ch="call" from={0.2} to={0.86} className={`${styles.foot} ${styles.footSide}`}>
        <VoiceCall mode="call" fallback={callAgain} />
      </Beat>
    </>
  ),
  number: () => (
    <Beat ch="number" from={0.1} to={0.8} className={styles.side}>
      <h2 id="ch-number">
        <Sticker tone={TONE.paper}>
          <T t={site.story.number.crowd} />
        </Sticker>
      </h2>
      <Statistic />
    </Beat>
  ),
  build: () => (
    <Beat ch="build" from={0.06} to={0.96} className={`${styles.side} ${styles.narrow}`}>
      <h2 id="ch-build">
        <Sticker tone={TONE.sun} big>
          <T t={site.story.build.line} />
        </Sticker>
      </h2>
      <BuildParts />
    </Beat>
  ),
  light: ({ callAgain }) => (
    <>
      <Beat ch="light" from={0.0} to={0.18} className={styles.side}>
        <h2 id="ch-light">
          <Sticker tone={TONE.sun} big>
            <Fill t={site.story.light.woke} />
          </Sticker>
        </h2>
      </Beat>
      <Beat ch="light" from={0.4} to={0.6} className={styles.side}>
        <Sticker tone={TONE.mint} big>
          <T t={site.story.light.line} />
        </Sticker>
      </Beat>
      <Beat ch="light" from={0.6} to={0.88} className={styles.side}>
        <VoiceCall mode="light" fallback={callAgain} />
        <T t={site.story.light.phone} as="p" className={styles.small} />
      </Beat>
    </>
  ),
  haptics: () => (
    <Beat ch="haptics" from={0.1} to={0.78} className={styles.hapticsBeat}>
      <h2 id="ch-haptics">
        <Sticker tone={TONE.paper}>
          <T t={site.story.haptics.title} />
        </Sticker>
      </h2>
      <T t={site.story.haptics.hint} as="p" className={styles.small} />
      <div className={styles.haptics}>
        <Haptics />
      </div>
      <button type="button" className={`${styles.voiceAlt} ${styles.desktopOnly}`} onClick={() => openLinkPanel(true)}>
        <T t={site.story.link.haptics} />
      </button>
    </Beat>
  ),
  journey: () => (
    <>
      <Beat ch="journey" from={0.04} to={0.19} className={styles.side}>
        <h2 id="ch-journey">
          <Sticker tone={TONE.mint}>
            <Fill t={site.story.journey.pick} />
          </Sticker>
        </h2>
        <NeedPicker />
      </Beat>
      <Beat ch="journey" from={0.19} to={0.34} className={styles.side}>
        <Sticker tone={TONE.paper} tilt={1.5}>
          <T t={site.story.journey.sent} />
        </Sticker>
        <SentChip />
      </Beat>
      <Beat ch="journey" from={0.34} to={0.5} className={styles.side}>
        <Sticker tone={TONE.sky} tilt={-1.5}>
          <T t={site.story.journey.crossing} />
        </Sticker>
        <SentChip />
      </Beat>
      <Beat ch="journey" from={0.5} to={0.62} className={styles.side}>
        <Sticker tone={TONE.sun}>
          <T t={site.story.journey.arrived} />
        </Sticker>
        <PhoneCard />
      </Beat>
      <Beat ch="journey" from={0.62} to={0.74} className={styles.side}>
        <Sticker tone={TONE.sun} tilt={1.5}>
          <T t={site.story.journey.reply} />
        </Sticker>
        <ReplyPicker />
      </Beat>
      <Beat ch="journey" from={0.74} to={0.9} className={styles.side}>
        <Sticker tone={TONE.paper} tilt={-1.5}>
          <T t={site.story.journey.replySent} />
        </Sticker>
        <ReplyChip />
      </Beat>
      <Beat ch="journey" from={0.9} to={0.95} className={styles.side}>
        <Sticker tone={TONE.mint} tilt={1.5}>
          <Fill t={site.story.journey.back} />
        </Sticker>
        <ReplyChip />
      </Beat>
    </>
  ),
  inside: () => (
    <>
      <Beat ch="inside" from={0.08} to={0.36} className={`${styles.side} ${styles.narrow}`}>
        <h2 id="ch-inside">
          <Sticker tone={TONE.sky} big>
            <T t={site.story.inside.title} />
          </Sticker>
        </h2>
        <T t={site.story.inside.hint} as="p" className={styles.small} />
      </Beat>
      <Beat ch="inside" from={0.36} to={0.68} className={`${styles.side} ${styles.narrow}`}>
        <Sticker tone={TONE.sun} tilt={1.5}>
          <T t={site.story.inside.jobs} />
        </Sticker>
        <ul className={styles.jobs}>
          {site.story.inside.each.map((j, i) => (
            <li key={i}>
              <T t={j} />
            </li>
          ))}
        </ul>
      </Beat>
      <Beat ch="inside" from={0.68} to={0.96} className={`${styles.side} ${styles.narrow}`}>
        <Sticker tone={TONE.mint} tilt={-1.5}>
          <T t={site.story.inside.small} />
        </Sticker>
      </Beat>
    </>
  ),
  team: () => (
    <Beat ch="team" from={0.03} to={0.94} className={`${styles.side} ${styles.teamBeat}`}>
      <h2 id="ch-team">
        <Sticker tone={TONE.paper} big>
          <T t={site.story.team.title} />
        </Sticker>
      </h2>
      <Names />
    </Beat>
  ),
  together: () => (
    <>
      <Beat ch="together" from={0.05} to={0.42} className={styles.side}>
        <h2 id="ch-together">
          <Sticker tone={TONE.sun} big>
            <T t={site.story.together.title} />
          </Sticker>
        </h2>
        <T t={site.story.together.hint} as="p" className={`${styles.small} ${styles.wideOnly}`} />
        <Together />
      </Beat>
      <Beat ch="together" from={0.42} to={0.72} className={styles.side}>
        <Sticker tone={TONE.mint} big>
          <T t={site.story.team.last} />
        </Sticker>
        <Closing />
      </Beat>
      <Beat ch="together" from={0.72} to={1.25} className={styles.devStage}>
        <Developers />
      </Beat>
    </>
  ),
};
