import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { ContactShadows, OrbitControls, PerformanceMonitor } from '@react-three/drei'
import { Suspense, memo, useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import BoyCharacter from './journey/BoyCharacter'
import { useTerminalFeed } from '../components/DeskTerminal'

// Hero scene, ¾ back view: a low-poly "me" on an office chair at a wooden desk,
// coding on a laptop — his BACK to us. The laptop screen shows the decorative
// auto-typing terminal, painted into a texture on the screen mesh. Drag to
// orbit; the wheel and vertical swipes always scroll the page.

const WOOD = '#b98a55'
const WOOD_DARK = '#8f6a3f'
const CHAIR = '#c0392b'
const METAL = '#cfd2da'
const SCREEN_TILT = -0.52

// Frames the shadows keep updating after mount: long enough for the character
// to damp into his seated pose, after which the scene is static (only the
// typing hands move), so both shadow passes are frozen instead of re-rendering
// the whole scene twice more every frame.
const SETTLE_FRAMES = 90
const DPR_RANGE = [1, 1.8]

function FreezeShadowMap({ frames = SETTLE_FRAMES }) {
  const gl = useThree((s) => s.gl)
  const count = useRef(0)
  useEffect(() => {
    gl.shadowMap.autoUpdate = false
    gl.shadowMap.needsUpdate = true
    return () => {
      gl.shadowMap.autoUpdate = true
    }
  }, [gl])
  useFrame(() => {
    if (count.current < frames) {
      count.current += 1
      gl.shadowMap.needsUpdate = true
    }
  })
  return null
}

// ---- Laptop screen terminal -------------------------------------------------
// The DeskTerminal feed painted into a CanvasTexture on the screen mesh, so it is
// always exactly on the screen at every orbit angle. (It used to be a drei
// <Html transform occlude="blending"> DOM overlay: at this camera distance Chrome
// composited that CSS-3D layer ~60px off its own layout box, so the terminal
// spilled past the lid on one side and left a dark gap on the other, and it
// cost a DOM transform write + a 3D compositing layer every frame.) Repainted
// only when the text changes. Proportions mirror the DOM terminal (455px wide).
const TEX_W = 768
const TEX_H = 440 // ≈ the 1.82 : 1.04 screen panel
const MONO = '"SFMono-Regular", ui-monospace, "Cascadia Code", Menlo, Consolas, "Liberation Mono", monospace'

function paintTerminal(ctx, lines, typing) {
  const s = TEX_W / 455
  // Window + title bar with traffic lights (Terminal.css palette)
  ctx.fillStyle = '#110e1d'
  ctx.fillRect(0, 0, TEX_W, TEX_H)
  const barH = Math.round(31 * s)
  ctx.fillStyle = '#1a1729'
  ctx.fillRect(0, 0, TEX_W, barH)
  ctx.fillStyle = 'rgba(255, 255, 255, 0.08)'
  ctx.fillRect(0, barH - 2, TEX_W, 2)
  ;['#ff5f57', '#febc2e', '#28c840'].forEach((c, i) => {
    ctx.beginPath()
    ctx.arc((19.5 + i * 19) * s, barH / 2, 5.5 * s, 0, Math.PI * 2)
    ctx.fillStyle = c
    ctx.fill()
  })
  ctx.textBaseline = 'middle'
  ctx.font = `${12.5 * s}px ${MONO}`
  ctx.fillStyle = '#ada6ce'
  ctx.fillText('sahil@portfolio — zsh', 80 * s, barH / 2 + 1)

  // Body: lines stack up from the bottom like a real shell
  const fs = 13.8 * s
  const lh = fs * 1.55
  const padX = 16 * s
  ctx.textBaseline = 'alphabetic'
  const rows = typing ? [...lines, { k: 'cmd', text: typing, live: true }] : lines
  let base = TEX_H - 10 * s - fs * 0.475
  for (let i = rows.length - 1; i >= 0 && base - fs > barH; i--) {
    const r = rows[i]
    let x = padX
    if (r.k === 'cmd') {
      ctx.font = `600 ${fs}px ${MONO}`
      ctx.fillStyle = '#5fd0a0'
      ctx.fillText('$', x, base)
      x += ctx.measureText('$ ').width
    }
    ctx.font = `${fs}px ${MONO}`
    ctx.fillStyle = r.live ? '#d7d2ea' : '#b3aecf'
    ctx.fillText(r.text, x, base)
    if (r.live) {
      ctx.fillStyle = '#b266d2'
      ctx.fillRect(x + ctx.measureText(r.text).width + s, base - fs * 0.87, fs * 0.33, fs * 1.05)
    }
    base -= lh
  }
}

function ScreenTerminal(props) {
  const gl = useThree((s) => s.gl)
  const { lines, typing } = useTerminalFeed()
  const [canvas, texture] = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = TEX_W
    c.height = TEX_H
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    return [c, t]
  }, [])

  useEffect(() => {
    texture.anisotropy = Math.min(8, gl.capabilities.getMaxAnisotropy())
    return () => texture.dispose()
  }, [gl, texture])

  useEffect(() => {
    paintTerminal(canvas.getContext('2d'), lines, typing)
    texture.needsUpdate = true
  }, [canvas, texture, lines, typing])

  return (
    <mesh {...props}>
      <planeGeometry args={[1.82, 1.04]} />
      <meshBasicMaterial map={texture} toneMapped={false} />
    </mesh>
  )
}

// Tells the boot loader the scene has really drawn (shaders compiled), so the
// overlay lifts onto a live scene, not a half-ready one.
function ReadySignal({ after = 3 }) {
  const count = useRef(0)
  useFrame(() => {
    if (count.current > after) return
    count.current += 1
    if (count.current === after) {
      window.__hero3dReady = true
      window.dispatchEvent(new Event('hero3d:ready'))
    }
  })
  return null
}

// He and his chair sit a little left of the laptop's centre line: the camera
// looks over his right shoulder, and his long hair would otherwise cover the
// left half of the terminal. His hands still land on the keyboard.
const SEAT_X = -0.3

function OfficeChair() {
  const arms = [0, 1, 2, 3, 4]
  return (
    <group position={[SEAT_X, 0, 0.05]}>
      {/* 5-star wheel base */}
      {arms.map((i) => {
        const a = (i / 5) * Math.PI * 2
        const x = Math.sin(a) * 0.42
        const z = Math.cos(a) * 0.42
        return (
          <group key={i}>
            <mesh position={[x * 0.5, 0.11, z * 0.5]} rotation={[0, -a, 0]} castShadow>
              <boxGeometry args={[0.08, 0.05, 0.5]} />
              <meshStandardMaterial color="#2b2740" flatShading />
            </mesh>
            <mesh position={[x, 0.06, z]} castShadow>
              <cylinderGeometry args={[0.06, 0.06, 0.08, 10]} />
              <meshStandardMaterial color="#15121d" flatShading />
            </mesh>
          </group>
        )
      })}
      {/* Gas cylinder */}
      <mesh position={[0, 0.34, 0]} castShadow>
        <cylinderGeometry args={[0.05, 0.05, 0.45, 10]} />
        <meshStandardMaterial color={METAL} metalness={0.5} roughness={0.4} flatShading />
      </mesh>
      {/* Seat */}
      <mesh position={[0, 0.6, 0]} castShadow>
        <boxGeometry args={[0.62, 0.12, 0.58]} />
        <meshStandardMaterial color={CHAIR} flatShading roughness={0.7} />
      </mesh>
      {/* Backrest — low (lumbar) so his whole upper back + head rise above it */}
      <mesh position={[0, 0.8, 0.3]} rotation={[0.18, 0, 0]} castShadow>
        <boxGeometry args={[0.54, 0.4, 0.1]} />
        <meshStandardMaterial color={CHAIR} flatShading roughness={0.7} />
      </mesh>
    </group>
  )
}

function Desk() {
  return (
    <group position={[0, 0, -1.05]}>
      {/* Wooden top */}
      <mesh position={[0, 1.0, 0]} castShadow receiveShadow>
        <boxGeometry args={[3.0, 0.1, 1.2]} />
        <meshStandardMaterial color={WOOD} flatShading roughness={0.8} />
      </mesh>
      {/* Drawer cabinet (right) */}
      <group position={[1.05, 0.47, 0]}>
        <mesh castShadow>
          <boxGeometry args={[0.78, 0.94, 1.1]} />
          <meshStandardMaterial color={WOOD_DARK} flatShading roughness={0.85} />
        </mesh>
        {[0.28, 0.0, -0.28].map((y, i) => (
          <group key={i} position={[0, y, 0.56]}>
            <mesh>
              <boxGeometry args={[0.66, 0.22, 0.03]} />
              <meshStandardMaterial color="#9c7648" flatShading />
            </mesh>
            <mesh position={[0, 0, 0.03]}>
              <boxGeometry args={[0.2, 0.04, 0.03]} />
              <meshStandardMaterial color="#5f4629" flatShading />
            </mesh>
          </group>
        ))}
      </group>
      {/* Left leg */}
      <mesh position={[-1.35, 0.47, 0]} castShadow>
        <boxGeometry args={[0.12, 0.94, 1.0]} />
        <meshStandardMaterial color={WOOD_DARK} flatShading />
      </mesh>

      {/* Laptop */}
      <group position={[0, 1.06, 0.4]}>
        <mesh castShadow>
          <boxGeometry args={[1.9, 0.06, 1.0]} />
          <meshStandardMaterial color="#3a3550" flatShading metalness={0.3} roughness={0.5} />
        </mesh>
        {/* Trackpad hint */}
        <mesh position={[0, 0.035, 0.28]}>
          <boxGeometry args={[0.5, 0.01, 0.32]} />
          <meshStandardMaterial color="#2b2742" flatShading />
        </mesh>
        {/* Lid + screen showing the auto-typing terminal */}
        <group position={[0, 0.02, -0.5]} rotation={[SCREEN_TILT, 0, 0]}>
          <mesh position={[0, 0.56, 0]} castShadow>
            <boxGeometry args={[1.94, 1.16, 0.05]} />
            <meshStandardMaterial color="#25203a" flatShading />
          </mesh>
          <ScreenTerminal position={[0, 0.56, 0.03]} />
        </group>
      </group>

      {/* Headphones */}
      <group position={[1.02, 1.16, 0.15]} rotation={[0, 0.4, 0]}>
        <mesh rotation={[0, 0, 0]}>
          <torusGeometry args={[0.16, 0.03, 8, 20, Math.PI]} />
          <meshStandardMaterial color="#1b1828" flatShading />
        </mesh>
        <mesh position={[-0.16, -0.05, 0]}>
          <cylinderGeometry args={[0.07, 0.07, 0.06, 12]} />
          <meshStandardMaterial color="#2b2742" flatShading />
        </mesh>
        <mesh position={[0.16, -0.05, 0]}>
          <cylinderGeometry args={[0.07, 0.07, 0.06, 12]} />
          <meshStandardMaterial color="#2b2742" flatShading />
        </mesh>
      </group>
      {/* Mug */}
      <mesh position={[-1.0, 1.14, 0.2]} castShadow>
        <cylinderGeometry args={[0.11, 0.09, 0.22, 14]} />
        <meshStandardMaterial color={CHAIR} flatShading />
      </mesh>
      {/* Notepad */}
      <mesh position={[-0.95, 1.06, -0.15]} rotation={[0, 0.3, 0]} castShadow>
        <boxGeometry args={[0.4, 0.04, 0.5]} />
        <meshStandardMaterial color="#e8e6f0" flatShading />
      </mesh>
    </group>
  )
}

// Orbit pivot ≈ the centre of the desk + chair group, framed so the whole set
// sits inside the stage (it used to be cropped at the right edge), and stays
// centred while orbiting within the azimuth/polar limits below.
const TARGET = [0.1, 1.08, -0.6]
const CAMERA = { position: [2.45, 2.01, 2.7], fov: 46 }

// Everything inside the canvas. Memoised so canvas-level re-renders (pausing
// off-screen, a dpr change) don't re-render the scene or re-run the shadows.
const Scene = memo(function Scene({ onInteract }) {
  const poseRef = useRef({ pose: 'coding', outfit: 'hero', age: 1, backpack: false })

  return (
    <>
      <FreezeShadowMap />
      <ReadySignal />

      <hemisphereLight args={['#6a5aa0', '#171226', 0.6]} />
      <ambientLight intensity={0.45} />
      {/* Laptop screen glow lifting his face/chest + desk */}
      <pointLight position={[0, 1.55, -0.35]} color="#8b74e0" intensity={16} distance={5} decay={2} />
      {/* Fill from the camera side so his white shirt + shoulders read clearly */}
      <directionalLight position={[3.5, 3, 4]} intensity={1.7} color="#efeaff" />
      {/* Key + shadow */}
      <directionalLight position={[-3, 6, 2]} intensity={0.75} color="#e9e0ff" castShadow shadow-mapSize={[1024, 1024]} />

      <Suspense fallback={null}>
        <Desk />
        <OfficeChair />

        {/* Seated developer, back to us, facing the laptop */}
        <group position={[SEAT_X, 0, 0.06]} rotation={[0, Math.PI, 0]} scale={1.22}>
          <BoyCharacter poseRef={poseRef} />
        </group>

        {/* Soft grounding shadow — no hard floor plane, so the scene blends into
            the page background instead of sitting in a dark square. Rendered
            only while the pose settles, then frozen (static scene). */}
        <ContactShadows
          frames={SETTLE_FRAMES}
          position={[0, 0.02, -0.3]}
          scale={9}
          blur={2.8}
          far={4.5}
          opacity={0.5}
          color="#000000"
        />
      </Suspense>

      {/* Drag to orbit only. Zoom is off so the mouse wheel / trackpad scroll
          the page instead of being swallowed by the canvas. */}
      <OrbitControls
        makeDefault
        target={TARGET}
        enablePan={false}
        enableZoom={false}
        minPolarAngle={0.6}
        maxPolarAngle={1.42}
        minAzimuthAngle={-0.7}
        maxAzimuthAngle={0.85}
        enableDamping
        dampingFactor={0.08}
        onStart={onInteract}
      />
    </>
  )
})

export default function HeroDeskCanvas({ active = true, onInteract }) {
  // Up to 1.8x on hi-dpi screens; dropped to 1x for good if the device can't
  // hold a steady frame rate. Monitoring starts a few seconds in, so hitches
  // during the boot loader / first paint don't count against the device.
  const [dpr, setDpr] = useState(DPR_RANGE)
  const [monitor, setMonitor] = useState(false)
  useEffect(() => {
    const t = setTimeout(() => setMonitor(true), 4500)
    return () => clearTimeout(t)
  }, [])

  return (
    <Canvas
      className="hero3d-canvas"
      // Stop rendering entirely when scrolled out of view (otherwise the scene
      // keeps burning GPU/main-thread cycles and janks the rest of the page).
      frameloop={active ? 'always' : 'never'}
      dpr={dpr}
      shadows
      gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
      camera={CAMERA}
    >
      {monitor && <PerformanceMonitor onDecline={() => setDpr(1)} />}
      <Scene onInteract={onInteract} />
    </Canvas>
  )
}
