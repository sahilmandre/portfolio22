import Lenis from 'lenis'

// Site-wide smooth scrolling (Lenis) + the one place every in-page jump goes
// through. Lenis smooths the WHEEL only: touch keeps the phone's own native
// momentum, and under prefers-reduced-motion Lenis isn't created at all.

// Calm, slightly weighty wheel: a 0.08 lerp (Lenis default 0.1) settles a
// wheel notch 90% of the way in ~0.5s and fully in ~1s, and each notch
// travels 80% of the browser's default (80px) so nothing races past.
const LERP = 0.08
const WHEEL_MULTIPLIER = 0.8

// Anchor jumps: duration grows with the distance actually travelled, kept
// inside a range that reads as "glide", never "teleport" or "wait".
const MIN_DURATION = 0.8
const MAX_DURATION = 1.6
const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2)

const clamp = (v, a, b) => Math.min(b, Math.max(a, v))
const prefersReducedMotion = () =>
  typeof window !== 'undefined' &&
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

let lenis = null
let locked = false
let pinnedRange = null
let resistance = null
let tween = null
const listeners = new Set()

// Wheel viscosity hook: fn(deltaY, targetScroll) -> factor 0..1 applied to
// the wheel delta. The journey thickens the wheel while its story lags behind
// the scroll, so a hard fling can't carry the page past chapters unseen.
export function setWheelResistance(fn) {
  resistance = fn
  return () => {
    if (resistance === fn) resistance = null
  }
}

export function startSmoothScroll() {
  if (lenis || typeof window === 'undefined' || prefersReducedMotion()) return lenis
  lenis = new Lenis({
    autoRaf: true,
    lerp: LERP,
    wheelMultiplier: WHEEL_MULTIPLIER,
    smoothWheel: true,
    syncTouch: false,
    // A textarea with more text than fits keeps its own native wheel scroll.
    prevent: (node) =>
      node.tagName === 'TEXTAREA' && node.scrollHeight > node.clientHeight + 1,
    virtualScroll: (data) => {
      if (resistance && lenis && data.event.type === 'wheel' && data.deltaY) {
        const k = resistance(data.deltaY, lenis.targetScroll)
        if (k < 1) {
          data.deltaY *= k
          data.deltaX *= k
        }
      }
      return true
    },
  })
  if (locked) lenis.stop()
  return lenis
}

export function stopSmoothScroll() {
  cancelTween()
  lenis?.destroy()
  lenis = null
}

// Preloader lock: Lenis swallows wheel/touch while stopped.
export function setScrollLocked(value) {
  locked = value
  if (!lenis) return
  if (value) lenis.stop()
  else lenis.start()
}

// The 3D journey registers the scroll range where its stage is pinned. Every
// position in it looks the same apart from the story, so a jump that flies
// over the journey skips that stretch instead of staring at a pinned stage.
export function setPinnedRange(getRange) {
  pinnedRange = getRange
  return () => {
    if (pinnedRange === getRange) pinnedRange = null
  }
}

// { type: 'start', crosses: true, to } / { type: 'end' } around jumps that
// skip the pinned journey, so the story can hold still while it flies past.
export function onNavigate(fn) {
  listeners.add(fn)
  return () => listeners.delete(fn)
}
const emit = (e) => listeners.forEach((fn) => fn(e))

const SCROLL_KEYS = new Set(['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' '])
const onUserKey = (e) => {
  if (SCROLL_KEYS.has(e.key)) cancelTween()
}

function cancelTween() {
  if (!tween) return
  cancelAnimationFrame(tween.raf)
  window.removeEventListener('wheel', cancelTween, true)
  window.removeEventListener('touchstart', cancelTween, true)
  window.removeEventListener('pointerdown', cancelTween, true)
  window.removeEventListener('keydown', onUserKey, true)
  tween = null
  emit({ type: 'end' })
}

function resolve(target) {
  if (typeof target !== 'string') return target
  if (!target.startsWith('#')) return document.querySelector(target)
  try {
    return document.getElementById(decodeURIComponent(target.slice(1)))
  } catch {
    return null
  }
}

// Non-interactive targets (sections, <main>) become programmatically focusable,
// so keyboard and screen-reader users continue from where the page went.
function focusTarget(el) {
  if (!el.matches('a[href], button, input, select, textarea, [tabindex]')) {
    el.setAttribute('tabindex', '-1')
    el.setAttribute('data-scroll-focus', '')
  }
  el.focus({ preventScroll: true })
}

/**
 * Glide to an element, selector or document Y.
 * Returns the duration in seconds (0 when it jumps instantly).
 */
export function navigateTo(target, { focus = false, offset = 0 } = {}) {
  const el = typeof target === 'number' ? null : resolve(target)
  if (typeof target !== 'number' && !el) return 0

  const from = lenis ? lenis.animatedScroll : window.scrollY
  const limit = document.documentElement.scrollHeight - window.innerHeight
  let to = typeof target === 'number' ? target : el.getBoundingClientRect().top + window.scrollY
  if (el) to -= parseFloat(getComputedStyle(el).scrollMarginTop) || 0
  to = clamp(Math.round(to + offset), 0, Math.max(0, limit))

  if (el && focus) focusTarget(el)
  cancelTween()

  if (!lenis) {
    window.scrollTo({ top: to, behavior: prefersReducedMotion() ? 'instant' : 'smooth' })
    return 0
  }

  // Part of the path inside the pinned journey, skipped when the jump leaves it.
  const gap = pinnedRange?.()
  let lo = 0
  let hi = 0
  if (gap && (to < gap.start || to > gap.end)) {
    lo = Math.max(Math.min(from, to), gap.start)
    hi = Math.min(Math.max(from, to), gap.end)
  }
  const skip = hi - lo > 2 ? hi - lo : 0
  const travel = Math.abs(to - from) - skip
  const vh = window.innerHeight || 800
  const duration = clamp(0.6 + 0.1 * (travel / vh), MIN_DURATION, MAX_DURATION)

  if (!skip) {
    lenis.scrollTo(to, { duration, easing: easeInOutCubic, force: true })
    return duration
  }

  const down = to > from
  const at = (v) => {
    if (down) {
      const y = from + v
      return y < lo ? y : y + skip
    }
    const y = from - v
    return y > hi ? y : y - skip
  }
  const t0 = performance.now()
  const step = (now) => {
    const t = Math.min(1, (now - t0) / (duration * 1000))
    lenis?.scrollTo(at(easeInOutCubic(t) * travel), { immediate: true, force: true })
    if (t < 1) tween.raf = requestAnimationFrame(step)
    else cancelTween()
  }
  tween = { raf: requestAnimationFrame(step) }
  // Any scrolling input from the user wins over the jump immediately.
  window.addEventListener('wheel', cancelTween, { capture: true, passive: true })
  window.addEventListener('touchstart', cancelTween, { capture: true, passive: true })
  window.addEventListener('pointerdown', cancelTween, true)
  window.addEventListener('keydown', onUserKey, true)
  emit({ type: 'start', crosses: true, to })
  return duration
}

// Every same-page link (#journey, #work, #top, the skip link...) glides via
// navigateTo and moves focus to its target, with or without Lenis.
export function installAnchorNavigation() {
  const onClick = (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) {
      return
    }
    const a = e.target.closest?.('a[href^="#"]')
    if (!a || a.target === '_blank') return
    const hash = a.getAttribute('href')
    if (hash.length < 2) return
    const el = resolve(hash)
    if (!el) return
    e.preventDefault()
    navigateTo(el, { focus: true })
    // Keep the address bar in step with a native jump; "top" and the skip link
    // just clear the fragment.
    if (hash === '#top' || hash === '#main') {
      if (location.hash) history.replaceState(null, '', location.pathname + location.search)
    } else if (hash !== location.hash) {
      history.pushState(null, '', hash)
    }
  }
  document.addEventListener('click', onClick)
  return () => document.removeEventListener('click', onClick)
}
