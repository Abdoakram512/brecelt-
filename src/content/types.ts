/**
 * Every piece of copy is a Txt. `placeholder: true` means it must be replaced or
 * confirmed before hand-over (dashed outline in dev, console warning in production).
 */
export type Txt = {
  readonly text: string;
  readonly placeholder: boolean;
};

/** Text written in PLAN.md by the owner. */
export const final = (text: string): Txt => ({ text, placeholder: false });

/** A placeholder value listed in PLAN.md («البيانات المؤقتة») — replace before hand-over. */
export const temp = (text: string): Txt => ({ text, placeholder: true });

/**
 * Copy the plan does not provide yet. Rendered as a visible English marker so
 * nothing Arabic is invented; the hint says what belongs there.
 */
export const todo = (hint: string): Txt => ({ text: `[[TODO: ${hint}]]`, placeholder: true });

/**
 * Functional micro-copy (labels for buttons / screen readers) that the plan does
 * not spell out. Claude's suggestion, kept marked as a placeholder for the owner to approve.
 */
export const proposed = (text: string): Txt => ({ text, placeholder: true });
