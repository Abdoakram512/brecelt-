import { useMemo, useRef, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { team } from '../content/team';
import { BraceletModel } from './BraceletModel';
import { DEFAULT_DIMS, type Dims } from './dims';
import { SceneBase } from './SceneBase';
import { useScreenTexture } from './ScreenTexture';
import styles from './Lab.module.css';

/**
 * /lab (dev only): orbit the procedural bracelet, tune awake / exploded / proportions,
 * and save the still images the site needs (og.png 1200×630, poster.webp 1200×1200).
 */
const RANGES: Array<[keyof Dims, number, number]> = [
  ['A', 1.8, 3.2],
  ['B', 1.3, 2.4],
  ['strapW', 1.2, 2.8],
  ['strapT', 0.25, 0.8],
  ['bodyW', 1.8, 3.2],
  ['bodyH', 2.0, 3.6],
  ['bodyD', 0.4, 1.1],
  ['screenW', 1.4, 2.6],
  ['screenH', 1.6, 3.0],
  ['screenR', 0.1, 0.8],
];

function Model({ dims, awake, exploded, board, names }: { dims: Dims; awake: boolean; exploded: number; board: boolean; names: boolean }) {
  const tex = useScreenTexture({ lit: board ? 5 : 0 });
  const nameList = useMemo(() => team.students.map((s) => s.text), []);
  return (
    <BraceletModel
      dims={dims}
      awake={awake}
      exploded={exploded}
      screenTexture={tex}
      names={names ? nameList : undefined}
      supervisor={names ? team.supervisor.name.text : undefined}
    />
  );
}

const q = new URLSearchParams(window.location.search);
const qNum = (k: string, dflt: number) => (q.has(k) ? Number(q.get(k)) : dflt);

export default function Lab() {
  const [dims, setDims] = useState<Dims>(DEFAULT_DIMS);
  const [awake, setAwake] = useState(qNum('awake', 1));
  const [exploded, setExploded] = useState(qNum('exploded', 0));
  const [board, setBoard] = useState(qNum('board', 1) > 0);
  const [names, setNames] = useState(qNum('names', 0) > 0);
  const cam = (q.get('cam') ?? '6,3,16').split(',').map(Number) as [number, number, number];
  const gl = useRef<THREE.WebGLRenderer | null>(null);

  const save = (w: number, h: number, type: 'image/png' | 'image/webp', file: string) => {
    const src = gl.current?.domElement;
    if (!src) return;
    const out = document.createElement('canvas');
    out.width = w;
    out.height = h;
    const ctx = out.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#F4F1EA';
    ctx.fillRect(0, 0, w, h);
    const s = Math.max(w / src.width, h / src.height);
    const dw = src.width * s;
    const dh = src.height * s;
    ctx.drawImage(src, (w - dw) / 2, (h - dh) / 2, dw, dh);
    out.toBlob(
      (blob) => {
        if (!blob) return;
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = file;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      },
      type,
      0.82,
    );
  };

  return (
    <div className={styles.lab} dir="ltr">
      <div className={styles.view}>
        <Canvas
          camera={{ fov: 30, position: cam }}
          dpr={[1, 2]}
          gl={{ preserveDrawingBuffer: true, antialias: true, alpha: true }}
          onCreated={({ gl: r }) => {
            r.toneMapping = THREE.ACESFilmicToneMapping;
            gl.current = r;
          }}
        >
          <SceneBase shadowY={-(dims.A + dims.strapT / 2) - 0.25} shadowFrames={Infinity} />
          <Model dims={dims} awake={awake > 0.5} exploded={exploded} board={board} names={names} />
          <OrbitControls makeDefault enableDamping />
        </Canvas>
      </div>
      <aside className={styles.panel}>
        <h1>/lab</h1>
        <label>
          awake <output>{awake}</output>
          <input type="range" min={0} max={1} step={1} value={awake} onChange={(e) => setAwake(+e.target.value)} />
        </label>
        <label>
          exploded <output>{exploded.toFixed(2)}</output>
          <input type="range" min={0} max={1} step={0.01} value={exploded} onChange={(e) => setExploded(+e.target.value)} />
        </label>
        <label className={styles.check}>
          <input type="checkbox" checked={board} onChange={(e) => setBoard(e.target.checked)} /> board on screen
        </label>
        <label className={styles.check}>
          <input type="checkbox" checked={names} onChange={(e) => setNames(e.target.checked)} /> engraved names
        </label>
        <hr />
        {RANGES.map(([k, min, max]) => (
          <label key={k}>
            {k} <output>{dims[k].toFixed(2)}</output>
            <input
              type="range"
              min={min}
              max={max}
              step={0.01}
              value={dims[k]}
              onChange={(e) => setDims((d) => ({ ...d, [k]: +e.target.value }))}
            />
          </label>
        ))}
        <button type="button" onClick={() => navigator.clipboard?.writeText(JSON.stringify(dims, null, 2))}>
          copy dims (paste into dims.ts)
        </button>
        <button type="button" onClick={() => setDims(DEFAULT_DIMS)}>
          reset dims
        </button>
        <hr />
        <button type="button" onClick={() => save(1200, 630, 'image/png', 'og.png')}>
          save og.png (1200×630)
        </button>
        <button type="button" onClick={() => save(1200, 1200, 'image/webp', 'poster.webp')}>
          save poster.webp (1200×1200)
        </button>
        <p>Put saved files in public/media/ and mark OG / POSTER as real in assets.ts.</p>
      </aside>
    </div>
  );
}
