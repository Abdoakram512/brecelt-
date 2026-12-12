import { useSyncExternalStore } from 'react';
import type { ChapterId } from './chapters';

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
  /** Bumped by «نادي تاني»: the mother calls again. */
  calls: number;
};

let state: State = { chapter: 'silence', need: 0, reply: 0, name: -1, calls: 0 };
const listeners = new Set<() => void>();

export function getStory(): State {
  return state;
}

export function setStory(patch: Partial<State>): void {
  state = { ...state, ...patch };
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
