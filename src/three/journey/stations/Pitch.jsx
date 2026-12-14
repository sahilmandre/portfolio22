import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { useMerged } from '../mergeParts'
import { G, P, bucket, bakeAll, Baked, C } from './kit'
import { football, trainingCone } from '../../models'
import Cloth from './Cloth'

const PI = Math.PI

// Chapter 2 — district goalkeeper. A striped patch of pitch with its markings,
// a goal with a soft net behind him (he crouches on his line), the ball on the
// penalty spot, corner flags, training cones and his kit bag. Both path lanes
// cross the pitch itself, so nothing stands on it except the ball and cones.

// Pitch patch (station-local): x -PW/2..PW/2, z Z0..Z1.
const PW = 3.9
const Z0 = -0.64
const Z1 = 1.55
const GX = -0.25 // goal centre x: a touch left so he sits mid-goal from the camera
const GZ = -0.56 // goal line
const GW = 2.5 // between the posts
const GH = 1.4 // crossbar height
const ND = 0.56 // net depth
const SPOT = 0.72 // penalty spot z

function pitchTexture() {
  const D = Z1 - Z0
  const Wpx = 768
  const k = Wpx / PW
  const Hpx = Math.round(D * k)
  const cv = document.createElement('canvas')
  cv.width = Wpx
  cv.height = Hpx
  const g = cv.getContext('2d')
  const X = (x) => (x + PW / 2) * k
  const Y = (z) => (z - Z0) * k
  // mown stripes, parallel to the goal line
  const band = 0.3
  for (let i = 0; i * band < D; i++) {
    g.fillStyle = i % 2 ? '#6cbf83' : '#7ccb90'
    g.fillRect(0, i * band * k, Wpx, band * k + 1)
  }
  g.strokeStyle = '#f8fbf4'
  g.lineWidth = 0.035 * k
  g.lineJoin = 'round'
  g.lineCap = 'round'
  const inset = 0.08
  g.strokeRect(X(-PW / 2 + inset), Y(GZ), (PW - 2 * inset) * k, (Z1 - inset - GZ) * k)
  g.strokeRect(X(GX - 0.75), Y(GZ), 1.5 * k, 0.34 * k) // goal area
  g.strokeRect(X(GX - 1.45), Y(GZ), 2.9 * k, (SPOT + 0.24 - GZ) * k) // penalty area
  g.beginPath() // the "D"
  const boxFront = SPOT + 0.24
  const r = 0.42
  const a = Math.acos((boxFront - SPOT) / r)
  g.arc(X(GX), Y(SPOT), r * k, PI / 2 - a, PI / 2 + a)
  g.stroke()
  g.fillStyle = '#f8fbf4'
  g.beginPath()
  g.arc(X(GX), Y(SPOT), 0.04 * k, 0, PI * 2)
  g.fill()
  for (const sx of [-1, 1]) {
    // corner arcs
    g.beginPath()
    g.arc(X(sx * (PW / 2 - inset)), Y(GZ), 0.12 * k, sx < 0 ? 0 : PI / 2, sx < 0 ? PI / 2 : PI)
    g.stroke()
  }
  const tex = new THREE.CanvasTexture(cv)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  return tex
}

function pitchGeometry() {
  const r = 0.18
  const x0 = -PW / 2
  const x1 = PW / 2
  // shape y = -world z (the shape is laid flat with rotateX(-PI/2))
  const y0 = -Z1
  const y1 = -Z0
  const s = new THREE.Shape()
  s.moveTo(x0 + r, y0)
  s.lineTo(x1 - r, y0)
  s.absarc(x1 - r, y0 + r, r, -PI / 2, 0, false)
  s.lineTo(x1, y1 - r)
  s.absarc(x1 - r, y1 - r, r, 0, PI / 2, false)
  s.lineTo(x0 + r, y1)
  s.absarc(x0 + r, y1 - r, r, PI / 2, PI, false)
  s.lineTo(x0, y0 + r)
  s.absarc(x0 + r, y0 + r, r, PI, PI * 1.5, false)
  const g = new THREE.ShapeGeometry(s, 10)
  const pos = g.attributes.position
  const uv = g.attributes.uv
  for (let i = 0; i < pos.count; i++) uv.setXY(i, (pos.getX(i) - x0) / (x1 - x0), (pos.getY(i) - y0) / (y1 - y0))
  g.rotateX(-PI / 2)
  return g
}

// Net: a tiling grid texture on four panels, the back one bellied out a bit.
function netTexture() {
  const cv = document.createElement('canvas')
  cv.width = cv.height = 64
  const g = cv.getContext('2d')
  g.clearRect(0, 0, 64, 64)
  g.fillStyle = 'rgba(255,255,255,0.95)'
  g.fillRect(0, 0, 64, 6)
  g.fillRect(0, 0, 6, 64)
  const tex = new THREE.CanvasTexture(cv)
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  tex.anisotropy = 8
  return tex
}

function netGeometry() {
  const cell = 0.1
  const panel = (w, h, sx, sy, bulge, place) => {
    const g = new THREE.PlaneGeometry(w, h, sx, sy)
    const pos = g.attributes.position
    const uv = g.attributes.uv
    for (let i = 0; i < pos.count; i++) {
      const u = uv.getX(i)
      const v = uv.getY(i)
      uv.setXY(i, (u * w) / cell, (v * h) / cell)
      if (bulge) pos.setZ(i, -bulge * Math.sin(PI * u) * Math.sin(PI * v))
    }
    place(g)
    g.computeVertexNormals()
    return g
  }
  const top = 1.37
  const geos = [
    panel(GW, top, 12, 6, 0.07, (g) => g.translate(GX, top / 2, GZ - ND)),
    panel(GW, ND, 10, 2, 0, (g) => {
      g.rotateX(-PI / 2)
      g.translate(GX, top + 0.01, GZ - ND / 2)
    }),
    ...[-1, 1].map((s) =>
      panel(ND, top, 3, 6, 0, (g) => {
        g.rotateY(PI / 2)
        g.translate(GX + (s * GW) / 2, top / 2, GZ - ND / 2)
      })
    ),
  ]
  const out = mergeGeometries(geos)
  geos.forEach((g) => g.dispose())
  return out
}

function build() {
  const b = bucket()
  const white = '#fbfaff'
  const grey = '#d3d5e2'
  const pr = 0.045
  for (const s of [-1, 1]) {
    const x = GX + (s * GW) / 2
    b.body.push(
      P(G.cyl(pr, pr, GH, 18), white, [x, GH / 2, GZ]),
      P(G.sph(pr * 1.05, 16, 12), white, [x, GH, GZ]),
      P(G.cyl(0.022, 0.022, ND, 10), grey, [x, GH - 0.03, GZ - ND / 2], [PI / 2, 0, 0]),
      P(G.cyl(0.022, 0.022, GH - 0.03, 10), grey, [x, (GH - 0.03) / 2, GZ - ND]),
      P(G.cyl(0.02, 0.02, ND, 10), grey, [x, 0.02, GZ - ND / 2], [PI / 2, 0, 0]),
      // corner flag poles (the flags wave separately)
      P(G.cyl(0.014, 0.014, 0.62, 8), white, [s * 1.87, 0.31, GZ]),
      P(G.puck(0.04, 0.02, 0.008, 14), white, [s * 1.87, 0.01, GZ])
    )
  }
  b.body.push(
    P(G.cyl(pr, pr, GW, 24), white, [GX, GH, GZ], [0, 0, PI / 2]),
    P(G.cyl(0.022, 0.022, GW, 16), grey, [GX, GH - 0.03, GZ - ND], [0, 0, PI / 2]),
    P(G.cyl(0.02, 0.02, GW, 16), grey, [GX, 0.02, GZ - ND], [0, 0, PI / 2])
  )

  football(b, { x: GX + 0.02, y: 0.125, z: SPOT, r: 0.125 })

  trainingCone(b, { x: -1.45, z: 1.05 })
  trainingCone(b, { x: -1.12, z: 1.32 })
  trainingCone(b, { x: -1.75, z: 1.34 })

  // kit bag + water bottle by the right post
  b.body.push(
    P(G.cap(0.11, 0.3, 16), '#34406e', [1.72, 0.11, -1.0], [0, 0.35, PI / 2]),
    P(G.puck(0.108, 0.03, 0.012, 18), C.coral, [1.72 + 0.2 * Math.cos(0.35), 0.11, -1.0 - 0.2 * Math.sin(0.35)], [0, 0.35, PI / 2]),
    P(G.puck(0.108, 0.03, 0.012, 18), C.coral, [1.72 - 0.2 * Math.cos(0.35), 0.11, -1.0 + 0.2 * Math.sin(0.35)], [0, 0.35, PI / 2]),
    P(G.tor(0.1, 0.013, PI, 18, 6), C.coral, [1.72, 0.2, -1.0], [0, 0.35, 0]),
    P(G.puck(0.036, 0.2, 0.014, 16), '#9fcbf2', [1.98, 0.1, -0.66]),
    P(G.puck(0.026, 0.04, 0.01, 14), C.coral, [1.98, 0.215, -0.66])
  )
  return bakeAll(b)
}

export default function Pitch({ station }) {
  const geos = useMerged(build, [])
  const pitch = useMemo(() => ({ geo: pitchGeometry(), tex: pitchTexture() }), [])
  const net = useMemo(() => ({ geo: netGeometry(), tex: netTexture() }), [])
  useEffect(
    () => () => {
      pitch.geo.dispose()
      pitch.tex.dispose()
      net.geo.dispose()
      net.tex.dispose()
    },
    [pitch, net]
  )
  return (
    <group>
      <mesh geometry={pitch.geo} position={[0, 0.012, 0]} receiveShadow>
        <meshStandardMaterial map={pitch.tex} roughness={0.95} />
      </mesh>
      <Baked geos={geos} />
      <mesh geometry={net.geo} renderOrder={1}>
        <meshStandardMaterial map={net.tex} transparent depthWrite={false} side={THREE.DoubleSide} roughness={0.9} alphaTest={0.02} />
      </mesh>
      <Cloth
        w={0.22}
        h={0.15}
        positions={[
          [-1.87 + 0.012, 0.61, GZ],
          [1.87 + 0.012, 0.61, GZ],
        ]}
        worldX={station.x}
        hoist={C.butter}
        fly={C.orange}
        split={0.5}
        amp={0.025}
        speed={5.5}
      />
    </group>
  )
}
