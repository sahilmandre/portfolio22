import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { mergeParts } from './mergeParts'
import { rand } from './worldLayout'

// Puffy toy clouds: one rounded cumulus shape (a few merged spheres with a
// flattened belly), instanced ~30 times in three layers — a sea of cloud far
// below the islands, wisps drifting between them, and big soft banks far
// behind. One draw call; they drift slowly and wrap around.
const WRAP = 56 // clouds wrap within x ∈ [-WRAP, WRAP]

function puffGeometry() {
  const s = new THREE.SphereGeometry(1, 18, 12)
  const P = [
    [0, 0, 0, 1],
    [0.95, -0.12, 0.1, 0.72],
    [-0.95, -0.16, -0.05, 0.7],
    [0.38, 0.32, -0.22, 0.74],
    [-0.42, 0.28, 0.26, 0.62],
    [1.65, -0.3, 0, 0.46],
    [-1.62, -0.32, 0.06, 0.44],
  ]
  const g = mergeParts(P.map(([x, y, z, r]) => ({ geometry: s, position: [x, y, z], scale: [r, r * 0.82, r] })))
  s.dispose()
  // flatten the belly a little so it sits like a cloud, not a bunch of balls
  const pos = g.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i)
    if (y < -0.3) pos.setY(i, -0.3 + (y + 0.3) * 0.35)
  }
  g.computeVertexNormals()
  return g
}

function makeClouds() {
  const r = rand(2024)
  const out = []
  // sea of cloud far below
  for (let i = 0; i < 14; i++)
    out.push({
      x: -WRAP + (i / 14) * WRAP * 2 + r() * 4,
      y: -9 - r() * 3,
      z: -10 + r() * 16,
      s: 2.6 + r() * 2.2,
      sy: 0.8 + r() * 0.3,
      v: 0.12 + r() * 0.1,
      rot: r() * 6,
    })
  // wisps between and just under the islands
  for (let i = 0; i < 9; i++)
    out.push({
      x: -WRAP + (i / 9) * WRAP * 2 + r() * 5,
      y: -2.6 - r() * 2.2,
      z: -4.5 + r() * 6.5,
      s: 0.8 + r() * 0.7,
      sy: 0.75 + r() * 0.25,
      v: 0.18 + r() * 0.12,
      rot: r() * 6,
    })
  // soft banks far behind, sitting on the horizon band
  for (let i = 0; i < 8; i++)
    out.push({
      x: -WRAP + (i / 8) * WRAP * 2 + r() * 6,
      y: -7 + r() * 2.5,
      z: -30 - r() * 12,
      s: 3.4 + r() * 2.4,
      sy: 0.55 + r() * 0.2,
      v: 0.08 + r() * 0.06,
      rot: r() * 6,
    })
  return out
}

export function Clouds({ envRef }) {
  const mesh = useRef()
  const geo = useMemo(puffGeometry, [])
  const clouds = useMemo(makeClouds, [])
  const tmp = useMemo(() => new THREE.Object3D(), [])
  const mat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#ffffff',
        roughness: 1,
        metalness: 0,
        emissive: new THREE.Color('#ffffff'),
        emissiveIntensity: 0.32,
      }),
    []
  )
  useLayoutEffect(() => () => geo.dispose(), [geo])

  const write = (t) => {
    const m = mesh.current
    if (!m) return
    clouds.forEach((c, i) => {
      let x = c.x + c.v * t
      x = ((((x + WRAP) % (2 * WRAP)) + 2 * WRAP) % (2 * WRAP)) - WRAP
      tmp.position.set(x, c.y, c.z)
      tmp.rotation.set(0, c.rot, 0)
      tmp.scale.set(c.s, c.s * c.sy, c.s * 0.8)
      tmp.updateMatrix()
      m.setMatrixAt(i, tmp.matrix)
    })
    m.instanceMatrix.needsUpdate = true
  }
  useLayoutEffect(() => write(0))

  useFrame((state) => {
    write(state.clock.elapsedTime)
    const tint = envRef?.current?.cloud
    if (tint) {
      mat.color.copy(tint)
      mat.emissive.copy(tint)
    }
    // moonlit clouds glow softly instead of turning into dark silhouettes
    mat.emissiveIntensity = 0.3 + (envRef?.current?.night ?? 0) * 0.25
  })

  return <instancedMesh ref={mesh} args={[geo, mat, clouds.length]} frustumCulled={false} />
}

// Drifting motes: pollen in the daylight, fireflies at night. World-space
// points around the path, animated entirely in the vertex shader.
const moteVert = /* glsl */ `
  attribute float aPhase;
  attribute float aSize;
  uniform float uTime;
  uniform float uSize;
  uniform float uPixelRatio;
  varying float vTw;
  void main() {
    vec3 p = position;
    float t = uTime;
    p.x += sin(t * 0.23 + aPhase * 6.28) * 0.6;
    p.y += sin(t * 0.41 + aPhase * 12.0) * 0.35;
    p.z += cos(t * 0.19 + aPhase * 9.0) * 0.5;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = uSize * aSize * uPixelRatio * (12.0 / max(1.0, -mv.z));
    vTw = 0.55 + 0.45 * sin(t * (1.3 + aPhase * 1.7) + aPhase * 30.0);
  }
`
const moteFrag = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  varying float vTw;
  void main() {
    float r = length(gl_PointCoord - 0.5) * 2.0;
    float a = 1.0 - smoothstep(0.0, 1.0, r);
    a *= a;
    gl_FragColor = vec4(uColor, a * uOpacity * vTw);
  }
`

export function Motes({ count = 180, envRef }) {
  const { geo, mat } = useMemo(() => {
    const r = rand(99)
    const pos = new Float32Array(count * 3)
    const ph = new Float32Array(count)
    const sz = new Float32Array(count)
    for (let i = 0; i < count; i++) {
      pos.set([-38 + r() * 76, -1.5 + r() * 5.5, -6 + r() * 10], i * 3)
      ph[i] = r()
      sz[i] = 0.6 + r() * 0.8
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('aPhase', new THREE.BufferAttribute(ph, 1))
    g.setAttribute('aSize', new THREE.BufferAttribute(sz, 1))
    const m = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uSize: { value: 5 },
        uPixelRatio: { value: 1 },
        uColor: { value: new THREE.Color() },
        uOpacity: { value: 0.5 },
      },
      vertexShader: moteVert,
      fragmentShader: moteFrag,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
    return { geo: g, mat: m }
  }, [count])

  const c = useMemo(
    () => ({ day: new THREE.Color('#fff3d6'), night: new THREE.Color('#ffd98a').multiplyScalar(2.6) }),
    []
  )
  useFrame((state) => {
    const night = envRef?.current?.night ?? 0
    const u = mat.uniforms
    u.uTime.value = state.clock.elapsedTime
    u.uPixelRatio.value = state.gl.getPixelRatio()
    u.uColor.value.lerpColors(c.day, c.night, night)
    u.uOpacity.value = 0.35 + night * 0.55
    u.uSize.value = 4 + night * 2
  })

  return <points geometry={geo} material={mat} frustumCulled={false} />
}
