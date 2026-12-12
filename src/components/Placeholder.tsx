import { useState, type CSSProperties } from 'react';
import { STILLS, type StillCode } from '../content/assets';
import styles from './Placeholder.module.css';

const devFlag = (placeholder: boolean) => (import.meta.env.DEV && placeholder ? 'true' : undefined);

/** Cream box labelled with an asset code — what shows when a file is missing. */
export function Placeholder({
  code,
  ratio,
  className,
  style,
}: {
  code: string;
  ratio: string;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <div
      className={[styles.box, className].filter(Boolean).join(' ')}
      style={{ ...style, aspectRatio: ratio }}
      role="img"
      aria-label={`placeholder ${code}`}
      data-placeholder="true"
    >
      <span className={styles.code}>{code}</span>
    </div>
  );
}

/** og.png / poster.webp. */
export function AssetStill({ code, alt = '', className }: { code: StillCode; alt?: string; className?: string }) {
  const a = STILLS[code];
  const [failed, setFailed] = useState(false);
  if (failed) return <Placeholder code={code} ratio={`${a.width} / ${a.height}`} className={className} />;
  return (
    <img
      className={[styles.img, className].filter(Boolean).join(' ')}
      src={a.src}
      width={a.width}
      height={a.height}
      alt={alt}
      loading="lazy"
      data-placeholder={devFlag(a.placeholder)}
      onError={() => setFailed(true)}
    />
  );
}
