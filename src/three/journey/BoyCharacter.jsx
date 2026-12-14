import { useEffect, useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import Backpack from './Backpack'
import {
  RIG,
  HEAD,
  SKIN,
  HAIR,
  FRAME,
  OUTFITS,
  TRIM,
  WALK_SWING,
  smoothstep,
  xform,
  part,
  tint,
  weld,
  lathe,
  puffy,
  shapeFrom,
  surface,
  rod,
} from './avatarConfig'

// "Me" as a designer-vinyl toy: soft squashed-sphere head, round glasses,
// sculpted hair that grows from a kid's crop to long locks, mitten hands and
// rounded sneakers. Built entirely from code (lathes, capsules, puffy
// extrusions and parametric sheets), baked into a few merged geometries.
//
// Rig (unchanged contract): root -> hips (y 0.9) -> upper (bends at the waist)
// with head + arms, and two legs (now with a knee + ankle so feet stay planted).
// Pose / outfit / age / backpack / stride / gait come from poseRef.current, so
// the scroll rig drives it without React re-renders.

const C = {
  eye: '#2a1f2d',
  mouth: '#8a3b45',
  blush: '#f2877f',
  strap: '#5b46b0',
  strapBuckle: '#ff9a7a',
  glove: '#f7f6fb',
  gloveCuff: '#ff8a3c',
  glovePalm: '#e9e6f2',
}

const HC = HEAD.centerY
const TORSO_Z = 0.66 // torso cross-section depth / width
const PELVIS_Z = 0.64 // nests inside the torso, shows below the hem
const HEAD_SCALE = 1.1 // toy proportions: the head on top of the rig's neck
const SEAT = { rootY: -0.26, upX: 0.12, thigh: -1.3, knee: 1.22, arm: -1.15 }
const KNEE_SWING = 0.65
const IDLE = { pose: 'idle', outfit: 'casual', age: 1, backpack: false }

// ---------------------------------------------------------------------------
// Placement helpers
// ---------------------------------------------------------------------------

// A point on the head surface by yaw (0 = nose) / pitch, plus its normal.
function onHead(yaw, pitch, lift = 0) {
  const d = new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch))
  const p = new THREE.Vector3(HEAD.x * d.x, HEAD.y * d.y, HEAD.z * d.z).multiplyScalar(1 + lift)
  p.y += HC
  const n = new THREE.Vector3(d.x / HEAD.x, d.y / HEAD.y, d.z / HEAD.z).normalize()
  return { p, n }
}

// Matrix: sit on a surface spot (local +z = surface normal), then a local xform.
const at = (spot, local) => xform({ p: spot.p, n: spot.n }).multiply(xform(local))

const TORSO_PTS = [
  [0, -0.078],
  [0.17, -0.073],
  [0.226, -0.042],
  [0.232, 0.04],
  [0.238, 0.18],
  [0.244, 0.32],
  [0.242, 0.42],
  [0.224, 0.5],
  [0.186, 0.56],
  [0.12, 0.598],
  [0, 0.612],
]
let TORSO_SAMPLES = null
function torsoR(y) {
  if (!TORSO_SAMPLES)
    TORSO_SAMPLES = new THREE.SplineCurve(TORSO_PTS.map(([r, yy]) => new THREE.Vector2(r, yy))).getSpacedPoints(120)
  const S = TORSO_SAMPLES
  for (let i = 1; i < S.length; i++) {
    if (S[i].y >= y) {
      const a = S[i - 1]
      const b = S[i]
      const t = (y - a.y) / (b.y - a.y || 1)
      return Math.max(0, a.x + (b.x - a.x) * t)
    }
  }
  return 0
}

// A point on the torso surface (front, or back) and its normal.
function onTorso(x, y, lift = 0, back = false, zScale = 1) {
  const r = torsoR(y)
  const dr = (torsoR(y + 0.004) - torsoR(y - 0.004)) / 0.008
  const a = TORSO_Z * zScale
  let z = a * Math.sqrt(Math.max(0, r * r - x * x))
  if (back) z = -z
  const n = new THREE.Vector3(x, -dr * r, z / (a * a)).normalize()
  const p = new THREE.Vector3(x, y, z).addScaledVector(n, lift)
  return { p, n }
}

// A soft rounded strip lying on the torso along a 2D (x, y) path: lapels,
// ties, straps, plackets. Width may be a function of v (0..1 along the path).
function ribbon(path, { width = 0.03, height = 0.008, back = false, ends = 0.12, color, nu = 14, nv = 28 } = {}) {
  const curve = new THREE.CatmullRomCurve3(path.map(([x, y]) => new THREE.Vector3(x, y, 0)))
  const N = nv * 2
  const P = []
  const NN = []
  for (let i = 0; i <= N; i++) {
    const c = curve.getPointAt(i / N)
    const s = onTorso(c.x, c.y, height * 0.55, back)
    P.push(s.p)
    NN.push(s.n)
  }
  const T = new THREE.Vector3()
  const B = new THREE.Vector3()
  const g = surface(
    (u, v, out) => {
      const i = Math.round(v * N)
      T.subVectors(P[Math.min(N, i + 1)], P[Math.max(0, i - 1)]).normalize()
      B.crossVectors(NN[i], T).normalize()
      let f = 1
      if (v < ends) f = Math.sqrt(1 - ((ends - v) / ends) ** 2)
      else if (v > 1 - ends) f = Math.sqrt(Math.max(0, 1 - ((v - (1 - ends)) / ends) ** 2))
      const w = (typeof width === 'function' ? width(v) : width) * f
      const a = u * Math.PI * 2
      out.copy(P[i]).addScaledVector(B, w * Math.cos(a)).addScaledVector(NN[i], height * f * Math.sin(a))
    },
    nu,
    nv,
    null
  )
  if (color) tint(g, color)
  return g
}

// Torus arc with its midpoint at the origin, bulging up (brows) or down (smile).
function arc(radius, tube, angle, up) {
  const g = new THREE.TorusGeometry(radius, tube, 8, 28, angle)
  g.rotateZ((up ? Math.PI / 2 : -Math.PI / 2) - angle / 2)
  g.translate(0, up ? -radius : radius, 0)
  return g
}

// ---------------------------------------------------------------------------
// Geometry (built once, shared by every instance)
// ---------------------------------------------------------------------------

const LOCK_P = (2 * Math.PI) / 15 // lock spacing around the head
const PART = 0.16 // where the side parting sits
const groove = (phi) => Math.abs(Math.sin((Math.PI * (phi - PART)) / LOCK_P)) // 0 lock centre, 1 groove
const lobe = (phi) => 0.5 + 0.5 * Math.cos((2 * Math.PI * (phi - PART)) / LOCK_P) // soft scallops, 1 at lock tips

function buildHairCap() {
  return surface(
    (u, v, out) => {
      const phi = (u * 2 - 1) * Math.PI // 0 = front
      const c = Math.cos(phi)
      const s = Math.sin(phi)
      const g = groove(phi)
      // Hairline: forehead -> above the ears -> nape, plus sideburns + bangs.
      let T = 1.45 + (0.98 - 1.45) * Math.max(c, 0) ** 1.5 + (2.25 - 1.45) * Math.max(-c, 0) ** 1.2
      T += 0.15 * Math.exp(-(((Math.abs(phi) - 1.22) / 0.17) ** 2))
      const fringe = smoothstep(1.15, 0.5, Math.abs(phi - 0.08))
      T += fringe * (0.05 + 0.13 * lobe(phi) ** 0.8) * (1 + 0.3 * s)
      const th = v * T
      let k = 1.105 - 0.035 * v // volume on the crown
      k -= 0.032 * g ** 6 * smoothstep(0.12, 0.7, th) // sculpted grooves
      k -= 0.078 * smoothstep(0.8, 1, v) ** 1.5 // edge rolls in to the scalp
      const st = Math.sin(th)
      out.set(HEAD.x * st * s * k, HC + HEAD.y * Math.cos(th) * k, HEAD.z * st * c * k)
    },
    150,
    36,
    new THREE.Vector3(0, HC, 0)
  )
}

// Long hair: one sculpted, solid curtain hanging from under the cap (head-
// centre space). The cross-section is a closed loop (outer face -> rounded
// tip -> inner face), so it has real thickness. Vertical channels continue the
// cap's grooves, the hem is softly scalloped, it hugs the upper back and
// flares out over the shoulders. Two shapes share one topology: a kid's crop
// (tucked under the cap) and the grown-out hair; age blends them as a morph
// target, so the hair really grows instead of stretching.
function curtainFn({ phi0, len, reach, thick0 }) {
  const span = 2 * Math.PI - 2 * phi0
  const yTop = 0.13
  return (u, v, out) => {
    const phi = phi0 + u * span
    const c = Math.cos(phi)
    const s = Math.sin(phi)
    const R = Math.hypot(HEAD.x * s, HEAD.z * c)
    let D = len(c)
    D *= 1 - 0.1 * (1 - lobe(phi) ** 0.6)
    const a = v * Math.PI * 2
    const along = (1 - Math.cos(a)) / 2 // 0 top -> 1 tip -> 0
    const side = Math.sin(a) // +1 outer face, -1 inner face
    const y = yTop + (-D - yTop) * along
    let ro
    if (y >= 0) ro = R * reach * Math.sqrt(Math.max(0, 1 - (y / (HEAD.y * reach)) ** 2))
    else {
      const t = (-y / D) ** 1.5
      const flare = 0.03 + 0.15 * s * s - 0.12 * Math.max(0, -c) ** 2
      ro = R * reach * (1 + flare * t)
    }
    ro -= 0.007 * groove(phi) ** 8
    const end = Math.sqrt(smoothstep(0, 0.07, u) * smoothstep(1, 0.93, u))
    const thick = thick0 * Math.sqrt(Math.max(0, 1 - along ** 6)) * end
    const r = ro - (thick * (1 - side)) / 2
    out.set(r * s, y, r * c)
  }
}

function buildCurtain() {
  const nu = 180
  const nv = 56
  const grid = (fn) => {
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
    return pos
  }
  const long = grid(
    curtainFn({ phi0: 0.95, reach: 1.065, thick0: 0.075, len: (c) => 0.25 + 0.21 * Math.max(0, -c) ** 0.9 + 0.1 * Math.max(0, c) ** 0.5 })
  )
  // A chin-length bob in between, so the front grows in last (no jaw strap).
  const bob = grid(
    curtainFn({ phi0: 1.08, reach: 1.045, thick0: 0.065, len: (c) => 0.15 + 0.13 * Math.max(0, -c) ** 1.1 })
  )
  const short = grid(
    curtainFn({ phi0: 1.32, reach: 0.985, thick0: 0.05, len: (c) => 0.05 + 0.08 * Math.max(0, -c) ** 1.2 })
  )
  // Weld seams / collapsed ends once (by the long shape), reuse for both.
  const map = new Int32Array((nu + 1) * (nv + 1))
  const seen = new Map()
  const keep = []
  for (let i = 0; i < map.length; i++) {
    const key = `${Math.round(long[i * 3] * 1e5)},${Math.round(long[i * 3 + 1] * 1e5)},${Math.round(long[i * 3 + 2] * 1e5)}`
    let id = seen.get(key)
    if (id === undefined) {
      id = keep.length
      seen.set(key, id)
      keep.push(i)
    }
    map[i] = id
  }
  const index = []
  for (let j = 0; j < nv; j++)
    for (let i = 0; i < nu; i++) {
      const a = map[j * (nu + 1) + i]
      const b = map[j * (nu + 1) + i + 1]
      const c = map[(j + 1) * (nu + 1) + i]
      const d = map[(j + 1) * (nu + 1) + i + 1]
      if (a !== b && b !== c && a !== c) index.push(a, b, c)
      if (b !== d && d !== c && b !== c) index.push(b, d, c)
    }
  const shaped = (src) => {
    const p = new Float32Array(keep.length * 3)
    keep.forEach((gi, k) => p.set(src.subarray(gi * 3, gi * 3 + 3), k * 3))
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(p, 3))
    g.setIndex(index)
    g.computeVertexNormals()
    return g
  }
  const L = shaped(long)
  const M = shaped(bob)
  const S = shaped(short)
  // Wind outward (checked on the long shape: outer faces dominate).
  const P = L.attributes.position
  const N = L.attributes.normal
  let dot = 0
  for (let i = 0; i < P.count; i++) dot += P.getX(i) * N.getX(i) + (P.getY(i) + 0.1) * N.getY(i) + P.getZ(i) * N.getZ(i)
  if (dot < 0) {
    for (let i = 0; i < index.length; i += 3) [index[i + 1], index[i + 2]] = [index[i + 2], index[i + 1]]
    for (const g of [L, M, S]) {
      g.setIndex(index)
      g.computeVertexNormals()
    }
  }
  // Base = kid's crop; morph targets: 0 = bob, 1 = grown-out hair.
  S.morphAttributes.position = [M.attributes.position, L.attributes.position]
  S.morphAttributes.normal = [M.attributes.normal, L.attributes.normal]
  S.computeBoundingSphere()
  S.boundingSphere.radius += 0.3
  return S
}

function buildHead() {
  const sph = new THREE.SphereGeometry(1, 24, 16)
  const head = weld([
    part(new THREE.SphereGeometry(1, 64, 44), { p: [0, HC, 0], s: [HEAD.x, HEAD.y, HEAD.z] }),
    part(sph, at(onHead(1.5, -0.08, -0.06), { s: [0.042, 0.06, 0.03] })),
    part(sph, at(onHead(-1.5, -0.08, -0.06), { s: [0.042, 0.06, 0.03] })),
    part(sph, at(onHead(0, -0.17, -0.035), { s: [0.026, 0.02, 0.022] })),
  ])

  // Eyes (+ sparkles), one mesh so they can blink together.
  const EYE_YAW = 0.34
  const EYE_PITCH = -0.07
  const eyeSpots = [onHead(-EYE_YAW, EYE_PITCH, -0.012), onHead(EYE_YAW, EYE_PITCH, -0.012)]
  const eyeY = eyeSpots[0].p.y
  const eyes = weld(
    eyeSpots.flatMap((e) => [
      part(sph, at(e, { s: [0.03, 0.041, 0.02] }), C.eye),
      part(sph, at(e, { p: [0.011, 0.015, 0.016], s: 0.0085 }), '#ffffff'),
      part(sph, at(e, { p: [-0.009, -0.016, 0.016], s: 0.0042 }), '#ffffff'),
    ])
  )
  eyes.translate(0, -eyeY, 0)

  // Round glasses, brows and smile (dark, glossy), one vertex-coloured mesh.
  const RING_R = 0.066
  const RING_T = 0.0105
  const RING_X = 0.089
  const TILT = 0.3
  const ringZ = HEAD.z * Math.cos(EYE_YAW) * Math.cos(EYE_PITCH) + 0.034
  const ring = new THREE.TorusGeometry(RING_R, RING_T, 14, 56)
  const face = [
    part(ring, { p: [-RING_X, eyeY, ringZ], r: [0, -TILT, 0] }, FRAME),
    part(ring, { p: [RING_X, eyeY, ringZ], r: [0, TILT, 0] }, FRAME),
    part(new THREE.TorusGeometry(0.021, 0.0082, 8, 20, Math.PI), { p: [0, eyeY + 0.006, ringZ + 0.004] }, FRAME),
  ]
  for (const sd of [-1, 1]) {
    const ox = sd * (RING_X + RING_R * Math.cos(TILT))
    const oz = ringZ - RING_R * Math.sin(TILT)
    const pts = [
      [ox, eyeY + 0.004, oz],
      [sd * 0.2, eyeY + 0.01, 0.19],
      [sd * 0.248, eyeY + 0.016, 0.1],
      [sd * 0.272, eyeY + 0.02, -0.02],
    ]
    for (let i = 0; i < pts.length - 1; i++) face.push(rod(pts[i], pts[i + 1], 0.0075, FRAME, 8))
    face.push(part(arc(0.07, 0.0088, 0.85, true), at(onHead(sd * 0.34, 0.345, 0.0)), HAIR))
  }
  face.push(part(arc(0.04, 0.0085, 2.0, false), at(onHead(0, -0.36, 0.004)), C.mouth))

  const lens = new THREE.CircleGeometry(RING_R, 32)
  const lenses = weld([
    part(lens, { p: [-RING_X, eyeY, ringZ - 0.002], r: [0, -TILT, 0] }),
    part(lens, { p: [RING_X, eyeY, ringZ - 0.002], r: [0, TILT, 0] }),
  ])
  const glint = new THREE.CapsuleGeometry(0.0062, 0.03, 4, 8)
  const dot = new THREE.SphereGeometry(0.0065, 8, 6)
  const glints = weld(
    [-1, 1].flatMap((sd) => {
      const frame = xform({ p: [sd * RING_X, eyeY, ringZ + 0.004], r: [0, sd * TILT, 0] })
      return [
        part(glint, frame.clone().multiply(xform({ p: [-0.022, 0.022, 0], r: [0, 0, -0.75], s: [1, 1, 0.3] }))),
        part(dot, frame.clone().multiply(xform({ p: [0.004, 0.04, 0], s: [1, 1, 0.3] }))),
      ]
    })
  )
  const blush = weld(
    [-1, 1].map((sd) => part(sph, at(onHead(sd * 0.62, -0.25, -0.012), { s: [0.046, 0.028, 0.014] })))
  )
  ;[ring, lens, glint, dot, sph].forEach((g) => g.dispose())
  return { head, eyes, eyeY, face: weld(face), lenses, glints, blush }
}

// Mortarboard that pops onto his head for the graduation beat.
function buildGradCap() {
  const top = HC + HEAD.y * 1.08
  const parts = [
    part(lathe([[0.15, -0.075], [0.185, -0.07], [0.195, -0.02], [0.19, 0.0], [0, 0.005]], { segs: 32, samples: 16 }), { p: [0, top - 0.005, 0] }, TRIM.capBoard),
    part(new RoundedBoxGeometry(0.46, 0.028, 0.46, 2, 0.01), { p: [0, top + 0.012, 0], r: [0, Math.PI / 4, 0] }, TRIM.capBoard),
    part(new THREE.SphereGeometry(0.022, 12, 8), { p: [0, top + 0.03, 0], s: [1, 0.5, 1] }, TRIM.tassel),
    rod([0, top + 0.03, 0], [0.2, top + 0.03, 0.04], 0.006, TRIM.tassel),
    rod([0.2, top + 0.03, 0.04], [0.215, top - 0.09, 0.05], 0.006, TRIM.tassel),
    rod([0.215, top - 0.085, 0.05], [0.218, top - 0.135, 0.052], 0.014, TRIM.tassel),
  ]
  const g = weld(parts)
  // Jaunty tilt, about the crown.
  g.translate(0, -top, 0)
  g.applyMatrix4(xform({ r: [-0.14, 0, 0.1] }))
  g.translate(0, top, 0)
  return g
}

function buildBody() {
  const torso = lathe(TORSO_PTS, { segs: 56, samples: 48 })
  torso.scale(1, 1, TORSO_Z)
  const neck = new THREE.CylinderGeometry(0.068, 0.075, 0.16, 24, 1, true)
  neck.translate(0, 0.55, 0)
  const pelvis = lathe(
    [
      [0, -0.15],
      [0.12, -0.145],
      [0.196, -0.112],
      [0.217, -0.06],
      [0.221, 0.0],
      [0.2, 0.03],
      [0, 0.04],
    ],
    { segs: 48, samples: 24 }
  )
  pelvis.scale(1, 1, PELVIS_Z)

  // Arms (shoulder-pivot space): sleeve + forearm + mitten.
  const sleeve = new THREE.CapsuleGeometry(0.085, 0.2, 10, 28)
  sleeve.translate(0, -0.12, 0)
  const forearm = new THREE.CapsuleGeometry(0.079, 0.17, 10, 24)
  forearm.translate(0, -0.37, 0)
  // Soft band hugging the forearm (wrist cuff; scaled up for a rolled sleeve).
  const band = (r0, r1, h) =>
    lathe(
      [
        [r0, -h],
        [r1 - 0.004, -h * 0.92],
        [r1, 0],
        [r1 - 0.004, h * 0.92],
        [r0, h],
      ],
      { segs: 36, samples: 14 }
    )
  const cuff = band(0.076, 0.09, 0.03)
  const sph = new THREE.SphereGeometry(1, 28, 20)
  const hand = weld([
    part(sph, { p: [0, RIG.handY - 0.008, 0], s: [0.083, 0.095, 0.071] }),
    part(sph, { p: [0, RIG.handY + 0.028, 0.058], r: [-0.35, 0, 0], s: [0.034, 0.048, 0.034] }),
  ])
  const glove = weld([
    part(sph, { p: [0, RIG.handY - 0.018, 0], s: [0.1, 0.112, 0.086] }, C.glove),
    part(sph, { p: [0, RIG.handY + 0.025, 0.074], r: [-0.35, 0, 0], s: [0.042, 0.054, 0.04] }, C.glove),
    part(band(0.07, 0.1, 0.042), { p: [0, RIG.handY + 0.075, 0] }, C.gloveCuff),
  ])

  // Legs (hip space) + knee/ankle children.
  const thigh = new THREE.CapsuleGeometry(0.097, 0.42, 10, 28)
  thigh.translate(0, -0.21, 0)
  const shortsLeg = lathe(
    [
      [0.098, -0.19],
      [0.103, -0.215],
      [0.122, -0.225],
      [0.13, -0.205],
      [0.124, -0.15],
      [0.113, -0.04],
      [0.1, 0.06],
    ],
    { segs: 32, samples: 24 }
  )
  const shin = new THREE.CapsuleGeometry(0.086, 0.34, 10, 28)
  shin.translate(0, -0.2, 0)
  const sock = lathe(
    [
      [0.091, -0.44],
      [0.092, -0.13],
      [0.099, -0.112],
      [0.102, -0.095],
      [0.094, -0.08],
      [0.084, -0.085],
    ],
    { segs: 32, samples: 24 }
  )
  const sockBand = new THREE.TorusGeometry(0.0925, 0.011, 8, 32)
  sockBand.rotateX(Math.PI / 2)
  sockBand.translate(0, -0.15, 0)
  const hem = lathe(
    [
      [0.084, -0.395],
      [0.098, -0.39],
      [0.105, -0.36],
      [0.1, -0.33],
      [0.084, -0.32],
    ],
    { segs: 32, samples: 16 }
  )
  // Shoe (ankle space): a rounded dome on a soft sole, toe forward.
  const shoe = lathe(
    [
      [1.0, -0.03],
      [0.99, -0.005],
      [0.9, 0.035],
      [0.62, 0.07],
      [0, 0.085],
    ],
    { segs: 40, samples: 20 }
  )
  shoe.scale(0.102, 1, 0.152)
  shoe.translate(0, 0.01, 0.04)
  const sole = lathe(
    [
      [0, -0.062],
      [0.9, -0.061],
      [1.0, -0.047],
      [0.99, -0.03],
      [0, -0.026],
    ],
    { segs: 40, samples: 16 }
  )
  sole.scale(0.108, 1, 0.16)
  sole.translate(0, 0.01, 0.04)
  sph.dispose()
  return { torso, neck, pelvis, sleeve, forearm, cuff, hand, glove, thigh, shortsLeg, shin, sock, sockBand, hem, shoe, sole }
}

// Collar ring around the neck.
const collarRing = (color, r = 0.084, tube = 0.021, y = 0.585) =>
  part(new THREE.TorusGeometry(r, tube, 12, 44), { p: [0, y, 0.004], r: [Math.PI / 2, 0, 0], s: [1, 0.86, 1] }, color)

function tieParts(color, len) {
  return [
    part(new THREE.SphereGeometry(1, 16, 12), at(onTorso(0, 0.55, 0.012), { s: [0.027, 0.024, 0.017] }), color),
    ribbon(
      [
        [0, 0.538],
        [0, 0.538 - len],
      ],
      { width: (v) => (v < 0.78 ? 0.02 + 0.012 * v : 0.03 * Math.sqrt(Math.max(0, (1 - v) / 0.22))), height: 0.009, ends: 0.04, color }
    ),
  ]
}

function buildOutfitDetails() {
  const sph = new THREE.SphereGeometry(1, 16, 12)
  const W = TRIM.white

  const collarFlap = (sd, color) => {
    const s = shapeFrom([
      [-0.036 * sd, 0.032],
      [0.052 * sd, 0.022],
      [-0.016 * sd, -0.05],
    ])
    return part(puffy(s, { depth: 0.004, bevel: 0.008 }), at(onTorso(0.046 * sd, 0.553, 0.012)), color)
  }

  const school = weld([
    collarRing(W),
    collarFlap(1, W),
    collarFlap(-1, W),
    ...tieParts(TRIM.schoolTie, 0.13),
    part(puffy(shapeFrom([[-0.045, -0.045], [0.045, -0.045], [0.045, 0.04], [-0.045, 0.04]]), { depth: 0.003, bevel: 0.006 }), at(onTorso(0.12, 0.38, 0.006)), '#8fb6e2'),
    part(new THREE.CylinderGeometry(0.024, 0.024, 0.01, 24), at(onTorso(0.12, 0.39, 0.016), { r: [Math.PI / 2, 0, 0] }), TRIM.badge),
  ])

  const one = shapeFrom([
    [-0.012, -0.065],
    [0.02, -0.065],
    [0.02, 0.068],
    [-0.004, 0.068],
    [-0.042, 0.038],
    [-0.036, 0.024],
    [-0.012, 0.036],
  ])
  const oneGeo = puffy(one, { depth: 0.004, bevel: 0.006 })
  const goalie = weld([
    collarRing(W, 0.086, 0.022),
    part(oneGeo, at(onTorso(0.0, 0.36, 0.006))),
    part(oneGeo, at(onTorso(0.0, 0.3, 0.006, true), { s: [1.9, 1.9, 1] })),
  ].map((g) => (g.attributes.color ? g : tint(g, W))))

  const HOOD = OUTFITS.casual.top
  const RIB = TRIM.hoodieRib
  const hood = new THREE.TorusGeometry(0.13, 0.056, 16, 44, Math.PI * 1.25)
  hood.rotateZ(-Math.PI / 2 - Math.PI * 0.625)
  const casual = weld([
    part(hood, { p: [0, 0.56, -0.02], r: [Math.PI / 2, 0, 0], s: [1.05, 1, 1] }, HOOD),
    part(sph, { p: [0, 0.43, -0.15], r: [0.25, 0, 0], s: [0.16, 0.13, 0.05] }, HOOD),
    ...[-1, 1].flatMap((sd) => [
      ribbon(
        [
          [0.034 * sd, 0.545],
          [0.04 * sd, 0.47],
          [0.044 * sd, 0.41],
        ],
        { width: 0.0065, height: 0.0065, ends: 0.08, color: TRIM.string }
      ),
      part(sph, at(onTorso(0.044 * sd, 0.4, 0.012), { s: [0.0095, 0.018, 0.0095] }), TRIM.aglet),
    ]),
    part(puffy(shapeFrom([[-0.125, -0.06], [0.125, -0.06], [0.1, 0.055], [-0.1, 0.055]]), { depth: 0.005, bevel: 0.008 }), at(onTorso(0, 0.1, 0.006)), TRIM.hoodiePocket),
    part(
      lathe([[0.205, -0.108], [0.238, -0.1], [0.244, -0.072], [0.238, -0.042], [0.216, -0.036]], { segs: 48, samples: 16 }),
      { s: [1, 1, TORSO_Z * 1.04] },
      RIB
    ),
  ])

  const lapel = (sd) =>
    ribbon(
      [
        [0.03 * sd, 0.372],
        [0.06 * sd, 0.47],
        [0.088 * sd, 0.548],
        [0.1 * sd, 0.585],
      ],
      { width: (v) => 0.018 + 0.016 * Math.sin(Math.PI * Math.min(1, v * 1.15)), height: 0.009, ends: 0.07, color: TRIM.lapel }
    )
  const suit = weld([
    // White shirt V (a thin patch hugging the chest) under the lapels.
    tint(
      surface(
        (u, v, out) => {
          const y = 0.595 - v * 0.235
          const hw = 0.085 * (1 - v) + 0.004
          out.copy(onTorso((u * 2 - 1) * hw, y, 0.003).p)
        },
        10,
        16,
        new THREE.Vector3(0, 0.45, 0)
      ),
      W
    ),
    collarRing(W, 0.082, 0.018, 0.59),
    ...tieParts(TRIM.tie, 0.19),
    lapel(1),
    lapel(-1),
    part(sph, at(onTorso(0, 0.3, 0.004), { s: [0.015, 0.015, 0.009] }), TRIM.button),
    part(sph, at(onTorso(0, 0.19, 0.004), { s: [0.015, 0.015, 0.009] }), TRIM.button),
    ribbon(
      [
        [0.09, 0.405],
        [0.17, 0.415],
      ],
      { width: 0.006, height: 0.004, ends: 0.2, color: TRIM.lapel }
    ),
    part(puffy(shapeFrom([[-0.03, 0], [0.03, 0], [0.018, 0.028], [0.004, 0.016], [-0.01, 0.03]]), { depth: 0.003, bevel: 0.005 }), at(onTorso(0.13, 0.42, 0.01)), TRIM.pocketSquare),
    // Jacket skirt over the hips.
    part(
      lathe([[0.212, -0.1], [0.226, -0.135], [0.246, -0.142], [0.25, -0.12], [0.244, -0.05], [0.238, 0.0], [0.205, 0.02]], { segs: 48, samples: 24 }),
      { s: [1, 1, PELVIS_Z * 1.03] },
      OUTFITS.suit.top
    ),
  ])

  const hero = weld([
    collarRing(TRIM.placket, 0.084, 0.02, 0.588),
    ...[-1, 1].map((sd) =>
      ribbon(
        [
          [0.03 * sd, 0.578],
          [0.052 * sd, 0.548],
          [0.068 * sd, 0.515],
        ],
        { width: (v) => 0.022 * (1 - v * 0.75), height: 0.007, ends: 0.12, color: TRIM.placket }
      )
    ),
    ribbon(
      [
        [0, 0.52],
        [0, 0.2],
        [0, -0.04],
      ],
      { width: 0.013, height: 0.003, ends: 0.03, color: TRIM.placket }
    ),
    ...[0.44, 0.32, 0.2, 0.08].map((y) => part(sph, at(onTorso(0, y, 0.006), { s: [0.009, 0.009, 0.005] }), '#cfcbe0')),
    // Back yoke + box pleat (what the hero camera sees between his hair locks).
    ribbon(
      [
        [-0.19, 0.46],
        [0, 0.475],
        [0.19, 0.46],
      ],
      { width: 0.005, height: 0.003, back: true, ends: 0.06, color: TRIM.placket }
    ),
    ribbon(
      [
        [0, 0.47],
        [0, 0.1],
      ],
      { width: 0.016, height: 0.004, back: true, ends: 0.04, color: TRIM.placket }
    ),
    // Belt + buckle.
    part(
      lathe([[0.205, -0.084], [0.236, -0.08], [0.241, -0.055], [0.236, -0.028], [0.205, -0.024]], { segs: 48, samples: 16 }),
      { s: [1, 1, TORSO_Z * 1.06] },
      TRIM.belt
    ),
    part(new RoundedBoxGeometry(0.056, 0.04, 0.014, 2, 0.006), { p: [0, -0.054, 0.162] }, TRIM.buckle),
  ])

  sph.dispose()
  hood.dispose()
  oneGeo.dispose()
  return { school, goalie, casual, suit, hero }
}

// Worn backpack straps (upper-body space), shown with the bag.
function buildStraps() {
  const parts = []
  for (const sd of [-1, 1]) {
    const loop = new THREE.TorusGeometry(1, 0.1, 10, 36, Math.PI)
    loop.rotateY(Math.PI / 2)
    parts.push(part(loop, { p: [0.12 * sd, 0.42, -0.01], s: [0.17, 0.195, 0.158] }, C.strap))
    parts.push(
      ribbon(
        [
          [0.12 * sd, 0.43],
          [0.125 * sd, 0.33],
          [0.13 * sd, 0.24],
        ],
        { width: 0.017, height: 0.011, ends: 0.08, color: C.strap }
      )
    )
    parts.push(part(new RoundedBoxGeometry(0.046, 0.03, 0.02, 2, 0.006), at(onTorso(0.125 * sd, 0.33, 0.022)), C.strapBuckle))
  }
  return weld(parts)
}

let FIGURE = null
function figure() {
  if (!FIGURE) {
    FIGURE = {
      ...buildBody(),
      ...buildHead(),
      cap: buildHairCap(),
      locks: buildCurtain(),
      gradCap: buildGradCap(),
      detail: buildOutfitDetails(),
      straps: buildStraps(),
    }
  }
  return FIGURE
}

// ---------------------------------------------------------------------------
// Materials (per instance: outfits re-colour them)
// ---------------------------------------------------------------------------

const SKIN_ROUGH = 0.5
const FABRIC_ROUGH = 0.74
const col = (hex) => (hex ? new THREE.Color(hex) : null)
const OUTFIT_COLORS = Object.fromEntries(
  Object.entries(OUTFITS).map(([k, o]) => [
    k,
    {
      top: col(o.top),
      fore: col(o.fore),
      cuff: col(o.cuff),
      bottom: col(o.bottom),
      leg: col(o.leg),
      sock: col(o.sock),
      sockBand: col(o.sockBand),
      hem: col(o.hem),
      shoe: col(o.shoe),
      sole: col(o.sole),
    },
  ])
)

function makeMaterials() {
  const std = (color, roughness = FABRIC_ROUGH, extra) => new THREE.MeshStandardMaterial({ color, roughness, ...extra })
  return {
    skin: std(SKIN, SKIN_ROUGH),
    hair: new THREE.MeshPhysicalMaterial({ color: HAIR, roughness: 0.5, clearcoat: 0.4, clearcoatRoughness: 0.35 }),
    top: std('#ffffff'),
    fore: std('#ffffff'),
    cuff: std('#ffffff'),
    bottom: std('#ffffff'),
    leg: std('#ffffff'),
    sock: std('#ffffff', 0.8),
    sockBand: std('#ffffff', 0.8),
    hem: std('#ffffff'),
    shoe: new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.45, clearcoat: 0.4, clearcoatRoughness: 0.3 }),
    sole: std('#ffffff', 0.6),
    trim: std('#ffffff', 0.62, { vertexColors: true }),
    face: new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.35, clearcoat: 0.6, clearcoatRoughness: 0.2 }),
    eyes: new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.1 }),
    lens: new THREE.MeshStandardMaterial({ color: '#e6ebff', transparent: true, opacity: 0.16, roughness: 0.06, depthWrite: false }),
    glint: new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.65, depthWrite: false }),
    blush: new THREE.MeshStandardMaterial({ color: C.blush, transparent: true, opacity: 0.45, roughness: 0.6, depthWrite: false }),
  }
}

// Re-colour + show/hide for a wardrobe change (runs only when it changes).
function wear(key, R, M) {
  const o = OUTFITS[key]
  const c = OUTFIT_COLORS[key]
  const fabricOrSkin = (mat, color, hex) => {
    mat.color.copy(color)
    mat.roughness = hex === SKIN ? SKIN_ROUGH : FABRIC_ROUGH
  }
  M.top.color.copy(c.top)
  fabricOrSkin(M.fore, c.fore, o.fore)
  fabricOrSkin(M.leg, c.leg, o.leg)
  M.bottom.color.copy(c.bottom)
  if (c.cuff) M.cuff.color.copy(c.cuff)
  if (c.sock) M.sock.color.copy(c.sock)
  if (c.sockBand) M.sockBand.color.copy(c.sockBand)
  if (c.hem) M.hem.color.copy(c.hem)
  M.shoe.color.copy(c.shoe)
  M.sole.color.copy(c.sole)

  for (const k of Object.keys(OUTFITS)) if (R['d_' + k]) R['d_' + k].visible = k === key
  for (const sd of ['l', 'r']) {
    const cuff = R[sd + 'Cuff']
    if (cuff) {
      cuff.visible = !!o.cuff && !o.gloves
      const elbow = o.cuffAt === 'elbow'
      cuff.position.y = elbow ? -0.285 : -0.44
      cuff.scale.setScalar(elbow ? 1.2 : 1)
    }
    if (R[sd + 'Glove']) R[sd + 'Glove'].visible = !!o.gloves
    if (R[sd + 'Hand']) R[sd + 'Hand'].visible = !o.gloves
    if (R[sd + 'Shorts']) R[sd + 'Shorts'].visible = !!o.shorts
    if (R[sd + 'Sock']) R[sd + 'Sock'].visible = !!o.sock
    if (R[sd + 'Band']) R[sd + 'Band'].visible = !!o.sock
    if (R[sd + 'Hem']) R[sd + 'Hem'].visible = !!o.hem
  }
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

const damp = (cur, target, k) => cur + (target - cur) * k
const CHANNELS = ['rootY', 'upX', 'upY', 'upZ', 'hX', 'hY', 'hZ', 'laX', 'laZ', 'raX', 'raZ', 'ltX', 'ltZ', 'rtX', 'rtZ', 'lkX', 'rkX', 'flat']

export default function BoyCharacter({ poseRef, speed = 6, ...props }) {
  const G = figure()
  const M = useMemo(makeMaterials, [])
  useEffect(() => () => Object.values(M).forEach((m) => m.dispose()), [M])

  // Stable ref callbacks + animation state, without re-renders.
  const R = useMemo(() => {
    const o = { cb: {}, worn: null }
    o.ref = (k) => (o.cb[k] ||= (v) => (o[k] = v))
    o.base = Object.fromEntries(CHANNELS.map((c) => [c, c === 'flat' ? 1 : 0]))
    o.base.laZ = -0.07
    o.base.raZ = 0.07
    o.w = { walk: 0, type: 0, plant: 1, grad: 0 }
    o.dir = 1
    o.lastPhase = null
    return o
  }, [])

  useFrame((state, delta) => {
    const root = R.root
    if (!root) return
    const P = poseRef?.current || IDLE
    const t = state.clock.elapsedTime
    const dt = Math.min(delta, 0.1)
    const k = 1 - Math.exp(-10 * dt) // pose blend, frame-rate independent
    const pose = P.pose || 'idle'
    const age = Math.min(1, Math.max(0, P.age ?? 1))
    const seated = pose === 'coding' || pose === 'working'

    // Grow up: small child -> grown man, feet at the origin. (Age-driven sizes
    // snap on the first frame, so nothing visibly grows in on mount.)
    const ka = R.started ? k : 1
    R.started = true
    const S = damp(root.scale.x, 0.55 + 0.45 * age, ka)
    root.scale.setScalar(S)

    // Layer weights.
    const W = R.w
    W.walk = damp(W.walk, pose === 'walk' ? 1 : 0, 1 - Math.exp(-8 * dt))
    W.type = damp(W.type, seated ? 1 : 0, k)
    W.plant = damp(W.plant, seated ? 0 : 1, k)
    W.grad = damp(W.grad, pose === 'graduate' ? 1 : 0, 1 - Math.exp(-7 * dt))

    // ---- Base pose targets (damped) ----
    let rootY = 0
    let upX = 0.02
    let upY = 0
    let upZ = 0
    let hX = 0
    let hY = 0
    let hZ = 0
    let laX = 0
    let laZ = -0.07
    let raX = 0
    let raZ = 0.07
    let ltX = 0
    let ltZ = 0
    let rtX = 0
    let rtZ = 0
    let lkX = 0
    let rkX = 0
    let flat = 1
    switch (pose) {
      case 'pickup':
        rootY = -0.14 * S
        upX = 0.62
        laX = -0.9
        raX = -0.9
        laZ = -0.04
        raZ = 0.04
        hX = 0.22
        break
      case 'walk':
        upX = 0.05
        break
      case 'goalkeeper':
        // Wide, crouched "ready to save" stance, gloves out to the sides.
        rootY = (-0.17 + Math.sin(t * 4) * 0.03) * S
        upX = 0.24
        upZ = Math.sin(t * 2) * 0.04
        hX = -0.18
        ltZ = -0.2
        rtZ = 0.2
        laZ = -1.05
        raZ = 1.05
        laX = -0.38
        raX = -0.38
        break
      case 'graduate':
        // Happy little hops, right arm up in a cheer.
        rootY = Math.max(0, Math.sin(t * 5)) * 0.035 * S
        raZ = 2.2 + Math.sin(t * 6) * 0.12 // waving, out to the side (clear of the face)
        raX = -0.18
        laZ = -0.14
        laX = Math.sin(t * 3) * 0.1
        hX = -0.12
        hZ = 0.07
        break
      case 'coding':
      case 'working':
        // Seated at the desk: on the chair, thighs forward, shins hanging,
        // slight lean in, hands on the keyboard.
        rootY = SEAT.rootY
        upX = SEAT.upX
        ltX = SEAT.thigh
        rtX = SEAT.thigh
        lkX = SEAT.knee
        rkX = SEAT.knee
        flat = 0.6
        laX = SEAT.arm
        raX = SEAT.arm
        laZ = 0
        raZ = 0
        hX = 0.06 + Math.sin(t * 0.7) * 0.03
        hY = Math.sin(t * 0.33) * 0.08
        break
      default:
        rootY = Math.sin(t * 1.6) * 0.006 * S
        laX = Math.sin(t * 1.6) * 0.06
        raX = Math.sin(t * 1.6 + 0.4) * 0.06
        hY = Math.sin(t * 0.5) * 0.15
        hZ = Math.sin(t * 0.37) * 0.04
    }
    const B = R.base
    B.rootY = damp(B.rootY, rootY, k)
    B.upX = damp(B.upX, upX, k)
    B.upY = damp(B.upY, upY, k)
    B.upZ = damp(B.upZ, upZ, k)
    B.hX = damp(B.hX, hX, k)
    B.hY = damp(B.hY, hY, k)
    B.hZ = damp(B.hZ, hZ, k)
    B.laX = damp(B.laX, laX, k)
    B.laZ = damp(B.laZ, laZ, k)
    B.raX = damp(B.raX, raX, k)
    B.raZ = damp(B.raZ, raZ, k)
    B.ltX = damp(B.ltX, ltX, k)
    B.ltZ = damp(B.ltZ, ltZ, k)
    B.rtX = damp(B.rtX, rtX, k)
    B.rtZ = damp(B.rtZ, rtZ, k)
    B.lkX = damp(B.lkX, lkX, k)
    B.rkX = damp(B.rkX, rkX, k)
    B.flat = damp(B.flat, flat, k)

    // ---- Feet planted: crouch the knees to match the (damped) hip drop ----
    const L = RIG.bend
    const drop = Math.max(0, -B.rootY / S)
    const spread = Math.abs(B.ltZ)
    const cosC = Math.min(1, (RIG.hipY - RIG.foot - drop) / (L * Math.cos(spread)))
    const crouch = Math.acos(Math.max(-1, cosC)) * W.plant
    let lt = B.ltX - crouch
    let rt = B.rtX - crouch
    let lk = B.lkX + 2 * crouch
    let rk = B.rkX + 2 * crouch
    let la = B.laX
    let ra = B.raX
    let ux = B.upX
    let uy = B.upY
    let hy = B.hY
    let bob = 0

    // ---- Walk cycle (stride-locked, added undamped so feet don't skate) ----
    const phase = P.stride ?? t * speed
    if (R.lastPhase !== null) {
      const dp = phase - R.lastPhase
      if (Math.abs(dp) > 1e-5) R.dir = damp(R.dir, dp > 0 ? 1 : -1, 1 - Math.exp(-12 * dt))
    }
    R.lastPhase = phase
    if (W.walk > 0.001) {
      const amp = (P.gait ?? 1) * W.walk
      const s = Math.sin(phase)
      const c = Math.cos(phase)
      const A = WALK_SWING * amp
      lt += A * s
      rt -= A * s
      lk += KNEE_SWING * amp * Math.max(0, -c * R.dir) ** 1.5
      rk += KNEE_SWING * amp * Math.max(0, c * R.dir) ** 1.5
      bob = -L * (1 - Math.cos(A * s)) * S
      la -= 0.55 * s * amp
      ra += 0.55 * s * amp
      uy += 0.08 * s * amp
      hy -= 0.06 * s * amp
      ux += 0.03 * amp
    }

    // ---- Typing (fast, so also undamped) ----
    if (W.type > 0.001) {
      la += Math.sin(t * 12) * 0.06 * W.type
      ra += Math.sin(t * 12 + 1.3) * 0.06 * W.type
    }

    root.position.y = B.rootY + bob
    R.upper?.rotation.set(ux, uy, B.upZ)
    // Breathing (torso only).
    const br = Math.sin(t * 1.8)
    R.torso?.scale.set(1 + br * 0.008, 1 + br * 0.012, 1 + br * 0.012)
    R.head?.rotation.set(B.hX, hy, B.hZ)
    R.lArm?.rotation.set(la, 0, B.laZ)
    R.rArm?.rotation.set(ra, 0, B.raZ)
    R.lLeg?.rotation.set(lt, 0, B.ltZ)
    R.rLeg?.rotation.set(rt, 0, B.rtZ)
    R.lKnee?.rotation.set(lk, 0, 0)
    R.rKnee?.rotation.set(rk, 0, 0)
    R.lAnkle?.rotation.set(-(lt + lk) * B.flat, 0, -B.ltZ * B.flat)
    R.rAnkle?.rotation.set(-(rt + rk) * B.flat, 0, -B.rtZ * B.flat)

    if (R.head) {
      // Children have proportionally bigger heads; shrink toward the adult ratio.
      R.head.scale.setScalar(damp(R.head.scale.x, HEAD_SCALE * (1.34 - 0.34 * age), ka))
    }
    // Hair grows out with age: kid crop (tucked under the cap) -> long hair.
    const hair = R.hairMesh
    if (hair) {
      if (!hair.morphTargetInfluences) hair.updateMorphTargets()
      R.hairG = damp(R.hairG ?? 0, Math.min(1, age ** 1.15), ka)
      const g = R.hairG * 2 // crop -> bob (0..1) -> long (1..2)
      const inf = hair.morphTargetInfluences
      inf[0] = g < 1 ? g : 2 - g
      inf[1] = g < 1 ? 0 : g - 1
    }
    if (R.longHair) {
      // Gravity: the hair hangs a little against the body lean, and bounces.
      R.longHair.rotation.x = -(ux + B.hX) * 0.4 + W.walk * 0.03 * Math.cos(phase * 2)
    }
    // Blink every few seconds (sometimes twice).
    if (R.eyes) {
      const bt = (t + 0.7) % 4.3
      const twice = Math.floor((t + 0.7) / 4.3) % 3 === 1
      const closed = bt < 0.11 || (twice && bt > 0.24 && bt < 0.35)
      R.eyes.scale.y = closed ? 0.12 : 1
    }
    if (R.gradCap) {
      const g = W.grad
      R.gradCap.visible = g > 0.01
      const pop = g * (1 + 0.25 * Math.sin(Math.PI * g)) // a little overshoot
      R.gradCap.scale.setScalar(Math.max(0.001, pop))
    }
    if (R.bp) R.bp.visible = !!P.backpack

    const key = OUTFITS[P.outfit] ? P.outfit : 'casual'
    if (R.worn !== key) {
      R.worn = key
      wear(key, R, M)
    }
  })

  const arm = (sd) => {
    const s = sd < 0 ? 'l' : 'r'
    return (
      <group ref={R.ref(s + 'Arm')} name={'boy-' + s + 'Arm'} position={[sd * RIG.shoulderX, RIG.shoulderY, 0]}>
        <mesh geometry={G.sleeve} material={M.top} castShadow />
        <mesh geometry={G.forearm} material={M.fore} castShadow />
        <mesh ref={R.ref(s + 'Cuff')} geometry={G.cuff} material={M.cuff} position={[0, -0.44, 0]} visible={false} />
        <mesh ref={R.ref(s + 'Hand')} geometry={G.hand} material={M.skin} castShadow />
        <mesh ref={R.ref(s + 'Glove')} geometry={G.glove} material={M.trim} castShadow visible={false} />
      </group>
    )
  }
  const leg = (sd) => {
    const s = sd < 0 ? 'l' : 'r'
    return (
      <group ref={R.ref(s + 'Leg')} name={'boy-' + s + 'Leg'} position={[sd * RIG.legX, 0, 0]}>
        <mesh geometry={G.thigh} material={M.leg} castShadow />
        <mesh ref={R.ref(s + 'Shorts')} geometry={G.shortsLeg} material={M.bottom} castShadow visible={false} />
        <group ref={R.ref(s + 'Knee')} name={'boy-' + s + 'Knee'} position={[0, RIG.kneeY, 0]}>
          <mesh geometry={G.shin} material={M.leg} castShadow />
          <mesh ref={R.ref(s + 'Sock')} geometry={G.sock} material={M.sock} visible={false} />
          <mesh ref={R.ref(s + 'Band')} geometry={G.sockBand} material={M.sockBand} visible={false} />
          <mesh ref={R.ref(s + 'Hem')} geometry={G.hem} material={M.hem} visible={false} />
          <group ref={R.ref(s + 'Ankle')} name={'boy-' + s + 'Ankle'} position={[0, RIG.ankleY, 0]}>
            <mesh geometry={G.shoe} material={M.shoe} castShadow />
            <mesh geometry={G.sole} material={M.sole} castShadow />
          </group>
        </group>
      </group>
    )
  }

  return (
    <group ref={R.ref('root')} name="boy-root" {...props}>
      <group name="boy-hips" position={[0, RIG.hipY, 0]}>
        {/* ---- Upper body (bends at the waist) ---- */}
        <group ref={R.ref('upper')}>
          <mesh ref={R.ref('torso')} geometry={G.torso} material={M.top} castShadow />
          <mesh geometry={G.neck} material={M.skin} />
          {Object.keys(OUTFITS).map((k) => (
            <mesh key={k} ref={R.ref('d_' + k)} geometry={G.detail[k]} material={M.trim} visible={false} />
          ))}

          {/* Backpack (school / college) */}
          <group ref={R.ref('bp')} visible={false}>
            <mesh geometry={G.straps} material={M.trim} castShadow />
            <group position={[0, 0.28, -0.265]}>
              <Backpack />
            </group>
          </group>

          {/* Head: pivots at the base of the skull */}
          <group ref={R.ref('head')} name="boy-head" position={[0, RIG.neckY, 0]}>
            <mesh geometry={G.head} material={M.skin} castShadow />
            <mesh ref={R.ref('eyes')} geometry={G.eyes} material={M.eyes} position={[0, G.eyeY, 0]} />
            <mesh geometry={G.face} material={M.face} />
            <mesh geometry={G.blush} material={M.blush} renderOrder={1} />
            <mesh geometry={G.lenses} material={M.lens} renderOrder={2} />
            <mesh geometry={G.glints} material={M.glint} renderOrder={3} />
            <mesh geometry={G.cap} material={M.hair} castShadow />
            <group ref={R.ref('longHair')} position={[0, HC, 0]}>
              <mesh ref={R.ref('hairMesh')} geometry={G.locks} material={M.hair} castShadow />
            </group>
            <group ref={R.ref('gradCap')} position={[0, HC, 0]} visible={false}>
              <mesh geometry={G.gradCap} material={M.trim} position={[0, -HC, 0]} castShadow />
            </group>
          </group>

          {arm(-1)}
          {arm(1)}
        </group>

        {/* ---- Hips + legs ---- */}
        <mesh geometry={G.pelvis} material={M.bottom} castShadow />
        {leg(-1)}
        {leg(1)}
      </group>
    </group>
  )
}
