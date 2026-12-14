// Screen-space framing for the journey camera (lens shift, so perspective
// stays true). Landscape: the boy reads centre-right, clear of the HUD chapter
// card (bottom-left) and the progress rail (right edge). Compact = the HUD's
// own breakpoint `(max-width: 760px), (max-aspect-ratio: 4/5)`: he sits
// upper-middle above the bottom ~38% card.
const clamp = (v, a, b) => Math.min(b, Math.max(a, v))
const lerp = (a, b, t) => a + (b - a) * t

export function framing(w, h) {
  const aspect = w / h
  const compact = w <= 760 || aspect <= 0.8
  // wider lens on narrow screens so the island isn't cropped
  const fov = compact ? 44 : clamp(lerp(44, 34, (aspect - 0.8) / 0.8), 34, 44)
  const offY = compact ? 0.17 : 0.045 // fraction of height (positive = subject moves up)
  return {
    aspect,
    compact,
    fov,
    offX: compact ? 0 : -0.085, // fraction of width (negative = subject moves right)
    offY,
    // where the subject lands vertically, in uv (0 = bottom), for the tilt-shift
    focusV: 0.5 + offY + 0.015,
    halfWScale: compact ? 0.66 : 1, // phones crop the rim decor a little
    elAdd: compact ? 0.07 : 0,
  }
}
