import { Suspense, lazy, useCallback, useRef, useState, type ComponentType, type LazyExoticComponent } from 'react';
import { closeSection, openSection, useSection } from './core/route';
import { BOARD, type SectionId } from './sections/boardLayout';
import { Panel } from './sections/Panel';
import { Wake } from './sections/Wake';

// Each section (and its media / 3D) loads only when opened.
const SECTIONS: Record<SectionId, LazyExoticComponent<ComponentType>> = {
  problem: lazy(() => import('./sections/Problem')),
  journey: lazy(() => import('./sections/Journey')),
  inside: lazy(() => import('./sections/Inside')),
  team: lazy(() => import('./sections/Team')),
  support: lazy(() => import('./sections/Support')),
};

/**
 * One page. Home = the bracelet's screen (wake → board); every tile opens its section
 * on top, with its own hash URL and a back button that returns to the board.
 */
export function App() {
  const section = useSection();
  const [shown, setShown] = useState<SectionId | null>(section);
  const [initial] = useState(section);
  const flipFrom = useRef<HTMLElement | null>(null);

  // follow the URL: open immediately, close after the fade-out
  if (section && section !== shown) setShown(section);

  const onOpen = useCallback((id: SectionId, el: HTMLElement) => {
    flipFrom.current = el;
    openSection(id);
  }, []);

  const onClosed = useCallback(() => {
    const was = shown;
    setShown(null);
    flipFrom.current = null;
    requestAnimationFrame(() => document.querySelector<HTMLElement>(`[data-flip-id="${was}"][data-tile]`)?.focus());
  }, [shown]);

  const Content = shown ? SECTIONS[shown] : null;
  const item = shown ? BOARD.find((b) => b.id === shown) : null;

  return (
    <>
      <Wake initiallyAwake={initial !== null} covered={shown !== null} onOpen={onOpen} />
      {shown && Content && item && (
        <Panel
          key={shown}
          id={shown}
          title={item.label}
          from={flipFrom.current}
          closing={section !== shown}
          onBack={closeSection}
          onClosed={onClosed}
        >
          <Suspense fallback={null}>
            <Content />
          </Suspense>
        </Panel>
      )}
    </>
  );
}
