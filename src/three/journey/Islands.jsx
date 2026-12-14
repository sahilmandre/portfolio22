import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { useMerged } from './mergeParts'
import { ISLANDS, ISLETS, PATH_STONES, rand } from './worldLayout'
import { islandGeometry, stalactite, paverGeometry, steppingStoneGeometry, GRASS_TINTS } from './shapes'

const TAU = Math.PI * 2

// All the land in one draw call: the seven chapter islands (grass cap + plum
// rock underside + hanging stalactites), the little background islets and the
// stepping-stone path. Vertex-coloured, smooth-shaded, receives shadows.
export default function Islands() {
  const geo = useMerged(() => {
    const parts = []
    ISLANDS.forEach((isl, i) => {
      parts.push(...islandGeometry(isl, { tint: GRASS_TINTS[i] }))
      const r = rand(isl.seed + 5)
      const n = 2 + Math.floor(r() * 2)
      for (let s = 0; s < n; s++) {
        const a = (s / n) * TAU + r() * 1.2
        const d = 1.5 + r() * 0.8
        parts.push(
          stalactite(
            isl.x + Math.cos(a) * d,
            -(1.3 + r() * 0.5) * isl.depth,
            isl.z + Math.sin(a) * d,
            (1.3 + r() * 1.2) * isl.depth,
            0.32 + r() * 0.22
          )
        )
      }
    })
    ISLETS.forEach((isl, i) => {
      parts.push(...islandGeometry(isl, { flatR: isl.R * 0.55, N: 30, tint: GRASS_TINTS[i % GRASS_TINTS.length] }))
    })
    for (const s of PATH_STONES) {
      const g = s.kind === 'inset' ? paverGeometry(s.r) : steppingStoneGeometry(s.r)
      g.rotateY(s.rot)
      g.translate(s.x, 0, s.z)
      parts.push(g)
    }
    const merged = mergeGeometries(parts)
    parts.forEach((g) => g.dispose())
    merged.computeBoundingSphere()
    return merged
  }, [])

  return (
    <mesh geometry={geo} receiveShadow>
      <meshStandardMaterial vertexColors roughness={0.88} metalness={0} />
    </mesh>
  )
}
