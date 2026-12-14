import { Suspense, lazy, useCallback, useEffect, useState } from 'react'
import { useReducedMotion } from 'framer-motion'
import { SITE } from '../data/site'
import SocialLinks from '../components/SocialLinks'
import DeskTerminal from '../components/DeskTerminal'
import ErrorBoundary from '../components/ErrorBoundary'
import useInViewport from '../hooks/useInViewport'
import './Hero.css'

const HeroDeskCanvas = lazy(() => import('../three/HeroDeskCanvas'))

// No WebGL / scene crashed: the DOM terminal takes over, so tell the boot
// loader not to keep waiting for the 3D scene's first frames.
const releaseBootLoader = () => {
  window.__hero3dReady = true
  window.dispatchEvent(new Event('hero3d:ready'))
}

export default function Hero() {
  const reduce = useReducedMotion()
  const [wide, setWide] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(min-width: 900px)').matches
  )

  useEffect(() => {
    const mq = window.matchMedia('(min-width: 900px)')
    const onChange = () => setWide(mq.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  // Full 3D workspace on wide screens; on phones / reduced-motion the same
  // auto-typing terminal stands alone as DOM.
  const use3D = wide && !reduce
  // Pause the WebGL scene while the hero is scrolled out of view.
  const [stageRef, stageInView] = useInViewport({ rootMargin: '200px' })
  // The "drag to look around" hint retires once it has done its job.
  const [dragged, setDragged] = useState(false)
  const onInteract = useCallback(() => setDragged(true), [])
  const domTerminal = (
    <div className="hero__terminal-wrap">
      <DeskTerminal />
    </div>
  )

  return (
    <section className="hero" id="top">
      <div className="hero__orbs" aria-hidden="true">
        <span className="orb orb--1" />
        <span className="orb orb--2" />
        <span className="orb orb--3" />
      </div>

      <div className="container hero__grid">
        <div className="hero__intro-col">
          <p className="hero__intro">Hi, I'm</p>
          <h1 className="hero__name">Sahil Mandre</h1>
          <p className="hero__role">
            {SITE.role} <span className="hero__dot">·</span> Senior Analyst at Accenture
          </p>
          <p className="hero__tagline">{SITE.tagline}</p>

          <div className="hero__cta">
            <a href="#work" className="btn btn--primary">
              View my work
            </a>
            <a href={SITE.resume} className="btn btn--ghost" download>
              Download résumé
            </a>
          </div>

          <SocialLinks className="hero__socials" />
        </div>

        {/* Workspace: a 3D "me" coding at a desk. Drag to orbit / change the view. */}
        <div className="hero__workspace">
          {use3D ? (
            <div className="hero__stage" ref={stageRef}>
              <ErrorBoundary fallback={domTerminal} onError={releaseBootLoader}>
                <Suspense fallback={domTerminal}>
                  <HeroDeskCanvas active={stageInView} onInteract={onInteract} />
                </Suspense>
              </ErrorBoundary>
              <p className={`hero__hint${dragged ? ' hero__hint--done' : ''}`} aria-hidden="true">
                drag to look around
              </p>
            </div>
          ) : (
            domTerminal
          )}
        </div>
      </div>

      <a href="#journey" className="hero__scroll" aria-label="Scroll to journey">
        <span className="hero__scroll-text">Scroll</span>
        <span className="hero__scroll-line" aria-hidden="true" />
      </a>
    </section>
  )
}
