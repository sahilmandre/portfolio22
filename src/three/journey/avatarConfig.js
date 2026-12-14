// ===========================================================================
//  The "me" figure: proportions + wardrobe for the vinyl-toy character
//  (BoyCharacter.jsx). Colours that the world shares live in palette.js; the
//  outfit colours below are character-only.
// ===========================================================================

import * as THREE from 'three'
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { PALETTE } from './palette'

// Optional Ready Player Me / glTF avatar. Empty = use the hand-built toy figure.
export const AVATAR_URL = ''

// Walk: the Stage advances `stride` by 2π per STRIDE (1.75) world units at
// age 1. The flat foot rides on the end of thigh + shin (0.85), so the swing
// that keeps the planted foot from skating is asin(STRIDE / (4 * 0.85)).
export const WALK_SWING = Math.asin(1.75 / (4 * 0.85))

// ---- Skeleton (unscaled, grown-man units; root scale = 0.55 + 0.45 * age) ----
// These joint pivots are a contract with the Stage / station props / hero desk:
// seated poses land on the existing chairs and the hands on the keyboards.
export const RIG = {
  hipY: 0.9, // hip pivot above the feet
  shoulderX: 0.31, // arm pivots, relative to the hips
  shoulderY: 0.5,
  handY: -0.5, // hand centre along the (straight) arm
  legX: 0.13, // leg pivots, relative to the hips
  kneeY: -0.45, // knee, along the leg
  ankleY: -0.4, // ankle, along the shin (sole 0.052 below it)
  legLen: 0.902, // hip -> sole (0.9 hip height: soles kiss the ground)
  bend: 0.85, // hip -> ankle (thigh + shin); the foot below stays level
  foot: 0.052, // ankle -> sole
  neckY: 0.6, // head pivot (base of the skull), relative to the hips
}

// Head: a soft squashed sphere. Children have a bigger head (scaled by
// 1.34 - 0.34 * age on top of the root scale).
export const HEAD = { x: 0.262, y: 0.236, z: 0.248, centerY: 0.226 }

export const SKIN = '#cf9a76' // warm tan
export const HAIR = '#2b2030' // a touch warmer/lighter than PALETTE.hair so the sculpting reads
export const FRAME = PALETTE.glasses

const WHITE = '#f5f3fa'

// Per-life-phase wardrobe. Shared (re-coloured) surfaces:
//   top     torso + upper sleeves        fore   forearms (skin = short sleeves)
//   cuff    ring at wrist/elbow (null = hidden), cuffAt 'wrist' | 'elbow'
//   bottom  hips + shorts legs           leg    thighs + shins (skin = bare)
//   sock    knee socks (null = none) + sockBand stripe
//   hem     rolled jeans hem (null = none)
//   shoe / sole
// `detail` picks the outfit's own trim mesh (collars, ties, numbers...).
export const OUTFITS = {
  school: {
    top: '#9fc6ee',
    fore: SKIN,
    cuff: '#90b8e4', // short-sleeve hem
    cuffAt: 'elbow',
    bottom: '#2d3a68',
    leg: SKIN,
    shorts: true,
    sock: WHITE,
    sockBand: '#2d3a68',
    hem: null,
    shoe: '#2b2533',
    sole: '#18151d',
    gloves: false,
  },
  goalie: {
    top: '#33c27a',
    fore: '#33c27a',
    cuff: '#1f9a5c',
    cuffAt: 'wrist',
    bottom: '#22232f',
    leg: SKIN,
    shorts: true,
    sock: '#33c27a',
    sockBand: WHITE,
    hem: null,
    shoe: '#22232f',
    sole: '#f2c14e',
    gloves: true,
  },
  // College + learning to code: mustard hoodie, jeans, white sneakers.
  casual: {
    top: '#eaa84e',
    fore: '#eaa84e',
    cuff: '#d18f37',
    cuffAt: 'wrist',
    bottom: '#4b6fa8',
    leg: '#4b6fa8',
    shorts: false,
    sock: null,
    hem: '#7296cc',
    shoe: '#f4f2f8',
    sole: '#b7a5ec',
    gloves: false,
  },
  // Career: charcoal suit, white shirt (cuffs peek out), violet tie.
  suit: {
    top: '#555a72',
    fore: '#555a72',
    cuff: WHITE,
    cuffAt: 'wrist',
    bottom: '#474b61',
    leg: '#474b61',
    shorts: false,
    sock: null,
    hem: null,
    shoe: '#2c201d',
    sole: '#17110f',
    gloves: false,
  },
  // Hero desk: white shirt with rolled sleeves + jeans.
  hero: {
    top: '#f2f1f7',
    fore: SKIN,
    cuff: '#e4e2ee',
    cuffAt: 'elbow',
    bottom: '#40669e',
    leg: '#40669e',
    shorts: false,
    sock: null,
    hem: '#6489c0',
    shoe: '#f4f2f8',
    sole: '#9d93bd',
    gloves: false,
  },
}

// Trim colours (baked into each outfit's detail mesh as vertex colours).
export const TRIM = {
  white: WHITE,
  schoolTie: '#c0394b',
  badge: '#f2c14e',
  hoodieRib: '#d18f37',
  hoodiePocket: '#df9c44',
  string: '#fbf7ef',
  aglet: '#c9c4d6',
  lapel: '#4a4e66',
  tie: PALETTE.violet,
  pocketSquare: PALETTE.magenta,
  button: '#1d1f28',
  belt: '#5b3b2c',
  buckle: '#d6d8e2',
  placket: '#e2e0ec',
  capBoard: '#2a2550',
  tassel: '#f2c14e',
}

// ===========================================================================
//  Toy-sculpting kit (build-time only; used by BoyCharacter + Backpack).
//  Every static part is baked into a few merged geometries, multi-coloured
//  parts via vertex colours, so the whole figure is a handful of draw calls.
// ===========================================================================

const _q = new THREE.Quaternion()
const _e = new THREE.Euler()
const _p = new THREE.Vector3()
const _s = new THREE.Vector3()
const _bx = new THREE.Vector3()
const _by = new THREE.Vector3()
const _up = new THREE.Vector3(0, 1, 0)
const _mb = new THREE.Matrix4()

export const smoothstep = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

// Matrix from { p, r (euler) | q (quaternion) | n (local +z faces this normal,
// local +y stays as upright as possible), s }.
export function xform({ p = [0, 0, 0], r = null, q = null, n = null, s = 1 } = {}) {
  if (q) _q.copy(q)
  else if (n) {
    const z = _p.copy(n).normalize()
    _bx.crossVectors(_up, z)
    if (_bx.lengthSq() < 1e-8) _bx.set(1, 0, 0)
    _bx.normalize()
    _by.crossVectors(z, _bx)
    _q.setFromRotationMatrix(_mb.makeBasis(_bx, _by, z))
  } else if (r) _q.setFromEuler(_e.set(r[0], r[1], r[2]))
  else _q.identity()
  if (typeof s === 'number') _s.setScalar(s)
  else _s.set(s[0], s[1], s[2])
  const pos = Array.isArray(p) ? _p.set(p[0], p[1], p[2]) : _p.copy(p)
  return new THREE.Matrix4().compose(pos, _q, _s)
}

// Clone a template geometry, bake a transform (xform spec or Matrix4) and an
// optional flat vertex colour.
export function part(geo, t, color) {
  const g = geo.clone()
  g.applyMatrix4(t && t.isMatrix4 ? t : xform(t))
  if (color) tint(g, color)
  return g
}

export function tint(g, color) {
  const c = new THREE.Color(color)
  const n = g.attributes.position.count
  const a = new Float32Array(n * 3)
  for (let i = 0; i < n; i++) {
    a[i * 3] = c.r
    a[i * 3 + 1] = c.g
    a[i * 3 + 2] = c.b
  }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3))
  return g
}

// Merge parts (position + normal [+ color]) into one indexed geometry.
export function weld(parts) {
  const keep = parts.every((g) => g.attributes.color) ? ['position', 'normal', 'color'] : ['position', 'normal']
  for (const g of parts) {
    for (const name of Object.keys(g.attributes)) if (!keep.includes(name)) g.deleteAttribute(name)
    if (!g.index) g.setIndex([...Array(g.attributes.position.count).keys()])
    g.clearGroups()
  }
  const out = mergeGeometries(parts, false)
  parts.forEach((g) => g.dispose())
  out.computeBoundingSphere()
  return out
}

// Weld coincident vertices and recompute smooth normals (no seams, no facets).
export function smooth(g, tol = 1e-4) {
  for (const name of Object.keys(g.attributes)) if (name !== 'position') g.deleteAttribute(name)
  g.clearGroups()
  const m = mergeVertices(g, tol)
  m.computeVertexNormals()
  g.dispose()
  return m
}

// Lathe through a few (radius, y) control points, listed bottom -> top.
export function lathe(points, { segs = 40, samples = 36 } = {}) {
  const curve = new THREE.SplineCurve(points.map(([r, y]) => new THREE.Vector2(r, y)))
  const pts = curve.getSpacedPoints(samples).map((v) => new THREE.Vector2(Math.max(0, v.x), v.y))
  return new THREE.LatheGeometry(pts, segs)
}

// A flat shape with soft, puffy bevelled edges (collars, ties, numbers...),
// centred on z = 0 and facing +z.
export function puffy(shape, { depth = 0.008, bevel = 0.007, segs = 3, curve = 10 } = {}) {
  const g = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel * 0.8,
    bevelSegments: segs,
    curveSegments: curve,
  })
  g.translate(0, 0, -depth / 2)
  return smooth(g)
}

export function shapeFrom(points) {
  const s = new THREE.Shape()
  points.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)))
  s.closePath()
  return s
}

// Parametric sheet fn(u, v, out) over a (nu x nv) grid, welded + smoothed and
// wound so its normals face away from `center` (null = keep the winding:
// outward when du x dv points out).
export function surface(fn, nu, nv, center = new THREE.Vector3()) {
  const pos = new Float32Array((nu + 1) * (nv + 1) * 3)
  const v = new THREE.Vector3()
  let o = 0
  for (let j = 0; j <= nv; j++)
    for (let i = 0; i <= nu; i++) {
      fn(i / nu, j / nv, v)
      pos[o++] = v.x
      pos[o++] = v.y
      pos[o++] = v.z
    }
  const idx = []
  for (let j = 0; j < nv; j++)
    for (let i = 0; i < nu; i++) {
      const a = j * (nu + 1) + i
      const b = a + 1
      const c = a + nu + 1
      const d = c + 1
      idx.push(a, b, c, b, d, c)
    }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  g.setIndex(idx)
  const m = smooth(g, 1e-5)
  if (!center) return m
  // Orient outward.
  const P = m.attributes.position
  const N = m.attributes.normal
  let dot = 0
  for (let i = 0; i < P.count; i++)
    dot += (P.getX(i) - center.x) * N.getX(i) + (P.getY(i) - center.y) * N.getY(i) + (P.getZ(i) - center.z) * N.getZ(i)
  if (dot < 0) {
    const ix = m.index.array
    for (let i = 0; i < ix.length; i += 3) {
      const t = ix[i + 1]
      ix[i + 1] = ix[i + 2]
      ix[i + 2] = t
    }
    m.computeVertexNormals()
  }
  return m
}

// A capsule "rod" from a to b.
const _rodDir = new THREE.Vector3()
export function rod(a, b, radius, color, radial = 10) {
  const A = new THREE.Vector3(...a)
  const B = new THREE.Vector3(...b)
  const len = A.distanceTo(B)
  const g = new THREE.CapsuleGeometry(radius, len, 4, radial)
  _rodDir.subVectors(B, A).normalize()
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), _rodDir)
  g.applyQuaternion(q)
  g.translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2)
  if (color) tint(g, color)
  return g
}
