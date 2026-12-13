import { useSyncExternalStore } from 'react';
import type { ChapterId } from './chapters';

export type SignId = 'hello' | 'ok' | 'love';

/**
 * The few choices the visitor makes during the story, shared by the DOM (buttons) and the
 * 3D world (what the thread carries, which name glows). Tiny store, no library.
 */
type State = {
  chapter: ChapterId;
  /** Index into site.journey.needs / site.journey.replies. */
  need: number;
  reply: number;
  /** Team name highlighted on the strap (-1 = none). */
  name: number;
  /** Bumped by «نادي عليه» / «نادي تاني»: the mother calls again. */
  calls: number;
  /** The visitor's name from the opening screen ('' = skipped). */
  visitor: string;
  /** The opening screen has been passed. */
  started: boolean;
  /** The visitor made the 🤟 sign in the last lesson (shown on their card). */
  /** Signs the visitor has made in front of the camera, in the order learned. */
  learned: SignId[];
};

const NAME_KEY = 'smart-bracelet:name';
function storedName(): string {
  try {
    return window.localStorage.getItem(NAME_KEY) ?? '';
  } catch {
    return '';
  }
}

let state: State = { chapter: 'silence', need: 0, reply: 0, name: -1, calls: 0, visitor: storedName(), started: false, learned: [] };
const listeners = new Set<() => void>();

export function getStory(): State {
  return state;
}

export function setStory(patch: Partial<State>): void {
  state = { ...state, ...patch };
  if (patch.visitor !== undefined) {
    try {
      window.localStorage.setItem(NAME_KEY, patch.visitor);
    } catch {
      /* private mode: keep it in memory */
    }
  }
  listeners.forEach((fn) => fn());
}

function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function useStory<T>(pick: (s: State) => T): T {
  return useSyncExternalStore(subscribe, () => pick(state));
}

/** DOM labels of the inside chapter, moved onto their parts by the 3D world every frame. */
export const partLabels: Array<HTMLElement | null> = [];
/** …and each one's leader line and the dot on its part (SVG), drawn by the same frame. */
export const partLines: Array<SVGLineElement | null> = [];
export const partDots: Array<SVGCircleElement | null> = [];
