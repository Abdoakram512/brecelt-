import { useState, type CSSProperties } from 'react';
import {
  IMAGES,
  STILLS,
  VIDEOS,
  type ImageCode,
  type StillCode,
  type VideoCode,
} from '../content/assets';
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

/**
 * Responsive image for a plan asset (P1, Z1…): mobile file under 600px, desktop above.
 * Falls back to <Placeholder> if the file is missing.
 */
export function AssetImage({
  code,
  alt = '',
  className,
  style,
  eager = false,
}: {
  code: ImageCode;
  alt?: string;
  className?: string;
  style?: CSSProperties;
  eager?: boolean;
}) {
  const a = IMAGES[code];
  const [failed, setFailed] = useState(false);
  if (failed) return <Placeholder code={code} ratio={`${a.width} / ${a.height}`} className={className} style={style} />;
  return (
    <picture className={className} style={style} data-placeholder={devFlag(a.placeholder)}>
      <source media="(max-width: 600px)" srcSet={a.srcMobile} width={a.mobileWidth} height={a.mobileHeight} />
      <img
        className={styles.img}
        src={a.src}
        width={a.width}
        height={a.height}
        alt={alt}
        loading={eager ? 'eager' : 'lazy'}
        decoding="async"
        onError={() => setFailed(true)}
      />
    </picture>
  );
}

/** Silent looping video (V1, V2) with its still as poster. */
export function AssetVideo({
  code,
  className,
  style,
  onPlaying,
}: {
  code: VideoCode;
  className?: string;
  style?: CSSProperties;
  onPlaying?: () => void;
}) {
  const a = VIDEOS[code];
  const [failed, setFailed] = useState(false);
  if (failed) return <Placeholder code={code} ratio={`${a.width} / ${a.height}`} className={className} style={style} />;
  return (
    <video
      className={[styles.img, className].filter(Boolean).join(' ')}
      style={style}
      width={a.width}
      height={a.height}
      poster={a.poster}
      autoPlay
      muted
      loop
      playsInline
      preload="metadata"
      aria-hidden="true"
      data-placeholder={devFlag(a.placeholder)}
      onError={() => setFailed(true)}
      onPlaying={onPlaying}
    >
      <source src={a.webm} type="video/webm" />
      <source src={a.mp4} type="video/mp4" onError={() => setFailed(true)} />
    </video>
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
