// Procedural, smooth-shaded "toy" shapes built from rings (surfaces of
// revolution with per-angle wobble), with baked vertex colours. Everything here
// returns plain BufferGeometry to be merged into a few draw calls.
import * as THREE from 'three'
import { FLAT_R, outlineRadius } from './worldLayout'
import { PALETTE } from './palette'

const TAU = Math.PI * 2
const _c = new THREE.Color()
const _d = new THREE.Color()
const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

// rings: [{ pole?: bool, at(theta) -> [x, y, z], color(theta, x, y, z) -> THREE.Color }]
// Rings run from a top pole outward/downward; every quad is wound so faces
// point "outside", and the seam is shared so normals stay smooth all round.
export function buildRings(rings, N) {
  const pos = []
  const col = []
  const idx = []
  const start = []
  let count = 0
  for (const ring of rings) {
    start.push(count)
    const n = ring.pole ? 1 : N
    for (let j = 0; j < n; j++) {
      const th = (j / N) * TAU
      const p = ring.at(th)
      pos.push(p[0], p[1], p[2])
      const c = ring.color(th, p[0], p[1], p[2])
      col.push(c.r, c.g, c.b)
      count++
    }
  }
  for (let k = 0; k < rings.length - 1; k++) {
    const A = rings[k]
    const B = rings[k + 1]
    for (let j = 0; j < N; j++) {
      const j1 = (j + 1) % N
      const a0 = A.pole ? start[k] : start[k] + j
      const a1 = A.pole ? start[k] : start[k] + j1
      const b0 = B.pole ? start[k + 1] : start[k + 1] + j
      const b1 = B.pole ? start[k + 1] : start[k + 1] + j1
      if (!B.pole) idx.push(a0, b1, b0)
      if (!A.pole) idx.push(a0, a1, b1)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

// Simple lathe from a 2D profile [[r, y], ...] (r = 0 at either end = pole),
// coloured by a function of the profile index / height.
export function lathe(profile, N, colorAt) {
  return buildRings(
    profile.map(([r, y], k) => ({
      pole: r === 0,
      at: (th) => [Math.cos(th) * r, y, Math.sin(th) * r],
      color: (th, x, yy) => colorAt(k, yy, th),
    })),
    N
  )
}

const C = (hex) => new THREE.Color(hex)
const GRASS = C(PALETTE.grass)
const GRASS_DARK = C(PALETTE.grassDark)
const GRASS_LIP = C(PALETTE.grassLip)
const SOIL = C(PALETTE.soil)
const SOIL_MID = C(PALETTE.soilMid)
const SOIL_DARK = C(PALETTE.soilDark)
const ROCK = C(PALETTE.rock)
const PATH = C(PALETTE.path)
const PATH_EDGE = C(PALETTE.pathEdge)

// Grass tint drifts a little per island (fresh spring green for childhood,
// cooler minty teal for the grown-up chapters).
const GRASS_TINTS = ['#a6e0a4', '#9edca0', '#a3dcae', '#9fd8b0', '#96d4ae', '#8fceb0', '#8acbb2'].map(C)

// A floating island: domed grass cap with a rounded overhanging lip, over a
// plum earth body that tapers into a layered, stalactite-like point.
//   isl: { x, y?, z, R, phases, amps, depth, lean, seed }  (see worldLayout)
//   opts.flatR: radius of the perfectly flat top (props live inside it)
export function islandGeometry(isl, { flatR = FLAT_R, N = 72, tint = GRASS } = {}) {
  const ox = isl.x
  const oy = isl.y ?? 0
  const oz = isl.z
  const k = Math.min(1, isl.R / 3.8) // lip + drop scale for small islets
  const Rt = (th) => outlineRadius(isl, th)
  const ph = (isl.seed % 97) * 0.37
  const grassTint = tint

  // ---- grass cap --------------------------------------------------------
  const rings = []
  const grassColor = (th, x, y, z, rim) => {
    // soft mottling so the lawn doesn't look like flat plastic
    const n = Math.sin(x * 0.9 + ph) * Math.sin(z * 1.1 - ph) * 0.5 + 0.5
    _c.copy(grassTint).lerp(GRASS_DARK, 0.12 * n + rim * 0.5)
    return _c
  }
  rings.push({ pole: true, at: () => [ox, oy, oz], color: (th, x, y, z) => grassColor(th, x, y, z, 0) })
  for (const r of [0.75, 1.5, 2.25].map((v) => (v * flatR) / 3).concat([flatR])) {
    rings.push({
      at: (th) => [ox + Math.cos(th) * r, oy, oz + Math.sin(th) * r],
      color: (th, x, y, z) => grassColor(th, x, y, z, 0),
    })
  }
  // roll-off from the flat top to the rim
  for (const s of [0.3, 0.55, 0.75, 0.9, 1.0]) {
    rings.push({
      at: (th) => {
        const r = flatR + (Rt(th) - flatR) * s
        return [ox + Math.cos(th) * r, oy - 0.17 * k * s * s, oz + Math.sin(th) * r]
      },
      color: (th, x, y, z) => grassColor(th, x, y, z, s * s * 0.6),
    })
  }
  // the rounded lip, curling back under
  const LIP = [
    [0.045, -0.235, 0.75],
    [0.06, -0.3, 0.9],
    [0.04, -0.36, 1],
    [-0.02, -0.405, 1],
    [-0.12, -0.43, 1],
    [-0.4, -0.445, 1],
  ]
  for (const [dr, y, w] of LIP) {
    rings.push({
      at: (th) => {
        const r = Rt(th) + dr * k
        return [ox + Math.cos(th) * r, oy + y * k, oz + Math.sin(th) * r]
      },
      color: () => _c.copy(GRASS_DARK).lerp(GRASS_LIP, w),
    })
  }
  const cap = buildRings(rings, N)

  // ---- earth body -------------------------------------------------------
  const [lx, lz] = isl.lean
  const EARTH = [
    [0.975, -0.36],
    [0.955, -0.6],
    [0.92, -0.85],
    [0.875, -1.08],
    [0.84, -1.22],
    [0.8, -1.3],
    [0.775, -1.5],
    [0.735, -1.75],
    [0.69, -1.95],
    [0.645, -2.06],
    [0.6, -2.14],
    [0.56, -2.38],
    [0.49, -2.72],
    [0.41, -3.06],
    [0.32, -3.42],
    [0.23, -3.8],
    [0.14, -4.15],
    [0.07, -4.45],
    [0, -4.62],
  ]
  const bottom = -4.62
  const earthColor = (u, yRaw, th) => {
    // u: 0 at the top of the body .. 1 at the tip
    _c.copy(SOIL).lerp(SOIL_MID, smooth(0.04, 0.35, u))
    _c.lerp(SOIL_DARK, smooth(0.35, 0.95, u))
    // pale rock strata at the two ledges, slightly broken up around the island
    const band =
      Math.max(0, 1 - Math.abs(yRaw + 1.26) / 0.1) + Math.max(0, 1 - Math.abs(yRaw + 2.1) / 0.1) * 0.8
    const broken = 0.55 + 0.45 * Math.sin(th * 5 + ph)
    _d.copy(ROCK)
    _c.lerp(_d, Math.min(1, band) * 0.55 * broken)
    return _c
  }
  const earthRings = EARTH.map(([f, yRaw]) => {
    const yy = yRaw <= -0.36 ? -0.36 + (yRaw + 0.36) * isl.depth : yRaw
    const u = (yRaw + 0.36) / (bottom + 0.36)
    const pole = f === 0
    const lean = u * u
    return {
      pole,
      at: (th) => {
        const amp = 0.07 * smooth(0.02, 0.25, u)
        const n =
          1 +
          amp *
            (Math.sin(3 * th + 1.3 * yRaw + ph) * 0.55 +
              Math.sin(7 * th - 2.1 * yRaw + ph * 2) * 0.3 +
              Math.sin(13 * th + 3.7 * yRaw) * 0.15)
        const r = pole ? 0 : Rt(th) * f * n
        return [ox + Math.cos(th) * r + lx * lean * k, oy + yy * k, oz + Math.sin(th) * r + lz * lean * k]
      },
      color: (th) => earthColor(u, yRaw, th),
    }
  })
  const body = buildRings(earthRings, N)
  return [cap, body]
}

// A small hanging stalactite under an island.
export function stalactite(x, y, z, len, rad, N = 14) {
  const prof = [
    [rad, 0],
    [rad * 0.92, -len * 0.18],
    [rad * 0.7, -len * 0.42],
    [rad * 0.45, -len * 0.68],
    [rad * 0.18, -len * 0.9],
    [0, -len],
  ]
  const g = lathe(prof, N, (k2) => _c.copy(SOIL_MID).lerp(SOIL_DARK, k2 / (prof.length - 1)))
  g.translate(x, y, z)
  return g
}

// Path stones. Inset pavers sit flush in the lawn; floating stepping stones
// carry a little rocky drip underneath.
export function paverGeometry(r) {
  return lathe(
    [
      [0, 0.014],
      [r * 0.6, 0.014],
      [r * 0.92, 0.01],
      [r, -0.01],
      [r * 0.96, -0.04],
      [0, -0.04],
    ],
    16,
    (k2) => (k2 <= 1 ? _c.copy(PATH) : _c.copy(PATH).lerp(PATH_EDGE, 0.7))
  )
}

export function steppingStoneGeometry(r) {
  return lathe(
    [
      [0, 0.0],
      [r * 0.55, 0.0],
      [r * 0.88, -0.012],
      [r, -0.05],
      [r * 0.99, -0.1],
      [r * 0.92, -0.15],
      [r * 0.76, -0.2],
      [r * 0.52, -0.25],
      [r * 0.26, -0.29],
      [0, -0.3],
    ],
    18,
    (k2) => {
      if (k2 <= 2) return _c.copy(PATH)
      if (k2 <= 4) return _c.copy(PATH_EDGE).lerp(ROCK, (k2 - 3) * 0.5)
      return _c.copy(ROCK).lerp(SOIL_MID, (k2 - 5) / 4)
    }
  )
}

// ---- Foliage ---------------------------------------------------------------
// Rounded cone for toy pine trees (stacked tiers).
export function pineTier(w, h, N = 16) {
  return lathe(
    [
      [0, h],
      [w * 0.12, h * 0.94],
      [w * 0.5, h * 0.62],
      [w * 0.88, h * 0.22],
      [w, h * 0.08],
      [w * 0.92, 0],
      [w * 0.5, -h * 0.03],
      [0, -h * 0.03],
    ],
    N,
    () => _c.set('#ffffff')
  )
}

export { GRASS_TINTS, smooth }
