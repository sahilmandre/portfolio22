import { useMerged } from '../mergeParts'
import { G, P, put, bucket, bakeAll, Baked, C, stroke } from './kit'
import { studio } from '../Buildings'
import { DESK, desk, chair, monitor, keyboard, pottedPlant } from '../../models'

const PI = Math.PI

// Chapter 5 — first job (2021): a small, friendly startup studio. Mint and
// cream, a striped awning and a rooftop rocket; outside, a terrazzo deck with
// his first real desk (one monitor with sticky notes, a takeaway coffee), a
// rolling whiteboard with a growth chart, and a bean bag.
function whiteboard() {
  const w = bucket()
  const ink = C.ink
  for (const x of [-0.42, 0.42])
    w.body.push(
      P(G.cyl(0.018, 0.018, 1.32, 10), '#9aa3bb', [x, 0.7, 0]),
      P(G.box(0.05, 0.04, 0.4, 0.015), '#9aa3bb', [x, 0.06, 0]),
      P(G.sph(0.026, 10, 8), ink, [x, 0.026, 0.17]),
      P(G.sph(0.026, 10, 8), ink, [x, 0.026, -0.17])
    )
  w.body.push(
    P(G.box(0.92, 0.64, 0.035, 0.016), '#d5d9e4', [0, 1.02, 0]),
    P(G.box(0.86, 0.58, 0.01, 0.004), '#fdfdff', [0, 1.02, 0.019]),
    P(G.box(0.6, 0.025, 0.06, 0.01), '#d5d9e4', [0, 0.72, 0.04]),
    P(G.cap(0.01, 0.07, 6), C.coral, [-0.15, 0.743, 0.045], [0, 0, PI / 2]),
    P(G.cap(0.01, 0.07, 6), '#5aa9e6', [-0.02, 0.743, 0.045], [0, 0, PI / 2])
  )
  // sticky notes
  const notes = [C.butter, C.pink, '#9fdcc4', C.butter, '#a9d9ff', C.peach]
  notes.forEach((c, i) => {
    const x = -0.34 + (i % 3) * 0.11
    const y = 1.2 - Math.floor(i / 3) * 0.12
    w.body.push(P(G.box(0.085, 0.085, 0.005, 0.002), c, [x, y, 0.026], [0, 0, ((i * 37) % 7) * 0.03 - 0.09]))
  })
  // a doodled growth chart
  const z = 0.026
  stroke(w.body, [0.02, 0.82], [0.02, 1.25], z, 0.007, C.ink)
  stroke(w.body, [0.02, 0.82], [0.4, 0.82], z, 0.007, C.ink)
  const line = [[0.06, 0.88], [0.14, 0.95], [0.21, 0.92], [0.29, 1.06], [0.37, 1.2]]
  for (let i = 0; i < line.length - 1; i++) stroke(w.body, line[i], line[i + 1], z + 0.002, 0.009, C.coral)
  stroke(w.body, [0.37, 1.2], [0.33, 1.19], z + 0.002, 0.009, C.coral)
  stroke(w.body, [0.37, 1.2], [0.37, 1.16], z + 0.002, 0.009, C.coral)
  return w
}

function build() {
  const b = bucket()
  const T = DESK.top

  // terrazzo deck
  b.body.push(P(G.slab(2.2, 1.9, 0.03, 0.28, 0.01), '#eef2ec', [0, 0.015, 0.25]))
  let seed = 11
  const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646
  const chips = [C.coral, '#9fdcc4', C.butter, C.lilac, '#a9d9ff']
  for (let i = 0; i < 34; i++) {
    const x = (rnd() - 0.5) * 1.95
    const z = 0.25 + (rnd() - 0.5) * 1.65
    b.body.push(P(G.disc(0.018 + rnd() * 0.014, 7), chips[i % chips.length], [x, 0.0305, z], [-PI / 2, 0, rnd() * 3]))
  }

  const house = bucket()
  studio(house)
  put(b, house, [-0.25, 0, -1.75])
  pottedPlant(b, { x: -1.45, y: 0, z: -1.12, s: 2.3, kind: 'bush', pot: C.white })
  pottedPlant(b, { x: 0.92, y: 0, z: -1.12, s: 1.9, kind: 'snake', pot: '#9fdcc4' })

  put(b, whiteboard(), [-1.35, 0, 0.88], [0, 0.55, 0])

  // bean bag
  b.body.push(
    P(G.sph(0.36, 26, 18), C.coral, [1.35, 0.2, 0.78], [0, 0, 0], [1, 0.6, 1]),
    P(G.sph(0.24, 22, 14), '#f49c8f', [1.3, 0.33, 0.72], [0.2, 0, -0.15], [1, 0.55, 1])
  )

  // the desk
  desk(b, 'studio')
  chair(b, 'shell')
  monitor(b, { y: 1.08, z: 0.86, w: 0.66, h: 0.4, notes: true })
  keyboard(b, { z: 0.5 })
  // takeaway coffee + succulent
  b.body.push(
    P(G.cyl(0.04, 0.032, 0.13, 18), C.white, [-0.52, T + 0.065, 0.62]),
    P(G.cyl(0.043, 0.038, 0.05, 18), '#c99a6a', [-0.52, T + 0.065, 0.62]),
    P(G.puck(0.044, 0.02, 0.008, 18), '#9fdcc4', [-0.52, T + 0.135, 0.62])
  )
  pottedPlant(b, { x: 0.55, y: T, z: 0.86, s: 0.9, kind: 'succulent', pot: C.white })
  return bakeAll(b)
}

export default function Studio() {
  const geos = useMerged(build, [])
  return <Baked geos={geos} />
}
