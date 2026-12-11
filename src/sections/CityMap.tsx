import { forwardRef } from 'react';
import { ICONS } from '../components/icons';
import styles from './CityMap.module.css';

/**
 * A simplified Cairo neighbourhood, drawn in code in the site's colours: blocks, streets,
 * a strip of the Nile, the school and the home. The teal light line runs along the route.
 * Coordinates are in a 1600×900 viewBox (same 16:9 frame as the zoom shots).
 */
export const MAP_W = 1600;
export const MAP_H = 900;
export const SCHOOL = { x: 360, y: 640 };
export const HOME = { x: 1250, y: 290 };
const ROUTE_PTS: Array<[number, number]> = [
  [SCHOOL.x, SCHOOL.y - 60],
  [SCHOOL.x, 520],
  [760, 520],
  [760, 420],
  [1040, 420],
  [1040, HOME.y],
  [HOME.x - 70, HOME.y],
];
const toPath = (pts: Array<[number, number]>) => pts.map(([x, y], i) => `${i ? 'L' : 'M'} ${x} ${y}`).join(' ');
/** School → home, and the fast way back. */
export const ROUTE = toPath(ROUTE_PTS);
export const ROUTE_BACK = toPath([...ROUTE_PTS].reverse());

const BLOCKS: Array<[number, number, number, number]> = [];
// a loose grid of blocks between the streets
const COLS = [60, 300, 520, 800, 1080, 1320];
const ROWS = [40, 200, 360, 560, 720];
COLS.forEach((x, i) =>
  ROWS.forEach((y, j) => {
    if ((i * 7 + j * 3) % 5 === 0) return; // a few squares and gaps
    const w = (COLS[i + 1] ?? 1560) - x - 44;
    const h = (ROWS[j + 1] ?? 880) - y - 44;
    if (w > 40 && h > 40) BLOCKS.push([x, y, w, h]);
  }),
);

function Building({ x, y, icon, label }: { x: number; y: number; icon: keyof typeof ICONS; label: string }) {
  return (
    <g transform={`translate(${x} ${y})`} data-building={label}>
      <rect x={-64} y={-64} width={128} height={128} rx={28} className={styles.building} />
      <g transform="translate(-30 -30) scale(2.5)" className={styles.buildingIcon}>
        {ICONS[icon].map((d) => (
          <path key={d} d={d} />
        ))}
      </g>
    </g>
  );
}

export const CityMap = forwardRef<SVGSVGElement, { className?: string }>(function CityMap({ className }, ref) {
  return (
    <svg ref={ref} className={[styles.map, className].filter(Boolean).join(' ')} viewBox={`0 0 ${MAP_W} ${MAP_H}`} aria-hidden="true">
      <rect width={MAP_W} height={MAP_H} className={styles.ground} />
      {/* the Nile */}
      <path d="M 1520 -20 C 1430 200, 1560 420, 1470 620 S 1500 860, 1440 940 L 1700 940 L 1700 -20 Z" className={styles.river} />
      {BLOCKS.map(([x, y, w, h]) => (
        <rect key={`${x}-${y}`} x={x} y={y} width={w} height={h} rx={18} className={styles.block} />
      ))}
      {/* a green square */}
      <rect x={560} y={600} width={190} height={130} rx={22} className={styles.park} />
      {/* the route under the light */}
      <path d={ROUTE} className={styles.road} />
      <path d={ROUTE} className={styles.lightGlow} data-light-glow pathLength={1} />
      <path d={ROUTE} className={styles.light} data-light pathLength={1} />
      <path d={ROUTE_BACK} className={styles.lightGlow} data-light-back-glow pathLength={1} />
      <path d={ROUTE_BACK} className={`${styles.light} ${styles.back}`} data-light-back pathLength={1} />
      <circle r={13} className={styles.dot} data-dot cx={SCHOOL.x} cy={SCHOOL.y - 60} />
      <Building x={SCHOOL.x} y={SCHOOL.y} icon="school" label="school" />
      <Building x={HOME.x} y={HOME.y} icon="home" label="home" />
    </svg>
  );
});
