import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { useMerged } from '../mergeParts'
import { put, bucket, bakeAll, Baked, MATS, C, near } from './kit'
import { campus } from '../Buildings'
import { topiary, flowers, diploma } from '../../models'

// Chapter 3 — B.Tech at RGPV Bhopal. A columned hall with a patina dome and a
// clock, clipped topiaries either side of the steps (the bridge lamps are the
// world's), and the graduation moment: a rolled diploma bobbing beside him
// (he wears the mortarboard) while confetti drifts down around him.
function build() {
  const b = bucket()
  const hall = bucket()
  campus(hall)
  put(b, hall, [-0.1, 0, -1.55])
  topiary(b, { x: -1.5, z: -1.05, planter: C.stone, round: false })
  topiary(b, { x: 1.35, z: -1.05, planter: C.stone, round: false })
  flowers(b, { x: -1.3, z: 0.95, n: 7, spread: 0.24 })
  flowers(b, { x: 1.25, z: 1.0, n: 6, spread: 0.2 })
  return bakeAll(b)
}

function buildDiploma() {
  const b = bucket()
  diploma(b)
  return bakeAll(b)
}

// The rolled diploma bobbing beside him (he wears the mortarboard himself).
const DIPLOMA_AT = [0.58, 1.28, 0.5]

function Diploma({ worldX }) {
  const g = useRef()
  const geos = useMerged(buildDiploma, [])
  useFrame((state) => {
    if (!g.current || !near(state, worldX)) return
    const t = state.clock.elapsedTime
    g.current.position.y = DIPLOMA_AT[1] + Math.sin(t * 1.5) * 0.06
    g.current.rotation.set(0.1, -0.35 + Math.sin(t * 0.9) * 0.12, 0.18 + Math.sin(t * 1.2) * 0.1)
  })
  return (
    <group ref={g} position={DIPLOMA_AT}>
      <mesh geometry={geos.body} material={MATS.toy} castShadow />
    </group>
  )
}

// Paper confetti drifting down over him (one instanced draw call).
const N = 44
const CONFETTI = ['#f7a8c4', '#ffe08f', '#9fdcc4', '#cfc1f3', '#ffc6a5', '#a9d9ff', '#b266d2']
function Confetti({ worldX }) {
  const mesh = useRef()
  const flakes = useMemo(() => {
    let seed = 7
    const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646
    return Array.from({ length: N }, () => {
      const a = rnd() * Math.PI * 2
      const r = 0.25 + Math.sqrt(rnd()) * 1.25
      return { x: Math.cos(a) * r + 0.1, z: Math.sin(a) * r * 0.8 + 0.15, v: 0.32 + rnd() * 0.3, ph: rnd() * 3, s: rnd() * 6, rx: 1 + rnd() * 3, ry: 1 + rnd() * 2 }
    })
  }, [])
  const geo = useMemo(() => new THREE.PlaneGeometry(0.07, 0.044), [])
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.7 }), [])
  useEffect(
    () => () => {
      geo.dispose()
      mat.dispose()
    },
    [geo, mat]
  )
  const dummy = useMemo(() => new THREE.Object3D(), [])
  const TOP = 3.0
  const place = (t) => {
    for (let i = 0; i < N; i++) {
      const f = flakes[i]
      const y = TOP - ((t * f.v + f.ph) % TOP)
      dummy.position.set(f.x + Math.sin(t * 1.3 + f.s) * 0.1, y, f.z + Math.cos(t * 1.1 + f.s) * 0.06)
      dummy.rotation.set(t * f.rx + f.s, t * f.ry, f.s)
      dummy.updateMatrix()
      mesh.current.setMatrixAt(i, dummy.matrix)
    }
    mesh.current.instanceMatrix.needsUpdate = true
  }
  useEffect(() => {
    const c = new THREE.Color()
    for (let i = 0; i < N; i++) mesh.current.setColorAt(i, c.set(CONFETTI[i % CONFETTI.length]))
    mesh.current.instanceColor.needsUpdate = true
    place(0)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  useFrame((state) => {
    if (mesh.current && near(state, worldX)) place(state.clock.elapsedTime)
  })
  return <instancedMesh ref={mesh} args={[geo, mat, N]} frustumCulled={false} />
}

export default function Campus({ station }) {
  const geos = useMerged(build, [])
  return (
    <group>
      <Baked geos={geos} />
      <Diploma worldX={station.x} />
      <Confetti worldX={station.x} />
    </group>
  )
}
