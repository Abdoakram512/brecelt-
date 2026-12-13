import { useEffect, useRef, useState } from 'react';
import { site } from '../content/site';
import { SHOT_H, SHOT_W, drawSouvenir } from './shot';
import styles from './Wrist.module.css';

const w = site.story.wrist;

/**
 * «صورة للذكرى»: the front camera in the souvenir's frame; one tap draws the photo on the phone
 * (nothing leaves it) and offers the share sheet or a download. No camera: the frame without a photo.
 */
export function Souvenir({ name, others, onClose }: { name: string; others: string[]; onClose: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [live, setLive] = useState<'loading' | 'on' | 'off'>('loading');
  const [shot, setShot] = useState<{ url: string; file: File } | null>(null);
  const [saved, setSaved] = useState(false);
  const stream = useRef<MediaStream | null>(null);

  useEffect(() => {
    let alive = true;
    navigator.mediaDevices
      ?.getUserMedia({ video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 1280 } }, audio: false })
      .then((s) => {
        if (!alive) return s.getTracks().forEach((t) => t.stop());
        stream.current = s;
        setLive('on');
      })
      .catch(() => alive && setLive('off'));
    if (!navigator.mediaDevices) setLive('off');
    return () => {
      alive = false;
      stream.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  // the preview (again after «صوّر تاني»: the video element is a new one)
  useEffect(() => {
    const v = video.current;
    if (live !== 'on' || shot || !v || !stream.current) return;
    v.srcObject = stream.current;
    void v.play().catch(() => undefined);
  }, [live, shot]);

  const take = async () => {
    const date = new Date().toLocaleDateString('ar-EG', { day: 'numeric', month: 'long', year: 'numeric' });
    const blob = await drawSouvenir(live === 'on' ? video.current : null, {
      title: name ? w.souvenirTitle.text.replace('{name}', name) : w.souvenirAnon.text,
      withLine: others.length ? w.souvenirWith.text.replace('{names}', others.join('، ')) : '',
      hello: site.story.light.screenHello.text,
      name: name || '✦',
      date,
      site: window.location.host,
    });
    if (!blob) return;
    if (shot) URL.revokeObjectURL(shot.url);
    setShot({ url: URL.createObjectURL(blob), file: new File([blob], 'smart-bracelet-souvenir.jpg', { type: 'image/jpeg' }) });
    setSaved(false);
    navigator.vibrate?.(40);
  };

  // without a camera, the card is made straight away
  useEffect(() => {
    if (live === 'off' && !shot) void take();
  }, [live]); // eslint-disable-line react-hooks/exhaustive-deps

  const canShare = !!shot && typeof navigator.canShare === 'function' && navigator.canShare({ files: [shot.file] });
  const share = () => shot && void navigator.share({ files: [shot.file], title: site.project.name.text }).catch(() => undefined);
  const save = () => {
    if (!shot) return;
    const a = document.createElement('a');
    a.href = shot.url;
    a.download = shot.file.name;
    a.click();
    setSaved(true);
  };

  return (
    <div className={styles.souvenir} role="dialog" aria-modal="true" aria-label={w.souvenir.text}>
      <div className={styles.shotFrame}>
        {shot ? (
          <img src={shot.url} width={SHOT_W} height={SHOT_H} alt={w.souvenir.text} />
        ) : (
          <>
            <video ref={video} muted playsInline aria-hidden="true" />
            <span className={styles.shotName}>{name}</span>
          </>
        )}
      </div>
      {live === 'off' && <p className={styles.note}>{w.noCam.text}</p>}
      <div className={styles.shotActions}>
        {!shot ? (
          <button type="button" className={styles.snap} onClick={() => void take()} disabled={live === 'loading'} aria-label={w.take.text}>
            <span aria-hidden="true">📸</span>
            {w.take.text}
          </button>
        ) : (
          <>
            <button type="button" className={styles.snap} onClick={canShare ? share : save}>
              {canShare ? w.shareShot.text : w.saveShot.text}
            </button>
            {live === 'on' && (
              <button type="button" className={styles.ghostBtn} onClick={() => setShot(null)}>
                {w.retake.text}
              </button>
            )}
          </>
        )}
        <button type="button" className={styles.ghostBtn} onClick={onClose}>
          {w.back.text}
        </button>
      </div>
      <p className={styles.note} aria-live="polite">
        {saved ? w.savedShot.text : ''}
      </p>
    </div>
  );
}
