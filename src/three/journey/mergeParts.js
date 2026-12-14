import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

const _m = new THREE.Matrix4()
const _p = new THREE.Vector3()
const _q = new THREE.Quaternion()
const _e = new THREE.Euler()
const _s = new THREE.Vector3()
const _c = new THREE.Color()

// Bakes many copies of small primitives into ONE static geometry, so a row of
// trees / lamps / windows costs one draw call instead of one per piece.
// parts: [{ geometry, position: [x,y,z], rotation?: [x,y,z], scale?: number | [x,y,z],
//           color?: THREE.ColorRepresentation }]
// Geometry is cloned, never mutated. All parts must share one material; give
// parts a `color` (and the material `vertexColors`) to tint them individually —
// parts without one are white. Pass a geometry that already has a `color`
// attribute (e.g. from buildLathe) and no `color` to keep its own colours.
export function mergeParts(parts) {
  const anyColor = parts.some((p) => p.color !== undefined || p.geometry.attributes.color)
  const anyIndexed = parts.some((p) => p.geometry.index)
  const allUv = parts.every((p) => p.geometry.attributes.uv)
  const geos = parts.map(({ geometry, position, rotation = [0, 0, 0], scale = 1, color }) => {
    _p.fromArray(position)
    _q.setFromEuler(_e.set(rotation[0], rotation[1], rotation[2]))
    if (Array.isArray(scale)) _s.fromArray(scale)
    else _s.setScalar(scale)
    let g = geometry.clone().applyMatrix4(_m.compose(_p, _q, _s))
    // mergeGeometries needs every part to carry the same attributes.
    if (anyIndexed && !g.index) {
      const idx = new Array(g.attributes.position.count)
      for (let i = 0; i < idx.length; i++) idx[i] = i
      g.setIndex(idx)
    } else if (!anyIndexed && g.index) {
      const ng = g.toNonIndexed()
      g.dispose()
      g = ng
    }
    if (!allUv && g.attributes.uv) g.deleteAttribute('uv')
    if (anyColor && (color !== undefined || !g.attributes.color)) {
      _c.set(color ?? '#ffffff')
      const n = g.attributes.position.count
      const arr = new Float32Array(n * 3)
      for (let i = 0; i < n; i++) {
        arr[i * 3] = _c.r
        arr[i * 3 + 1] = _c.g
        arr[i * 3 + 2] = _c.b
      }
      g.setAttribute('color', new THREE.BufferAttribute(arr, 3))
    }
    return g
  })
  const merged = mergeGeometries(geos)
  geos.forEach((g) => g.dispose())
  return merged
}

const disposeAll = (v) => {
  if (!v) return
  if (v.isBufferGeometry) v.dispose()
  else if (Array.isArray(v)) v.forEach(disposeAll)
  else if (typeof v === 'object') Object.values(v).forEach(disposeAll)
}

// Memoised merge for components: `build` returns a geometry, or an object/array
// of them, all freed on unmount. (Template geometries are never rendered, so
// they hold no GPU memory.)
export function useMerged(build, deps) {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const geos = useMemo(build, deps)
  useEffect(() => () => disposeAll(geos), [geos])
  return geos
}
