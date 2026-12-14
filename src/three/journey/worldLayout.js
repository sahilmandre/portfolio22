// Shared layout of the floating-island world: island outlines, the stepping-
// stone path between them and where the rim decor goes. Pure data (no React),
// so Islands / Scenery / Clouds all agree on the same shapes.
import { STATIONS } from './journeyPath'

// Every island top is exactly flat (y = 0) out to FLAT_R from its station
// centre; beyond that it rolls off into a rounded grass lip at ~R.
export const FLAT_R = 3.0

// Small deterministic PRNG (mulberry32) so the world looks hand-placed but is
// identical on every load.
export function rand(seed) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const TAU = Math.PI * 2

function makeOutline(r, R) {
  return {
    R,
    phases: [r() * TAU, r() * TAU, r() * TAU],
    amps: [0.03 + r() * 0.02, 0.02 + r() * 0.015, 0.01 + r() * 0.008],
  }
}

// Outline radius at polar angle theta (x = cos, z = sin) for an island.
export function outlineRadius(isl, theta) {
  const [p1, p2, p3] = isl.phases
  const [a1, a2, a3] = isl.amps
  return isl.R * (1 + a1 * Math.sin(2 * theta + p1) + a2 * Math.sin(3 * theta + p2) + a3 * Math.sin(5 * theta + p3))
}

// One island per chapter. depth: how far the rocky underside hangs down.
export const ISLANDS = STATIONS.map((s, i) => {
  const r = rand(1013 + i * 7919)
  return {
    id: s.id,
    x: s.x,
    z: s.z ?? 0,
    ...makeOutline(r, 3.8 + r() * 0.15),
    depth: 0.95 + r() * 0.35,
    lean: [(r() - 0.5) * 1.1, (r() - 0.5) * 1.1],
    seed: 31 + i * 101,
  }
})

// Little decorative islets drifting in the background (and a few far below),
// so the world reads as a sky full of floating land, not a row of plates.
export const ISLETS = (() => {
  const r = rand(4242)
  const spots = [
    [-36, -12, 0.2, 1.5],
    [-25, -17, 0.9, 1.9],
    [-14, -11, -1.4, 1.0],
    [-5, -19, 0.4, 2.2],
    [5, -12, -0.6, 1.1],
    [15, -17, 1.0, 1.7],
    [25, -11, -1.2, 1.2],
    [35, -16, 0.5, 2.0],
    [-31, 7, -5.2, 0.9],
    [-12, 8, -6.0, 1.1],
    [6, 7.5, -5.4, 0.8],
    [24, 8, -5.8, 1.0],
    [42, -6, 0.6, 1.3],
    [-44, -7, 0.4, 1.2],
  ]
  return spots.map(([x, z, y, R], i) => ({
    x: x + (r() - 0.5) * 2,
    z,
    y,
    ...makeOutline(r, R),
    depth: 0.6 + r() * 0.5,
    lean: [(r() - 0.5) * 0.4, (r() - 0.5) * 0.4],
    seed: 900 + i * 37,
    tree: r() > 0.35,
  }))
})()

// The walking path: straight legs from one station centre to the next.
// Stones are laid every ~0.78 along each leg. On an island's flat top they are
// inset pavers; out over the gap they become floating stepping stones.
export const LEGS = ISLANDS.slice(0, -1).map((A, i) => {
  const B = ISLANDS[i + 1]
  const dx = B.x - A.x
  const dz = B.z - A.z
  const L = Math.hypot(dx, dz)
  return { A, B, L, ux: dx / L, uz: dz / L, i }
})

// Station floors drawn by the props (local rects) that pavers must not overlap.
const PAVER_EXCLUDE = { football: { x: [-2.05, 2.05], z: [-0.72, 1.65] } }
const excluded = (isl, x, z) => {
  const e = PAVER_EXCLUDE[isl.id]
  if (!e) return false
  const lx = x - isl.x
  const lz = z - isl.z
  return lx > e.x[0] && lx < e.x[1] && lz > e.z[0] && lz < e.z[1]
}

export const PATH_STONES = (() => {
  const out = []
  for (const leg of LEGS) {
    const r = rand(700 + leg.i * 13)
    const step = 0.78
    let k = 0
    for (let s = 1.25; s <= leg.L - 1.25 + 1e-6; s += step, k++) {
      const onIsland = s < FLAT_R - 0.15 || leg.L - s < FLAT_R - 0.15
      // a gentle hand-placed wobble across the lane
      const side = Math.sin(k * 1.7 + leg.i) * 0.07 + (r() - 0.5) * 0.05
      const x = leg.A.x + leg.ux * s - leg.uz * side
      const z = leg.A.z + leg.uz * s + leg.ux * side
      if (onIsland && (excluded(leg.A, x, z) || excluded(leg.B, x, z))) continue
      out.push({
        x,
        z,
        r: onIsland ? 0.27 + r() * 0.05 : 0.38 + r() * 0.05,
        kind: onIsland ? 'inset' : 'float',
        rot: r() * TAU,
      })
    }
  }
  return out
})()

// Street lamps: one at each end of every bridge, just off the lane on the far
// (-z) side so they never stand between the camera and the boy.
export const LAMPS = LEGS.flatMap((leg) => {
  const off = -0.62
  const at = (s) => ({
    x: leg.A.x + leg.ux * s - leg.uz * off,
    z: leg.A.z + leg.uz * s + leg.ux * off,
  })
  return [at(FLAT_R + 0.2), at(leg.L - FLAT_R - 0.2)]
})

// Directions (polar angle) of the path lanes leaving each island, so rim decor
// keeps clear of them.
export function laneAngles(i) {
  const out = []
  const I = ISLANDS[i]
  if (i > 0) out.push(Math.atan2(ISLANDS[i - 1].z - I.z, ISLANDS[i - 1].x - I.x))
  if (i < ISLANDS.length - 1) out.push(Math.atan2(ISLANDS[i + 1].z - I.z, ISLANDS[i + 1].x - I.x))
  return out
}

// Height of island `isl`'s grass at polar (theta, d) from its centre: flat to
// FLAT_R, then the gentle roll-off toward the rim.
export function groundY(isl, theta, d) {
  if (d <= FLAT_R) return 0
  const s = Math.min(1, (d - FLAT_R) / (outlineRadius(isl, theta) - FLAT_R))
  return -0.17 * s * s
}

export const angleDist = (a, b) => {
  let d = (a - b) % TAU
  if (d > Math.PI) d -= TAU
  if (d < -Math.PI) d += TAU
  return Math.abs(d)
}
