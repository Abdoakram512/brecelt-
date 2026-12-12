import { useMemo, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { site } from '../content/site';
import { team } from '../content/team';
import { local, range, smooth, story } from '../story/chapters';
import { partLabels, setStory, useStory } from '../story/state';
import { BraceletModel, partAnchor } from '../three/BraceletModel';
import { DEFAULT_DIMS } from '../three/dims';
import { useScreenTexture } from '../three/ScreenTexture';
import { CHILD } from '../story/fill';
import { HERO, HERO_SCALE } from './layout';

const d = DEFAULT_DIMS;
const PARTS = site.inside.parts.map((p) => p.mesh);
/** Nudge each label off its part so it doesn't cover it (model units). */
const LABEL_OFFSET: Record<string, [number, number, number]> = {
  screen: [0, d.screenH / 2 + 0.5, 0],
  led_ring: [0, 0.55, 0],
  motor: [0, 0.7, 0],
  battery: [0, -0.7, 0],
  chip: [0, 0.6, 0],
  strap: [0, -0.6, 0],
};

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
  const live = useRef({ awake: false, exploded: 1 }).current;
  const spin = useRef<THREE.Group>(null);
  const lay = useRef<THREE.Group>(null);
  const stage = useRef<THREE.Mesh>(null);
  const { camera, size } = useThree();
  const v = useMemo(() => new THREE.Vector3(), []);
  const off = useMemo(() => new THREE.Vector3(), []);

  useFrame(({ clock }) => {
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

    const wide = size.width >= size.height;
    const wInside = range(li, -0.1, 0.12) * (1 - range(li, 0.95, 1.12));
    const wTeam = range(local(p, 'team'), -0.1, 0.15);
    const idle = Math.sin(t * 0.5) * 0.22;
    const buildSpin = (1 - smooth(range(lb, 0, 0.85))) * 2.2 * (p < 4 ? 1 : 0);
    const insideY = wide ? Math.PI / 2 - 0.55 : 0;
    const insideX = wide ? 0.12 : -Math.PI / 2 + 0.32;
    const teamSpin = local(p, 'team') * Math.PI * 1.6 + t * 0.12 - 0.9;
    if (spin.current) {
      spin.current.rotation.y = (idle + buildSpin) * (1 - wInside - wTeam) + insideY * wInside + teamSpin * wTeam;
      spin.current.rotation.x = 0.1 * (1 - wInside - wTeam) + insideX * wInside;
      spin.current.position.y = Math.sin(t * 0.9) * 0.06 * (1 - wInside);
    }
    if (lay.current) lay.current.rotation.z = (Math.PI / 2) * smooth(wTeam);
    if (stage.current) stage.current.rotation.y = t * 0.1;

    // inside: pin each DOM label on its part
    const show = wInside > 0.6 && ex > 0.35;
    PARTS.forEach((part, i) => {
      const el = partLabels[i];
      if (!el) return;
      if (!show || !lay.current) {
        el.style.opacity = '0';
        return;
      }
      const a = partAnchor(part, d, ex);
      const o = LABEL_OFFSET[part] ?? [0, 0, 0];
      v.set(a[0], a[1], a[2]).add(off.set(o[0], o[1] * ex, o[2]));
      lay.current.localToWorld(v);
      v.project(camera);
      const x = (v.x * 0.5 + 0.5) * size.width;
      const y = (-v.y * 0.5 + 0.5) * size.height;
      el.style.opacity = String(range(ex, 0.35, 0.6));
      el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%)`;
    });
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
            highlightName={highlight}
            onNameClick={(i) => setStory({ name: i })}
          />
        </group>
      </group>
    </group>
  );
}
