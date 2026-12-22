import { useMemo, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { site } from '../content/site';
import { team } from '../content/team';
import { scrollToChapter } from '../core/scroll';
import { playSound } from '../core/sound';
import { isShortLandscape, isSideBySide } from '../core/viewport';
import { local, range, smooth, story, teamSlotAt } from '../story/chapters';
import { partDots, partLabels, partLines, setStory, useStory } from '../story/state';
import { BraceletModel, partAnchor } from '../three/BraceletModel';
import { DEFAULT_DIMS } from '../three/dims';
import { nameFocusAngle } from '../three/EngravedStrap';
import { useScreenTexture } from '../three/ScreenTexture';
import { CHILD } from '../story/fill';
import { HERO, HERO_SCALE } from './layout';

const d = DEFAULT_DIMS;
const PARTS = site.inside.parts.map((p) => p.mesh);

type Callout = { i: number; ax: number; ay: number; w: number; h: number; x: number; y: number };
const GAP = 10; // between two labels
const REACH = 38; // from the farthest part to its row of labels
const EDGE = 12; // from the screen edge

/** Lays labels side by side along one axis, as close to their parts as they can be without touching. */
function pack(list: Callout[], axis: 'x' | 'y', lo: number, hi: number): void {
  const pos = (c: Callout) => (axis === 'x' ? c.ax : c.ay);
  const size = (c: Callout) => (axis === 'x' ? c.w : c.h);
  list.sort((a, b) => pos(a) - pos(b));
  let edge = lo;
  for (const c of list) {
    const want = Math.max(pos(c), edge + size(c) / 2);
    c[axis] = want;
    edge = want + size(c) / 2 + GAP;
  }
  edge = hi;
  for (let k = list.length - 1; k >= 0; k--) {
    const c = list[k]!;
    c[axis] = Math.min(c[axis], edge - size(c) / 2);
    edge = c[axis] - size(c) / 2 - GAP;
  }
  // final clamp so the first item never slips before `lo`
  edge = lo;
  for (const c of list) {
    c[axis] = Math.max(c[axis], edge + size(c) / 2);
    edge = c[axis] + size(c) / 2 + GAP;
  }
}

/**
 * Callouts for the parts: labels in a row above and a row below the bracelet (or a column each
 * side, when the parts spread up and down), never on top of each other, never over the words,
 * top chrome, or bottom dock.
 */
function layoutCallouts(items: Callout[], W: number, H: number): void {
  if (!items.length) return;
  const side = isSideBySide(W, H);
  const shortLand = isShortLandscape(W, H);
  const xs = items.map((c) => c.ax);
  const ys = items.map((c) => c.ay);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  // keep clear of the words on side-by-side screens (RTL: words occupy the right side)
  const left = EDGE;
  const right = side ? W * (shortLand ? 0.5 : W <= 1180 ? 0.53 : 0.58) : W - EDGE;
  // stay cleanly below the chapter rail and corner SoundToggle / Autoplay buttons
  const top = side ? (shortLand ? 62 : 128) : W >= 641 ? 136 : 120;
  // on stacked portrait screens, keep callouts strictly in the upper 3D half above the copy card
  const bottom = side ? (shortLand ? H - 64 : H - 108) : Math.min(H - 112, Math.round(H * (H < 700 ? 0.48 : 0.52)));
  const half = Math.floor(items.length / 2);
  const reach = shortLand || W <= 400 ? 20 : REACH;

  // use horizontal top/bottom rows only if parts are spread horizontally AND each row fits without crowding
  const availW = right - left;
  const totalW = items.reduce((s, c) => s + c.w, 0);
  const fitsHorizontal = totalW / 2 + half * GAP < availW - 8;

  if (x1 - x0 >= (y1 - y0) * 0.8 && fitsHorizontal) {
    const byY = [...items].sort((a, b) => a.ay - b.ay);
    const hTop = Math.max(...items.map((c) => c.h));
    const yTop = Math.max(top + hTop / 2, Math.min(bottom - hTop * 1.8, y0 - reach - hTop / 2));
    const yBot = Math.min(bottom - hTop / 2, Math.max(yTop + hTop + GAP, y1 + reach + hTop / 2));
    byY.slice(0, half).forEach((c) => (c.y = yTop));
    byY.slice(half).forEach((c) => (c.y = yBot));
    pack(byY.slice(0, half), 'x', left, right);
    pack(byY.slice(half), 'x', left, right);
  } else {
    const byX = [...items].sort((a, b) => a.ax - b.ax);
    const wL = Math.max(...byX.slice(0, half).map((c) => c.w));
    const wR = Math.max(...byX.slice(half).map((c) => c.w));
    const xL = Math.max(left + wL / 2, x0 - reach - wL / 2);
    const xR = Math.min(right - wR / 2, Math.max(xL + wL / 2 + wR / 2 + GAP, x1 + reach + wR / 2));
    byX.slice(0, half).forEach((c) => (c.x = xL));
    byX.slice(half).forEach((c) => (c.x = xR));
    pack(byX.slice(0, half), 'y', top, bottom);
    pack(byX.slice(half), 'y', top, bottom);
  }
}

/**
 * The bracelet on its own floating stage. Scroll assembles it (build), wakes it (light),
 * takes it apart (inside) and turns it like a ring on a stand to show the engraved names (team).
 */
export function Hero() {
  // on waking, the screen greets its owner by name before showing the board
  const [greet, setGreet] = useState(false);
  // the strap: plain while it is being built, the visitor's name once it is theirs, the team's at the end
  const [strap, setStrap] = useState<'blank' | 'owner' | 'team'>('blank');
  // the bracelet is the child's: it greets him by name, and his name is engraved on the strap
  const tex = useScreenTexture({ lit: 5, greeting: greet ? { hello: site.story.light.screenHello.text, name: CHILD } : null });
  const names = useMemo(() => team.students.map((s) => s.text), []);
  const highlight = useStory((s) => s.name);
  const focusAngle = useMemo(() => nameFocusAngle(highlight, names.length, d), [highlight, names.length]);
  const live = useRef({ awake: false, exploded: 1 }).current;
  const spin = useRef<THREE.Group>(null);
  const lay = useRef<THREE.Group>(null);
  const stage = useRef<THREE.Mesh>(null);
  const teamRot = useRef(-0.9);
  const { camera, size } = useThree();
  const v = useMemo(() => new THREE.Vector3(), []);

  useFrame(({ clock }, dt) => {
    const p = story.smooth;
    const t = clock.elapsedTime;
    // build: the parts fly together · inside: they come apart again · team: back together
    const lb = local(p, 'build');
    const li = local(p, 'inside');
    let ex = 1 - smooth(range(lb, 0.05, 0.75));
    if (li > -0.15) ex = smooth(range(li, 0.02, 0.6)) * (1 - smooth(range(li, 1.0, 1.15)));
    live.exploded = ex;
    live.awake = local(p, 'light') > 0.02;
    const g = local(p, 'light') > 0.0 && local(p, 'light') < 0.3;
    if (g !== greet) setGreet(g);
    const s = local(p, 'team') > -0.05 ? 'team' : local(p, 'light') > 0 ? 'owner' : 'blank';
    if (s !== strap) setStrap(s);

    const wide = isSideBySide(size.width, size.height);
    const wInside = range(li, -0.1, 0.12) * (1 - range(li, 0.95, 1.12));
    const wTeam = range(local(p, 'team'), -0.1, 0.15);
    const idle = Math.sin(t * 0.5) * 0.22;
    const buildSpin = (1 - smooth(range(lb, 0, 0.85))) * 2.2 * (p < 4 ? 1 : 0);
    const insideY = wide ? Math.PI / 2 - 0.55 : 0;
    const insideX = wide ? 0.12 : -Math.PI / 2 + 0.32;
    const autoTeamSpin = local(p, 'team') * Math.PI * 1.6 + t * 0.12 - 0.9;
    let targetTeamY = autoTeamSpin;
    if (focusAngle !== null) {
      // Shortest angular path from current rotation to the selected name on the strap
      const diff = Math.atan2(Math.sin(focusAngle - teamRot.current), Math.cos(focusAngle - teamRot.current));
      targetTeamY = teamRot.current + diff;
    }
    teamRot.current = THREE.MathUtils.damp(teamRot.current, targetTeamY, focusAngle !== null ? 6.5 : 3.5, Math.min(dt, 0.05));
    if (spin.current) {
      spin.current.rotation.y = (idle + buildSpin) * (1 - wInside - wTeam) + insideY * wInside + teamRot.current * wTeam;
      spin.current.rotation.x = 0.1 * (1 - wInside - wTeam) + insideX * wInside;
      spin.current.position.y = Math.sin(t * 0.9) * 0.06 * (1 - wInside);
      // taken apart it is wide: on wide screens slide it away from the words
      spin.current.position.x = wide ? -0.85 * smooth(wInside) : 0;
    }
    if (lay.current) lay.current.rotation.z = (Math.PI / 2) * smooth(wTeam);
    if (stage.current) stage.current.rotation.y = t * 0.1;

    // inside: callouts for the parts
    const show = wInside > 0.6 && ex > 0.35;
    const alpha = String(range(ex, 0.35, 0.6));
    const vpKey = `${Math.round(size.width)}x${Math.round(size.height)}`;
    const items: Callout[] = [];
    PARTS.forEach((part, i) => {
      const el = partLabels[i];
      const line = partLines[i];
      const dot = partDots[i];
      if (!el) return;
      if (!show || !lay.current) {
        el.style.opacity = '0';
        line?.setAttribute('opacity', '0');
        dot?.setAttribute('opacity', '0');
        return;
      }
      const a = partAnchor(part, d, ex);
      v.set(a[0], a[1], a[2]);
      lay.current.localToWorld(v);
      v.project(camera);
      // re-measure whenever the viewport size/orientation changes
      if (!el.dataset.w || el.dataset.w === '0' || el.dataset.vp !== vpKey) {
        el.dataset.w = String(el.offsetWidth);
        el.dataset.h = String(el.offsetHeight);
        el.dataset.vp = vpKey;
      }
      items.push({ i, ax: (v.x * 0.5 + 0.5) * size.width, ay: (-v.y * 0.5 + 0.5) * size.height, w: Number(el.dataset.w), h: Number(el.dataset.h), x: 0, y: 0 });
    });
    layoutCallouts(items, size.width, size.height);
    for (const c of items) {
      const el = partLabels[c.i]!;
      el.style.opacity = alpha;
      el.style.transform = `translate(${c.x.toFixed(1)}px, ${c.y.toFixed(1)}px) translate(-50%, -50%)`;
      // the line leaves the label from its nearest edge
      const vertical = Math.abs(c.y - c.ay) > Math.abs(c.x - c.ax) * 0.6;
      const ex2 = vertical ? c.x : c.x + Math.sign(c.ax - c.x) * (c.w / 2);
      const ey2 = vertical ? c.y + Math.sign(c.ay - c.y) * (c.h / 2) : c.y;
      const line = partLines[c.i];
      const dot = partDots[c.i];
      if (line) {
        line.setAttribute('x1', c.ax.toFixed(1));
        line.setAttribute('y1', c.ay.toFixed(1));
        line.setAttribute('x2', ex2.toFixed(1));
        line.setAttribute('y2', ey2.toFixed(1));
        line.setAttribute('opacity', alpha);
      }
      if (dot) {
        dot.setAttribute('cx', c.ax.toFixed(1));
        dot.setAttribute('cy', c.ay.toFixed(1));
        dot.setAttribute('opacity', alpha);
      }
    }
  });

  return (
    <group position={HERO.toArray()}>
      <mesh ref={stage} position={[0, -1.9, 0]} receiveShadow>
        <cylinderGeometry args={[1.05, 1.12, 0.14, 64]} />
        <meshStandardMaterial color="#cfd5e6" roughness={0.85} />
      </mesh>
      <group ref={spin} scale={HERO_SCALE}>
        <group ref={lay}>
          <BraceletModel
            live={live}
            screenTexture={tex}
            names={strap === 'team' ? names : []}
            ownerName={strap === 'owner' ? CHILD : null}
            supervisor={team.supervisor.name.text}
            highlightName={highlight < names.length ? highlight : -1}
            onNameClick={(i) => {
              playSound('A2');
              setStory({ name: i });
              scrollToChapter('team', teamSlotAt(i, names.length + 1));
            }}
            onClaspClick={() => {
              playSound('A2');
              setStory({ name: names.length });
              scrollToChapter('team', teamSlotAt(names.length, names.length + 1));
            }}
          />
        </group>
      </group>
    </group>
  );
}
