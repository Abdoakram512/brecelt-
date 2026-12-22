/**
 * Single source of truth for adaptive layout geometry shared between the 3D scene
 * (World, Hero, Wipe) and the CSS breakpoints.
 *
 * - Side-by-side (3D on left, copy on right): landscape viewports wider than 560px
 *   (desktops, landscape tablets, and landscape phones).
 * - Stacked (3D on top, copy on bottom): all portrait viewports (phones AND portrait
 *   tablets like iPad Mini / Air / Pro Portrait) and very narrow viewports (≤ 560px).
 */
export function isSideBySide(width: number, height: number): boolean {
  return width >= height && width > 560;
}

export function isShortLandscape(width: number, height: number): boolean {
  return isSideBySide(width, height) && height <= 540;
}
