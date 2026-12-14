import { useEffect, useState } from 'react'
import './Preloader.css'

// A terminal-style boot screen. It types a build command, then prints the build
// log in step with a REAL 0->100% counter — driven by the hero 3D scene having
// drawn its first frames, web fonts and a minimum show time — then fades out.
// Keeping it up until the 3D scene has actually rendered also hides the shader
// compile hitch and the brief terminal->3D swap in the hero, so the overlay
// lifts onto a live, settled scene.

const CMD = '$ npm run build'
const LOG = [
  '▲ vite v6 · building for production…',
  '✓ 214 modules transformed',
  '✓ bundling 3D workspace · three.js',
  '✓ fonts loaded · shaders warm',
  '✓ deploy ready — launching ✨',
]
// Progress (%) at which each log line prints. Output lines appear whole, like a
// real build, so the log always reaches "launching" by the time it lifts (the
// old per-character typing needed ~8s and never got past line 3).
const LOG_AT = [14, 36, 58, 80, 99]

const reduced =
  typeof window !== 'undefined' &&
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

const use3D =
  typeof window !== 'undefined' &&
  window.matchMedia?.('(min-width: 900px)').matches &&
  !reduced

function Line({ text }) {
  if (text.startsWith('$')) {
    return (
      <>
        <span className="pre__prompt">$</span>
        {text.slice(1)}
      </>
    )
  }
  return text
}

export default function Preloader({ onDone }) {
  const [typed, setTyped] = useState(reduced ? CMD.length : 0)
  const [pct, setPct] = useState(0)
  const [leaving, setLeaving] = useState(false)

  // Real readiness -> percentage. The bar rides a time ramp to ~92% so it always
  // moves, then completes once the things that actually matter for the first view
  // are ready (the hero 3D scene rendering + web fonts). A hard MAX_MS caps the
  // wait so a slow font/chunk/GPU can never strand the loader.
  useEffect(() => {
    const start = performance.now()
    const MIN_MS = reduced ? 600 : 1600
    const MAX_MS = reduced ? 2000 : 3400
    let raf
    let hold
    let all = false

    const tasks = []
    // Wait for the hero 3D ONLY where the hero actually uses it (desktop), so
    // phones don't front-load three.js just to show the DOM terminal.
    // 'hero3d:ready' fires after the scene's first frames (shaders compiled),
    // or straight away if WebGL fails and the hero falls back to the DOM terminal.
    if (use3D) {
      tasks.push(import('../three/HeroDeskCanvas').catch(() => {}))
      tasks.push(
        new Promise((resolve) => {
          if (window.__hero3dReady) resolve()
          else window.addEventListener('hero3d:ready', resolve, { once: true })
        })
      )
    }
    if (document.fonts?.ready) tasks.push(document.fonts.ready.catch(() => {}))
    Promise.allSettled(tasks).then(() => {
      all = true
    })

    let v = 0
    const loop = () => {
      const elapsed = performance.now() - start
      const timePct = Math.min(92, (elapsed / MIN_MS) * 100)
      const ready = (all && elapsed >= MIN_MS) || elapsed >= MAX_MS
      const goal = ready ? 100 : timePct
      v += (goal - v) * 0.2
      if (goal === 100 && v > 99) v = 100
      setPct(Math.round(v))
      if (v >= 100) {
        // A beat on "launching" so the finished log registers, then fade.
        hold = setTimeout(() => setLeaving(true), reduced ? 0 : 180)
        return
      }
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => {
      cancelAnimationFrame(raf)
      clearTimeout(hold)
    }
  }, [])

  // Type the command (decorative); the log below it prints by progress.
  useEffect(() => {
    if (reduced) return
    let alive = true
    let ci = 0
    let timer
    const step = () => {
      if (!alive) return
      ci += 1
      setTyped(ci)
      if (ci < CMD.length) timer = setTimeout(step, 26 + Math.random() * 30)
    }
    timer = setTimeout(step, 160)
    return () => {
      alive = false
      clearTimeout(timer)
    }
  }, [])

  // Dismiss after the fade (backstop timeout — robust even if no transitionend)
  useEffect(() => {
    if (!leaving) return
    const t = setTimeout(() => onDone?.(), 620)
    return () => clearTimeout(t)
  }, [leaving, onDone])

  const cmdDone = typed >= CMD.length
  const shown = cmdDone ? LOG.filter((_, i) => pct >= LOG_AT[i]) : []
  // The caret rides the end of the newest line (inline, so printing a line
  // never pushes an existing element down) and goes away once the log is done.
  const caretOn = !reduced && shown.length < LOG.length

  return (
    <div className={`pre${leaving ? ' pre--leaving' : ''}`} role="status" aria-label="Loading" aria-busy={!leaving}>
      <div className="pre__term" aria-hidden="true">
        <div className="pre__topbar">
          <span className="pre__dot pre__dot--r" />
          <span className="pre__dot pre__dot--y" />
          <span className="pre__dot pre__dot--g" />
          <span className="pre__title">sahil@portfolio — build</span>
        </div>
        <div className="pre__body">
          {typed > 0 && (
            <div className="pre__line">
              <Line text={CMD.slice(0, typed)} />
              {caretOn && shown.length === 0 && <span className="pre__caret" />}
            </div>
          )}
          {shown.map((l, i) => (
            <div className="pre__line" key={l}>
              <Line text={l} />
              {caretOn && i === shown.length - 1 && <span className="pre__caret" />}
            </div>
          ))}
        </div>
        <div className="pre__foot">
          <div className="pre__track">
            <span className="pre__fill" style={{ width: `${pct}%` }} />
          </div>
          <span className="pre__pct">{pct}%</span>
        </div>
      </div>
    </div>
  )
}
