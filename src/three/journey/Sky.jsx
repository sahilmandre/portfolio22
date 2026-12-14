import { useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { rand } from './worldLayout'

// A gradient sky dome + soft glowing sun/moon, all in one cheap fragment
// shader on a big inside-out sphere that rides along with the camera.
// The "horizon" sits a little below eye level, so the bright horizon band and
// the low sun land inside the frame behind the islands, and below it the sky
// fades into a soft haze (there is no ground — the islands float).
const skyVert = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`
const skyFrag = /* glsl */ `
  uniform vec3 uTop;
  uniform vec3 uMid;
  uniform vec3 uHorizon;
  uniform vec3 uHaze;
  uniform vec3 uDeep;
  uniform vec3 uGlow;
  uniform vec3 uDisc;
  uniform vec3 uSunDir;
  uniform vec3 uCutDir;
  uniform float uSunSize;
  uniform float uGlowAmt;
  uniform float uCrescent;
  uniform float uHorizonY;
  varying vec3 vDir;

  float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }

  void main() {
    vec3 d = normalize(vDir);
    float h = d.y - uHorizonY;
    float up = max(h, 0.0);
    float dn = max(-h, 0.0);
    vec3 above = mix(uHorizon, uMid, smoothstep(0.0, 0.13, up));
    above = mix(above, uTop, smoothstep(0.07, 0.42, up));
    vec3 below = mix(uHorizon, uHaze, smoothstep(0.0, 0.16, dn));
    below = mix(below, uDeep, smoothstep(0.12, 0.75, dn));
    vec3 col = h >= 0.0 ? above : below;

    // Sun / moon: a wide soft halo, a warm wash along the horizon under it,
    // and a small HDR core (the only part bright enough to bloom).
    float ang = acos(clamp(dot(d, uSunDir), -1.0, 1.0));
    float halo = exp(-ang * ang / 0.05) * 0.5 + exp(-ang * ang / 0.006) * 0.55;
    float wash = exp(-ang * ang / 0.5) * (1.0 - smoothstep(0.0, 0.3, abs(h)));
    // (the moon keeps its glow close; only the sun washes the whole horizon)
    col += uGlow * (halo + wash * 0.3 * (1.0 - 0.75 * uCrescent)) * uGlowAmt;
    float disc = 1.0 - smoothstep(uSunSize * 0.82, uSunSize, ang);
    float cutAng = acos(clamp(dot(d, uCutDir), -1.0, 1.0));
    float cut = 1.0 - smoothstep(uSunSize * 0.8, uSunSize * 1.02, cutAng);
    disc *= 1.0 - cut * uCrescent;
    col = mix(col, uDisc * 1.8, disc);

    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    // dither: kills banding in the long, slow gradients (esp. at night)
    gl_FragColor.rgb += (hash(gl_FragCoord.xy) - 0.5) / 255.0;
  }
`

export function makeSkyUniforms() {
  const v = (x) => ({ value: x })
  return {
    uTop: v(new THREE.Color()),
    uMid: v(new THREE.Color()),
    uHorizon: v(new THREE.Color()),
    uHaze: v(new THREE.Color()),
    uDeep: v(new THREE.Color()),
    uGlow: v(new THREE.Color()),
    uDisc: v(new THREE.Color()),
    uSunDir: v(new THREE.Vector3(0, 0.2, -1).normalize()),
    uCutDir: v(new THREE.Vector3(0, 0.2, -1).normalize()),
    uSunSize: v(0.05),
    uGlowAmt: v(1),
    uCrescent: v(0),
    uHorizonY: v(-0.1),
    uNight: v(0),
  }
}

export function SkyDome({ uniforms }) {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms,
        vertexShader: skyVert,
        fragmentShader: skyFrag,
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
      }),
    [uniforms]
  )
  return (
    <mesh material={mat} renderOrder={-10} frustumCulled={false}>
      <sphereGeometry args={[150, 48, 32]} />
    </mesh>
  )
}

// Stars on a shell just inside the dome; they fade in with the night and
// twinkle gently. A touch over 1.0 in brightness so the bloom catches them.
const starVert = /* glsl */ `
  attribute float aSize;
  attribute float aPhase;
  uniform float uTime;
  uniform float uNight;
  uniform float uPixelRatio;
  uniform float uHorizonY;
  varying float vAlpha;
  void main() {
    vec3 d = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    float tw = 0.6 + 0.4 * sin(uTime * (0.7 + aPhase * 1.6) + aPhase * 40.0);
    vAlpha = uNight * tw * smoothstep(uHorizonY - 0.02, uHorizonY + 0.22, d.y);
    gl_PointSize = aSize * uPixelRatio * (0.75 + 0.35 * tw);
  }
`
const starFrag = /* glsl */ `
  uniform vec3 uColor;
  varying float vAlpha;
  void main() {
    float r = length(gl_PointCoord - 0.5) * 2.0;
    float a = 1.0 - smoothstep(0.0, 1.0, r);
    a *= a;
    gl_FragColor = vec4(uColor * 1.4, a * vAlpha);
  }
`

export function Stars({ count = 400, uniforms }) {
  const { geo, mat } = useMemo(() => {
    const r = rand(77)
    const pos = new Float32Array(count * 3)
    const size = new Float32Array(count)
    const phase = new Float32Array(count)
    for (let i = 0; i < count; i++) {
      // uniform on the upper part of the sphere (from just under the horizon)
      const y = -0.12 + Math.pow(r(), 0.8) * 1.05
      const a = r() * Math.PI * 2
      const rr = Math.sqrt(Math.max(0, 1 - y * y))
      pos.set([Math.cos(a) * rr * 140, y * 140, Math.sin(a) * rr * 140], i * 3)
      size[i] = 1.4 + Math.pow(r(), 6) * 3.2
      phase[i] = r()
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('aSize', new THREE.BufferAttribute(size, 1))
    g.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1))
    const m = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uNight: uniforms.uNight,
        uPixelRatio: { value: 1 },
        uHorizonY: uniforms.uHorizonY,
        uColor: { value: new THREE.Color('#f1ecff') },
      },
      vertexShader: starVert,
      fragmentShader: starFrag,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
    })
    return { geo: g, mat: m }
  }, [count, uniforms])

  useFrame((state) => {
    mat.uniforms.uTime.value = state.clock.elapsedTime
    mat.uniforms.uPixelRatio.value = state.gl.getPixelRatio()
  })

  return <points geometry={geo} material={mat} frustumCulled={false} renderOrder={-9} />
}
