import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { useMerged } from '../mergeParts'
import { G, P, put, bucket, bakeAll, Baked, MATS, C, near } from './kit'
import { tower } from '../Buildings'
import { DESK, desk, chair, keyboard, topiary } from '../../models'

const PI = Math.PI

// Chapter 7 — Senior Analyst, today: the sleekest, tallest place yet. A slim
// twisting tower banded in purple light rises behind a dark plaza with a
// glowing rim; at the desk, a curved ultrawide, headphones on a stand, and a
// small hovering AI orb (the GenAI work).
function build() {
  const b = bucket()
  const T = DESK.top

  // plaza with a glowing edge
  b.body.push(P(G.slab(2.3, 1.9, 0.03, 0.4, 0.01), '#2d2752', [0, 0.015, 0.25]))
  b.glowNight.push(P(G.slab(2.36, 1.96, 0.016, 0.43, 0.004), C.magenta, [0, 0.008, 0.25]))

  const t = bucket()
  tower(t)
  put(b, t, [-0.45, 0, -1.8])

  // light bollards + two lollipop topiaries in white planters
  for (const [x, z] of [[-1.3, -0.95], [0.55, -1.0]]) {
    b.body.push(P(G.puck(0.055, 0.42, 0.02, 18), '#2d2752', [x, 0.21, z]))
    b.glowNight.push(P(G.puck(0.058, 0.05, 0.015, 18), '#d9a6ff', [x, 0.4, z]))
  }
  topiary(b, { x: 1.25, z: -0.75, planter: '#f8f6fc' })
  topiary(b, { x: 1.62, z: -0.2, s: 0.85, planter: '#f8f6fc' })

  // the desk
  desk(b, 'sleek')
  chair(b, 'exec')
  // curved ultrawide (centred on him; its back faces the camera)
  const R = 0.9
  const y = 1.08
  b.body.push(
    P(G.cyl(R + 0.012, R + 0.012, 0.38, 48, true, -0.56, 1.12), '#e9e6f2', [0, y, 0]),
    P(G.box(0.3, 0.16, 0.04, 0.02), '#e9e6f2', [0, y - 0.03, R + 0.03]),
    P(G.box(0.05, y - T, 0.04, 0.015), '#d4d0e2', [0, (y + T) / 2, R + 0.045]),
    P(G.slab(0.32, 0.18, 0.016, 0.07, 0.006), '#d4d0e2', [0, T + 0.008, R + 0.02])
  )
  b.screen.push(P(G.cyl(R - 0.004, R - 0.004, 0.41, 48, true, -0.585, 1.17), null, [0, y, 0]))
  keyboard(b, { z: 0.5, color: '#f8f6fc', keys: '#dcd6ee' })
  // headphones on a stand
  const hx = -0.6
  const hz = 0.84
  b.body.push(
    P(G.puck(0.065, 0.016, 0.006, 20), C.ink, [hx, T + 0.008, hz]),
    P(G.cyl(0.009, 0.009, 0.27, 8), '#cfc6ee', [hx, T + 0.14, hz]),
    P(G.box(0.1, 0.014, 0.03, 0.006), '#cfc6ee', [hx, T + 0.275, hz]),
    P(G.tor(0.085, 0.014, PI, 22, 8), '#3a3170', [hx, T + 0.198, hz]),
    P(G.puck(0.047, 0.04, 0.014, 20), C.magenta, [hx - 0.085, T + 0.18, hz], [0, 0, PI / 2]),
    P(G.puck(0.047, 0.04, 0.014, 20), C.magenta, [hx + 0.085, T + 0.18, hz], [0, 0, PI / 2])
  )
  // charging puck under the orb
  b.body.push(P(G.puck(0.06, 0.02, 0.008, 22), '#f8f6fc', [0.6, T + 0.01, 0.74]))
  b.glow.push(P(G.tor(0.045, 0.006, PI * 2, 28, 6), C.magenta, [0.6, T + 0.021, 0.74], [PI / 2, 0, 0]))
  return bakeAll(b)
}

function buildOrb() {
  const b = bucket()
  b.glow.push(
    { ...P(G.sph(0.062, 22, 16), '#efe6ff', [0, 0, 0]), k: 1.5 },
    P(G.tor(0.12, 0.008, PI * 2, 44, 6), C.magenta, [0, 0, 0], [PI / 2 + 0.35, 0, 0]),
    P(G.tor(0.1, 0.007, PI * 2, 40, 6), C.screenGlow, [0, 0, 0], [0.5, 0.9, 0])
  )
  return bakeAll(b)
}

function Orb({ worldX }) {
  const g = useRef()
  const geos = useMerged(buildOrb, [])
  useFrame((state) => {
    if (!g.current || !near(state, worldX)) return
    const t = state.clock.elapsedTime
    g.current.position.y = 1.13 + Math.sin(t * 1.8) * 0.03
    g.current.rotation.y = t * 0.9
  })
  return (
    <group ref={g} position={[0.6, 1.13, 0.74]}>
      <mesh geometry={geos.glow} material={MATS.glow} />
    </group>
  )
}

export default function Tower({ station }) {
  const geos = useMerged(build, [])
  return (
    <group>
      <Baked geos={geos} />
      <Orb worldX={station.x} />
    </group>
  )
}
