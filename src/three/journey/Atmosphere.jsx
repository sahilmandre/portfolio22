import { memo, useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Environment, Lightformer } from '@react-three/drei'
import * as THREE from 'three'
import { SKY } from './palette'
import { SkyDome, Stars, makeSkyUniforms } from './Sky'

// Time-of-day engine. As the story progresses 0 -> 1 the world travels from a
// bright childhood MORNING, through a clear day and golden hour, into a pink
// dusk and finally a deep-purple present-day NIGHT. Colours come from SKY in
// palette.js; the numbers below shape the light.
//   keyI/hemiI/rimI/envI: light intensities. night: 0..1 signal for lamps etc.
//   keyAz/keyEl: world direction the warm key light comes FROM (az from +z
//     toward +x). It stays in front of the islands so faces are lit; shadows
//     fall back and swing from back-left (morning) to back-right (dusk).
//   sunAz/sunEl: where the visible sun/moon sits on the sky, relative to the
//     camera's heading and the horizon band (so it always lands in frame).
//   halo: halo strength; size: angular radius; crescent: moon phase.
const LIGHT = [
  { p: 0.0, keyI: 2.7, hemiI: 0.9, rimI: 1.0, envI: 0.5, night: 0, keyAz: 0.8, keyEl: 0.62, sunAz: 0.17, sunEl: 0.06, halo: 0.85, size: 0.045, crescent: 0 },
  { p: 0.24, keyI: 3.0, hemiI: 1.0, rimI: 0.9, envI: 0.55, night: 0, keyAz: 0.55, keyEl: 0.9, sunAz: 0.2, sunEl: 0.15, halo: 0.7, size: 0.042, crescent: 0 },
  { p: 0.5, keyI: 2.8, hemiI: 0.85, rimI: 1.2, envI: 0.5, night: 0.04, keyAz: 0.15, keyEl: 0.55, sunAz: 0.05, sunEl: 0.05, halo: 1.1, size: 0.05, crescent: 0 },
  { p: 0.72, keyI: 2.3, hemiI: 0.72, rimI: 1.6, envI: 0.42, night: 0.42, keyAz: -0.3, keyEl: 0.4, sunAz: -0.2, sunEl: -0.01, halo: 1.25, size: 0.055, crescent: 0 },
  { p: 1.0, keyI: 1.35, hemiI: 0.62, rimI: 2.2, envI: 0.26, night: 1, keyAz: -0.45, keyEl: 0.85, sunAz: -0.3, sunEl: 0.15, halo: 0.6, size: 0.036, crescent: 0.78 },
]

const COLOR_KEYS = ['top', 'mid', 'horizon', 'haze', 'deep', 'glow', 'disc', 'key', 'rim', 'hemiSky', 'hemiGround', 'cloud']
const NUM_KEYS = ['keyI', 'hemiI', 'rimI', 'envI', 'night', 'keyAz', 'keyEl', 'sunAz', 'sunEl', 'halo', 'size', 'crescent']

const clamp01 = (v) => Math.min(1, Math.max(0, v))
const ease = (t) => t * t * (3 - 2 * t)

// Shadow frustum (light-space half extents) — tight around the active island,
// following the boy. Snapped to whole shadow-map texels so shadows don't crawl.
const SHADOW_EXTENT = 9
const UP = new THREE.Vector3(0, 1, 0)

// Local, network-free studio lighting for soft reflections on the vinyl/toy
// materials: a warm softbox overhead, a pink kicker, a lilac rim card and a
// faint mint bounce from below. Rendered once into a cube map (frames=1).
const Env = memo(function Env({ resolution }) {
  return (
    <Environment resolution={resolution} frames={1}>
      <color attach="background" args={['#2c2448']} />
      <Lightformer form="rect" intensity={2.2} color="#fff1de" position={[0, 7, 2]} scale={[14, 10, 1]} />
      <Lightformer form="rect" intensity={1.4} color="#ffcfe2" position={[7, 2.5, 5]} scale={[5, 7, 1]} />
      <Lightformer form="circle" intensity={1.8} color="#b9a2ff" position={[-7, 3, -5]} scale={5} />
      <Lightformer form="rect" intensity={0.7} color="#bfeee0" position={[0, -6, 0]} scale={[16, 16, 1]} />
      <Lightformer form="ring" intensity={1.2} color="#ffe2b8" position={[4, 5, -7]} scale={3} />
    </Environment>
  )
})

export default function Atmosphere({ smoothRef, envRef, shadowSize = 2048, envResolution = 256, starCount = 420 }) {
  const { scene, camera } = useThree()
  const key = useRef()
  const keyTarget = useRef()
  const rim = useRef()
  const rimTarget = useRef()
  const hemi = useRef()
  const dome = useRef()

  const uniforms = useMemo(makeSkyUniforms, [])
  const stops = useMemo(
    () =>
      SKY.map((s, i) => {
        const L = LIGHT[i]
        const o = { p: s.p }
        for (const k of COLOR_KEYS) o[k] = new THREE.Color(s[k])
        for (const k of NUM_KEYS) o[k] = L[k]
        return o
      }),
    []
  )
  // scratch values, interpolated each frame (no allocations in the loop)
  const cur = useMemo(() => {
    const o = {}
    for (const k of COLOR_KEYS) o[k] = new THREE.Color()
    for (const k of NUM_KEYS) o[k] = 0
    return o
  }, [])
  const scr = useMemo(
    () => ({
      fog: new THREE.Color(),
      dir: new THREE.Vector3(),
      keyOff: new THREE.Vector3(),
      ax: new THREE.Vector3(),
      ay: new THREE.Vector3(),
      center: new THREE.Vector3(),
      rimCol: new THREE.Color(),
    }),
    []
  )

  useEffect(() => {
    if (key.current && keyTarget.current) key.current.target = keyTarget.current
    if (rim.current && rimTarget.current) rim.current.target = rimTarget.current
  }, [])

  useFrame(() => {
    const p = clamp01(smoothRef?.current ?? 0)
    let i = 0
    while (i < stops.length - 2 && p > stops[i + 1].p) i++
    const A = stops[i]
    const B = stops[i + 1]
    const t = ease(clamp01((p - A.p) / (B.p - A.p || 1)))
    for (const k of COLOR_KEYS) cur[k].lerpColors(A[k], B[k], t)
    for (const k of NUM_KEYS) cur[k] = A[k] + (B[k] - A[k]) * t

    const focus = envRef.current.focus

    // --- sky: horizon band pinned ~a third down the frame, sun relative to view
    const fovR = THREE.MathUtils.degToRad(camera.fov)
    camera.getWorldDirection(scr.dir)
    const pitch = Math.asin(THREE.MathUtils.clamp(scr.dir.y, -1, 1))
    const yaw = Math.atan2(scr.dir.x, -scr.dir.z)
    const horizonEl = pitch + fovR * 0.16
    const u = uniforms
    u.uTop.value.copy(cur.top)
    u.uMid.value.copy(cur.mid)
    u.uHorizon.value.copy(cur.horizon)
    u.uHaze.value.copy(cur.haze)
    u.uDeep.value.copy(cur.deep)
    u.uGlow.value.copy(cur.glow)
    u.uDisc.value.copy(cur.disc)
    u.uHorizonY.value = Math.sin(horizonEl)
    u.uGlowAmt.value = cur.halo
    u.uSunSize.value = cur.size
    u.uCrescent.value = cur.crescent
    u.uNight.value = clamp01((cur.night - 0.25) / 0.75)
    const sEl = horizonEl + cur.sunEl
    const sYaw = yaw + cur.sunAz
    u.uSunDir.value.set(Math.sin(sYaw) * Math.cos(sEl), Math.sin(sEl), -Math.cos(sYaw) * Math.cos(sEl))
    // crescent cut: a disc nudged toward the lower-right of the moon
    const cYaw = sYaw + cur.size * 0.5
    const cEl = sEl + cur.size * 0.45
    u.uCutDir.value.set(Math.sin(cYaw) * Math.cos(cEl), Math.sin(cEl), -Math.cos(cYaw) * Math.cos(cEl))
    if (dome.current) dome.current.position.copy(camera.position)

    // --- fog melts distant islands into the haze just under the horizon
    if (scene.fog) scene.fog.color.copy(scr.fog.lerpColors(cur.horizon, cur.haze, 0.6))

    // --- key light (casts the shadows), following the boy
    if (key.current && keyTarget.current) {
      key.current.color.copy(cur.key)
      key.current.intensity = cur.keyI
      const { keyOff, ax, ay, center } = scr
      keyOff.set(Math.sin(cur.keyAz) * Math.cos(cur.keyEl), Math.sin(cur.keyEl), Math.cos(cur.keyAz) * Math.cos(cur.keyEl))
      keyOff.multiplyScalar(24)
      ax.crossVectors(UP, keyOff).normalize()
      ay.crossVectors(keyOff, ax).normalize()
      center.set(focus.x, 0.5, focus.z)
      const texel = (2 * SHADOW_EXTENT) / shadowSize
      const a = center.dot(ax)
      const b = center.dot(ay)
      center.addScaledVector(ax, Math.round(a / texel) * texel - a)
      center.addScaledVector(ay, Math.round(b / texel) * texel - b)
      keyTarget.current.position.copy(center)
      key.current.position.copy(center).add(keyOff)
    }
    // --- purple rim from the sun's side (behind the islands)
    if (rim.current && rimTarget.current) {
      rim.current.color.copy(scr.rimCol.copy(cur.rim).lerp(cur.glow, 0.3))
      rim.current.intensity = cur.rimI
      rimTarget.current.position.set(focus.x, 0.8, focus.z)
      rim.current.position.set(focus.x + u.uSunDir.value.x * 20, 6 + Math.max(0, u.uSunDir.value.y) * 20, focus.z - 20)
    }
    if (hemi.current) {
      hemi.current.color.copy(cur.hemiSky)
      hemi.current.groundColor.copy(cur.hemiGround)
      hemi.current.intensity = cur.hemiI
    }
    scene.environmentIntensity = cur.envI

    envRef.current.night = cur.night
    if (envRef.current.cloud) envRef.current.cloud.copy(cur.cloud)
  })

  return (
    <group>
      <Env resolution={envResolution} />
      <hemisphereLight ref={hemi} args={['#e2e2ff', '#9a82b2', 0.9]} />
      <directionalLight
        ref={key}
        intensity={2.6}
        castShadow
        shadow-mapSize={[shadowSize, shadowSize]}
        shadow-camera-near={1}
        shadow-camera-far={60}
        shadow-camera-left={-SHADOW_EXTENT}
        shadow-camera-right={SHADOW_EXTENT}
        shadow-camera-top={SHADOW_EXTENT}
        shadow-camera-bottom={-SHADOW_EXTENT}
        shadow-bias={-0.0003}
        shadow-normalBias={0.025}
      />
      <object3D ref={keyTarget} />
      <directionalLight ref={rim} intensity={1} color="#b07cff" />
      <object3D ref={rimTarget} />

      <group ref={dome}>
        <SkyDome uniforms={uniforms} />
        <Stars uniforms={uniforms} count={starCount} />
      </group>
    </group>
  )
}
