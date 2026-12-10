import { useRef, useSyncExternalStore } from 'react';
import { site } from '../content/site';
import { pressDown, pressUp } from '../core/motion';
import { isSoundOn, onSoundChange, toggleSound } from '../core/sound';
import styles from './SoundToggle.module.css';

const subscribe = (cb: () => void) => onSoundChange(cb);

/** Small corner button. Sound is off until the visitor turns it on. */
export function SoundToggle() {
  const on = useSyncExternalStore(subscribe, isSoundOn, () => false);
  const ref = useRef<HTMLButtonElement>(null);
  const label = on ? site.ui.soundOn : site.ui.soundOff;

  return (
    <button
      ref={ref}
      type="button"
      className={styles.toggle}
      aria-pressed={on}
      aria-label={label.text}
      title={label.text}
      data-placeholder={import.meta.env.DEV && label.placeholder ? 'true' : undefined}
      onPointerDown={() => ref.current && pressDown(ref.current)}
      onPointerUp={() => ref.current && pressUp(ref.current)}
      onPointerLeave={() => ref.current && pressUp(ref.current)}
      onClick={toggleSound}
    >
      <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
        <path d="M4 9.5h3.2L12 5.5v13l-4.8-4H4z" fill="currentColor" />
        {on ? (
          <g fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
            <path d="M15.5 9.2a4 4 0 0 1 0 5.6" />
            <path d="M18 6.8a7.4 7.4 0 0 1 0 10.4" />
          </g>
        ) : (
          <g fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
            <path d="M15.5 9.5l5 5M20.5 9.5l-5 5" />
          </g>
        )}
      </svg>
    </button>
  );
}
