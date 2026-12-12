import { site } from '../content/site';
import type { Txt } from '../content/types';

/** The deaf child of the story (the mother's recording calls this name). */
export const CHILD = site.story.child.text;

/** Fill {child} and {name} in a copy line; `anon` is the line to use when the visitor gave no name. */
export function fill(t: Txt, visitor: string, anon?: Txt): string {
  const line = !visitor && anon ? anon : t;
  return line.text.replaceAll('{child}', CHILD).replaceAll('{name}', visitor);
}
