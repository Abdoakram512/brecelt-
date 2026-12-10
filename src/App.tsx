import { SignatureDots } from './components/SignatureDots';
import { T } from './components/Text';
import { site } from './content/site';
import styles from './App.module.css';

/**
 * Phase 1 shell. Phase 2 replaces this with <Wake> → <Board> and the sections.
 */
export function App() {
  return (
    <main className={styles.shell}>
      <T t={site.project.name} as="h1" className={styles.title} />
      <SignatureDots size={12} />
      <T t={site.project.slogan} as="p" className={styles.slogan} />
      {import.meta.env.DEV && (
        <a className="btn" href="/dev" dir="ltr">
          /dev — signal test page
        </a>
      )}
    </main>
  );
}
