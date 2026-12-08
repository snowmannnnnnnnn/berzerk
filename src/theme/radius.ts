/**
 * 4-zone concentric border radius helper.
 * Keeps nested UI elements (buttons, pills, inset cards) concentrically aligned
 * with their outer container by subtracting border width + padding, flooring at
 * half the outer radius, and easing back to ownRadius at wide spacing.
 */
export function getNestedRadius(
  outerRadius: number,
  borderWidth: number,
  padding: number,
  ownRadius: number = outerRadius
): number {
  if (outerRadius <= 0) return Math.max(0, Math.round(ownRadius));

  const d = Math.max(0, borderWidth + padding);
  const half = outerRadius / 2;

  // Zone 1: Tight spacing (0 <= d <= R_outer / 2) -> strictly concentric
  if (d <= half) {
    return Math.max(0, Math.round(outerRadius - d));
  }

  // Zone 2: Mid spacing (R_outer / 2 < d <= R_outer) -> hold floor at 50%
  if (d <= outerRadius) {
    return Math.round(half);
  }

  // Zone 3: Roomy spacing (R_outer < d < 2 * R_outer) -> ease smoothly to ownRadius
  if (d < outerRadius * 2) {
    const t = (d - outerRadius) / outerRadius;
    return Math.max(0, Math.round(half + t * (ownRadius - half)));
  }

  // Zone 4: Wide spacing (d >= 2 * R_outer) -> natural ownRadius
  return Math.max(0, Math.round(ownRadius));
}
