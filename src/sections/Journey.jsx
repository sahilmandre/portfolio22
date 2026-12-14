import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useReducedMotion } from 'framer-motion'
import { JOURNEY } from '../data/site'
import Reveal from '../components/Reveal'
import ErrorBoundary from '../components/ErrorBoundary'
import JourneyHud from '../components/JourneyHud'
import { journeyIcon } from '../lib/journeyIcons'
import { navigateTo, onNavigate, setPinnedRange, setWheelResistance } from '../lib/smoothScroll'
import { chapterAt, chapterCenter } from '../three/journey/journeyPath'
import './Journey.css'

const Stage = lazy(() => import('../three/journey/Stage'))

// Roughly the condensed header's height (px).
const HEADER_CLEARANCE = 72

// ---- Story pacing -----------------------------------------------------------
// The story follows the scroll, but never faster than one chapter per
// SECONDS_PER_CHAPTER, however hard the wheel is flung or the phone flicked.
// Free scrolling stays: the page moves as far as you push it, the story walks
// there at its own pace (and the HUD shows the chapter the story is in).
const SECONDS_PER_CHAPTER = 1.35
const LAST = JOURNEY.length - 1
const CHAPTER_SPAN = (chapterCenter(LAST) - chapterCenter(0)) / LAST
const MAX_RATE = CHAPTER_SPAN / SECONDS_PER_CHAPTER
// Wheel viscosity: once the scroll runs more than RESIST_FROM chapters ahead
// of the story, each further wheel step moves the page less (never below
// RESIST_MIN), until the story catches up. Works both ways; wheeling back
// toward the story is never slowed. Touch, keys and the scrollbar stay native.
const RESIST_FROM = 0.5
const RESIST_SLOPE = 1.6
const RESIST_MIN = 0.12
// Exponential follow on top of the cap (1/s): eases starts and stops so the
// walk never lurches. The 3D rig adds only light damping after this.
const FOLLOW = 5
// The "scroll to walk" hint retires once the walk is under way.
const HINT_UNTIL = 0.015

const clamp01 = (v) => Math.min(1, Math.max(0, v))

// Scroll geometry of the tall journey track.
function measure(el) {
  const rect = el.getBoundingClientRect()
  const vh = window.innerHeight
  const total = Math.max(0, rect.height - vh)
  return {
    rect,
    vh,
    total,
    top: rect.top + window.scrollY,
    raw: total > 0 ? clamp01(-rect.top / total) : 0,
  }
}

function Timeline() {
  return (
    <ol className="timeline">
      {JOURNEY.map((step, i) => {
        const Icon = journeyIcon(step.icon)
        return (
          <Reveal as="li" key={step.title} className="timeline__item" delay={(i % 2) * 0.05}>
            <div className="timeline__marker" aria-hidden="true">
              <Icon />
            </div>
            <div className="timeline__card">
              <span className="timeline__year">{step.year}</span>
              <h3 className="timeline__title">{step.title}</h3>
              <p className="timeline__place">{step.place}</p>
              <p className="timeline__blurb">{step.blurb}</p>
            </div>
          </Reveal>
        )
      })}
    </ol>
  )
}

export default function Journey({ onActiveChange }) {
  const reduce = useReducedMotion()
  // No WebGL / the scene crashed: fall back to the plain timeline.
  const [failed, setFailed] = useState(false)
  const immersive = !reduce && !failed

  const wrapRef = useRef(null)
  const railRef = useRef(null)
  const hintRef = useRef(null)
  // Final story progress 0..1 (smoothed + rate-limited) — the 3D stage reads it.
  const progressRef = useRef(0)
  // hold: frozen while a jump flies over the pinned stage
  // boost: a temporarily higher rate so a rail jump's story lands with its scroll
  // snap: take the live position on the next frame (first frame / resume)
  const flow = useRef({ hold: false, boostRate: 0, boostUntil: 0, snap: true })
  // Pause the 3D stage's render loop (and this progress loop) whenever the
  // journey is fully off-screen.
  const [stageActive, setStageActive] = useState(true)
  const [chapter, setChapter] = useState(0)

  useEffect(() => {
    if (!immersive) return
    const el = wrapRef.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && !flow.current.hold) {
          // Resume exactly where the page is: never replay the story off-screen.
          // Set before the stage wakes, so its own resume-snap lands here too.
          progressRef.current = measure(el).raw
          flow.current.snap = true
        }
        setStageActive(entry.isIntersecting)
      },
      { rootMargin: '200px' }
    )
    io.observe(el)
    return () => io.disconnect()
  }, [immersive])

  // Let anchor jumps skip the pinned stretch instead of crawling through it.
  useEffect(() => {
    if (!immersive) return
    return setPinnedRange(() => {
      const el = wrapRef.current
      if (!el) return null
      const g = measure(el)
      return { start: g.top, end: g.top + g.total }
    })
  }, [immersive])

  // A hard wheel fling thickens while the story is behind: the page keeps
  // moving (no lock), just slowly enough that you see each chapter go by.
  useEffect(() => {
    if (!immersive || !stageActive) return
    return setWheelResistance((deltaY, targetScroll) => {
      const el = wrapRef.current
      if (!el || flow.current.hold) return 1
      const g = measure(el)
      // Only while the stage fills the screen (pinned, or just leaving).
      if (g.rect.top > 1 || g.rect.bottom < g.vh * 0.6 || g.total <= 0) return 1
      const ahead = clamp01((targetScroll - g.top) / g.total) - progressRef.current
      const lag = (ahead * Math.sign(deltaY)) / CHAPTER_SPAN
      if (lag <= RESIST_FROM) return 1
      return Math.max(RESIST_MIN, 1 / (1 + (lag - RESIST_FROM) * RESIST_SLOPE))
    })
  }, [immersive, stageActive])

  // While a jump flies over the journey, hold the story still. If the stage is
  // off-screen when the jump starts, cut it to the end it will be seen from,
  // so the flypast shows one steady scene and the page lands consistent.
  useEffect(() => {
    if (!immersive) return
    return onNavigate((e) => {
      const el = wrapRef.current
      const f = flow.current
      if (!el) return
      if (e.type === 'start') {
        const g = measure(el)
        if (g.rect.bottom <= 0 || g.rect.top >= g.vh) {
          progressRef.current = g.total > 0 ? clamp01((e.to - g.top) / g.total) : 0
        }
        f.hold = true
      } else if (f.hold) {
        f.hold = false
        const g = measure(el)
        if (g.rect.bottom <= 0 || g.rect.top >= g.vh) {
          // Landed with the stage out of sight: just be where the page is.
          progressRef.current = g.raw
          return
        }
        // Interrupted mid-flight with the stage on screen: catch up briskly.
        const gap = Math.abs(g.raw - progressRef.current)
        if (gap > 0.001) {
          f.boostRate = gap / 1.1
          f.boostUntil = performance.now() + 2500
        }
      }
    })
  }, [immersive])

  // The progress pipeline: one rAF while the journey is near the viewport.
  useEffect(() => {
    if (!immersive || !stageActive) return
    const el = wrapRef.current
    if (!el) return
    const f = flow.current
    let raf = 0
    let last = 0
    let pinned = null
    let shown = -1
    let started = null
    let written = -1

    const tick = (now) => {
      raf = requestAnimationFrame(tick)
      const dt = last ? Math.min((now - last) / 1000, 0.1) : 0
      last = now
      const g = measure(el)

      let s = progressRef.current
      if (f.snap) {
        f.snap = false
        if (!f.hold) s = g.raw
      } else if (!f.hold && s !== g.raw) {
        const rate = now < f.boostUntil ? Math.max(MAX_RATE, f.boostRate) : MAX_RATE
        const cap = rate * dt
        const step = (g.raw - s) * (1 - Math.exp(-FOLLOW * dt))
        s += Math.max(-cap, Math.min(cap, step))
        if (Math.abs(g.raw - s) < 2e-4) s = g.raw
      }
      progressRef.current = s

      // The playground is "pinned" while the tall track spans the viewport:
      // hide the navbar for that stretch. Start just before it pins, so the
      // header never sits over the top of the stage.
      const active = g.rect.top <= HEADER_CLEARANCE && g.rect.bottom > g.vh + 4
      if (active !== pinned) {
        pinned = active
        onActiveChange?.(active)
      }

      // HUD: continuous bits go straight to the DOM; React only hears about
      // chapter changes.
      if (Math.abs(s - written) > 4e-4) {
        written = s
        railRef.current?.style.setProperty('--p', s.toFixed(4))
      }
      const c = chapterAt(s)
      if (c !== shown) {
        shown = c
        setChapter(c)
      }
      const go = s > HINT_UNTIL
      if (go !== started) {
        started = go
        hintRef.current?.classList.toggle('is-hidden', go)
      }
    }
    raf = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(raf)
      if (pinned) onActiveChange?.(false)
    }
  }, [immersive, stageActive, onActiveChange])

  // Rail stop -> glide to the middle of that chapter. The story gets a
  // temporary rate so it arrives with the scroll instead of seconds later.
  const goToChapter = useCallback((i) => {
    const el = wrapRef.current
    if (!el) return
    const g = measure(el)
    const target = chapterCenter(i)
    const duration = navigateTo(g.top + target * g.total)
    // Generous enough that only the soft follow paces it: the story tracks
    // the glide and settles a beat after the scroll does.
    const gap = Math.abs(target - progressRef.current)
    const f = flow.current
    f.boostRate = gap / Math.max(0.5, duration * 0.6)
    f.boostUntil = performance.now() + (duration + 1.5) * 1000
  }, [])

  const skip = useCallback(() => navigateTo('#about', { focus: true }), [])
  const onStageError = useCallback(() => setFailed(true), [])

  // Same element across chapter changes, so the 3D tree doesn't re-render.
  const stage = useMemo(
    () => <Stage progressRef={progressRef} active={stageActive} />,
    [stageActive]
  )

  return (
    <section id="journey" className={`section journey${immersive ? ' journey--immersive' : ''}`}>
      <div className="container">
        <header className="section__head">
          <Reveal as="h2" className="section__title">
            A journey, not a résumé
          </Reveal>
          <Reveal as="p" className="section__lead" delay={0.08}>
            {immersive
              ? 'From a goalkeeper in Jabalpur to a frontend engineer in Indore — scroll to walk through the life that got me here.'
              : 'From a goalkeeper in Jabalpur to a frontend engineer in Indore — the life that got me here.'}
          </Reveal>
        </header>
      </div>

      {immersive ? (
        <div className="life-scroll" ref={wrapRef} style={{ '--chapters': JOURNEY.length }}>
          <div className="life-stage-sticky">
            <ErrorBoundary fallback={null} onError={onStageError}>
              <Suspense fallback={<div className="life-stage__loading">Loading the journey…</div>}>
                {stage}
              </Suspense>
            </ErrorBoundary>
            <JourneyHud
              chapter={chapter}
              railRef={railRef}
              hintRef={hintRef}
              onSelect={goToChapter}
              onSkip={skip}
            />
          </div>
        </div>
      ) : (
        // Reduced motion, or no WebGL: the same story as a calm timeline.
        <div className="container">
          <Timeline />
        </div>
      )}
    </section>
  )
}
