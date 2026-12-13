import { useEffect, useRef, useState } from 'react';
import { site } from '../content/site';
import { KIDS, crowd, onCrowd, sendLight, startCrowd } from '../core/crowd';
import { signal } from '../core/signal';
import { isSoundOn } from '../core/sound';
import { crowdBloom, crowdNote } from '../core/synth';
import styles from './Together.module.css';

const ar = (n: number) => n.toLocaleString('ar-EG');
const t = site.story.together;

/**
 * The shared light. A big button sends lights (hold it to keep sending); every light, from this
 * visitor or anyone else on the site now, lights one more child of the crowd island (the 3D world
 * reads `crowd.lit`). When all of them are lit, everyone sees the bloom at the same time.
 */
export function Together() {
  const [lit, setLit] = useState(crowd.lit);
  const [people, setPeople] = useState(crowd.people);
  const [up, setUp] = useState(crowd.up);
  const [bloom, setBloom] = useState<number | null>(null);
  const [copied, setCopied] = useState(false);
  const [sparks, setSparks] = useState<Array<{ id: number; mine: boolean; x: number }>>([]);
  const hold = useRef(0);
  const sparkId = useRef(0);

  useEffect(() => {
    startCrowd();
    setUp(crowd.up);
    setPeople(crowd.people);
    const off = onCrowd((e) => {
      if (e.type === 'light') {
        setLit(crowd.lit);
        if (isSoundOn()) crowdNote(e.note + (e.mine ? 0 : 3), e.mine ? 0.26 : 0.18);
        const id = ++sparkId.current;
        setSparks((s) => [...s.slice(-14), { id, mine: e.mine, x: Math.random() }]);
        window.setTimeout(() => setSparks((s) => s.filter((k) => k.id !== id)), 1100);
      } else if (e.type === 'bloom') {
        setLit(KIDS);
        setBloom(e.people);
        if (isSoundOn()) crowdBloom();
        signal('parent', { sound: null });
      } else if (e.type === 'round') {
        setLit(0);
        setBloom(null);
      } else if (e.type === 'people') setPeople(e.people);
      else if (e.type === 'line') setUp(e.up);
    });
    return () => {
      off();
      window.clearInterval(hold.current);
    };
  }, []);

  const start = () => {
    sendLight();
    window.clearInterval(hold.current);
    hold.current = window.setInterval(sendLight, 190);
  };
  const stop = () => window.clearInterval(hold.current);

  const invite = async () => {
    const url = window.location.origin + window.location.pathname + '#support';
    try {
      if (navigator.share) await navigator.share({ title: site.project.name.text, text: t.shareText.text, url });
      else {
        await navigator.clipboard.writeText(url);
        setCopied(true);
        window.setTimeout(() => setCopied(false), 2500);
      }
    } catch {
      /* the visitor closed the share sheet */
    }
  };

  const others = people - 1;
  return (
    <div className={styles.together}>
      <p className={styles.people} data-alone={others === 0}>
        <span className={styles.live} data-up={up} aria-hidden="true" />
        {!up ? t.offline.text : others > 0 ? t.people.text.replace('{n}', ar(people)) : t.alone.text}
      </p>
      <div className={styles.row}>
        <button
          type="button"
          className={styles.send}
          disabled={bloom !== null}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            start();
          }}
          onPointerUp={stop}
          onPointerCancel={stop}
          onPointerLeave={stop}
          onKeyDown={(e) => {
            if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) sendLight();
          }}
          onContextMenu={(e) => e.preventDefault()}
        >
          <span className={styles.sparkle} aria-hidden="true">
            ✨
          </span>
          {t.send.text}
          {sparks.map((s) => (
            <i key={s.id} className={styles.spark} data-mine={s.mine} style={{ insetInlineStart: `${15 + s.x * 70}%` }} aria-hidden="true" />
          ))}
        </button>
        {others === 0 && (
          <button type="button" className={styles.invite} onClick={() => void invite()}>
            {copied ? t.copied.text : t.invite.text}
          </button>
        )}
      </div>
      <div className={styles.meter} role="progressbar" aria-valuemin={0} aria-valuemax={KIDS} aria-valuenow={lit} aria-label={t.title.text}>
        {Array.from({ length: KIDS }, (_, i) => (
          <i key={i} data-on={i < lit} />
        ))}
      </div>
      <p className={styles.count} aria-live="polite">
        {t.count.text.replace('{lit}', ar(lit)).replace('{all}', ar(KIDS))}
      </p>
      {bloom !== null && (
        <div className={styles.bloom} role="status">
          <strong>{t.bloom.text}</strong>
          <span>{bloom > 1 ? t.bloomMany.text.replace('{n}', ar(bloom)) : t.bloomOne.text}</span>
        </div>
      )}
    </div>
  );
}
