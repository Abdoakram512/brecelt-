import { ALL_ASSETS } from './assets';
import { site } from './site';
import { team } from './team';

/** Walks site.ts / team.ts / assets.ts and lists every value still marked placeholder. */
export function collectPlaceholders(): string[] {
  const found: string[] = [];

  const walk = (node: unknown, path: string): void => {
    if (node === null || typeof node !== 'object') return;
    if (Array.isArray(node)) {
      node.forEach((child, i) => walk(child, `${path}[${i}]`));
      return;
    }
    const obj = node as Record<string, unknown>;
    if (obj.placeholder === true) {
      found.push(path);
      return;
    }
    for (const [k, v] of Object.entries(obj)) walk(v, path ? `${path}.${k}` : k);
  };

  walk(site, 'site');
  walk(team, 'team');
  ALL_ASSETS.filter((a) => a.placeholder).forEach((a) => found.push(`asset ${a.code}`));
  return found;
}

/** Production only: a console warning so nothing ships with placeholders unnoticed. */
export function warnPlaceholdersInProduction(): void {
  if (import.meta.env.DEV) return;
  const list = collectPlaceholders();
  if (list.length === 0) return;
  console.warn(`[smart-bracelet] ${list.length} placeholder(s) still in the build:\n- ${list.join('\n- ')}`);
}
