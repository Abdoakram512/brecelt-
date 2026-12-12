/**
 * The site's colours for code that can't read CSS (Three.js materials, canvas textures).
 * Must match the custom properties at the top of styles/global.css.
 *
 * The idea: the child's world is silent (hush grey) until the bracelet lights it (sun yellow).
 * Ink is ballpoint-pen blue — the colour of every Egyptian school notebook.
 */
export const PALETTE = {
  hush: '#D9DADF',
  sun: '#FFD23F',
  ink: '#1D2799',
  paper: '#FFFFFF',
  mint: '#14C8A0',
  coral: '#FF5A4F',
  /** the bracelet's display glass */
  screen: '#0E1340',
  /** the bracelet's soft white shell */
  shell: '#F2F3F7',
} as const;

/** Canvas textures (bracelet screen, engraved names) use the site's display face at this weight. */
export const DISPLAY_FONT = '"Marhey", "Baloo Bhaijaan 2"';
export const DISPLAY_WEIGHT = 700;
/** The bracelet's own lettering: an LED dot-matrix face. */
export const LED_FONT = 'Handjet';
