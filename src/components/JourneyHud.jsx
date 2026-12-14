import { memo, useEffect, useRef, useState } from 'react'
import { FiArrowDown } from 'react-icons/fi'
import { JOURNEY } from '../data/site'
import { journeyIcon } from '../lib/journeyIcons'
import { chapterCenter } from '../three/journey/journeyPath'
import './JourneyHud.css'

const TOTAL = JOURNEY.length
// Where each stop sits on the rail: the progress at the middle of its chapter,
// so the fill reaches a stop exactly when the boy is mid-scene there.
const STOPS = JOURNEY.map((_, i) => chapterCenter(i).toFixed(4))
// Short rail labels (the card carries the full titles).
const SHORT = {
  school: 'School',
  football: 'Goalkeeper',
  college: 'College',
  code: 'Learning to code',
  briefcase: 'V2 Venture Tech',
  building: 'TCS',
  spark: 'Accenture',
}
const short = (c) => SHORT[c.icon] || c.title

/**
 * DOM overlay for the pinned 3D journey: the current chapter's card, a rail of
 * chapter stops (fill = story progress), a skip control and the start hint.
 *
 * Journey.jsx owns the progress loop. It re-renders this only when the chapter
 * changes, and writes the continuous progress straight to the rail as `--p`
 * (via railRef) and hides the hint via hintRef — no per-frame React work.
 */
function JourneyHud({ chapter, railRef, hintRef, onSelect, onSkip }) {
  // Polite, unchatty announcements: only once a chapter has held for a moment,
  // so a quick pass through several chapters doesn't read each one out.
  const [said, setSaid] = useState('')
  const announced = useRef(chapter)
  useEffect(() => {
    if (chapter === announced.current) return
    const c = JOURNEY[chapter]
    const t = setTimeout(() => {
      announced.current = chapter
      setSaid(`Chapter ${chapter + 1} of ${TOTAL}: ${c.title}, ${c.place}, ${c.year}.`)
    }, 900)
    return () => clearTimeout(t)
  }, [chapter])

  return (
    <div className="jhud">
      <div className="jhud-dock">
        <button type="button" className="jhud-skip" onClick={onSkip} aria-label="Skip the journey">
          <span className="jhud-skip__long" aria-hidden="true">Skip the journey</span>
          <span className="jhud-skip__short" aria-hidden="true">Skip</span>
          <FiArrowDown aria-hidden="true" />
        </button>

        <ol className="jhud-card">
          {JOURNEY.map((c, i) => {
            const Icon = journeyIcon(c.icon)
            const state = i === chapter ? 'is-active' : i < chapter ? 'is-past' : 'is-next'
            return (
              <li
                key={c.title}
                className={`jhud-card__item ${state}`}
                aria-current={i === chapter ? 'step' : undefined}
              >
                <div className="jhud-card__meta">
                  <span className="jhud-card__icon" aria-hidden="true">
                    <Icon />
                  </span>
                  <span className="jhud-card__year">{c.year}</span>
                  <span className="jhud-card__count" aria-hidden="true">
                    {i + 1} / {TOTAL}
                  </span>
                </div>
                <h3 className="jhud-card__title">{c.title}</h3>
                <p className="jhud-card__place">{c.place}</p>
                <p className="jhud-card__blurb">{c.blurb}</p>
              </li>
            )
          })}
        </ol>

        <p className="jhud-hint" ref={hintRef} aria-hidden="true">
          <span className="jhud-hint__glyph">
            <span />
          </span>
          <span className="jhud-hint__text jhud-hint__text--wheel">Scroll to walk through my life</span>
          <span className="jhud-hint__text jhud-hint__text--touch">Swipe up to start walking</span>
        </p>
      </div>

      <nav className="jhud-rail" aria-label="Journey chapters" ref={railRef}>
        <span className="jhud-rail__track" aria-hidden="true">
          <span className="jhud-rail__fill" />
        </span>
        <ol className="jhud-rail__stops">
          {JOURNEY.map((c, i) => (
            <li key={c.title} className="jhud-rail__stop" style={{ '--at': STOPS[i], '--i': i }}>
              <button
                type="button"
                className={`jhud-rail__btn${i === chapter ? ' is-active' : ''}`}
                aria-current={i === chapter ? 'step' : undefined}
                aria-label={`${short(c)}: ${c.title}, ${c.year}`}
                onClick={() => onSelect(i)}
              >
                <span className="jhud-rail__dot" aria-hidden="true" />
                <span className="jhud-rail__label" aria-hidden="true">
                  {short(c)}
                </span>
              </button>
            </li>
          ))}
        </ol>
      </nav>

      <p className="sr-only" aria-live="polite">
        {said}
      </p>
    </div>
  )
}

export default memo(JourneyHud)
