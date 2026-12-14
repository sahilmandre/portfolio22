// Backdrop architecture for the station dioramas: soft, rounded toy buildings
// that grow with the story: schoolhouse -> campus -> friendly studio ->
// corporate block -> the tall twisting tower. Generic forms only: colour, scale
// and silhouette carry the identity (no names, logos or trademarks).
//
// Each builder pushes parts into a bucket in its own local space: ground at
// y=0, centred on x, facade facing +z. Stations place them with put().
import { G, P, put, bucket, C } from './stations/kit'
import { flowers } from '../models'

const PI = Math.PI

// A cottage window: white frame, glass (lights up at night), cross mullions,
// a cartoon glint, a sill and (optionally) a flower box. Faces +z at origin.
function cottageWindow({ w = 0.34, h = 0.42, box = true } = {}) {
  const b = bucket()
  b.body.push(
    P(G.box(w + 0.08, h + 0.08, 0.03, 0.015), C.white, [0, 0, 0.005]),
    P(G.box(0.024, h, 0.012, 0.005), C.white, [0, 0, 0.034]),
    P(G.box(w, 0.024, 0.012, 0.005), C.white, [0, 0, 0.034]),
    P(G.box(0.022, h * 0.32, 0.004, 0.002), '#ffffff', [-w * 0.26, h * 0.2, 0.033], [0, 0, 0.6]),
    P(G.box(w + 0.12, 0.035, 0.08, 0.012), C.white, [0, -h / 2 - 0.045, 0.04])
  )
  b.glass.push(P(G.box(w, h, 0.03, 0.012), null, [0, 0, 0.016]))
  if (box) {
    b.body.push(P(G.box(w + 0.04, 0.08, 0.09, 0.025), C.wood, [0, -h / 2 - 0.11, 0.07]))
    flowers(b, { x: 0, z: 0.07, y: -h / 2 - 0.075, n: 5, spread: w * 0.42 })
  }
  return b
}

// ---- School: cream schoolhouse with a bell tower and clock ---------------------
export function schoolhouse(b) {
  const W = 2.0
  const D = 0.9
  const top = 1.2 // wall top
  const ridge = 1.7
  const a = Math.atan((ridge - top) / (D / 2 + 0.03))
  b.body.push(
    P(G.box(W + 0.16, 0.12, D + 0.16, 0.04), C.stone, [0, 0.06, 0]),
    P(G.box(W, top - 0.15, D, 0.05), C.cream, [0, 0.12 + (top - 0.15) / 2, 0]),
    P(G.box(W + 0.06, 0.06, D + 0.06, 0.03), C.white, [0, top - 0.02, 0]),
    P(G.prism(D + 0.06, ridge - top, W), C.cream, [0, top, 0]),
    // corner trims
    P(G.box(0.08, top - 0.15, 0.08, 0.03), C.white, [-W / 2, 0.12 + (top - 0.15) / 2, D / 2]),
    P(G.box(0.08, top - 0.15, 0.08, 0.03), C.white, [W / 2, 0.12 + (top - 0.15) / 2, D / 2]),
    P(G.box(0.08, top - 0.15, 0.08, 0.03), C.white, [W / 2, 0.12 + (top - 0.15) / 2, -D / 2])
  )
  // Gable roof: two slabs meeting at a rounded ridge.
  const L = 0.94
  const sc = 0.44
  for (const s of [1, -1]) {
    const z = s * (sc * Math.cos(a) + 0.035 * Math.sin(a))
    const y = ridge - sc * Math.sin(a) + 0.035 * Math.cos(a)
    b.body.push(P(G.box(W + 0.3, 0.07, L, 0.03), C.roof, [0, y, z], [s * a, 0, 0]))
    // soft tile courses
    for (const d of [0.26, 0.5, 0.74]) {
      const zz = s * (d * Math.cos(a) + 0.08 * Math.sin(a))
      const yy = ridge - d * Math.sin(a) + 0.08 * Math.cos(a)
      b.body.push(P(G.box(W + 0.26, 0.024, 0.07, 0.012), '#d96f66', [0, yy, zz], [s * a, 0, 0]))
    }
  }
  b.body.push(P(G.cyl(0.055, 0.055, W + 0.34, 18), '#d4685f', [0, ridge + 0.05, 0], [0, 0, PI / 2]))

  // Door, steps and a little porch canopy
  const fz = D / 2
  b.body.push(
    P(G.box(0.5, 0.72, 0.04, 0.02), C.white, [0, 0.48, fz + 0.01]),
    P(G.box(0.4, 0.64, 0.04, 0.02), '#b97a4a', [0, 0.44, fz + 0.025]),
    P(G.box(0.03, 0.56, 0.006, 0.003), '#a56a3f', [0, 0.42, fz + 0.047]),
    P(G.sph(0.024, 12, 8), C.gold, [0.13, 0.42, fz + 0.05]),
    P(G.tor(0.064, 0.012, PI * 2, 24, 8), C.white, [0, 0.62, fz + 0.047]),
    P(G.box(0.66, 0.06, 0.3, 0.02), C.stoneDark, [0, 0.03, fz + 0.2]),
    P(G.box(0.7, 0.045, 0.3, 0.02), C.roof, [0, 0.88, fz + 0.13], [0.2, 0, 0]),
    P(G.box(0.04, 0.12, 0.12, 0.015), C.white, [-0.28, 0.8, fz + 0.06]),
    P(G.box(0.04, 0.12, 0.12, 0.015), C.white, [0.28, 0.8, fz + 0.06])
  )
  b.glass.push(P(G.disc(0.06, 24), null, [0, 0.62, fz + 0.046]))

  for (const x of [-0.6, 0.6]) put(b, cottageWindow(), [x, 0.68, fz])
  put(b, cottageWindow({ box: false, w: 0.32 }), [W / 2, 0.68, 0], [0, PI / 2, 0])
  // round attic window in the visible gable end
  b.glass.push(P(G.disc(0.1, 28), null, [W / 2 + 0.004, 1.38, 0], [0, PI / 2, 0]))
  b.body.push(P(G.tor(0.1, 0.018, PI * 2, 28, 8), C.white, [W / 2 + 0.006, 1.38, 0], [0, PI / 2, 0]))

  // Bell tower with a clock face, open belfry, golden bell and a round spire.
  const tz = 0.2
  b.body.push(
    P(G.box(0.4, 0.5, 0.4, 0.04), C.cream, [0, 1.62, 0]),
    P(G.puck(0.1, 0.025, 0.008, 28), C.white, [0, 1.75, tz + 0.012], [PI / 2, 0, 0]),
    P(G.tor(0.1, 0.014, PI * 2, 28, 8), C.roof, [0, 1.75, tz + 0.022]),
    P(G.box(0.014, 0.06, 0.008, 0.004), C.ink, [0, 1.778, tz + 0.03]),
    P(G.box(0.07, 0.012, 0.008, 0.004), C.ink, [0.028, 1.75, tz + 0.031]),
    P(G.sph(0.012, 10, 8), C.gold, [0, 1.75, tz + 0.034]),
    P(G.box(0.48, 0.05, 0.48, 0.02), C.white, [0, 1.895, 0]),
    ...[-0.19, 0.19].flatMap((x) => [-0.19, 0.19].map((z) => P(G.cyl(0.022, 0.022, 0.34, 10), C.white, [x, 2.09, z]))),
    P(
      G.lathe('bell', [[0, -0.075], [0.072, -0.075], [0.076, -0.064], [0.062, -0.03], [0.05, 0.02], [0.042, 0.055], [0.024, 0.075], [0, 0.08]], 24),
      C.gold,
      [0, 2.06, 0]
    ),
    P(G.box(0.5, 0.05, 0.5, 0.02), C.white, [0, 2.28, 0]),
    P(G.cone(0.34, 0.44, 32), C.roof, [0, 2.525, 0]),
    P(G.sph(0.035, 12, 8), C.gold, [0, 2.76, 0])
  )
}

// ---- College: columned hall with a patina dome ------------------------------
export function campus(b) {
  const stone = '#ebe3f7'
  b.body.push(
    P(G.box(2.5, 0.08, 1.34, 0.03), C.stoneDark, [0, 0.04, 0]),
    P(G.box(2.36, 0.08, 1.2, 0.03), C.stone, [0, 0.12, -0.05]),
    P(G.box(2.24, 0.08, 1.06, 0.03), stone, [0, 0.2, -0.11]),
    P(G.box(2.2, 1.3, 0.62, 0.05), C.cream, [0, 0.89, -0.31]),
    P(G.box(2.26, 0.08, 0.68, 0.03), C.white, [0, 1.52, -0.31])
  )
  // portico
  for (const x of [-0.78, -0.26, 0.26, 0.78])
    b.body.push(
      P(G.puck(0.095, 0.06, 0.02), C.white, [x, 0.27, 0.24]),
      P(G.cyl(0.062, 0.072, 1.12, 24), C.white, [x, 0.86, 0.24]),
      P(G.box(0.19, 0.06, 0.19, 0.02), C.white, [x, 1.45, 0.24])
    )
  b.body.push(
    P(G.box(1.96, 0.12, 0.44, 0.03), stone, [0, 1.54, 0.2]),
    P(G.prism(2.0, 0.4, 0.4), C.cream, [0, 1.6, 0.2], [0, PI / 2, 0]),
    P(G.box(1.12, 0.05, 0.46, 0.02), C.white, [-0.5, 1.83, 0.2], [0, 0, 0.38]),
    P(G.box(1.12, 0.05, 0.46, 0.02), C.white, [0.5, 1.83, 0.2], [0, 0, -0.38]),
    // clock in the pediment
    P(G.puck(0.1, 0.03, 0.01, 28), C.white, [0, 1.73, 0.41], [PI / 2, 0, 0]),
    P(G.tor(0.1, 0.012, PI * 2, 28, 8), C.gold, [0, 1.73, 0.425]),
    P(G.box(0.012, 0.055, 0.008, 0.004), C.ink, [0, 1.755, 0.432]),
    P(G.box(0.06, 0.011, 0.008, 0.004), C.ink, [0.024, 1.73, 0.433]),
    // tall front door
    P(G.box(0.4, 0.66, 0.03, 0.02), C.woodDark, [0, 0.57, 0.012]),
    P(G.box(0.012, 0.6, 0.006, 0.003), '#87593a', [0, 0.57, 0.03])
  )
  // arched windows between the columns + one on the visible side
  for (const x of [-0.52, 0.52]) {
    b.body.push(P(G.slab(0.3, 0.64, 0.024, 0.14, 0.008), C.white, [x, 0.88, 0.004], [PI / 2, 0, 0]))
    b.glass.push(P(G.slab(0.23, 0.56, 0.03, 0.11, 0.008), null, [x, 0.88, 0.014], [PI / 2, 0, 0]))
  }
  const side = bucket()
  side.body.push(P(G.slab(0.3, 0.64, 0.024, 0.14, 0.008), C.white, [0, 0, 0.004], [PI / 2, 0, 0]))
  side.glass.push(P(G.slab(0.23, 0.56, 0.03, 0.11, 0.008), null, [0, 0, 0.014], [PI / 2, 0, 0]))
  put(b, side, [1.1, 0.88, -0.31], [0, PI / 2, 0])

  // drum + dome + lantern
  const dz = -0.32
  b.body.push(
    P(G.cyl(0.36, 0.36, 0.56, 40), C.cream, [0, 1.82, dz]),
    P(G.tor(0.365, 0.028, PI * 2, 48, 8), C.white, [0, 2.1, dz], [PI / 2, 0, 0]),
    P(G.tor(0.365, 0.022, PI * 2, 48, 8), C.white, [0, 1.6, dz], [PI / 2, 0, 0]),
    P(G.dome(0.38, 40, 14), '#a9dcc6', [0, 2.1, dz]),
    ...[0, 1, 2, 3].map((k) => P(G.tor(0.382, 0.011, PI, 24, 6), '#eefaf4', [0, 2.1, dz], [0, (k * PI) / 4, 0])),
    P(G.cyl(0.08, 0.09, 0.14, 18), C.white, [0, 2.54, dz]),
    P(G.cone(0.1, 0.11, 18), '#a9dcc6', [0, 2.665, dz]),
    P(G.sph(0.03, 12, 8), C.gold, [0, 2.75, dz])
  )
  for (const t of [-0.75, -0.25, 0.25, 0.75])
    b.glass.push(P(G.box(0.1, 0.22, 0.02, 0.01), null, [Math.sin(t) * 0.362, 1.84, dz + Math.cos(t) * 0.362], [0, t, 0]))
}

// ---- First job: a small, friendly studio with an awning and a rooftop rocket ---
export function studio(b) {
  const mint = '#9fdcc4'
  const W = 2.3
  const D = 0.8
  const fz = D / 2
  b.body.push(
    P(G.box(W, 1.9, D, 0.08), '#fbf7f1', [0, 0.95, 0]),
    P(G.box(W + 0.06, 0.08, D + 0.06, 0.03), '#d3dcd7', [0, 0.04, 0]),
    P(G.box(W + 0.06, 0.1, D + 0.06, 0.04), mint, [0, 1.0, 0]),
    P(G.box(W + 0.1, 0.1, D + 0.1, 0.045), mint, [0, 1.93, 0]),
    // storefront frame + mullions
    P(G.box(1.28, 0.7, 0.025, 0.012), '#3b4d5c', [-0.45, 0.5, fz + 0.002]),
    P(G.box(0.025, 0.62, 0.015, 0.006), '#3b4d5c', [-0.75, 0.5, fz + 0.03]),
    P(G.box(0.025, 0.62, 0.015, 0.006), '#3b4d5c', [-0.15, 0.5, fz + 0.03]),
    // door with a porthole
    P(G.box(0.4, 0.72, 0.03, 0.02), '#3f7f78', [0.62, 0.42, fz + 0.01]),
    P(G.tor(0.075, 0.013, PI * 2, 28, 8), C.white, [0.62, 0.57, fz + 0.028]),
    P(G.cap(0.012, 0.14, 6), C.gold, [0.5, 0.42, fz + 0.035])
  )
  b.glass.push(P(G.box(1.2, 0.62, 0.03, 0.012), null, [-0.45, 0.5, fz + 0.012]), P(G.disc(0.075, 28), null, [0.62, 0.57, fz + 0.027]))
  // striped awning with a scalloped edge
  for (let i = 0; i < 8; i++) {
    const x = -0.45 - 0.56 + i * 0.16
    const c = i % 2 ? C.white : mint
    b.body.push(P(G.box(0.16, 0.02, 0.34, 0.008), c, [x, 0.92, fz + 0.15], [0.38, 0, 0]), P(G.sph(0.08, 14, 10), c, [x, 0.84, fz + 0.3], [0, 0, 0], [1, 0.55, 0.3]))
  }
  // upper floor: rounded windows (and a porthole on the visible side)
  for (const x of [-0.75, -0.05, 0.65]) {
    b.body.push(P(G.slab(0.48, 0.48, 0.022, 0.15, 0.008), mint, [x, 1.45, fz + 0.002], [PI / 2, 0, 0]))
    b.glass.push(P(G.slab(0.42, 0.42, 0.03, 0.12, 0.008), null, [x, 1.45, fz + 0.012], [PI / 2, 0, 0]))
    b.body.push(P(G.box(0.02, 0.16, 0.004, 0.002), '#ffffff', [x - 0.1, 1.5, fz + 0.028], [0, 0, 0.6]))
  }
  b.glass.push(P(G.disc(0.14, 32), null, [W / 2 + 0.004, 1.45, 0], [0, PI / 2, 0]))
  b.body.push(P(G.tor(0.14, 0.02, PI * 2, 32, 8), mint, [W / 2 + 0.006, 1.45, 0], [0, PI / 2, 0]))

  // rooftop rocket sculpture
  const r = bucket()
  for (let k = 0; k < 3; k++) {
    const t = (k / 3) * PI * 2 + 0.3
    r.body.push(P(G.box(0.02, 0.17, 0.13, 0.008), C.coral, [Math.sin(t) * 0.1, 0.1, Math.cos(t) * 0.1], [0, t, 0]))
  }
  r.body.push(
    P(G.lathe('rocket', [[0, 0], [0.07, 0], [0.1, 0.06], [0.106, 0.22], [0.096, 0.36], [0.073, 0.44], [0, 0.44]], 28), C.white, [0, 0.02, 0]),
    P(G.cone(0.074, 0.17, 28), C.coral, [0, 0.545, 0]),
    P(G.tor(0.042, 0.009, PI * 2, 20, 6), C.coral, [0, 0.33, 0.1])
  )
  r.glass.push(P(G.disc(0.042, 20), null, [0, 0.33, 0.104]))
  r.glow.push(P(G.cone(0.055, 0.15, 18), C.orange, [0, -0.06, 0], [PI, 0, 0]))
  b.body.push(P(G.puck(0.15, 0.06, 0.02), C.ink, [-0.78, 2.01, 0]))
  put(b, r, [-0.78, 2.1, 0], [0, 0.4, 0.1])
}

// ---- Corporate block: ribbon windows, glass stair tower, entrance canopy -----
export function corporate(b) {
  const wall = '#e8edf6'
  const steel = '#5d79b5'
  const bands = '#8ea6d6'
  const cx = -0.15
  const fz = 0.4
  b.body.push(
    P(G.box(2.2, 2.9, 0.8, 0.06), wall, [cx, 1.45, 0]),
    P(G.box(2.26, 0.1, 0.86, 0.04), steel, [cx, 2.95, 0]),
    P(G.box(2.24, 0.08, 0.84, 0.03), '#cdd6e8', [cx, 0.04, 0]),
    // rooftop kit
    P(G.box(0.32, 0.18, 0.26, 0.04), '#c3c9d8', [cx - 0.65, 3.09, -0.1]),
    P(G.box(0.26, 0.16, 0.22, 0.04), '#c3c9d8', [cx - 0.2, 3.08, -0.15]),
    P(G.cyl(0.012, 0.012, 0.5, 8), '#9aa3bb', [cx + 0.6, 3.25, -0.1]),
    P(G.sph(0.028, 10, 8), C.coral, [cx + 0.6, 3.52, -0.1])
  )
  // four floors of ribbon windows; a few panes stay dark after hours
  ;[0.98, 1.52, 2.06, 2.6].forEach((y, f) => {
    for (let i = 0; i < 8; i++) {
      const pane = P(G.box(0.24, 0.3, 0.03, 0.01), '#566a9a', [cx - 0.875 + i * 0.25, y, fz + 0.012])
      if ((f * 3 + i * 5) % 7 < 5) b.glass.push(pane)
      else b.body.push(pane)
    }
    b.body.push(P(G.box(2.06, 0.05, 0.035, 0.015), bands, [cx, y - 0.19, fz + 0.012]))
    for (let i = 1; i < 8; i++) b.body.push(P(G.box(0.018, 0.3, 0.012, 0.005), C.white, [cx - 1 + i * 0.25, y, fz + 0.032]))
  })
  // lobby + canopy
  b.glass.push(P(G.box(1.2, 0.56, 0.03, 0.012), null, [cx - 0.2, 0.36, fz + 0.012]))
  b.body.push(
    P(G.box(1.28, 0.62, 0.025, 0.012), '#34406e', [cx - 0.2, 0.36, fz + 0.002]),
    P(G.box(0.02, 0.56, 0.012, 0.005), '#34406e', [cx - 0.2, 0.36, fz + 0.03]),
    P(G.slab(0.95, 0.42, 0.05, 0.08, 0.015), '#34406e', [cx - 0.2, 0.78, fz + 0.2]),
    P(G.cyl(0.02, 0.02, 0.76, 10), '#9aa3bb', [cx - 0.6, 0.38, fz + 0.36]),
    P(G.cyl(0.02, 0.02, 0.76, 10), '#9aa3bb', [cx + 0.2, 0.38, fz + 0.36])
  )
  // blue-glass stair tower on the right, with lit stairwell slots
  const tx = 1.2
  b.body.push(P(G.box(0.5, 3.25, 0.62, 0.05), '#9db4de', [tx, 1.625, 0.05]))
  b.glass.push(P(G.box(0.14, 2.9, 0.02, 0.008), null, [tx, 1.6, 0.365]), P(G.box(0.02, 2.9, 0.18, 0.008), null, [tx + 0.255, 1.6, 0.05]))
  b.body.push(
    ...[-0.24, 0.24].flatMap((dx) => [-0.3, 0.3].map((dz) => P(G.box(0.05, 3.3, 0.05, 0.02), C.white, [tx + dx, 1.65, 0.05 + dz]))),
    ...[0.6, 1.2, 1.8, 2.4, 3.0].map((y) => P(G.box(0.53, 0.03, 0.65, 0.012), C.white, [tx, y, 0.05])),
    P(G.box(0.6, 0.1, 0.72, 0.04), steel, [tx, 3.3, 0.05])
  )
}

// ---- Today: a slim twisting tower, ringed with purple light -----------------
// Sized so the whole silhouette, crown and beacon included (≈4.25), stays in
// the dwell shot, yet clearly out-tops every earlier building (TCS ≈3.35).
export function tower(b, { floors = 8, twist = 0.045, fh = 0.38 } = {}) {
  const dark = '#2d2752'
  const glassBody = '#3b3272'
  b.body.push(P(G.box(1.26, 0.04, 1.0, 0.02), dark, [0, 0.02, 0]), P(G.box(1.2, 0.06, 0.96, 0.03), dark, [0, 0.58, 0]))
  b.glassCool.push(P(G.box(1.1, 0.54, 0.86, 0.07), null, [0, 0.29, 0]))
  // lobby mullions
  for (const x of [-0.28, 0, 0.28]) b.body.push(P(G.box(0.03, 0.54, 0.02, 0.01), dark, [x, 0.29, 0.435]))
  for (let i = 0; i < floors; i++) {
    const f = bucket()
    f.body.push(P(G.box(1.02, fh - 0.06, 0.8, 0.07), glassBody, [0, 0, 0]))
    f.glowNight.push(P(G.box(1.06, 0.035, 0.84, 0.017), C.magenta, [0, fh / 2 - 0.01, 0]))
    // lit window strips on the two visible faces (a few left dark)
    if (i % 4 !== 2) f.glassCool.push(P(G.box(0.86, 0.15, 0.02, 0.01), null, [0, 0, 0.401]))
    else f.glassCool.push(P(G.box(0.36, 0.15, 0.02, 0.01), null, [-0.24, 0, 0.401]))
    if (i % 3 !== 1) f.glassCool.push(P(G.box(0.02, 0.15, 0.62, 0.01), null, [0.511, 0, 0]))
    put(b, f, [0, 0.61 + i * fh + (fh - 0.04) / 2, 0], [0, i * twist, 0])
  }
  const topY = 0.61 + floors * fh
  const tr = floors * twist
  b.body.push(
    P(G.box(0.92, 0.1, 0.7, 0.05), dark, [0, topY + 0.05, 0], [0, tr, 0]),
    P(G.cyl(0.018, 0.05, 0.48, 12), '#cfc6ee', [0, topY + 0.34, 0])
  )
  b.glowNight.push(P(G.tor(0.37, 0.024, PI * 2, 48, 8), C.magenta, [0, topY + 0.16, 0], [PI / 2, 0, 0]))
  b.glow.push(P(G.sph(0.05, 14, 10), C.magenta, [0, topY + 0.6, 0]))
}
