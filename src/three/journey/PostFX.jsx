import { useEffect, useRef } from 'react'
import { useThree } from '@react-three/fiber'
import { EffectComposer, Bloom, Vignette, ToneMapping, TiltShift2 } from '@react-three/postprocessing'
import { ToneMappingMode } from 'postprocessing'
import { HalfFloatType } from 'three'
import { framing } from './framing'

// Post-processing for the desktop tiers (mobile / low tier renders straight to
// the canvas with native MSAA and renderer tone mapping instead).
//   level 2 (desktop default): soft bloom on emissives (windows, screens,
//            lamps, stars, sun core) + a gentle tilt-shift: the classic
//            miniature cue — a crisp band through the boy, the near lawn and
//            far sky softly out of focus
//   level 1 (after sustained frame drops): MSAA + tone mapping + vignette
// Every level ends in the same Neutral tone mapping the no-composer path uses,
// so switching tiers never changes the colours.
// (N8AO ambient occlusion was trialled and left out: ~25% more frame time and
// ~65 kB gzip of blue-noise data for a subtle gain on these soft-lit toys.)
const TILT = { blur: 0.1, taper: 0.34, samples: 8 }

export default function PostFX({ level = 2 }) {
  const composer = useRef()
  const size = useThree((s) => s.size)
  const v = framing(size.width, size.height).focusV
  // Dither the final pass: the long, slow sky gradients band in 8-bit otherwise.
  useEffect(() => {
    composer.current?.passes?.forEach((p) => {
      if ('dithering' in p) p.dithering = true
    })
  }, [level])

  return (
    <EffectComposer ref={composer} multisampling={4} frameBufferType={HalfFloatType}>
      {/* separable: one horizontal + one vertical pass */}
      {level >= 2 ? <TiltShift2 {...TILT} start={[0, v]} end={[1, v]} direction={[1, 0]} /> : null}
      {level >= 2 ? <TiltShift2 {...TILT} start={[0, v]} end={[1, v]} direction={[0, 1]} /> : null}
      {level >= 2 ? (
        <Bloom mipmapBlur luminanceThreshold={1.05} luminanceSmoothing={0.25} intensity={0.75} radius={0.72} levels={7} />
      ) : null}
      <ToneMapping mode={ToneMappingMode.NEUTRAL} />
      <Vignette offset={0.32} darkness={0.48} />
    </EffectComposer>
  )
}
