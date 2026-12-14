import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { useMerged } from '../mergeParts'
import { G, P, bucket, bakeAll, Baked, C, stroke, near } from './kit'
import { DESK, desk, chair, laptop, deskLamp, mug, books, pottedPlant } from '../../models'

const PI = Math.PI
const MUG = { x: 0.47, z: 0.9 }

// Chapter 4 — COVID lockdown, 2020: teaching himself to code at home.
// A cosy room corner: wooden floor and rug, two lilac walls, a window with
// curtains, a shelf of books under a neon </> sign, fairy lights, a floor
// plant, and his desk with a stickered laptop, a lamp, a mug and a mask.
// The floor stays within |x| ≤ 1.1 so the path pavers start clear of it.
const WALL = '#efe6fb'
const WALL_SIDE = '#e3d6f6'
const H = 2.0 // wall height above the floor
const F = 0.04 // floor thickness
const BZ = -1.4 // back wall centre (front face at -1.35)
const WIN = { x0: 0.2, x1: 0.85, y0: 0.95, y1: 1.65 }

function build() {
  const b = bucket()
  const T = DESK.top

  // floor + planks + rug
  b.body.push(P(G.slab(2.2, 2.55, F, 0.14, 0.012), '#e3b588', [0, F / 2, -0.175]))
  for (let i = -3; i <= 3; i++) b.body.push(P(G.box(0.012, 0.004, 2.42, 0.002), '#d29f70', [i * 0.275, F + 0.001, -0.175]))
  b.body.push(
    P(G.cyl(1, 1, 0.012, 56), '#cfc1f3', [0, F + 0.006, 0.22], [0, 0, 0], [0.98, 1, 0.74]),
    P(G.cyl(1, 1, 0.012, 56), '#fbf3ff', [0, F + 0.009, 0.22], [0, 0, 0], [0.8, 1, 0.58]),
    P(G.cyl(1, 1, 0.012, 56), '#f6c3d6', [0, F + 0.012, 0.22], [0, 0, 0], [0.56, 1, 0.38])
  )

  // back wall with a window opening
  const wy = F + H / 2
  b.body.push(
    P(G.box(WIN.x0 + 1.1, H, 0.1, 0.012), WALL, [(-1.1 + WIN.x0) / 2, wy, BZ]),
    P(G.box(1.1 - WIN.x1, H, 0.1, 0.012), WALL, [(1.1 + WIN.x1) / 2, wy, BZ]),
    P(G.box(WIN.x1 - WIN.x0, WIN.y0 - F, 0.1, 0.012), WALL, [(WIN.x0 + WIN.x1) / 2, (F + WIN.y0) / 2, BZ]),
    P(G.box(WIN.x1 - WIN.x0, F + H - WIN.y1, 0.1, 0.012), WALL, [(WIN.x0 + WIN.x1) / 2, (WIN.y1 + F + H) / 2, BZ]),
    P(G.box(2.26, 0.06, 0.16, 0.03), C.white, [0, F + H + 0.02, BZ]),
    P(G.box(2.18, 0.09, 0.03, 0.012), C.white, [0, F + 0.045, BZ + 0.06]),
    // left wall
    P(G.box(0.1, H, 1.05, 0.012), WALL_SIDE, [-1.05, wy, -0.925]),
    P(G.box(0.16, 0.06, 1.1, 0.03), C.white, [-1.05, F + H + 0.02, -0.93]),
    P(G.box(0.03, 0.09, 0.98, 0.012), C.white, [-0.985, F + 0.045, -0.89])
  )

  // window: frame, mullions, curtains on a brass rod, a cactus on the sill
  const wx = (WIN.x0 + WIN.x1) / 2
  const wm = (WIN.y0 + WIN.y1) / 2
  const ww = WIN.x1 - WIN.x0
  b.body.push(
    P(G.box(ww + 0.14, 0.05, 0.22, 0.015), C.white, [wx, WIN.y0, BZ + 0.06]),
    P(G.box(ww + 0.1, 0.05, 0.12, 0.015), C.white, [wx, WIN.y1, BZ]),
    P(G.box(0.05, WIN.y1 - WIN.y0 + 0.05, 0.12, 0.015), C.white, [WIN.x0, wm, BZ]),
    P(G.box(0.05, WIN.y1 - WIN.y0 + 0.05, 0.12, 0.015), C.white, [WIN.x1, wm, BZ]),
    P(G.box(0.03, WIN.y1 - WIN.y0, 0.04, 0.01), C.white, [wx, wm, BZ]),
    P(G.box(ww, 0.03, 0.04, 0.01), C.white, [wx, wm, BZ]),
    P(G.cap(0.075, 0.58, 12), C.pink, [WIN.x0 - 0.06, wm - 0.02, BZ + 0.11], [0, 0, 0.04], [1, 1, 0.45]),
    P(G.cap(0.075, 0.58, 12), C.pink, [WIN.x1 + 0.06, wm - 0.02, BZ + 0.11], [0, 0, -0.04], [1, 1, 0.45]),
    P(G.cyl(0.012, 0.012, ww + 0.34, 8), C.gold, [wx, WIN.y1 + 0.08, BZ + 0.11], [0, 0, PI / 2]),
    P(G.sph(0.022, 10, 8), C.gold, [WIN.x0 - 0.17, WIN.y1 + 0.08, BZ + 0.11]),
    P(G.sph(0.022, 10, 8), C.gold, [WIN.x1 + 0.17, WIN.y1 + 0.08, BZ + 0.11])
  )
  pottedPlant(b, { x: wx + 0.14, y: WIN.y0 + 0.025, z: BZ + 0.1, s: 0.85, kind: 'cactus' })

  // shelf of books + a little succulent
  const sy = 1.38
  b.body.push(
    P(G.box(0.66, 0.035, 0.17, 0.012), '#dca46c', [-0.55, sy, BZ + 0.135]),
    P(G.box(0.025, 0.08, 0.13, 0.008), C.white, [-0.8, sy - 0.055, BZ + 0.115]),
    P(G.box(0.025, 0.08, 0.13, 0.008), C.white, [-0.3, sy - 0.055, BZ + 0.115])
  )
  let bx = -0.84
  for (const [w, h, c] of [[0.05, 0.22, C.violet], [0.045, 0.19, C.coral], [0.055, 0.24, '#9fdcc4'], [0.04, 0.2, C.butter], [0.05, 0.21, '#8fb8de']]) {
    b.body.push(P(G.box(w, h, 0.13, 0.008), c, [bx + w / 2, sy + 0.0175 + h / 2, BZ + 0.13]))
    bx += w + 0.006
  }
  b.body.push(P(G.box(0.045, 0.2, 0.13, 0.008), C.pink, [bx + 0.06, sy + 0.0175 + 0.095, BZ + 0.13], [0, 0, -0.32]))
  pottedPlant(b, { x: -0.32, y: sy + 0.0175, z: BZ + 0.13, s: 0.7, kind: 'succulent', pot: C.white })

  // neon </> sign on a dark board
  const nz = BZ + 0.085
  b.body.push(P(G.box(0.46, 0.28, 0.025, 0.012), '#2d2752', [-0.55, 1.76, BZ + 0.065]))
  stroke(b.glow, [-0.62, 1.81], [-0.69, 1.76], nz, 0.011, '#7ff0c8')
  stroke(b.glow, [-0.69, 1.76], [-0.62, 1.71], nz, 0.011, '#7ff0c8')
  stroke(b.glow, [-0.53, 1.69], [-0.57, 1.83], nz, 0.011, '#ff8fc0')
  stroke(b.glow, [-0.48, 1.81], [-0.41, 1.76], nz, 0.011, '#ffd27a')
  stroke(b.glow, [-0.41, 1.76], [-0.48, 1.71], nz, 0.011, '#ffd27a')

  // fairy lights swagged along the top of the back wall
  const pts = []
  for (let i = 0; i <= 24; i++) {
    const x = -1.0 + (2.0 * i) / 24
    const u = ((x + 1.0) / (2 / 3)) % 1
    pts.push([x, F + H - 0.08 - 0.1 * Math.sin(PI * u)])
  }
  for (let i = 0; i < pts.length - 1; i++) stroke(b.body, pts[i], pts[i + 1], BZ + 0.07, 0.005, C.inkSoft)
  const bulbs = ['#ffd49a', '#ffb3c8', '#bfe6ff', '#d9c8ff']
  pts.forEach(([x, y], i) => {
    if (i % 2) b.glowNight.push(P(G.sph(0.022, 10, 8), bulbs[(i >> 1) % bulbs.length], [x, y - 0.025, BZ + 0.075]))
  })

  // floor plant in the corner under the window, low cabinet on the left
  pottedPlant(b, { x: 0.88, y: F, z: -1.1, s: 2.6, kind: 'bush', pot: '#f4ede3' })
  b.body.push(
    P(G.box(0.34, 0.5, 0.66, 0.035), '#fff4e4', [-0.8, F + 0.25, -0.86]),
    P(G.box(0.02, 0.19, 0.56, 0.008), '#9fdcc4', [-0.62, F + 0.36, -0.86]),
    P(G.box(0.02, 0.19, 0.56, 0.008), '#9fdcc4', [-0.62, F + 0.14, -0.86]),
    P(G.sph(0.02, 10, 8), C.wood, [-0.605, F + 0.36, -0.86]),
    P(G.sph(0.02, 10, 8), C.wood, [-0.605, F + 0.14, -0.86]),
    // photo frame + a little speaker on top
    P(G.box(0.03, 0.18, 0.14, 0.01), C.white, [-0.86, F + 0.59, -0.66], [0, 0, 0.12]),
    P(G.box(0.012, 0.13, 0.1, 0.004), C.peach, [-0.842, F + 0.592, -0.66], [0, 0, 0.12]),
    P(G.box(0.16, 0.2, 0.14, 0.04), C.coral, [-0.84, F + 0.6, -1.02]),
    P(G.puck(0.045, 0.012, 0.004, 18), C.inkSoft, [-0.76, F + 0.6, -1.02], [0, 0, PI / 2])
  )
  books(b, { x: -0.82, y: F + 0.5, z: -0.86, list: [[0.24, 0.05, 0.17, '#8fb8de'], [0.22, 0.04, 0.16, C.peach]] })

  // the desk
  desk(b, 'home')
  chair(b, 'wood')
  laptop(b)
  deskLamp(b, { x: -0.64, z: 0.86 })
  mug(b, MUG)
  pottedPlant(b, { x: 0.6, y: T, z: 0.58, kind: 'snake', pot: C.white })
  books(b, { x: -0.58, y: T, z: 0.54, list: [[0.26, 0.045, 0.19, C.violet], [0.24, 0.04, 0.18, C.butter], [0.21, 0.05, 0.17, '#9fdcc4']] })
  // a face mask by the laptop: 2020
  const mx = -0.34
  const mz = 0.97
  b.body.push(
    P(G.box(0.15, 0.022, 0.09, 0.011), '#a9d9ff', [mx, T + 0.011, mz], [0, -0.25, 0]),
    P(G.tor(0.032, 0.005, PI * 2, 14, 5), C.white, [mx + 0.085 * Math.cos(0.25), T + 0.006, mz + 0.085 * Math.sin(0.25)], [PI / 2, 0, 0]),
    P(G.tor(0.032, 0.005, PI * 2, 14, 5), C.white, [mx - 0.085 * Math.cos(0.25), T + 0.006, mz - 0.085 * Math.sin(0.25)], [PI / 2, 0, 0])
  )
  return bakeAll(b)
}

// Little puffs of steam curling up from his mug (one instanced draw call).
const PUFFS = 4
function Steam({ worldX, at }) {
  const mesh = useRef()
  const geo = useMemo(() => new THREE.SphereGeometry(0.024, 12, 8), [])
  const mat = useMemo(
    () => new THREE.MeshStandardMaterial({ color: '#ffffff', transparent: true, opacity: 0.6, roughness: 1, depthWrite: false }),
    []
  )
  useEffect(
    () => () => {
      geo.dispose()
      mat.dispose()
    },
    [geo, mat]
  )
  const dummy = useMemo(() => new THREE.Object3D(), [])
  useFrame((state) => {
    if (!mesh.current || !near(state, worldX)) return
    const t = state.clock.elapsedTime
    for (let i = 0; i < PUFFS; i++) {
      const u = (t * 0.42 + i / PUFFS) % 1
      dummy.position.set(at[0] + Math.sin(u * 6 + i * 1.7) * 0.022, at[1] + u * 0.3, at[2] + Math.cos(u * 5 + i) * 0.012)
      dummy.scale.setScalar(Math.sin(u * PI) * (0.7 + u * 0.9))
      dummy.updateMatrix()
      mesh.current.setMatrixAt(i, dummy.matrix)
    }
    mesh.current.instanceMatrix.needsUpdate = true
  })
  return <instancedMesh ref={mesh} args={[geo, mat, PUFFS]} frustumCulled={false} />
}

export default function HomeDesk({ station }) {
  const geos = useMerged(build, [])
  return (
    <group>
      <Baked geos={geos} />
      <Steam worldX={station.x} at={[MUG.x, DESK.top + 0.11, MUG.z]} />
    </group>
  )
}
