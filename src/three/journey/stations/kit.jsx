// Toolkit for the station dioramas.
//
// Every static prop is described as a list of coloured "parts" (a cached
// template geometry + colour + transform). bake() merges a whole station's parts
// into ONE vertex-coloured geometry, so a diorama with ~150 little pieces costs
// a handful of draw calls: the toy body, its glass, and its glows.
//
// Template geometries are cached and never rendered (no GPU memory); all share
// one layout (indexed, position + normal) so any mix of them merges cleanly.
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries, mergeVertices, toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { PALETTE } from '../palette'

// ---- Template geometries ---------------------------------------------------

const cache = new Map()
function tidy(g) {
  for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k)
  g.clearGroups()
  return g.index ? g : mergeVertices(g)
}
function memo(key, make) {
  let g = cache.get(key)
  if (!g) cache.set(key, (g = tidy(make())))
  return g
}

const PI = Math.PI

// A flat-bottomed rounded-rectangle outline (centred), for slabs.
function roundRectShape(w, d, r) {
  const s = new THREE.Shape()
  const x = -w / 2
  const y = -d / 2
  r = Math.max(0.0005, Math.min(r, w / 2 - 0.0005, d / 2 - 0.0005))
  s.moveTo(x + r, y)
  s.lineTo(x + w - r, y)
  s.absarc(x + w - r, y + r, r, -PI / 2, 0, false)
  s.lineTo(x + w, y + d - r)
  s.absarc(x + w - r, y + d - r, r, 0, PI / 2, false)
  s.lineTo(x + r, y + d)
  s.absarc(x + r, y + d - r, r, PI / 2, PI, false)
  s.lineTo(x, y + r)
  s.absarc(x + r, y + r, r, PI, PI * 1.5, false)
  return s
}

export const G = {
  // Soft-edged box (vinyl-toy bevel). Tiny bevels get fewer segments.
  box: (w, h, d, r = 0.04, s = r >= 0.024 ? 2 : 1) =>
    memo(`box${w}|${h}|${d}|${r}|${s}`, () => new RoundedBoxGeometry(w, h, d, s, Math.min(r, w / 2, h / 2, d / 2))),
  cyl: (rt, rb, h, n = 24, open = false, t0 = 0, tl = PI * 2) =>
    memo(`cyl${rt}|${rb}|${h}|${n}|${open}|${t0}|${tl}`, () => new THREE.CylinderGeometry(rt, rb, h, n, 1, open, t0, tl)),
  // Cylinder with rounded rims (a "puck"): the toy version of every disc/post.
  puck: (r, h, b = Math.min(0.03, h / 2.5, r / 2.5), n = 28) =>
    memo(`puck${r}|${h}|${b}|${n}`, () => {
      const pts = [new THREE.Vector2(0, -h / 2)]
      const k = 4
      for (let i = 0; i <= k; i++) {
        const a = -PI / 2 + (i / k) * (PI / 2)
        pts.push(new THREE.Vector2(r - b + b * Math.cos(a), -h / 2 + b + b * Math.sin(a)))
      }
      for (let i = 0; i <= k; i++) {
        const a = (i / k) * (PI / 2)
        pts.push(new THREE.Vector2(r - b + b * Math.cos(a), h / 2 - b + b * Math.sin(a)))
      }
      pts.push(new THREE.Vector2(0, h / 2))
      return new THREE.LatheGeometry(pts, n)
    }),
  // Any lathe profile, listed bottom -> top as [x, y] pairs.
  lathe: (key, pts, n = 28) => memo(`lathe${key}|${n}`, () => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), n)),
  sph: (r, w = 22, h = 16) => memo(`sph${r}|${w}|${h}`, () => new THREE.SphereGeometry(r, w, h)),
  dome: (r, w = 32, h = 12) => memo(`dome${r}|${w}|${h}`, () => new THREE.SphereGeometry(r, w, h, 0, PI * 2, 0, PI / 2)),
  ico: (r, d = 3) => memo(`ico${r}|${d}`, () => new THREE.IcosahedronGeometry(r, d)),
  cap: (r, len, rs = 14) => memo(`cap${r}|${len}|${rs}`, () => new THREE.CapsuleGeometry(r, len, 5, rs)),
  cone: (r, h, n = 24) => memo(`cone${r}|${h}|${n}`, () => new THREE.ConeGeometry(r, h, n)),
  tor: (R, t, arc = PI * 2, ts = 32, rs = 10) => memo(`tor${R}|${t}|${arc}|${ts}|${rs}`, () => new THREE.TorusGeometry(R, t, rs, ts, arc)),
  disc: (r, n = 24) => memo(`disc${r}|${n}`, () => new THREE.CircleGeometry(r, n)),
  plane: (w, h) => memo(`plane${w}|${h}`, () => new THREE.PlaneGeometry(w, h)),
  // Triangular prism: triangle (base b, height h) in the z-y plane, base on
  // y=0, extruded along x. Rotate by PI/2 about y for a front-facing gable.
  prism: (b, h, len) =>
    memo(`prism${b}|${h}|${len}`, () => {
      const s = new THREE.Shape()
      s.moveTo(-b / 2, 0)
      s.lineTo(b / 2, 0)
      s.lineTo(0, h)
      s.closePath()
      const g = new THREE.ExtrudeGeometry(s, { depth: len, bevelEnabled: false })
      g.translate(0, 0, -len / 2)
      g.rotateY(PI / 2)
      return g
    }),
  // Rounded-rectangle slab lying flat (w along x, d along z, h tall, centred),
  // with softly bevelled edges. Rotate by PI/2 about x to stand it up as a
  // rounded panel facing +z (then d becomes its height).
  slab: (w, d, h, r = 0.1, b = Math.min(0.02, h / 3)) =>
    memo(`slab${w}|${d}|${h}|${r}|${b}`, () => {
      const g = new THREE.ExtrudeGeometry(roundRectShape(w - 2 * b, d - 2 * b, r - b), {
        depth: Math.max(0.0005, h - 2 * b),
        bevelEnabled: b > 0,
        bevelThickness: b,
        bevelSize: b,
        bevelSegments: 3,
        curveSegments: 8,
      })
      g.rotateX(-PI / 2)
      g.translate(0, -(h / 2 - b), 0)
      return toCreasedNormals(g, 0.7)
    }),
}

// ---- Parts + baking -----------------------------------------------------------

const _m = new THREE.Matrix4()
const _q = new THREE.Quaternion()
const _e = new THREE.Euler()
const _v = new THREE.Vector3()
const _s = new THREE.Vector3()
const _c = new THREE.Color()

function matrixOf(p = [0, 0, 0], r = [0, 0, 0], s = 1, out = new THREE.Matrix4()) {
  _v.fromArray(p)
  _q.setFromEuler(_e.set(r[0], r[1], r[2]))
  if (typeof s === 'number') _s.setScalar(s)
  else _s.fromArray(s)
  return out.compose(_v, _q, _s)
}

// One part: template geometry, colour, position, rotation (XYZ euler), scale
// (number or [x,y,z]; never negative, which would flip the faces).
export const P = (g, c, p, r, s) => ({ g, c, p, r, s })

// A bag of parts per material. Builders push into the right bucket.
export const bucket = () => ({ body: [], glass: [], glassCool: [], glow: [], glowNight: [], screen: [] })

// Nest: move every part of `src` (a bucket) by a parent transform, into `dst`.
export function put(dst, src, p, r, s) {
  const M = matrixOf(p, r, s)
  for (const k of Object.keys(src)) {
    for (const part of src[k]) {
      const local = part.m || matrixOf(part.p, part.r, part.s)
      dst[k].push({ ...part, m: M.clone().multiply(local) })
    }
  }
  return dst
}

// A capsule "pen stroke" from (x0,y0) to (x1,y1) in the plane z = const
// (neon glyphs, whiteboard doodles).
export function stroke(arr, [x0, y0], [x1, y1], z, r, c) {
  const dx = x1 - x0
  const dy = y1 - y0
  const len = Math.max(0.001, Math.hypot(dx, dy))
  arr.push(P(G.cap(r, len, 8), c, [(x0 + x1) / 2, (y0 + y1) / 2, z], [0, 0, Math.atan2(-dx, dy)]))
}

// Merge parts into one geometry with a per-vertex colour. A part may carry
// `cf(localPos, outColor)` to paint itself procedurally (e.g. ball patches).
// `lum` (glow buckets): rescale each part's colour to that luminance, so a deep
// magenta strip and a pale lamp reach the bloom threshold together; `part.k`
// then boosts single parts.
export function bake(parts, lum = 0) {
  if (!parts.length) return null
  const geos = parts.map((part) => {
    const g = part.g.clone()
    const pos = g.attributes.position
    const n = pos.count
    const col = new Float32Array(n * 3)
    if (part.cf) {
      for (let i = 0; i < n; i++) {
        part.cf(_v.fromBufferAttribute(pos, i), _c)
        col[i * 3] = _c.r
        col[i * 3 + 1] = _c.g
        col[i * 3 + 2] = _c.b
      }
    } else {
      _c.set(part.c ?? '#ffffff')
      if (lum) _c.multiplyScalar(lum / Math.max(0.03, 0.2126 * _c.r + 0.7152 * _c.g + 0.0722 * _c.b))
      if (part.k) _c.multiplyScalar(part.k)
      for (let i = 0; i < n; i++) {
        col[i * 3] = _c.r
        col[i * 3 + 1] = _c.g
        col[i * 3 + 2] = _c.b
      }
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3))
    g.applyMatrix4(part.m || matrixOf(part.p, part.r, part.s, _m))
    return g
  })
  const out = mergeGeometries(geos)
  geos.forEach((g) => g.dispose())
  out.computeBoundingSphere()
  return out
}

export function bakeAll(b) {
  const out = {}
  for (const k of Object.keys(b)) if (b[k].length) out[k] = bake(b[k], k === 'glow' || k === 'glowNight' ? 0.5 : 0)
  return out
}

// ---- Shared materials -------------------------------------------------------
// One matte "vinyl" material for every toy body (colours live in the vertices),
// plus a few emissive ones that bypass tone mapping so the bloom picks them up.
// The night-driven ones are updated once per frame by <Stations>.

const glow = (k) => {
  const m = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false })
  m.color.setScalar(k)
  return m
}

export const MATS = {
  toy: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0 }),
  // Windows: daylight glass that lights up warm as the evening comes.
  glass: new THREE.MeshStandardMaterial({
    color: '#8fb8de',
    emissive: PALETTE.windowGlow,
    emissiveIntensity: 0,
    roughness: 0.18,
    metalness: 0.1,
    toneMapped: false,
  }),
  // Cooler, lilac interior light (modern offices).
  glassCool: new THREE.MeshStandardMaterial({
    color: '#8d8fd8',
    emissive: '#c4b4ff',
    emissiveIntensity: 0.1,
    roughness: 0.15,
    metalness: 0.15,
    toneMapped: false,
  }),
  // Glow vertex colours are normalised to luminance 0.5, so these scalars set
  // the final luminance (bloom threshold ≈ 1.05).
  glow: glow(2.8), // always on: LEDs, desk lamps, neon, the AI orb
  glowNight: glow(0.9), // street lamps, fairy lights, tower bands (×0.9 by day → ×3.3 at night)
  screen: new THREE.MeshBasicMaterial({
    color: new THREE.Color(PALETTE.screenGlow).multiplyScalar(3.4),
    toneMapped: false,
    side: THREE.DoubleSide,
  }),
}

// ---- Rendering ----------------------------------------------------------------

export function Baked({ geos, shadow = true }) {
  return (
    <group>
      {geos.body && <mesh geometry={geos.body} material={MATS.toy} castShadow={shadow} receiveShadow />}
      {geos.glass && <mesh geometry={geos.glass} material={MATS.glass} receiveShadow />}
      {geos.glassCool && <mesh geometry={geos.glassCool} material={MATS.glassCool} receiveShadow />}
      {geos.glow && <mesh geometry={geos.glow} material={MATS.glow} />}
      {geos.glowNight && <mesh geometry={geos.glowNight} material={MATS.glowNight} />}
      {geos.screen && <mesh geometry={geos.screen} material={MATS.screen} />}
    </group>
  )
}

// Is the camera close enough to this station that its little animations are
// worth updating? (Everything off-screen skips its per-frame work.)
export const near = (state, worldX, range = 8) => Math.abs(state.camera.position.x - worldX) < range

// Local colours (the shared ones come from PALETTE).
export const C = {
  ...PALETTE,
  white: '#fffaf3',
  paper: '#fbf6ee',
  ink: '#2c2546',
  inkSoft: '#463d6b',
  gold: '#f4c66a',
  coral: '#f08a7e',
  peach: '#ffc6a5',
  butter: '#ffe08f',
  pink: '#f7a8c4',
  sky: '#9fcbf2',
  stone: '#d9cdea',
  stoneDark: '#bfb0da',
  terracotta: '#dc8a62',
  orange: '#ff9a52',
}
