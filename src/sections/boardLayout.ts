import type { IconName } from '../components/icons';
import { PALETTE } from '../core/palette';
import { site } from '../content/site';
import type { Txt } from '../content/types';

export type SectionId = 'problem' | 'journey' | 'inside' | 'team' | 'support';

export type BoardItem = {
  id: SectionId;
  label: Txt;
  icon: IconName;
  /** Tile colour. Each symbol has its own, like a child's colour-coded communication board. */
  tone: string;
  /** Box on the screen as fractions of the screen [left, top, width, height] (physical, top-left origin). */
  box: [number, number, number, number];
};

/**
 * The bracelet's needs-screen: 2×2 tiles + a bottom bar. The same boxes drive the
 * DOM buttons and the screen's CanvasTexture. RTL: the first tile sits top-right.
 */
const COL_R: [number, number] = [0.52, 0.42];
const COL_L: [number, number] = [0.06, 0.42];
const ROW_1: [number, number] = [0.05, 0.31];
const ROW_2: [number, number] = [0.39, 0.31];

export const BOARD: BoardItem[] = [
  { id: 'problem', label: site.board.tiles.why, icon: 'why', tone: '#FF9E95', box: [COL_R[0], ROW_1[0], COL_R[1], ROW_1[1]] },
  { id: 'journey', label: site.board.tiles.message, icon: 'message', tone: PALETTE.mint, box: [COL_L[0], ROW_1[0], COL_L[1], ROW_1[1]] },
  { id: 'inside', label: site.board.tiles.inside, icon: 'inside', tone: '#A9BCFF', box: [COL_R[0], ROW_2[0], COL_R[1], ROW_2[1]] },
  { id: 'team', label: site.board.tiles.team, icon: 'team', tone: PALETTE.paper, box: [COL_L[0], ROW_2[0], COL_L[1], ROW_2[1]] },
  { id: 'support', label: site.board.bar, icon: 'contact', tone: PALETTE.sun, box: [0.06, 0.74, 0.88, 0.21] },
];

/** Corner radius of a tile as a fraction of the screen width. */
export const TILE_RADIUS = 0.07;

export const SCREEN_BG = PALETTE.screen;

export const SECTION_IDS: SectionId[] = BOARD.map((b) => b.id);
