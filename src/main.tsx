import { StrictMode, Suspense, lazy } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/global.css';
import { App } from './App';
import { SoundToggle } from './components/SoundToggle';
import { warnPlaceholdersInProduction } from './content/placeholders';
import { resumeSoundOnFirstGesture } from './core/sound';

// dev: dashed outlines on unapproved copy, only when asked for (?placeholders) so the page reads clean
if (import.meta.env.DEV && new URLSearchParams(window.location.search).has('placeholders')) {
  document.documentElement.classList.add('dev-placeholders');
}
warnPlaceholdersInProduction();
resumeSoundOnFirstGesture();

/**
 * Dev-only pages. The `import.meta.env.DEV &&` guard lets Vite drop them (and
 * their chunks) from the production build entirely.
 *   /dev → fire each signal, see every asset placeholder
 *   /lab → tune the procedural bracelet, save og.png / poster.webp
 */
const DevPage = import.meta.env.DEV ? lazy(() => import('./pages/DevPage')) : null;
const Lab = import.meta.env.DEV ? lazy(() => import('./three/Lab')) : null;

function Root() {
  const path = window.location.pathname.replace(/\/+$/, '');
  if (DevPage && path === '/dev') {
    return (
      <Suspense fallback={null}>
        <DevPage />
      </Suspense>
    );
  }
  if (Lab && path === '/lab') {
    return (
      <Suspense fallback={null}>
        <Lab />
      </Suspense>
    );
  }
  return <App />;
}

const el = document.getElementById('root');
if (!el) throw new Error('#root missing');

createRoot(el).render(
  <StrictMode>
    <Root />
    <SoundToggle />
  </StrictMode>,
);
