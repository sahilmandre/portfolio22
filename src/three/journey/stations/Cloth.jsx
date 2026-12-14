import { useEffect, useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { near } from './kit'

// A little waving flag (hoist edge at the local origin, hanging down and out
// along +x). One small geometry is shared by every copy in `positions` and
// animated in place: the ripple and its normals are written analytically, so
// the frame loop allocates nothing. Skips work while the camera is elsewhere.
export default function Cloth({ w, h, positions, worldX, hoist, fly, split = 0.22, amp = 0.05, speed = 4.5 }) {
  const { geo, base } = useMemo(() => {
    const g = new THREE.PlaneGeometry(w, h, 14, 3)
    g.translate(w / 2, -h / 2, 0)
    g.deleteAttribute('uv')
    const pos = g.attributes.position
    const col = new Float32Array(pos.count * 3)
    const a = new THREE.Color(hoist)
    const b = new THREE.Color(fly)
    for (let i = 0; i < pos.count; i++) {
      const c = pos.getX(i) <= split * w + 1e-4 ? a : b
      col[i * 3] = c.r
      col[i * 3 + 1] = c.g
      col[i * 3 + 2] = c.b
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3))
    return { geo: g, base: Float32Array.from(pos.array) }
  }, [w, h, hoist, fly, split])
  useEffect(() => () => geo.dispose(), [geo])

  const mat = useMemo(
    () => new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.78 }),
    []
  )
  useEffect(() => () => mat.dispose(), [mat])

  useFrame((state) => {
    if (!near(state, worldX, 14)) return
    const t = state.clock.elapsedTime * speed
    const p = geo.attributes.position.array
    const n = geo.attributes.normal.array
    for (let i = 0; i < p.length; i += 3) {
      const x = base[i]
      const u = x / w
      const s1 = Math.sin(x * 9 - t)
      const s2 = Math.sin(x * 4 - t * 0.6)
      p[i + 2] = amp * u * (s1 + 0.5 * s2)
      p[i + 1] = base[i + 1] - u * u * 0.025 * (1.2 + Math.sin(t * 0.4))
      const dz = (amp / w) * (s1 + 0.5 * s2) + amp * u * (9 * Math.cos(x * 9 - t) + 2 * Math.cos(x * 4 - t * 0.6))
      const l = Math.sqrt(1 + dz * dz)
      n[i] = -dz / l
      n[i + 1] = 0
      n[i + 2] = 1 / l
    }
    geo.attributes.position.needsUpdate = true
    geo.attributes.normal.needsUpdate = true
  })

  return positions.map((p, i) => <mesh key={i} geometry={geo} material={mat} position={p} castShadow />)
}
