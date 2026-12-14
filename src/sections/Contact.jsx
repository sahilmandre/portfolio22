import { useState } from 'react'
import { FiArrowUpRight, FiCheckCircle, FiAlertCircle } from 'react-icons/fi'
import { SITE } from '../data/site'
import Reveal from '../components/Reveal'
import './Contact.css'

const ENDPOINT = `https://formsubmit.co/ajax/${SITE.email}`
const TIMEOUT_MS = 15000

export default function Contact() {
  const [status, setStatus] = useState('idle') // idle | submitting | success | error
  const submitting = status === 'submitting'

  async function handleSubmit(e) {
    e.preventDefault()
    if (submitting) return
    const form = e.currentTarget
    setStatus('submitting')
    const data = Object.fromEntries(new FormData(form))
    // Don't leave the button stuck on "Sending…" if the network hangs
    const ctrl = new AbortController()
    const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS)
    try {
      const res = await fetch(ENDPOINT, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          ...data,
          _subject: 'New message from your portfolio',
          _template: 'table',
        }),
        signal: ctrl.signal,
      })
      // formsubmit can answer 200 with { success: "false", message } — treat that as a failure
      const json = await res.json().catch(() => null)
      const failed = json && String(json.success) === 'false'
      if (res.ok && !failed) {
        setStatus('success')
        form.reset()
      } else {
        setStatus('error')
      }
    } catch {
      setStatus('error')
    } finally {
      clearTimeout(timer)
    }
  }

  return (
    <section id="contact" className="section contact">
      <div className="container contact__grid">
        <div className="contact__intro">
          <Reveal as="h2" className="section__title">
            Let's build something
          </Reveal>
          <Reveal as="p" className="contact__lead" delay={0.06}>
            Have a project, a role, or just an idea worth chasing? Drop me a line —
            I read everything.
          </Reveal>
          <Reveal className="contact__direct" delay={0.12}>
            <a href={`mailto:${SITE.email}`} className="contact__email">
              {SITE.email} <FiArrowUpRight aria-hidden="true" />
            </a>
            <p className="contact__loc">{SITE.location}</p>
          </Reveal>
        </div>

        <Reveal
          as="form"
          className="contact__form"
          onSubmit={handleSubmit}
          aria-busy={submitting}
          delay={0.1}
        >
          <div className="field-row">
            <label className="field">
              <span>Name</span>
              <input
                type="text"
                name="name"
                placeholder="Your name"
                autoComplete="name"
                required
              />
            </label>
            <label className="field">
              <span>Email</span>
              <input
                type="email"
                name="email"
                placeholder="you@email.com"
                autoComplete="email"
                spellCheck={false}
                required
              />
            </label>
          </div>
          <label className="field">
            <span>Phone (optional)</span>
            <input type="tel" name="phone" placeholder="+91 ..." autoComplete="tel" />
          </label>
          <label className="field">
            <span>Message</span>
            <textarea
              name="message"
              rows="5"
              placeholder="Tell me a little about it…"
              required
            />
          </label>

          <button
            type="submit"
            className="btn btn--primary contact__submit"
            disabled={submitting}
          >
            {submitting ? 'Sending…' : 'Send message'}
            <FiArrowUpRight aria-hidden="true" />
          </button>

          <div className="contact__status" role="status" aria-live="polite">
            {status === 'success' && (
              <p className="status status--ok">
                <FiCheckCircle aria-hidden="true" />
                <span>
                  Thanks! Your message is on its way. I'll get back to you soon.
                </span>
              </p>
            )}
            {status === 'error' && (
              <p className="status status--err">
                <FiAlertCircle aria-hidden="true" />
                <span>
                  Something went wrong. Please email me directly at{' '}
                  <a href={`mailto:${SITE.email}`}>{SITE.email}</a>.
                </span>
              </p>
            )}
          </div>
        </Reveal>
      </div>
    </section>
  )
}
