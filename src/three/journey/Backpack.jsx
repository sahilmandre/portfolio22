import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { part, rod, weld } from './avatarConfig'

// Vinyl-toy school bag, one merged vertex-coloured mesh (one draw call). Used
// on the boy's back and as the fallen bag he picks up in the intro.
// Origin at the bag's centre; the padded back panel (+ straps) faces +z (the
// wearer), the pocket faces -z. Footprint ~0.35 x 0.46 x 0.25.

const BODY = '#7b5fd6'
const FLAP = '#9c84ee'
const STRAP = '#5b46b0'
const ACCENT = '#ff9a7a'

let GEO = null
let MAT = null

function build() {
  const box = (w, h, d, r) => new RoundedBoxGeometry(w, h, d, 4, r)
  const handle = new THREE.TorusGeometry(0.05, 0.013, 8, 24, Math.PI)
  return weld([
    part(box(0.34, 0.44, 0.2, 0.075), {}, BODY),
    // Flap over the top front, with two buckle tabs.
    part(box(0.345, 0.2, 0.05, 0.024), { p: [0, 0.125, -0.092] }, FLAP),
    part(box(0.036, 0.06, 0.016, 0.007), { p: [-0.085, 0.035, -0.122] }, ACCENT),
    part(box(0.036, 0.06, 0.016, 0.007), { p: [0.085, 0.035, -0.122] }, ACCENT),
    // Front pocket + zip pull.
    part(box(0.25, 0.15, 0.07, 0.03), { p: [0, -0.1, -0.11] }, FLAP),
    rod([0.075, -0.045, -0.148], [0.075, -0.085, -0.152], 0.008, ACCENT),
    // Carry handle + padded shoulder straps on the back.
    part(handle, { p: [0, 0.215, 0.03] }, STRAP),
    rod([-0.09, 0.17, 0.108], [-0.1, -0.17, 0.112], 0.017, STRAP),
    rod([0.09, 0.17, 0.108], [0.1, -0.17, 0.112], 0.017, STRAP),
  ])
}

export default function Backpack(props) {
  if (!GEO) {
    GEO = build()
    MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 })
  }
  return (
    <group {...props}>
      <mesh geometry={GEO} material={MAT} castShadow />
    </group>
  )
}
