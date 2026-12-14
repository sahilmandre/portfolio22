import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { PerformanceMonitor } from '@react-three/drei'
import { Component, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import BoyCharacter from './BoyCharacter'
import Stations from './Stations'
import Scenery from './Scenery'
import Islands from './Islands'
import Atmosphere from './Atmosphere'
import { Clouds, Motes } from './Clouds'
import PostFX from './PostFX'
import Backpack from './Backpack'
import { sampleJourney, wearsBackpack, bagOnGround, outfitAt, ageAt, STATIONS } from './journeyPath'
import { SKY } from './palette'
import { framing } from './framing'

// Keeps a runtime failure in the props or the character from taking the whole
// world down with it (the islands and sky still render).
class Contained extends Component {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  componentDidCatch(err) {
    console.error('[journey] part of the scene failed to render:', err)
  }
  render() {
    return this.state.failed ? null : this.props.children
  }
}

const { damp, clamp, lerp, smootherstep } = THREE.MathUtils
// Longest step the animation takes in one frame. A hitch (GC, tab switch, slow
// frame) then just slows the motion for a moment instead of jumping it.
const MAX_DT = 0.1
// Walk cycle: world units covered per full leg cycle by the grown man (scaled
// with his size), so his feet stay planted instead of skating.
const STRIDE = 1.75
// Fastest leg cycle (cycles/s) — above this a fast scroll lets him glide a bit.
const MAX_CADENCE = 3.5
// Walking speed (units/s) at which the gait reaches its full swing.
const FULL_GAIT_SPEED = 0.8
// progressRef arrives already smoothed + rate-limited (Journey.jsx), so the rig
// only takes the edge off frame-to-frame steps.
const FOLLOW = 10
// A one-frame jump bigger than this is a deliberate cut (anchor jump / resync):
// snap to it instead of fast-forwarding the world.
const CUT = 0.05

// ---- Quality tiers -----------------------------------------------------------
// Decided once at mount (shadow type/size, MSAA and the composer can't change
// cheaply later). `?fx=low|high` forces a tier (QA / debugging) and
// freezes the adaptive bits so screenshots are deterministic.
const FX_PARAM = typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('fx') : null
function detectTier() {
  if (FX_PARAM === 'low') return 'low'
  if (FX_PARAM === 'high') return 'high'
  if (typeof window === 'undefined') return 'low'
  const nav = window.navigator
  const ua = nav.userAgent || ''
  const coarse = window.matchMedia?.('(pointer: coarse)').matches
  const mobile = /Android|iPhone|iPad|iPod|Mobile/i.test(ua) || (nav.maxTouchPoints > 1 && /Macintosh/.test(ua))
  const cores = nav.hardwareConcurrency || 4
  const mem = nav.deviceMemory || 8
  if (coarse || mobile || cores < 4 || mem < 4) return 'low'
  return 'high'
}
const TIERS = {
  // desktop: composer (MSAA 4, tilt-shift, bloom, tone mapping, vignette — see
  // PostFX), 2k shadows. Sustained frame drops step dpr, then the composer, down.
  high: { dpr: [1, 1.75], shadow: 2048, env: 256, stars: 420, motes: 200, fx: 2 },
  // mobile / weak: straight to canvas with native MSAA, lighter everything
  low: { dpr: [1, 1.6], shadow: 1024, env: 128, stars: 240, motes: 90, fx: 0 },
}

// ---- Camera choreography -----------------------------------------------------
// Per-chapter ¾ hero shot, from the front-right:
//   az: yaw of the camera around the boy (0 = straight in front, + = to his
//       right), el: elevation angle, dist: distance on a 16:10 screen,
//   lookY: aim height, halfW: island half-width that must stay in frame.
const SHOTS = {
  school: { az: 0.46, el: 0.33, dist: 10.4, lookY: 0.85, halfW: 4.6 },
  football: { az: 0.36, el: 0.31, dist: 11.8, lookY: 1.0, halfW: 5.0 },
  college: { az: 0.48, el: 0.32, dist: 11.4, lookY: 1.1, halfW: 4.9 },
  coding: { az: 0.42, el: 0.35, dist: 10.6, lookY: 1.0, halfW: 4.7 },
  v2: { az: 0.38, el: 0.34, dist: 10.8, lookY: 1.05, halfW: 4.7 },
  tcs: { az: 0.44, el: 0.33, dist: 11.6, lookY: 1.3, halfW: 4.8 },
  accenture: { az: 0.4, el: 0.31, dist: 12.0, lookY: 1.3, halfW: 4.9 },
}
const SHOT_LIST = STATIONS.map((s) => SHOTS[s.id])
// Extra applied at the middle of a walk: pull back, rise, swing a little further
// round to a front-¾ tracking angle (so his face stays readable as he walks
// right), and aim ahead toward the next island.
const WALK = { dist: 3.0, el: 0.06, az: 0.1, lead: 1.3 }

// Warm the GPU up while the stage is still off-screen (its frameloop is paused
// there): compile every shader in the background, then draw one hidden frame to
// upload the geometry and build the shadow pass. Scrolling into the journey
// then doesn't hitch on the first frames.
function Precompile() {
  const gl = useThree((s) => s.gl)
  const scene = useThree((s) => s.scene)
  const camera = useThree((s) => s.camera)
  useEffect(() => {
    let cancelled = false
    const warm = () => {
      if (!cancelled) gl.render(scene, camera)
    }
    const run = () => {
      if (cancelled) return
      try {
        if (gl.compileAsync) gl.compileAsync(scene, camera).then(warm, () => {})
        else {
          gl.compile(scene, camera)
          warm()
        }
      } catch {
        /* the first real frame compiles instead */
      }
    }
    const idle = window.requestIdleCallback
    const id = idle ? idle(run, { timeout: 1500 }) : setTimeout(run, 200)
    return () => {
      cancelled = true
      if (idle) window.cancelIdleCallback(id)
      else clearTimeout(id)
    }
  }, [gl, scene, camera])
  return null
}

const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a))
// Post-processing tier, published on the canvas as data-fx for the DOM HUD (it
// adds its own CSS vignette when there is no composer):
//   full = composer with bloom + tilt-shift, lite = composer
//   with tone mapping + vignette only, none = straight to canvas (mobile/low).
const fxLabel = (level) => (level >= 2 ? 'full' : level === 1 ? 'lite' : 'none')

// Drives the boy along the path from the scroll progress, toggles backpack /
// ground bag / suit, and flies the camera. Everything visual is a pure function
// of the (lightly damped) progress, so scrubbing back and forth is perfectly
// repeatable and the camera can't drift or jitter; only the boy's turn and gait
// ease over time. The shared smoothRef keeps the sky/lights in lockstep.
function Rig({ smoothRef, progressRef, boyRef, poseRef, bagRef, envRef, active }) {
  const camera = useThree((s) => s.camera)
  const size = useThree((s) => s.size)
  const look = useMemo(() => new THREE.Vector3(), [])
  const last = useRef({ x: 0, z: 0, target: 0 })
  // First frame, and every resume after being paused off-screen: jump straight
  // to the live scroll position instead of rewinding / fast-forwarding the story.
  const snap = useRef(true)
  useEffect(() => {
    if (active) snap.current = true
  }, [active])

  useFrame((state, rawDelta) => {
    const dt = Math.min(rawDelta, MAX_DT)
    // QA hook (only with ?fx=…): window.__journeyP pins the story to an exact
    // progress so screenshots don't depend on scroll timing.
    const qa = FX_PARAM && typeof window.__journeyP === 'number' ? window.__journeyP : null
    const target = clamp(qa ?? progressRef.current ?? 0, 0, 1)
    const jump = snap.current || Math.abs(target - last.current.target) > CUT
    snap.current = false
    last.current.target = target

    smoothRef.current = jump ? target : damp(smoothRef.current, target, FOLLOW, dt)
    const p = smoothRef.current

    const J = sampleJourney(p)
    const { x, z, action, moving } = J
    const age = ageAt(p)
    const pose = poseRef.current
    const A = STATIONS[J.from]
    const B = STATIONS[J.to]
    const legX = B.x - A.x
    const legZ = (B.z ?? 0) - (A.z ?? 0)
    const legL = Math.hypot(legX, legZ) || 1

    // Stride-locked walk: the leg cycle advances with distance actually walked
    // along the leg, and the swing eases out when the scroll stops mid-walk.
    const ddx = jump ? 0 : x - last.current.x
    const ddz = jump ? 0 : z - last.current.z
    last.current.x = x
    last.current.z = z
    const along = moving ? (ddx * legX + ddz * legZ) / legL : 0
    // Scrolling back up turns him round to walk back (no moonwalking); a pause
    // mid-bridge keeps whichever way he was going.
    if (along > 1e-4) last.current.facing = 1
    else if (along < -1e-4) last.current.facing = -1
    const facing = last.current.facing ?? 1
    const bodySize = 0.55 + 0.45 * age
    const maxStep = Math.PI * 2 * MAX_CADENCE * dt // a fling shouldn't blur his legs
    pose.stride += Math.min((Math.abs(along) * Math.PI * 2) / (STRIDE * bodySize), maxStep)
    const speed = dt > 0 ? Math.hypot(ddx, ddz) / dt : 0
    const gaitTarget = moving ? Math.min(1, speed / FULL_GAIT_SPEED) : 0
    pose.gait = jump ? gaitTarget : damp(pose.gait, gaitTarget, 10, dt)

    if (boyRef.current) {
      boyRef.current.position.set(x, 0, z)
      const heading = moving ? Math.atan2(legX * facing, legZ * facing) : 0
      const r = boyRef.current.rotation
      r.y = jump ? heading : r.y + wrapAngle(heading - r.y) * (1 - Math.exp(-7 * dt))
    }
    pose.pose = action
    pose.backpack = wearsBackpack(p)
    pose.outfit = outfitAt(p)
    pose.age = age
    if (bagRef.current) bagRef.current.visible = bagOnGround(p)
    envRef.current.focus.set(x, 0, z)

    // ---- camera -------------------------------------------------------------
    const F = framing(size.width, size.height)
    const P = SHOT_LIST[J.from]
    const Q = SHOT_LIST[J.to]
    const t = J.t
    const blend = smootherstep(t, 0, 1)
    const bump = Math.sin(Math.PI * t) ** 2 // 0 at both islands, 1 mid-bridge
    const dwell = 1 - bump
    const e = state.clock.elapsedTime
    const az = lerp(P.az, Q.az, blend) + WALK.az * bump + Math.sin(e * 0.31) * 0.012 * dwell
    const el = lerp(P.el, Q.el, blend) + WALK.el * bump + F.elAdd + Math.sin(e * 0.47) * 0.006 * dwell
    const lookY = lerp(P.lookY, Q.lookY, blend) * (0.82 + 0.18 * age) + 0.12 * (1 - age)
    const halfW = lerp(P.halfW, Q.halfW, blend) * F.halfWScale
    // distance: the shot's own, or further if the screen is too narrow to hold
    // the island (portrait phones), plus the walk pull-back
    const tanH = Math.tan(THREE.MathUtils.degToRad(F.fov) / 2)
    const fitDist = halfW / (tanH * F.aspect * (1 - 2 * Math.abs(F.offX)))
    const ageZoom = 0.88 + 0.12 * age
    const dist = Math.max(lerp(P.dist, Q.dist, blend) * ageZoom * (34 / F.fov) ** 0.5, fitDist) + WALK.dist * bump

    look.set(x + (legX / legL) * WALK.lead * bump, lookY, z + (legZ / legL) * WALK.lead * bump)
    const ce = Math.cos(el)
    camera.position.set(
      look.x + Math.sin(az) * ce * dist,
      look.y + Math.sin(el) * dist,
      look.z + Math.cos(az) * ce * dist
    )
    camera.lookAt(look)
    if (camera.fov !== F.fov) camera.fov = F.fov
    camera.setViewOffset(size.width, size.height, F.offX * size.width, F.offY * size.height, size.width, size.height)
  })
  return null
}

export default function Stage({ progressRef, active = true }) {
  const tierName = useMemo(detectTier, [])
  const tier = TIERS[tierName]
  const boyRef = useRef()
  const bagRef = useRef()
  const poseRef = useRef({
    pose: 'idle',
    backpack: false,
    outfit: 'school',
    age: 0,
    stride: 0,
    gait: 0,
  })
  const smoothRef = useRef(0)
  // Shared world signals: night (0..1) for lamps/windows, the boy's position
  // (focus) for lights that follow him, and the live cloud tint.
  const envRef = useRef({ night: 0, focus: new THREE.Vector3(STATIONS[0].x, 0, STATIONS[0].z), cloud: new THREE.Color(SKY[0].cloud) })
  const localProgress = useRef(0)
  const pr = progressRef ?? localProgress
  const start = STATIONS[0]
  // Pixel ratio adapts to the device: drop to 1 when it can't hold the frame
  // rate (fill rate is the main cost here), restore it when it can. On the
  // desktop tier, sustained trouble also steps the post-processing down — one
  // way only, so it never flip-flops shader compiles.
  const [dpr, setDpr] = useState(tier.dpr)
  const [fx, setFx] = useState(tier.fx)
  const dprDropped = useRef(false)
  const adaptive = !FX_PARAM
  const glRef = useRef()
  useEffect(() => {
    if (glRef.current) glRef.current.domElement.dataset.fx = fxLabel(fx)
  }, [fx])

  return (
    <Canvas
      // Pause rendering when the journey is scrolled off-screen — otherwise the
      // rig/atmosphere keep running at 60fps and jank the rest of the page.
      frameloop={active ? 'always' : 'never'}
      dpr={dpr}
      shadows
      // The composer does its own MSAA; native MSAA only where there's none.
      gl={{ antialias: tier.fx === 0, powerPreference: 'high-performance', stencil: false }}
      camera={{ position: [start.x + 4, 3.5, 10], fov: 34, near: 0.3, far: 400 }}
      // No pointer interaction here, so skip re-measuring the canvas on scroll.
      resize={{ scroll: false }}
      onCreated={({ gl }) => {
        glRef.current = gl
        // Khronos PBR Neutral: keeps the pastel palette close to its hex values.
        gl.toneMapping = THREE.NeutralToneMapping
        gl.toneMappingExposure = 1
        gl.setClearColor('#2a2058')
        gl.domElement.dataset.fx = fxLabel(tier.fx)
      }}
    >
      <fog attach="fog" args={['#e8d8f0', 20, 80]} />
      {adaptive && (
        <PerformanceMonitor
          flipflops={3}
          onDecline={() => {
            if (!dprDropped.current) {
              dprDropped.current = true
              setDpr(1)
            } else setFx((f) => (f > 1 ? f - 1 : f))
          }}
          onIncline={() => {
            dprDropped.current = false
            setDpr(tier.dpr)
          }}
          onFallback={() => {
            dprDropped.current = true
            setDpr(1)
            setFx((f) => Math.min(f, 1))
          }}
        />
      )}

      <Rig
        smoothRef={smoothRef}
        progressRef={pr}
        boyRef={boyRef}
        poseRef={poseRef}
        bagRef={bagRef}
        envRef={envRef}
        active={active}
      />
      <Atmosphere
        smoothRef={smoothRef}
        envRef={envRef}
        shadowSize={tier.shadow}
        envResolution={tier.env}
        starCount={tier.stars}
      />

      <Suspense fallback={null}>
        <Islands />
        <Scenery envRef={envRef} />
        <Clouds envRef={envRef} />
        <Motes envRef={envRef} count={tier.motes} />
        <Contained>
          <Stations envRef={envRef} />
        </Contained>

        <group ref={boyRef} position={[start.x, 0, start.z]}>
          <Contained>
            <BoyCharacter poseRef={poseRef} />
          </Contained>
        </group>

        {/* Fallen bag on the ground directly in front, grabbed in the intro.
            Sized down to match the small child who picks it up. */}
        <group ref={bagRef} position={[start.x, 0.075, start.z + 0.42]} rotation={[Math.PI / 2, 0, 0.35]} scale={0.62}>
          <Contained>
            <Backpack />
          </Contained>
        </group>

        <Precompile />
      </Suspense>

      {fx > 0 && <PostFX level={fx} />}
    </Canvas>
  )
}
