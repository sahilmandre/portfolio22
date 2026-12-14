import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { STATIONS } from './journeyPath'
import { PALETTE } from './palette'
import { MATS } from './stations/kit'
import School from './stations/School'
import Pitch from './stations/Pitch'
import Campus from './stations/Campus'
import HomeDesk from './stations/HomeDesk'
import Studio from './stations/Studio'
import Corporate from './stations/Corporate'
import Tower from './stations/Tower'

// One toy diorama per chapter, each sitting on its floating island at
// [s.x, 0, s.z]. In station-local space the island top is y=0, the boy stands
// at the origin facing +z (towards the camera), backdrops sit behind him (−z)
// and the front stays low. Props stay within r≈2.6 and keep the two path lanes
// (towards the neighbouring islands) clear.
const SCENES = {
  school: School,
  football: Pitch,
  college: Campus,
  coding: HomeDesk,
  v2: Studio,
  tcs: Corporate,
  accenture: Tower,
}
const SEATED = new Set(['coding', 'v2', 'tcs', 'accenture'])

// Windows, lamps and neon brighten as the story moves into the evening. The
// materials are shared by every station, so this is one tiny update per frame.
function NightDriver({ envRef }) {
  useFrame(() => {
    const n = envRef?.current?.night ?? 0
    MATS.glass.emissiveIntensity = 0.03 + n * n * 2.8
    MATS.glassCool.emissiveIntensity = 0.12 + n * 1.7
    MATS.glowNight.color.setScalar(0.9 + n * 2.4)
  })
  return null
}

// The screen's violet spill on his face while he works. A single point light,
// always mounted (so the light count never changes and nothing recompiles),
// hops to the seated station nearest the boy and fades out between them.
function ScreenSpill({ envRef }) {
  const light = useRef()
  const desks = useMemo(() => STATIONS.filter((s) => SEATED.has(s.id)), [])
  useFrame((state) => {
    const l = light.current
    if (!l) return
    const focus = envRef?.current?.focus
    const fx = focus ? focus.x : state.camera.position.x - 3
    let best = desks[0]
    let bd = Infinity
    for (let i = 0; i < desks.length; i++) {
      const d = Math.abs(fx - desks[i].x)
      if (d < bd) {
        bd = d
        best = desks[i]
      }
    }
    l.position.set(best.x, 1.12, (best.z ?? 0) + 0.62)
    const t = state.clock.elapsedTime
    const flicker = 1 + Math.sin(t * 7.3) * 0.05 + Math.sin(t * 13.1) * 0.035
    l.intensity = 1.6 * flicker * (1 - THREE.MathUtils.smoothstep(bd, 0.8, 3.5))
  })
  return <pointLight ref={light} color={PALETTE.screenGlow} intensity={0} distance={2.4} decay={2} />
}

export default function Stations({ envRef }) {
  return (
    <group>
      {STATIONS.map((s) => {
        const Scene = SCENES[s.id]
        return Scene ? (
          <group key={s.id} position={[s.x, 0, s.z ?? 0]}>
            <Scene station={s} envRef={envRef} />
          </group>
        ) : null
      })}
      <NightDriver envRef={envRef} />
      <ScreenSpill envRef={envRef} />
    </group>
  )
}
