import { useMerged } from '../mergeParts'
import { G, P, put, bucket, bakeAll, Baked, C } from './kit'
import { schoolhouse } from '../Buildings'
import { tree, bench, picketFence, flowers, bush } from '../../models'
import Cloth from './Cloth'

const PI = Math.PI

// Chapter 1 — Jabalpur, the school years. A cream schoolhouse with a bell
// tower and clock, a flag, a blossom tree, a bench and a little picket fence.
// He stands on the stepping-stone path in front of the door (the fallen school
// bag is placed by the Stage). No path leads in from the left, so the left
// side holds the flag, bench and fence; the right keeps the lane to the pitch.
function build() {
  const b = bucket()
  const house = bucket()
  schoolhouse(house)
  put(b, house, [0, 0, -1.6])

  // stepping stones from the door to where he stands
  for (const [x, z, r] of [[0.02, -0.66, 0.13], [-0.1, -0.33, 0.12], [0.04, -0.02, 0.15]])
    b.body.push(P(G.puck(r, 0.03, 0.012, 22), C.path, [x, 0.015, z]))

  // flag pole (the cloth is animated separately)
  b.body.push(
    P(G.puck(0.13, 0.08, 0.03), C.stone, [-1.65, 0.04, -1.0]),
    P(G.cyl(0.022, 0.028, 2.0, 12), C.metal, [-1.65, 1.0, -1.0]),
    P(G.sph(0.04, 12, 8), C.gold, [-1.65, 2.03, -1.0])
  )

  tree(b, { x: 1.58, z: -1.38, s: 1.0, bloom: true })
  bush(b, { x: -1.1, z: -0.95, r: 0.17 })
  bench(b, { x: -1.35, z: 0.55, ry: 0.5 })

  // little picket fence round the front-left corner
  picketFence(b, { x0: -2.05, x1: -1.3, z: 1.05 })
  const side = bucket()
  picketFence(side, { x0: -0.45, x1: 0.45, z: 0 })
  put(b, side, [-2.08, 0, 0.55], [0, PI / 2, 0])

  flowers(b, { x: 1.25, z: 0.95, n: 7, spread: 0.22 })
  flowers(b, { x: 1.75, z: 0.45, n: 5, spread: 0.16 })
  flowers(b, { x: -0.7, z: -1.0, n: 4, spread: 0.12 })
  return bakeAll(b)
}

export default function School({ station }) {
  const geos = useMerged(build, [])
  return (
    <group>
      <Baked geos={geos} />
      <Cloth
        w={0.52}
        h={0.32}
        positions={[[-1.625, 1.95, -1.0]]}
        worldX={station.x}
        hoist={C.cream}
        fly={C.violet}
        split={0.24}
      />
    </group>
  )
}
