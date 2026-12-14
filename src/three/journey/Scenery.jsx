import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { mergeParts, useMerged } from './mergeParts'
import { PALETTE } from './palette'
import { pineTier } from './shapes'
import {
  ISLANDS,
  ISLETS,
  LAMPS,
  LEGS,
  FLAT_R,
  rand,
  laneAngles,
  angleDist,
  groundY,
} from './worldLayout'

// Rim decor per chapter island: rounded toy trees, bushes, flower clusters and
// pebbles, all kept to the island's rim ring (r ≈ 2.9–3.5, outside the props'
// r ≤ 2.6 footprint), clear of the two path lanes, and tall things only in the
// back arc so nothing stands between the camera (front-right) and the boy.
// Foliage tints shift with the story: fresh greens -> blossom -> cool lilac.
const THEMES = [
  { kinds: ['round', 'round', 'pine', 'round'], canopy: ['#8fd896', '#a2dc8a', '#7ccf9c'] }, // school
  { kinds: ['pine', 'pine', 'round', 'pine'], canopy: ['#6cc4a0', '#7fcf9a', '#5fb89a'] }, // football
  { kinds: ['blossom', 'round', 'blossom', 'pine'], canopy: ['#f6b8d4', '#f9cade', '#86cf9f'] }, // college
  { kinds: ['round', 'blossom', 'pine', 'round'], canopy: ['#86cf9f', '#f4b6d2', '#74c4a4'] }, // coding (home)
  { kinds: ['round', 'pine', 'round', 'pine'], canopy: ['#c3b0f0', '#7cc8b4', '#b6a4ee'] }, // v2
  { kinds: ['pine', 'round', 'pine', 'round'], canopy: ['#6cc4b0', '#a99cec', '#5fb4aa'] }, // tcs
  { kinds: ['blossom', 'round', 'pine', 'blossom'], canopy: ['#d2b8f4', '#f4b6d2', '#8ecfc0'] }, // accenture
]
const FLOWERS = [PALETTE.flowerPink, PALETTE.flowerSun, PALETTE.flowerWhite, '#c9a8ff']

const sphere = new THREE.SphereGeometry(1, 18, 12)
const smallSphere = new THREE.SphereGeometry(1, 10, 8)
const pebble = new THREE.IcosahedronGeometry(1, 1)
const trunkGeo = new THREE.CylinderGeometry(0.075, 0.11, 1, 10, 1)
const tiers = [pineTier(0.62, 0.9), pineTier(0.5, 0.74), pineTier(0.34, 0.58)]
const blade = pineTier(0.04, 0.2, 8)
// tufts a shade darker than each island's lawn
const GRASS_TUFT = ['#7fcf86', '#78cc88', '#7cc996', '#78c69a', '#70c09a', '#6ab99c', '#64b49e']

function tint(hex, r, amt = 0.08) {
  const c = new THREE.Color(hex)
  const hsl = {}
  c.getHSL(hsl)
  c.setHSL(hsl.h + (r() - 0.5) * 0.02, hsl.s, Math.min(0.92, hsl.l + (r() - 0.5) * amt))
  return c
}

// Pushes the parts of one decor item into the foliage / wood part lists.
function addItem(kind, x, y, z, s, color, r, F, W) {
  if (kind === 'round' || kind === 'blossom') {
    W.push({ geometry: trunkGeo, position: [x, y + 0.42 * s, z], scale: [s, 0.95 * s, s], color: PALETTE.trunk })
    const top = y + 1.25 * s
    F.push({ geometry: sphere, position: [x, top, z], scale: [0.64 * s, 0.58 * s, 0.64 * s], color })
    F.push({
      geometry: sphere,
      position: [x + 0.36 * s, top - 0.16 * s, z + 0.12 * s],
      scale: 0.42 * s,
      color: tint(color, r),
    })
    F.push({
      geometry: sphere,
      position: [x - 0.34 * s, top - 0.1 * s, z - 0.16 * s],
      scale: 0.4 * s,
      color: tint(color, r),
    })
    if (kind === 'blossom') {
      // a few paler petals dotted on the crown
      for (let k = 0; k < 5; k++) {
        const a = r() * Math.PI * 2
        F.push({
          geometry: smallSphere,
          position: [x + Math.cos(a) * 0.5 * s, top + (r() - 0.2) * 0.35 * s, z + Math.sin(a) * 0.5 * s],
          scale: 0.07 * s,
          color: '#fff1f7',
        })
      }
    }
  } else if (kind === 'pine') {
    W.push({ geometry: trunkGeo, position: [x, y + 0.2 * s, z], scale: [s, 0.45 * s, s], color: PALETTE.trunk })
    tiers.forEach((g, k) =>
      F.push({ geometry: g, position: [x, y + (0.3 + k * 0.46) * s, z], scale: s, color: k ? tint(color, r, 0.06) : color })
    )
  } else if (kind === 'bush') {
    F.push({ geometry: sphere, position: [x, y + 0.2 * s, z], scale: [0.42 * s, 0.34 * s, 0.42 * s], color })
    F.push({ geometry: sphere, position: [x + 0.3 * s, y + 0.14 * s, z + 0.08 * s], scale: 0.26 * s, color: tint(color, r) })
    F.push({ geometry: sphere, position: [x - 0.28 * s, y + 0.12 * s, z - 0.05 * s], scale: 0.24 * s, color: tint(color, r) })
  } else if (kind === 'flowers') {
    F.push({ geometry: sphere, position: [x, y + 0.02, z], scale: [0.26, 0.07, 0.26], color: PALETTE.leafDark })
    const n = 5 + Math.floor(r() * 3)
    const fc = FLOWERS[Math.floor(r() * FLOWERS.length)]
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2 + r()
      const d = 0.08 + r() * 0.17
      F.push({
        geometry: smallSphere,
        position: [x + Math.cos(a) * d, y + 0.08 + r() * 0.05, z + Math.sin(a) * d],
        scale: 0.05 + r() * 0.02,
        color: k % 3 === 2 ? PALETTE.flowerWhite : fc,
      })
    }
  } else if (kind === 'tuft') {
    // three soft rounded blades, fanned out
    for (let k = -1; k <= 1; k++) {
      F.push({
        geometry: blade,
        position: [x + k * 0.05 * s, y, z + (r() - 0.5) * 0.04],
        rotation: [(r() - 0.5) * 0.3, r() * 3, k * 0.35],
        scale: [s, s * (k ? 0.8 : 1.1), s],
        color,
      })
    }
  } else if (kind === 'rock') {
    F.push({
      geometry: pebble,
      position: [x, y + 0.05 * s, z],
      rotation: [r(), r() * 3, r()],
      scale: [0.24 * s, 0.16 * s, 0.2 * s],
      color: tint(PALETTE.rock, r, 0.1),
    })
  }
}

function buildDecor() {
  const F = [] // foliage-ish (vertex coloured, casts shadows)
  const W = [] // trunks + lamp posts
  ISLANDS.forEach((isl, i) => {
    const r = rand(isl.seed * 3 + 1)
    const theme = THEMES[i]
    const lanes = laneAngles(i)
    const clear = (th, gap) => lanes.every((l) => angleDist(th, l) > gap)
    const place = (kind, th, d, s, color) => {
      if (!clear(th, kind === 'flowers' || kind === 'rock' ? 0.28 : 0.42)) return
      const x = isl.x + Math.cos(th) * d
      const z = isl.z + Math.sin(th) * d
      addItem(kind, x, groundY(isl, th, d) - 0.02, z, s, color, r, F, W)
    }
    // Back arc (-z): the tall trees, peeking up either side of the props'
    // backdrop (which sits straight behind the boy from the camera, θ ≈ -1.95,
    // so that slot stays free of trees).
    const backs = [-0.6, -1.2, -2.62, -2.98]
    const skip = 1 + Math.floor(r() * 3)
    backs.forEach((th0, k) => {
      if (k === skip) return
      const kind = theme.kinds[k]
      const s = (kind === 'pine' ? 1.05 : 1.0) * (0.95 + r() * 0.35)
      place(kind, th0 + (r() - 0.5) * 0.14, FLAT_R + 0.3 + r() * 0.2, s, tint(theme.canopy[k % theme.canopy.length], r))
    })
    // Bushes between them.
    ;[-0.9, -1.62, -2.3].forEach((th0) =>
      place('bush', th0 + (r() - 0.5) * 0.2, FLAT_R + 0.2, 0.85 + r() * 0.35, tint(theme.canopy[0], r, 0.12))
    )
    // Front-left corner: a soft framing bush.
    place('bush', 2.45 + (r() - 0.5) * 0.2, FLAT_R + 0.25, 1.0 + r() * 0.3, tint(theme.canopy[1], r, 0.1))
    // Front: low things only — flowers and pebbles along the lip.
    ;[0.55, 1.05, 1.55, 2.0].forEach((th0) => place('flowers', th0 + (r() - 0.5) * 0.25, FLAT_R + 0.15 + r() * 0.25, 1, null))
    place('rock', 0.7 + r() * 0.9, FLAT_R + 0.5, 0.7 + r() * 0.3)
    place('rock', -2.2 + r() * 0.5, FLAT_R + 0.4, 1.2 + r() * 0.5)
    // Grass tufts scattered over the outer lawn (never on the lanes).
    for (let k = 0; k < 10; k++) {
      const th = r() * Math.PI * 2
      place('tuft', th, 2.65 + r() * 0.75, 0.8 + r() * 0.5, tint(GRASS_TUFT[i], r, 0.1))
    }
  })
  // a little tree on some background islets
  ISLETS.forEach((isl, i) => {
    if (!isl.tree) return
    const r = rand(isl.seed + 9)
    const kind = i % 3 === 0 ? 'pine' : 'round'
    const s = Math.min(1.1, isl.R * 0.55)
    addItem(kind, isl.x + (r() - 0.5) * 0.3 * isl.R, isl.y - 0.02, isl.z, s, tint(THEMES[i % 7].canopy[i % 3], r), r, F, W)
  })
  // Lamp posts: base + pole + cap (the glowing bulbs are a separate mesh).
  const post = new THREE.CylinderGeometry(0.04, 0.05, 1, 10)
  const base = new THREE.CylinderGeometry(0.1, 0.13, 0.1, 14)
  const cap = new THREE.ConeGeometry(0.16, 0.12, 16)
  const LAMP_COLOR = '#3b2f58'
  for (const l of LAMPS) {
    W.push({ geometry: base, position: [l.x, 0.03, l.z], color: LAMP_COLOR })
    W.push({ geometry: post, position: [l.x, 0.75, l.z], scale: [1, 1.5, 1], color: LAMP_COLOR })
    W.push({ geometry: cap, position: [l.x, 1.72, l.z], color: LAMP_COLOR })
  }
  const out = { foliage: mergeParts(F), wood: mergeParts(W) }
  post.dispose()
  base.dispose()
  cap.dispose()
  return out
}

// Warm pools of lamplight on the path at night — additive decals instead of
// real point lights, so they cost nothing per lit pixel elsewhere.
const poolVert = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`
const poolFrag = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  varying vec2 vUv;
  void main() {
    float d = length(vUv - 0.5) * 2.0;
    float a = 1.0 - smoothstep(0.0, 1.0, d);
    a = a * a * uOpacity;
    gl_FragColor = vec4(uColor * a, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`

export default function Scenery({ envRef }) {
  const bulbMat = useRef()
  const geos = useMerged(() => {
    const decor = buildDecor()
    const bulb = new THREE.SphereGeometry(0.1, 16, 12)
    const plane = new THREE.PlaneGeometry(1, 1)
    plane.rotateX(-Math.PI / 2)
    // pools sit on the flat lawn just inside each bridge end, toward the lamp
    const pools = LEGS.flatMap((leg) => {
      const side = -0.3
      const at = (s) => ({
        geometry: plane,
        position: [leg.A.x + leg.ux * s - leg.uz * side, 0.02, leg.A.z + leg.uz * s + leg.ux * side],
        scale: [2.0, 1, 2.0],
      })
      return [at(FLAT_R - 0.35), at(leg.L - FLAT_R + 0.35)]
    })
    const out = {
      ...decor,
      bulbs: mergeParts(LAMPS.map((l) => ({ geometry: bulb, position: [l.x, 1.58, l.z] }))),
      pools: mergeParts(pools),
    }
    bulb.dispose()
    plane.dispose()
    return out
  }, [])

  const poolMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uColor: { value: new THREE.Color(PALETTE.lampGlow) },
          uOpacity: { value: 0 },
        },
        vertexShader: poolVert,
        fragmentShader: poolFrag,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      }),
    []
  )

  useFrame(() => {
    const night = envRef?.current?.night ?? 0
    // Lamps warm up as the sun sets.
    const glow = THREE.MathUtils.smoothstep(night, 0.15, 0.9)
    if (bulbMat.current) bulbMat.current.emissiveIntensity = 0.25 + glow * 3.2
    poolMat.uniforms.uOpacity.value = glow * 0.55
  })

  return (
    <group>
      <mesh geometry={geos.foliage} castShadow receiveShadow>
        <meshStandardMaterial vertexColors roughness={0.72} metalness={0} />
      </mesh>
      <mesh geometry={geos.wood} castShadow>
        <meshStandardMaterial vertexColors roughness={0.8} metalness={0} />
      </mesh>
      <mesh geometry={geos.bulbs}>
        <meshStandardMaterial
          ref={bulbMat}
          color={PALETTE.lampGlow}
          emissive={PALETTE.lampGlow}
          emissiveIntensity={0.25}
          roughness={0.4}
          toneMapped={false}
        />
      </mesh>
      <mesh geometry={geos.pools} material={poolMat} renderOrder={2} />
    </group>
  )
}
