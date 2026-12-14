// The life path: one floating island per chapter, strung along x with a gentle
// zigzag in z, and a keyframe timeline mapping scroll progress (0..1) ->
// position + action. Each island's top is flat at y=0 around [x, 0, z].

export const STATIONS = [
  { id: 'school', x: -30, z: 0.6, label: 'School', sub: 'Jabalpur · 2000–2017' },
  { id: 'football', x: -20, z: -1.4, label: 'Goalkeeper', sub: 'District team · 2009–2015' },
  { id: 'college', x: -10, z: 0.6, label: 'College', sub: 'RGPV Bhopal · 2017–2021' },
  { id: 'coding', x: 0, z: -1.6, label: 'Learning to code', sub: 'COVID 2020 · self-taught' },
  { id: 'v2', x: 10, z: 0.6, label: 'V2 Solutions', sub: 'Associate Developer · 2021' },
  { id: 'tcs', x: 20, z: -1.4, label: 'TCS', sub: 'System Engineer · 2021–2025' },
  { id: 'accenture', x: 30, z: 0.4, label: 'Accenture', sub: 'Senior Analyst · 2025–Now' },
]

const S = Object.fromEntries(STATIONS.map((s, i) => [s.id, i]))

// [progress, station index, action]. Dwell segments stay on one station
// (perform the action); walk segments move to the next. Dwells are wide so
// each chapter lingers.
const KF = [
  { p: 0.0, s: S.school, a: 'pickup' }, // bend + grab the fallen bag
  { p: 0.05, s: S.school, a: 'pickup' },
  { p: 0.11, s: S.school, a: 'idle' }, // stand at school (backpack on)
  { p: 0.18, s: S.football, a: 'walk' },
  { p: 0.26, s: S.football, a: 'goalkeeper' },
  { p: 0.33, s: S.college, a: 'walk' },
  { p: 0.41, s: S.college, a: 'graduate' },
  { p: 0.48, s: S.coding, a: 'walk' },
  { p: 0.56, s: S.coding, a: 'coding' },
  { p: 0.63, s: S.v2, a: 'walk' }, // suit on from here
  { p: 0.71, s: S.v2, a: 'working' },
  { p: 0.78, s: S.tcs, a: 'walk' },
  { p: 0.86, s: S.tcs, a: 'working' },
  { p: 0.93, s: S.accenture, a: 'walk' },
  { p: 1.0, s: S.accenture, a: 'working' },
]

const clamp = (v, a, b) => Math.min(b, Math.max(a, v))

// Returns where the boy is at a given scroll progress:
//   { x, z, action, moving, from, to, t }
// from/to: station indices of the leg (equal while dwelling); t: 0..1 along
// the walk (raw, un-eased; 0 while dwelling). The Stage uses from/to/t for the
// camera choreography.
export function sampleJourney(progress) {
  const p = clamp(progress, 0, 1)
  for (let i = 0; i < KF.length - 1; i++) {
    const a = KF[i]
    const b = KF[i + 1]
    if (p >= a.p && p <= b.p) {
      const t = b.p === a.p ? 0 : (p - a.p) / (b.p - a.p)
      const moving = b.s !== a.s
      // Walks ease in and out (smoothstep), so he sets off and arrives gently
      // instead of snapping between standing still and full walking speed.
      const e = moving ? t * t * (3 - 2 * t) : 0
      const A = STATIONS[a.s]
      const B = STATIONS[b.s]
      return {
        x: A.x + (B.x - A.x) * e,
        z: (A.z ?? 0) + ((B.z ?? 0) - (A.z ?? 0)) * e,
        action: moving ? 'walk' : b.a,
        moving,
        from: a.s,
        to: b.s,
        t: moving ? t : 0,
      }
    }
  }
  const last = KF[KF.length - 1]
  const L = STATIONS[last.s]
  return { x: L.x, z: L.z ?? 0, action: last.a, moving: false, from: last.s, to: last.s, t: 0 }
}

// Student era (backpack) — carried at school and again at college, but NOT during
// the football phase (he's in his goalkeeper kit then).
export function wearsBackpack(progress) {
  return (progress >= 0.05 && progress < 0.18) || (progress >= 0.33 && progress < 0.48)
}
// The fallen bag sits on the ground only until it's grabbed.
export function bagOnGround(progress) {
  return progress < 0.05
}
// Professional suit once he starts working (heading into V2 onward).
export function wearsSuit(progress) {
  return progress >= 0.6
}

// Outfit per life phase, so he changes clothes as he grows:
//   school uniform -> goalkeeper kit -> casual (college/coding) -> business suit.
export function outfitAt(progress) {
  const p = clamp(progress, 0, 1)
  if (p < 0.18) return 'school' // little kid in a school uniform
  if (p < 0.32) return 'goalie' // green goalkeeper jersey, gloves, shorts, socks
  if (p < 0.6) return 'casual' // college + learning to code
  return 'suit' // professional career (V2 / TCS / Accenture)
}

// Age 0..1 across the journey: a small child at school, fully grown by the time
// he starts his career. Drives the character's overall size + head proportions
// so the boy visibly becomes a man as he reaches each milestone (born 1997 →
// school toddler → football boy → college young-adult → working man).
export function ageAt(progress) {
  const p = clamp(progress, 0, 1)
  const a = Math.min(1, p / 0.6) // fully grown by the time he starts working
  return a * a * (3 - 2 * a) // smoothstep — childhood lingers, then he grows fast
}

// ---- Chapters (for the HUD / progress rail / soft snapping) -----------------
// Derived from STATIONS + KF, so they stay in sync if the timings change.
// A chapter's dwell = the progress range where the boy stands at that station.
const DWELLS = STATIONS.map((_, si) => {
  const ps = KF.filter((k) => k.s === si).map((k) => k.p)
  return { start: Math.min(...ps), end: Math.max(...ps) }
})
// Chapter i begins halfway through the walk that leads to station i.
const BOUNDS = DWELLS.map((d, i) => (i === 0 ? 0 : (DWELLS[i - 1].end + d.start) / 2))

// Index (0..STATIONS.length-1) of the chapter shown at this progress.
export function chapterAt(progress) {
  const p = clamp(progress, 0, 1)
  let i = 0
  while (i < BOUNDS.length - 1 && p >= BOUNDS[i + 1]) i++
  return i
}

// Progress at the middle of chapter i's dwell (where he is mid-action).
export function chapterCenter(i) {
  const d = DWELLS[clamp(i, 0, DWELLS.length - 1)]
  return (d.start + d.end) / 2
}

// Progress range [start, end] where he is standing at station i.
export function chapterDwell(i) {
  const d = DWELLS[clamp(i, 0, DWELLS.length - 1)]
  return [d.start, d.end]
}
