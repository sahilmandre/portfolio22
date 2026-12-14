import { useMerged } from '../mergeParts'
import { G, P, put, bucket, bakeAll, Baked, C } from './kit'
import { corporate } from '../Buildings'
import { DESK, desk, chair, monitor, keyboard, mug, pottedPlant, bush } from '../../models'

// Chapter 6 — System Engineer, 2021–2025: the big corporate campus. A wide
// block with ribbon windows and a glass stair tower; in front, a carpeted
// cubicle (fabric partition with pinned notes) with dual monitors, a desk
// phone and a paper tray, plus the office water cooler.
function build() {
  const b = bucket()
  const T = DESK.top
  const fabric = '#8da2c9'
  const trim = '#dfe5f1'

  b.body.push(P(G.slab(2.2, 1.9, 0.024, 0.16, 0.008), '#c9d3e8', [0, 0.012, 0.2]))

  const block = bucket()
  corporate(block)
  put(b, block, [-0.2, 0, -1.75])
  bush(b, { x: -1.3, z: -0.8, r: 0.2 })
  b.body.push(P(G.box(0.42, 0.22, 0.42, 0.05), '#cdd6e8', [-1.3, 0.11, -0.8]))

  // cubicle: back partition + a short return on the left
  b.body.push(
    P(G.box(1.72, 1.0, 0.06, 0.03), fabric, [-0.05, 0.52, -0.64]),
    P(G.box(1.76, 0.045, 0.085, 0.02), trim, [-0.05, 1.03, -0.64]),
    P(G.box(0.06, 1.0, 0.5, 0.03), fabric, [-0.91, 0.52, -0.39]),
    P(G.box(0.085, 0.045, 0.54, 0.02), trim, [-0.91, 1.03, -0.39]),
    P(G.box(0.08, 0.03, 0.2, 0.012), trim, [-0.91, 0.015, -0.2]),
    P(G.box(0.2, 0.03, 0.08, 0.012), trim, [0.7, 0.015, -0.64]),
    P(G.box(0.2, 0.03, 0.08, 0.012), trim, [-0.75, 0.015, -0.64]),
    // pinned notes, a little calendar and a photo
    P(G.box(0.1, 0.13, 0.005, 0.002), C.white, [-0.72, 0.84, -0.607], [0, 0, 0.06]),
    P(G.box(0.09, 0.09, 0.005, 0.002), C.butter, [-0.58, 0.8, -0.607], [0, 0, -0.08]),
    P(G.box(0.16, 0.16, 0.005, 0.002), C.white, [0.62, 0.82, -0.607]),
    P(G.box(0.16, 0.035, 0.006, 0.002), C.coral, [0.62, 0.885, -0.604]),
    P(G.box(0.08, 0.1, 0.005, 0.002), C.peach, [0.4, 0.78, -0.607], [0, 0, 0.1]),
    P(G.sph(0.012, 8, 6), C.coral, [-0.72, 0.9, -0.603]),
    P(G.sph(0.012, 8, 6), '#5aa9e6', [-0.58, 0.84, -0.603])
  )

  // water cooler by the cubicle
  b.body.push(
    P(G.box(0.26, 0.56, 0.26, 0.05), '#f4f6fb', [1.05, 0.28, -0.8]),
    P(G.box(0.12, 0.06, 0.02, 0.01), '#9aa3bb', [1.05, 0.42, -0.665]),
    P(G.puck(0.11, 0.28, 0.05, 24), '#a9d4f5', [1.05, 0.7, -0.8]),
    P(G.puck(0.05, 0.04, 0.012, 16), '#5aa9e6', [1.05, 0.86, -0.8])
  )

  desk(b, 'corp')
  chair(b, 'office')
  monitor(b, { x: -0.29, y: 1.07, z: 0.86, w: 0.54, h: 0.34, ry: -0.2, shell: '#3a3f55', stand: '#5c6385' })
  monitor(b, { x: 0.29, y: 1.07, z: 0.86, w: 0.54, h: 0.34, ry: 0.2, shell: '#3a3f55', stand: '#5c6385' })
  keyboard(b, { z: 0.52, color: '#3c4258', keys: '#5c6385' })
  // desk phone
  b.body.push(
    P(G.box(0.17, 0.045, 0.15, 0.02), '#3c4258', [-0.6, T + 0.03, 0.6], [-0.2, 0.25, 0]),
    P(G.cap(0.026, 0.12, 10), '#3c4258', [-0.6, T + 0.075, 0.57], [0, 0.25, Math.PI / 2]),
    P(G.box(0.08, 0.006, 0.06, 0.003), '#9aa3bb', [-0.58, T + 0.056, 0.64], [-0.2, 0.25, 0])
  )
  mug(b, { x: 0.58, z: 0.62, color: '#5d79b5', drink: '#4a3428' })
  // paper tray
  b.body.push(
    P(G.box(0.26, 0.035, 0.2, 0.012), '#9aa3bb', [0.58, T + 0.018, 0.9], [0, -0.15, 0]),
    P(G.box(0.22, 0.03, 0.17, 0.006), C.white, [0.58, T + 0.045, 0.9], [0, -0.12, 0])
  )
  pottedPlant(b, { x: -0.6, y: T, z: 0.9, s: 0.75, kind: 'bush', pot: C.white })
  return bakeAll(b)
}

export default function Corporate() {
  const geos = useMerged(build, [])
  return <Baked geos={geos} />
}
