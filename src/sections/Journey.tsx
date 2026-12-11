import { useCallback, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent as RPointerEvent } from 'react';
import { gsap } from 'gsap';
import { Icon } from '../components/Icon';
import type { IconName } from '../components/icons';
import { AssetImage } from '../components/Placeholder';
import { Pulse } from '../components/Pulse';
import { SignatureDots } from '../components/SignatureDots';
import { T } from '../components/Text';
import { PHONE_SCREEN_IN_Z4 } from '../content/assets';
import { site } from '../content/site';
import { readAnchor } from '../core/route';
import { pressDown, pressUp } from '../core/motion';
import { signal } from '../core/signal';
import { playSound } from '../core/sound';
import { CityMap, HOME, MAP_H, MAP_W, SCHOOL } from './CityMap';
import Haptics from './Haptics';
import styles from './Journey.module.css';

/**
 * The message's journey, as one continuous zoom the visitor drives:
 * hand → boy → schoolyard (Z1 inside Z2 inside Z3) → map of the neighbourhood with the light
 * line school → home → into the living room (Z5 → Z4) → the mother's phone gets the
 * notification. She replies; the light runs back fast and ends on the bracelet with a pulse.
 * Drag / swipe scrubs it both ways. Nothing moves until the visitor taps.
 */

// timeline (seconds)
const T_ZOOM_OUT = 2.4;
const T_MAP_IN = 3.0;
const T_LINE = 4.8;
const T_HOME_IN = 5.6;
const T_PHONE = 7.4;
const T_NOTIFY = 7.8;
const T_BACK_MAP = 8.5;
const T_BACK_LINE = 9.3;
const T_BRACELET = 9.8;
const T_END = 10.8;
const SWIPE_SECONDS = 4; // a full-width drag moves this much of the journey

type Phase = 'pick' | 'going' | 'notified' | 'replying' | 'done';

const timeNow = () => new Intl.DateTimeFormat('ar-EG', { hour: 'numeric', minute: '2-digit' }).format(new Date());

export default function Journey() {
  const stage = useRef<HTMLDivElement>(null);
  const school = useRef<HTMLDivElement>(null);
  const mapWrap = useRef<HTMLDivElement>(null);
  const map = useRef<SVGSVGElement>(null);
  const home = useRef<HTMLDivElement>(null);
  const notif = useRef<HTMLDivElement>(null);
  const cardLoc = useRef<HTMLDivElement>(null);
  const cardDash = useRef<HTMLDivElement>(null);
  const cardTiles = useRef<HTMLDivElement>(null);
  const endMark = useRef<HTMLDivElement>(null);
  const bubble = useRef<HTMLDivElement>(null);
  const tl = useRef<gsap.core.Timeline | null>(null);
  const playing = useRef(false);
  const maxTime = useRef(T_NOTIFY);

  const [phase, setPhase] = useState<Phase>('pick');
  const [need, setNeed] = useState(0);
  const [reply, setReply] = useState<number | null>(null);
  const [sentAt, setSentAt] = useState('');
  const [at, setAt] = useState<'start' | 'notify' | 'end' | 'between'>('start');

  // the zoom frames are a 16:9 box covering the stage
  useLayoutEffect(() => {
    const el = stage.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      const ww = Math.max(w, (h * 16) / 9);
      el.style.setProperty('--ww', `${ww}px`);
      el.style.setProperty('--wh', `${(ww * 9) / 16}px`);
      // the map is contained instead (school and home must both stay in view on a tall phone)
      const mw = Math.min(w, (h * 16) / 9);
      el.style.setProperty('--mw', `${mw}px`);
      el.style.setProperty('--mh', `${(mw * 9) / 16}px`);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // build the whole journey once, paused; the visitor's taps and drags move its playhead
  useLayoutEffect(() => {
    const svg = map.current;
    if (!svg || !school.current || !home.current || !mapWrap.current) return;
    const light = svg.querySelectorAll<SVGPathElement>('[data-light], [data-light-glow]');
    const back = svg.querySelectorAll<SVGPathElement>('[data-light-back], [data-light-back-glow]');
    const route = svg.querySelector<SVGPathElement>('[data-light]');
    const routeBack = svg.querySelector<SVGPathElement>('[data-light-back]');
    const dot = svg.querySelector<SVGCircleElement>('[data-dot]');
    const P = { zs: 0, zh: 0, go: 0, back: 0 };
    const lenGo = route?.getTotalLength() ?? 1;
    const lenBack = routeBack?.getTotalLength() ?? 1;

    const apply = () => {
      // exponential scale = constant zoom speed; each frame is the 2× expansion of the previous
      gsap.set(school.current, { scale: Math.pow(4, 1 - P.zs) });
      gsap.set(home.current, { scale: Math.pow(2, P.zh) });
      if (dot && route && routeBack) {
        const pt = P.back > 0 ? routeBack.getPointAtLength(P.back * lenBack) : route.getPointAtLength(P.go * lenGo);
        dot.setAttribute('cx', String(pt.x));
        dot.setAttribute('cy', String(pt.y));
      }
      const t = tl.current?.time() ?? 0;
      const where = t < 0.02 ? 'start' : Math.abs(t - T_NOTIFY) < 0.03 ? 'notify' : t > T_END - 0.03 ? 'end' : 'between';
      setAt((prev) => (prev === where ? prev : where));
    };
    const when = (fn: () => void) => () => {
      if (playing.current) fn();
    };

    const originSchool = `${(SCHOOL.x / MAP_W) * 100}% ${(SCHOOL.y / MAP_H) * 100}%`;
    const originHome = `${(HOME.x / MAP_W) * 100}% ${(HOME.y / MAP_H) * 100}%`;
    gsap.set([school.current, home.current, mapWrap.current], { xPercent: -50, yPercent: -50 });
    gsap.set(mapWrap.current, { transformOrigin: originSchool, scale: 2.2, opacity: 0 });
    gsap.set([home.current, notif.current, cardLoc.current, cardDash.current, cardTiles.current, endMark.current, bubble.current], { opacity: 0 });
    gsap.set([light, back], { strokeDashoffset: 1 });
    gsap.set(dot, { opacity: 0 });

    const t = gsap.timeline({ paused: true, onUpdate: apply });
    t.addLabel('start', 0)
      // 1 — zoom out from the wrist to the whole schoolyard
      .call(when(() => playSound('A8')), [], 0.02)
      .to(P, { zs: 1, duration: T_ZOOM_OUT, ease: 'none' }, 0)
      // 2 — the yard becomes the map; the light runs school → home
      .to(school.current, { opacity: 0, duration: T_MAP_IN - T_ZOOM_OUT, ease: 'power1.inOut' }, T_ZOOM_OUT)
      .to(mapWrap.current, { opacity: 1, scale: 1, duration: 0.8, ease: 'power2.out' }, T_ZOOM_OUT)
      .to(dot, { opacity: 1, duration: 0.2 }, T_MAP_IN)
      .to(light, { strokeDashoffset: 0, duration: T_LINE - T_MAP_IN, ease: 'power1.inOut' }, T_MAP_IN)
      .to(P, { go: 1, duration: T_LINE - T_MAP_IN, ease: 'power1.inOut' }, T_MAP_IN)
      .to(cardLoc.current, { opacity: 1, duration: 0.4 }, T_MAP_IN + 0.2)
      // 3 — into the house: map zooms on the home, crossfade to the living room, then to her phone
      .set(mapWrap.current, { transformOrigin: originHome }, T_LINE)
      .to(mapWrap.current, { scale: 2.6, duration: 0.8, ease: 'power2.in' }, T_LINE)
      .to(dot, { opacity: 0, duration: 0.2 }, T_LINE + 0.3)
      .to(cardLoc.current, { opacity: 0, duration: 0.3 }, T_LINE + 0.2)
      .to(mapWrap.current, { opacity: 0, duration: 0.5 }, T_LINE + 0.4)
      .to(home.current, { opacity: 1, duration: 0.5 }, T_LINE + 0.4)
      .to(P, { zh: 1, duration: T_PHONE - T_HOME_IN, ease: 'none' }, T_HOME_IN - 0.2)
      .to(cardDash.current, { opacity: 1, duration: 0.4 }, T_HOME_IN)
      .to(cardDash.current, { opacity: 0, duration: 0.3 }, T_PHONE - 0.3)
      // 4 — the notification lands
      .call(when(() => playSound('A4')), [], T_PHONE)
      .fromTo(notif.current, { opacity: 0, scale: 0.9 }, { opacity: 1, scale: 1, duration: T_NOTIFY - T_PHONE, ease: 'back.out(1.8)' }, T_PHONE)
      .addLabel('notify', T_NOTIFY)
      // 5 — the reply runs back fast and ends on the bracelet
      .to(home.current, { opacity: 0, duration: 0.3 }, T_NOTIFY + 0.4)
      .to(notif.current, { opacity: 0, duration: 0.3 }, T_NOTIFY + 0.4)
      .set(mapWrap.current, { scale: 1, transformOrigin: originHome }, T_NOTIFY + 0.4)
      .to(mapWrap.current, { opacity: 1, duration: 0.3 }, T_NOTIFY + 0.4)
      .to(dot, { opacity: 1, duration: 0.1 }, T_BACK_MAP)
      .to(back, { strokeDashoffset: 0, duration: T_BACK_LINE - T_BACK_MAP, ease: 'power2.in' }, T_BACK_MAP)
      .to(P, { back: 1, duration: T_BACK_LINE - T_BACK_MAP, ease: 'power2.in' }, T_BACK_MAP)
      .set(P, { zs: 0 }, T_BACK_LINE)
      .to(mapWrap.current, { opacity: 0, duration: 0.4 }, T_BACK_LINE)
      .to(school.current, { opacity: 1, duration: 0.4 }, T_BACK_LINE)
      .to(endMark.current, { opacity: 1, duration: 0.3 }, T_BRACELET - 0.2)
      .call(when(() => signal('parent')), [], T_BRACELET)
      .fromTo(bubble.current, { opacity: 0, scale: 0.6 }, { opacity: 1, scale: 1, duration: 0.4, ease: 'back.out(2)' }, T_BRACELET)
      .to(cardTiles.current, { opacity: 1, duration: 0.4 }, T_BRACELET + 0.4)
      .addLabel('end', T_END)
      .set({}, {}, T_END);
    tl.current = t;
    apply();
    return () => {
      t.kill();
    };
  }, []);

  // #haptics → scroll straight to the haptic-language strip
  useEffect(() => {
    if (readAnchor() === 'haptics') document.getElementById('haptics')?.scrollIntoView({ block: 'start' });
  }, []);

  const playTo = useCallback((label: 'notify' | 'end', onDone?: () => void) => {
    const t = tl.current;
    if (!t) return;
    playing.current = true;
    t.tweenTo(label, {
      ease: 'none',
      onComplete: () => {
        playing.current = false;
        onDone?.();
      },
    });
  }, []);

  const send = (i: number) => {
    setNeed(i);
    setReply(null);
    setSentAt(timeNow());
    setPhase('going');
    maxTime.current = T_NOTIFY;
    tl.current?.pause(0);
    signal('parent', { sound: 'A3' });
    playTo('notify', () => setPhase('notified'));
  };

  const answer = (i: number) => {
    setReply(i);
    setPhase('replying');
    maxTime.current = T_END;
    signal('parent', { sound: 'A2', haptic: false });
    playTo('end', () => setPhase('done'));
  };

  const again = () => {
    tl.current?.pause(0);
    setPhase('pick');
    setReply(null);
  };

  // drag / swipe scrubs (RTL: dragging right moves forward, like turning pages)
  const drag = useRef<{ x: number; t: number } | null>(null);
  const onDown = (e: RPointerEvent<HTMLDivElement>) => {
    if (phase === 'pick' || (e.target as HTMLElement).closest('button')) return;
    const t = tl.current;
    if (!t) return;
    t.pause();
    playing.current = false;
    drag.current = { x: e.clientX, t: t.time() };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onMove = (e: RPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    const t = tl.current;
    if (!d || !t || !stage.current) return;
    const dx = e.clientX - d.x;
    const next = Math.min(maxTime.current, Math.max(0, d.t + (dx / stage.current.clientWidth) * SWIPE_SECONDS));
    t.time(next);
  };
  const onUp = () => {
    drag.current = null;
  };

  // keyboard: arrows step between the stops (RTL: ← is forward)
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const t = tl.current;
    if (!t || phase === 'pick') return;
    const stops = [0, T_MAP_IN + 0.4, T_LINE, T_PHONE - 0.6, T_NOTIFY, T_BACK_LINE - 0.2, T_END].filter((s) => s <= maxTime.current);
    const now = t.time();
    let target: number | undefined;
    if (e.key === 'ArrowLeft') target = stops.find((s) => s > now + 0.05);
    if (e.key === 'ArrowRight') target = [...stops].reverse().find((s) => s < now - 0.05);
    if (target === undefined) return;
    e.preventDefault();
    playing.current = false;
    gsap.to(t, { time: target, duration: 0.6, ease: 'power2.inOut', overwrite: true });
  };

  const needItem = site.journey.needs[need] ?? site.journey.needs[0];
  const replyItem = reply !== null ? site.journey.replies[reply] : null;

  return (
    <div className={styles.wrap}>
      <div
        ref={stage}
        className={styles.stage}
        data-phase={phase}
        tabIndex={0}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        onKeyDown={onKey}
      >
        {/* school: Z1 inside Z2 inside Z3 (each the 2× expansion of the one before) */}
        <div ref={school} className={styles.world}>
          <AssetImage code="Z3" className={styles.z3} eager />
          <AssetImage code="Z2" className={styles.z2} eager />
          <AssetImage code="Z1" className={styles.z1} eager />
          <div ref={endMark} className={styles.endMark}>
            <Pulse kinds={['parent']} size="calc(var(--ww) * 0.03)">
              <span className={styles.wristGlow} />
            </Pulse>
            <div ref={bubble} className={styles.bubble}>
              {replyItem && <Icon name={replyItem.icon as IconName} size="100%" strokeWidth={2.2} />}
            </div>
          </div>
        </div>

        <div ref={mapWrap} className={`${styles.world} ${styles.mapWorld}`}>
          <CityMap ref={map} />
        </div>

        {/* home: Z4 inside Z5; the notification sits on the phone screen in Z4 */}
        <div ref={home} className={styles.world}>
          <AssetImage code="Z5" className={styles.z3} />
          <div className={styles.z2}>
            <AssetImage code="Z4" className={styles.fill} />
            <div
              ref={notif}
              className={styles.notif}
              role="status"
              style={{
                left: `${PHONE_SCREEN_IN_Z4.x * 100}%`,
                top: `${PHONE_SCREEN_IN_Z4.y * 100}%`,
                width: `${PHONE_SCREEN_IN_Z4.w * 100}%`,
              }}
            >
              <div className={styles.notifInner}>
              <div className={styles.notifHead}>
                <SignatureDots size={6} paused />
                <T t={site.journey.childName} className={styles.notifName} />
                <span className={styles.notifTime}>{sentAt}</span>
              </div>
              <div className={styles.notifBody}>
                <span className={styles.notifIcon}>
                  <Icon name={needItem.icon as IconName} size="100%" />
                </span>
                <T t={needItem.label} />
              </div>
              {replyItem && (
                <div className={styles.notifReply}>
                  <Icon name={replyItem.icon as IconName} size="1.2em" strokeWidth={2.4} />
                  <T t={replyItem.label} />
                </div>
              )}
              </div>
            </div>
          </div>
        </div>

        {/* parent-app cards along the way */}
        <div ref={cardLoc} className={`card ${styles.appCard}`}>
          <span className={styles.cardIcon}>
            <Icon name="pin" size="100%" />
          </span>
          <div>
            <T t={site.journey.features.location} as="h3" className={styles.cardTitle} />
            <p className={styles.cardLine}>
              <T t={site.journey.lastKnown} /> · <Icon name="school" size="1.1em" /> · <span>{sentAt}</span>
            </p>
            <T t={site.journey.locationAccuracyNote} as="p" className={styles.cardNote} />
          </div>
        </div>
        <div ref={cardDash} className={`card ${styles.appCard}`}>
          <span className={styles.cardIcon}>
            <SignatureDots size={7} paused color="var(--teal)" />
          </span>
          <div>
            <T t={site.journey.features.dashboard} as="h3" className={styles.cardTitle} />
            <p className={styles.cardLine}>
              <T t={site.journey.childName} /> · <T t={needItem.label} /> · <span>{sentAt}</span>
            </p>
          </div>
        </div>
        <div ref={cardTiles} className={`card ${styles.appCard}`}>
          <span className={styles.cardIcon}>
            <Icon name="edit" size="100%" />
          </span>
          <div>
            <T t={site.journey.features.customise} as="h3" className={styles.cardTitle} />
            <div className={styles.miniTiles} aria-hidden="true">
              {site.journey.needs.map((n, i) => (
                <span key={i}>
                  <Icon name={n.icon as IconName} size="100%" />
                </span>
              ))}
            </div>
          </div>
        </div>

        {phase === 'pick' && (
          <div className={styles.picker}>
            <div className={styles.pickerScreen}>
              <div className={styles.pickerInner}>
              {site.journey.needs.map((n, i) => (
                <button
                  key={i}
                  type="button"
                  className={styles.needTile}
                  onPointerDown={(e) => pressDown(e.currentTarget)}
                  onPointerUp={(e) => pressUp(e.currentTarget)}
                  onPointerLeave={(e) => pressUp(e.currentTarget)}
                  onClick={() => send(i)}
                >
                  <span className={styles.needIcon}>
                    <Icon name={n.icon as IconName} size="100%" />
                  </span>
                  <T t={n.label} className={styles.needLabel} />
                </button>
              ))}
              </div>
            </div>
          </div>
        )}

        {phase === 'notified' && at === 'notify' && (
          <div className={styles.replies}>
            {site.journey.replies.map((r, i) => (
              <button
                key={i}
                type="button"
                className={styles.replyBtn}
                aria-label={r.label.text}
                title={r.label.text}
                onPointerDown={(e) => pressDown(e.currentTarget)}
                onPointerUp={(e) => pressUp(e.currentTarget)}
                onClick={() => answer(i)}
              >
                <Icon name={r.icon as IconName} size={30} strokeWidth={2.4} />
              </button>
            ))}
          </div>
        )}

        {phase !== 'pick' && at === 'end' && (
          <button type="button" className={`btn ${styles.again}`} onClick={again} aria-label={site.journey.again.text} title={site.journey.again.text}>
            <Icon name="again" size={22} strokeWidth={2.2} />
          </button>
        )}

        {phase !== 'pick' && (
          <span className={styles.dragHint} aria-hidden="true">
            <Icon name="drag" size={22} strokeWidth={2} />
          </span>
        )}
      </div>

      <Haptics />
    </div>
  );
}
