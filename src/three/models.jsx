// Toy props for the journey dioramas, built in code from soft primitives.
// Each builder pushes coloured parts into a bucket (see journey/stations/kit),
// so a whole station bakes down to a few draw calls.
//
// Seated alignment (character skeleton at age 1, seated pose):
//   hips y 0.64 · thigh undersides y 0.545 · hands (±0.31, 0.88, +0.49), r≈0.08
//   knees (±0.13, 0.52, 0.43) · shins hang to the floor at z≈0.45-0.52
// so every desk/chair below shares these numbers.
import { G, P, put, bucket, C } from './journey/stations/kit'

const PI = Math.PI

export const SEAT_TOP = 0.58 // seat surface; the boy's thighs sink ~0.03 into it
export const SEAT_Z = -0.05
// Desk in front of him (+z, towards the camera). Its top is right under his
// hands, and nothing sits below the near edge where his shins hang.
export const DESK = { top: 0.8, near: 0.4, far: 1.05, w: 1.5 }
const DZ = (DESK.near + DESK.far) / 2
const DD = DESK.far - DESK.near

// ---- Furniture ----------------------------------------------------------------

export function desk(b, style) {
  const T = DESK.top
  if (style === 'home') {
    b.body.push(
      P(G.box(1.5, 0.06, DD, 0.025), '#dca46c', [0, T - 0.03, DZ]),
      P(G.box(1.46, 0.012, DD - 0.04, 0.005), '#c98f58', [0, T - 0.062, DZ]),
      ...[-0.68, 0.68].flatMap((x) =>
        [-0.26, 0.26].map((dz) => P(G.box(0.07, T - 0.06, 0.07, 0.022), '#fff4e4', [x, (T - 0.06) / 2, DZ + dz]))
      ),
      // drawer pedestal on his right (clear of his shins)
      P(G.box(0.34, 0.4, DD - 0.06, 0.03), '#fff4e4', [0.53, T - 0.26, DZ]),
      P(G.box(0.29, 0.155, 0.022, 0.01), '#9fdcc4', [0.53, T - 0.155, DESK.far - 0.02]),
      P(G.box(0.29, 0.155, 0.022, 0.01), '#9fdcc4', [0.53, T - 0.355, DESK.far - 0.02]),
      P(G.sph(0.022, 12, 8), '#c98f58', [0.53, T - 0.155, DESK.far - 0.002]),
      P(G.sph(0.022, 12, 8), '#c98f58', [0.53, T - 0.355, DESK.far - 0.002]),
      // front panel (keeps the dangling shins tidy)
      P(G.box(1.0, 0.28, 0.022, 0.01), '#fff4e4', [-0.17, T - 0.21, DESK.far - 0.04])
    )
  } else if (style === 'studio') {
    b.body.push(
      P(G.box(1.44, 0.05, DD - 0.02, 0.022), '#f4e7d4', [0, T - 0.025, DZ]),
      P(G.box(1.36, 0.012, DD - 0.08, 0.005), '#e2cdb0', [0, T - 0.055, DZ]),
      P(G.box(1.2, 0.28, 0.022, 0.011), '#9fdcc4', [0, T - 0.22, DESK.far - 0.05])
    )
    // hairpin legs: two splayed rods per corner
    for (const x of [-0.64, 0.64])
      for (const dz of [-0.24, 0.24])
        for (const s of [-1, 1])
          b.body.push(P(G.cap(0.011, T - 0.06, 6), C.ink, [x, (T - 0.05) / 2, DZ + dz + s * 0.028], [s * 0.075, 0, 0]))
  } else if (style === 'corp') {
    b.body.push(
      P(G.box(1.5, 0.05, DD, 0.016), '#eef0f6', [0, T - 0.025, DZ]),
      P(G.box(1.28, 0.28, 0.022, 0.01), '#5c6385', [0, T - 0.22, DESK.far - 0.05])
    )
    for (const x of [-0.66, 0.66])
      b.body.push(
        P(G.box(0.06, T - 0.09, 0.07, 0.02), '#5c6385', [x, (T - 0.09) / 2 + 0.03, DZ]),
        P(G.box(0.07, 0.04, DD - 0.06, 0.018), '#5c6385', [x, 0.02, DZ]),
        P(G.box(0.05, 0.04, DD - 0.1, 0.015), '#5c6385', [x, T - 0.07, DZ])
      )
  } else if (style === 'sleek') {
    b.body.push(
      P(G.box(1.5, 0.04, DD, 0.018), '#f8f6fc', [0, T - 0.02, DZ]),
      P(G.box(0.04, T - 0.03, DD, 0.018), '#f8f6fc', [-0.73, (T - 0.03) / 2, DZ]),
      P(G.box(0.04, T - 0.03, DD, 0.018), '#f8f6fc', [0.73, (T - 0.03) / 2, DZ]),
      P(G.box(1.42, 0.3, 0.022, 0.011), '#3a3170', [0, T - 0.21, DESK.far - 0.05])
    )
    // a thin purple light line along the desk's front edge
    b.glow.push(P(G.box(1.44, 0.014, 0.008, 0.004), C.magenta, [0, T - 0.02, DESK.far + 0.002]))
  }
}

// Base of a swivel chair: five spokes on casters + gas lift.
function swivelBase(b, metal, dark) {
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * PI * 2 + PI / 2
    b.body.push(
      P(G.box(0.25, 0.035, 0.05, 0.016), dark, [Math.cos(a) * 0.12, 0.065, SEAT_Z + Math.sin(a) * 0.12], [0, -a, 0]),
      P(G.sph(0.03, 12, 8), dark, [Math.cos(a) * 0.235, 0.03, SEAT_Z + Math.sin(a) * 0.235])
    )
  }
  b.body.push(
    P(G.puck(0.05, 0.06, 0.02), dark, [0, 0.07, SEAT_Z]),
    P(G.cyl(0.024, 0.024, 0.36, 14), metal, [0, 0.28, SEAT_Z])
  )
}

export function chair(b, style) {
  const S = SEAT_TOP
  const Z = SEAT_Z
  if (style === 'wood') {
    const w = '#c98d5b'
    b.body.push(
      P(G.box(0.54, 0.05, 0.5, 0.02), w, [0, S - 0.055, Z]),
      P(G.box(0.48, 0.05, 0.44, 0.024), '#f6b6c8', [0, S - 0.025, Z + 0.01]), // cushion
      ...[-0.22, 0.22].flatMap((x) => [-0.2, 0.2].map((dz) => P(G.box(0.045, S - 0.08, 0.045, 0.015), w, [x, (S - 0.08) / 2, Z + dz]))),
      ...[-0.235, 0.235].map((x) => P(G.box(0.045, 0.78, 0.045, 0.015), w, [x, S + 0.31, Z - 0.235], [-0.06, 0, 0])),
      P(G.box(0.52, 0.12, 0.045, 0.02), w, [0, S + 0.64, Z - 0.26], [-0.06, 0, 0]),
      P(G.box(0.47, 0.05, 0.035, 0.015), w, [0, S + 0.4, Z - 0.247], [-0.06, 0, 0])
    )
  } else if (style === 'shell') {
    const m = '#8fd6bd'
    b.body.push(
      P(G.box(0.52, 0.05, 0.48, 0.024), m, [0, S - 0.025, Z]),
      P(G.box(0.5, 0.1, 0.05, 0.024), m, [0, S + 0.02, Z - 0.235], [-0.8, 0, 0]),
      P(G.box(0.52, 0.42, 0.05, 0.024), m, [0, S + 0.28, Z - 0.27], [-0.15, 0, 0]),
      ...[-0.19, 0.19].flatMap((x) =>
        [-0.17, 0.17].map((dz) =>
          P(G.cyl(0.018, 0.013, S - 0.04, 10), '#d9b48a', [x, (S - 0.04) / 2, Z + dz], [Math.sign(dz) * 0.09, 0, -Math.sign(x) * 0.09])
        )
      )
    )
  } else if (style === 'office') {
    const navy = '#3d4a7a'
    swivelBase(b, '#b8bfd0', '#3c4258')
    b.body.push(
      P(G.box(0.54, 0.1, 0.5, 0.045), navy, [0, S - 0.05, Z]),
      P(G.box(0.06, 0.34, 0.04, 0.015), '#3c4258', [0, S + 0.08, Z - 0.28], [-0.1, 0, 0]),
      P(G.box(0.48, 0.52, 0.07, 0.034), navy, [0, S + 0.4, Z - 0.3], [-0.08, 0, 0])
    )
  } else if (style === 'exec') {
    const ind = '#3a3170'
    swivelBase(b, '#d4d7e2', '#2c2546')
    b.body.push(
      P(G.box(0.56, 0.1, 0.52, 0.048), ind, [0, S - 0.05, Z]),
      P(G.box(0.06, 0.34, 0.04, 0.015), '#2c2546', [0, S + 0.08, Z - 0.29], [-0.08, 0, 0]),
      P(G.box(0.52, 0.76, 0.08, 0.04), ind, [0, S + 0.49, Z - 0.31], [-0.07, 0, 0]),
      P(G.box(0.38, 0.15, 0.08, 0.04), ind, [0, S + 0.99, Z - 0.355], [-0.07, 0, 0]),
      ...[-0.262, 0.262].map((x) => P(G.box(0.014, 0.72, 0.085, 0.006), C.magenta, [x, S + 0.49, Z - 0.31], [-0.07, 0, 0]))
    )
  }
}

// ---- Screens ------------------------------------------------------------------
// Screens face the boy (−z). From the camera we see the backs, so each screen
// panel is a touch larger than its shell: a thin rim of screen light spills
// round the edges and blooms, like the glow round a laptop lid in the dark.

export function laptop(b, { x = 0, z = 0.6, body = '#d4cfe4' } = {}) {
  const T = DESK.top
  b.body.push(
    P(G.box(0.62, 0.028, 0.38, 0.012), body, [x, T + 0.014, z]),
    P(G.box(0.54, 0.006, 0.2, 0.003), '#4a4466', [x, T + 0.029, z + 0.03])
  )
  const lid = bucket()
  lid.body.push(
    P(G.box(0.62, 0.42, 0.022, 0.011), body, [0, 0.21, 0]),
    // stickers on the back of the lid (a self-taught dev's laptop)
    P(G.disc(0.05, 28), '#9fe3c6', [-0.16, 0.27, 0.0115]),
    P(G.cyl(0.045, 0.045, 0.004, 6), C.violet, [0.08, 0.13, 0.012], [PI / 2, 0, 0]),
    P(G.box(0.1, 0.06, 0.004, 0.002), C.butter, [0.15, 0.31, 0.012], [0, 0, 0.25]),
    P(G.disc(0.032, 24), C.pink, [-0.04, 0.35, 0.0115]),
    P(G.disc(0.024, 20), C.coral, [-0.2, 0.12, 0.0115])
  )
  lid.screen.push(P(G.plane(0.66, 0.45), null, [0, 0.215, -0.013]))
  put(b, lid, [x, T + 0.028, z + 0.19], [0.26, 0, 0])
}

export function monitor(b, { x = 0, y = 1.08, z = 0.88, w = 0.66, h = 0.4, ry = 0, shell = '#f4f1ec', stand = shell, notes = false } = {}) {
  const m = bucket()
  const neck = y - DESK.top
  m.body.push(
    P(G.box(w, h, 0.035, 0.017), shell, [0, 0, 0]),
    P(G.box(w * 0.42, h * 0.45, 0.03, 0.012), shell, [0, -0.02, 0.026]),
    P(G.box(0.045, neck, 0.03, 0.012), stand, [0, -neck / 2, 0.045]),
    P(G.slab(0.24, 0.16, 0.016, 0.06, 0.006), stand, [0, -neck + 0.008, 0.03])
  )
  if (notes)
    m.body.push(
      P(G.box(0.075, 0.075, 0.004, 0.002), C.butter, [w / 2 - 0.07, h / 2 - 0.06, 0.0195], [0, 0, 0.12]),
      P(G.box(0.07, 0.07, 0.004, 0.002), C.pink, [w / 2 - 0.13, h / 2 - 0.1, 0.0195], [0, 0, -0.1])
    )
  m.screen.push(P(G.plane(w + 0.035, h + 0.035), null, [0, 0, -0.019]))
  put(b, m, [x, y, z], [0, ry, 0])
}

export function keyboard(b, { x = 0, z = 0.52, color = '#f4f2f8', keys = '#d8d4e6', mouse = true } = {}) {
  const T = DESK.top
  b.body.push(
    P(G.box(0.48, 0.022, 0.15, 0.01), color, [x, T + 0.011, z]),
    P(G.box(0.44, 0.006, 0.11, 0.003), keys, [x, T + 0.023, z + 0.005])
  )
  if (mouse) b.body.push(P(G.sph(0.036, 16, 10), color, [x + 0.42, T + 0.012, z + 0.02], [0, 0, 0], [0.75, 0.45, 1.1]))
}

// ---- Desk clutter -------------------------------------------------------------

export function deskLamp(b, { x = -0.62, z = 0.84, color = C.coral } = {}) {
  const l = bucket()
  l.body.push(
    P(G.puck(0.085, 0.03, 0.012), color, [0, 0.015, 0]),
    P(G.cap(0.014, 0.3, 8), color, [0.04, 0.185, 0], [0, 0, -0.26]),
    P(G.sph(0.024, 12, 8), color, [0.08, 0.34, 0]),
    P(G.cap(0.013, 0.2, 8), color, [0.175, 0.375, 0], [0, 0, -1.2]),
    P(G.cyl(0.035, 0.085, 0.12, 20), color, [0.29, 0.38, 0], [0, 0, 0.5])
  )
  l.glow.push(P(G.sph(0.04, 14, 10), C.lampGlow, [0.31, 0.335, 0]))
  put(b, l, [x, DESK.top, z])
}

export function mug(b, { x, z, y = DESK.top, color = C.coral, drink = '#6b4a3a' }) {
  b.body.push(
    P(G.puck(0.046, 0.1, 0.012, 20), color, [x, y + 0.05, z]),
    P(G.cyl(0.037, 0.037, 0.005, 16), drink, [x, y + 0.096, z]),
    P(G.tor(0.03, 0.009, PI, 12, 8), color, [x + 0.044, y + 0.05, z], [0, 0, -PI / 2])
  )
}

export function books(b, { x, y, z, ry = 0, list }) {
  // list: [[width, thickness, depth, colour], ...] stacked flat, bottom first
  let h = y
  list.forEach(([w, t, d, c], i) => {
    b.body.push(P(G.box(w, t, d, 0.008), c, [x + (i % 2 ? 0.012 : -0.008), h + t / 2, z], [0, ry + (i % 3) * 0.12 - 0.1, 0]))
    b.body.push(P(G.box(w - 0.02, t * 0.7, d + 0.003, 0.004), C.paper, [x + (i % 2 ? 0.012 : -0.008) + 0.012, h + t / 2, z], [0, ry + (i % 3) * 0.12 - 0.1, 0]))
    h += t
  })
}

export function pottedPlant(b, { x, y = 0, z, s = 1, pot = C.terracotta, kind = 'bush' }) {
  const p = bucket()
  p.body.push(
    P(G.lathe('pot', [[0, 0], [0.062, 0], [0.075, 0.1], [0.08, 0.118], [0.084, 0.13], [0, 0.13]], 22), pot, [0, 0, 0]),
    P(G.cyl(0.07, 0.07, 0.01, 18), '#6b4a3a', [0, 0.122, 0])
  )
  if (kind === 'snake') {
    const L = [[0, 0, 0.22], [0.035, 0.28, 0.2], [-0.035, -0.3, 0.18], [0.02, 1.9, 0.16], [-0.02, -1.6, 0.15]]
    L.forEach(([dx, rot, len], i) =>
      p.body.push(
        P(G.cap(0.022, len, 8), i % 2 ? C.leafDark : C.leaf, [dx, 0.13 + len / 2, (i % 3) * 0.012 - 0.012], [Math.sin(rot) * 0.18, rot, Math.cos(rot) * 0.18 * (i % 2 ? 1 : -1)], [1, 1, 0.45])
      )
    )
  } else if (kind === 'succulent') {
    for (let k = 0; k < 7; k++) {
      const a = (k / 7) * PI * 2
      p.body.push(P(G.sph(0.032, 12, 8), k % 2 ? C.leaf : '#a8dcb7', [Math.cos(a) * 0.035, 0.15, Math.sin(a) * 0.035], [0, -a, 0.6], [1.2, 0.7, 0.8]))
    }
    p.body.push(P(G.sph(0.03, 12, 8), '#c4ead0', [0, 0.17, 0]))
  } else if (kind === 'cactus') {
    p.body.push(
      P(G.cap(0.045, 0.12, 12), C.leafDark, [0, 0.21, 0]),
      P(G.cap(0.022, 0.05, 8), C.leafDark, [0.055, 0.23, 0], [0, 0, -0.6]),
      P(G.sph(0.018, 10, 8), C.pink, [0, 0.31, 0])
    )
  } else {
    p.body.push(
      P(G.sph(0.11, 16, 12), C.leaf, [0, 0.22, 0]),
      P(G.sph(0.085, 16, 12), C.leafDark, [0.07, 0.19, 0.04]),
      P(G.sph(0.08, 16, 12), '#a8dcb7', [-0.06, 0.27, -0.02])
    )
  }
  put(b, p, [x, y, z], [0, 0, 0], s)
}

// ---- Outdoor bits ---------------------------------------------------------------

// Round, soft toy tree. `bloom` mixes blossom clusters into the crown.
export function tree(b, { x, z, s = 1, bloom = false, ry = 0 }) {
  const t = bucket()
  t.body.push(
    P(G.cap(0.075, 0.75, 10), C.trunk, [0, 0.42, 0], [0, 0, 0.05]),
    P(G.cap(0.035, 0.28, 8), C.trunk, [0.12, 0.85, 0], [0, 0, -0.8]),
    P(G.sph(0.46, 24, 18), C.leaf, [0, 1.25, 0]),
    P(G.sph(0.34, 22, 16), bloom ? C.blossom : C.leafDark, [0.3, 1.08, 0.12]),
    P(G.sph(0.32, 22, 16), bloom ? '#f59ab8' : '#a8dcb7', [-0.28, 1.12, 0.1]),
    P(G.sph(0.28, 22, 16), bloom ? C.blossom : C.leaf, [0.05, 1.55, -0.05])
  )
  if (bloom)
    for (let k = 0; k < 6; k++) {
      const a = k * 1.7
      t.body.push(P(G.disc(0.035, 10), C.blossom, [Math.cos(a) * (0.35 + k * 0.07), 0.004, Math.sin(a) * (0.3 + k * 0.05)], [-PI / 2, 0, 0]))
    }
  put(b, t, [x, 0, z], [0, ry, 0], s)
}

// Clipped "lollipop" tree in a planter (square or round).
export function topiary(b, { x, z, s = 1, planter = C.white, round = true }) {
  const t = bucket()
  t.body.push(
    round ? P(G.puck(0.15, 0.32, 0.03, 24), planter, [0, 0.16, 0]) : P(G.box(0.3, 0.3, 0.3, 0.04), planter, [0, 0.15, 0]),
    P(G.cyl(0.13, 0.13, 0.01, 20), '#6b4a3a', [0, 0.316, 0]),
    P(G.cyl(0.018, 0.018, 0.5, 8), C.trunk, [0, 0.55, 0]),
    P(G.sph(0.24, 22, 16), C.leaf, [0, 0.85, 0]),
    P(G.sph(0.14, 18, 12), C.leafDark, [0.12, 0.8, 0.1])
  )
  put(b, t, [x, 0, z], [0, 0, 0], s)
}

export function bush(b, { x, z, r = 0.22, color = C.leaf }) {
  b.body.push(
    P(G.sph(r, 20, 14), color, [x, r * 0.8, z]),
    P(G.sph(r * 0.72, 18, 12), C.leafDark, [x + r * 0.62, r * 0.6, z + r * 0.2]),
    P(G.sph(r * 0.66, 18, 12), '#a8dcb7', [x - r * 0.6, r * 0.62, z + r * 0.15])
  )
}

export function lampPost(b, { x, z, h = 1.35, pole = C.inkSoft }) {
  b.body.push(
    P(G.puck(0.085, 0.08, 0.025), pole, [x, 0.04, z]),
    P(G.cyl(0.024, 0.03, h, 12), pole, [x, h / 2, z]),
    P(G.puck(0.07, 0.03, 0.012), pole, [x, h + 0.015, z]),
    P(G.cone(0.1, 0.1, 20), pole, [x, h + 0.25, z]),
    P(G.sph(0.022, 10, 8), C.gold, [x, h + 0.32, z])
  )
  b.glowNight.push(P(G.box(0.1, 0.17, 0.1, 0.035), C.lampGlow, [x, h + 0.115, z]))
}

export function bench(b, { x, z, ry = 0, wood = C.wood, metal = C.inkSoft }) {
  const t = bucket()
  t.body.push(
    P(G.box(0.72, 0.045, 0.1, 0.018), wood, [0, 0.3, 0.06]),
    P(G.box(0.72, 0.045, 0.1, 0.018), wood, [0, 0.3, -0.06]),
    P(G.box(0.72, 0.08, 0.035, 0.016), wood, [0, 0.47, -0.13], [-0.18, 0, 0]),
    P(G.box(0.72, 0.06, 0.035, 0.016), wood, [0, 0.58, -0.15], [-0.18, 0, 0])
  )
  for (const sx of [-0.3, 0.3])
    t.body.push(
      P(G.box(0.04, 0.3, 0.04, 0.012), metal, [sx, 0.14, 0.08]),
      P(G.box(0.04, 0.6, 0.04, 0.012), metal, [sx, 0.29, -0.11], [-0.15, 0, 0]),
      P(G.box(0.04, 0.035, 0.24, 0.012), metal, [sx, 0.27, -0.01])
    )
  put(b, t, [x, 0, z], [0, ry, 0])
}

// Football with soft pentagon patches painted into the vertex colours.
const PHI = (1 + Math.sqrt(5)) / 2
const ICO = [
  [-1, PHI, 0], [1, PHI, 0], [-1, -PHI, 0], [1, -PHI, 0],
  [0, -1, PHI], [0, 1, PHI], [0, -1, -PHI], [0, 1, -PHI],
  [PHI, 0, -1], [PHI, 0, 1], [-PHI, 0, -1], [-PHI, 0, 1],
].map(([a, c, d]) => {
  const l = Math.hypot(a, c, d)
  return [a / l, c / l, d / l]
})
const WHITE_LIN = { r: 0.96, g: 0.95, b: 0.98 }
const PATCH_LIN = { r: 0.035, g: 0.03, b: 0.06 }
export function football(b, { x, y, z, r = 0.13, rot = [0.3, 0.5, 0] }) {
  b.body.push({
    g: G.ico(r, 5),
    p: [x, y, z],
    r: rot,
    cf: (v, out) => {
      const l = v.length() || 1
      let best = -1
      for (const d of ICO) best = Math.max(best, (v.x * d[0] + v.y * d[1] + v.z * d[2]) / l)
      const t = Math.min(1, Math.max(0, (best - 0.915) / 0.03))
      const k = t * t * (3 - 2 * t)
      out.setRGB(WHITE_LIN.r + (PATCH_LIN.r - WHITE_LIN.r) * k, WHITE_LIN.g + (PATCH_LIN.g - WHITE_LIN.g) * k, WHITE_LIN.b + (PATCH_LIN.b - WHITE_LIN.b) * k)
    },
  })
}

// Rolled diploma tied with a ribbon bow, centred, lying along x.
export function diploma(b) {
  const ribbon = '#a23d5a'
  b.body.push(
    P(G.puck(0.07, 0.46, 0.02, 24), C.paper, [0, 0, 0], [0, 0, PI / 2]),
    P(G.tor(0.052, 0.012, PI * 2, 20, 6), '#efe4d2', [0.23, 0, 0], [0, PI / 2, 0]),
    P(G.cyl(0.074, 0.074, 0.06, 24), ribbon, [0.03, 0, 0], [0, 0, PI / 2]),
    P(G.cap(0.022, 0.05, 8), ribbon, [0.0, 0.09, 0.03], [0.4, 0, 0.9], [1, 1, 0.55]),
    P(G.cap(0.022, 0.05, 8), ribbon, [0.06, 0.09, 0.03], [0.4, 0, -0.9], [1, 1, 0.55]),
    P(G.cap(0.012, 0.09, 6), ribbon, [0.0, 0.0, 0.085], [0.2, 0, 0.35]),
    P(G.cap(0.012, 0.09, 6), ribbon, [0.06, 0.0, 0.085], [0.2, 0, -0.35])
  )
}

export function trainingCone(b, { x, z, s = 1 }) {
  b.body.push(
    P(G.puck(0.085 * s, 0.02 * s, 0.008), C.orange, [x, 0.01 * s, z]),
    P(G.cone(0.06 * s, 0.17 * s, 22), C.orange, [x, 0.1 * s, z]),
    P(G.cyl(0.036 * s, 0.043 * s, 0.03 * s, 22), C.white, [x, 0.11 * s, z])
  )
}

export function picketFence(b, { x0, x1, z, h = 0.32, color = C.white }) {
  const n = Math.max(2, Math.round((x1 - x0) / 0.13) + 1)
  for (let i = 0; i < n; i++) {
    const x = x0 + ((x1 - x0) * i) / (n - 1)
    b.body.push(P(G.box(0.07, h, 0.03, 0.018), color, [x, h / 2, z]), P(G.sph(0.036, 10, 8), color, [x, h, z], [0, 0, 0], [1, 0.8, 0.45]))
  }
  b.body.push(
    P(G.box(x1 - x0 + 0.08, 0.04, 0.024, 0.01), color, [(x0 + x1) / 2, h * 0.32, z - 0.026]),
    P(G.box(x1 - x0 + 0.08, 0.04, 0.024, 0.01), color, [(x0 + x1) / 2, h * 0.72, z - 0.026])
  )
}

export function flowers(b, { x, z, n = 5, spread = 0.18, y = 0 }) {
  const cols = [C.pink, C.butter, C.white, C.coral, '#c9b6ff']
  for (let k = 0; k < n; k++) {
    const a = k * 2.4
    const rr = spread * Math.sqrt((k + 0.5) / n)
    const px = x + Math.cos(a) * rr
    const pz = z + Math.sin(a) * rr
    const h = 0.08 + (k % 3) * 0.03
    b.body.push(P(G.cyl(0.007, 0.007, h, 5), C.leafDark, [px, y + h / 2, pz]), P(G.sph(0.03, 10, 8), cols[k % cols.length], [px, y + h + 0.015, pz]))
  }
}
