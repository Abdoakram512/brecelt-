import { StrictMode, Suspense, lazy } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/global.css';
import { App } from './App';
import { SoundToggle } from './components/SoundToggle';
import { warnPlaceholdersInProduction } from './content/placeholders';
import { wristCodeFromHash } from './core/link';
import { resumeSoundOnFirstGesture } from './core/sound';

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
/** The phone as the bracelet, opened from the QR on the computer (/#wrist=<code>). */
const Wrist = lazy(() => import('./wrist/Wrist'));
const wristCode = wristCodeFromHash();

function Root() {
  if (wristCode) {
    return (
      <Suspense fallback={null}>
        <Wrist code={wristCode} />
      </Suspense>
    );
  }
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
    {!wristCode && <SoundToggle />}
  </StrictMode>,
);
