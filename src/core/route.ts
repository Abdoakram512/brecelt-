import { useEffect, useState } from 'react';
import { SECTION_IDS, type SectionId } from '../sections/boardLayout';

/**
 * One page, one hash per section (#problem, #journey, …) so each can be shared alone.
 * #haptics opens the journey section scrolled to the haptic-language strip.
 */
const ALIASES: Record<string, SectionId> = { haptics: 'journey' };
const EVENT = 'sectionchange';

export function readSection(): SectionId | null {
  const h = decodeURIComponent(window.location.hash.slice(1));
  if ((SECTION_IDS as string[]).includes(h)) return h as SectionId;
  return ALIASES[h] ?? null;
}

export function readAnchor(): string {
  return decodeURIComponent(window.location.hash.slice(1));
}

function notify() {
  window.dispatchEvent(new Event(EVENT));
}

export function openSection(id: SectionId) {
  if (readSection() === id) return;
  window.history.pushState({ fromBoard: true }, '', `#${id}`);
  notify();
}

export function closeSection() {
  const st = window.history.state as { fromBoard?: boolean } | null;
  if (st?.fromBoard) {
    window.history.back(); // popstate → notify
  } else {
    window.history.replaceState(null, '', window.location.pathname + window.location.search);
    notify();
  }
}

export function useSection(): SectionId | null {
  const [s, setS] = useState<SectionId | null>(() => readSection());
  useEffect(() => {
    const sync = () => setS(readSection());
    window.addEventListener('hashchange', sync);
    window.addEventListener('popstate', sync);
    window.addEventListener(EVENT, sync);
    return () => {
      window.removeEventListener('hashchange', sync);
      window.removeEventListener('popstate', sync);
      window.removeEventListener(EVENT, sync);
    };
  }, []);
  return s;
}
