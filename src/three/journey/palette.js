// Art direction for the journey: a "stylized toy diorama".
// One source of truth so the character, islands, props and sky read as one
// world: soft, rounded, smooth-shaded forms in a pastel palette that sits
// inside the site's committed purple (bg #14121f, accents #7a63d2 -> #b266d2).
//
// Owner: the world/environment code. Character + station props import from
// here (read-only) and keep any extra one-off colours local.
//
// Tone mapping is Khronos "Neutral" everywhere (with and without the
// post-processing chain), which keeps these hexes close to what you see.

export const PALETTE = {
  // Brand
  violet: '#7a63d2',
  magenta: '#b266d2',
  accent: '#8b74e0',
  ink: '#14121f',

  // Ground / islands
  grass: '#a3dcae',
  grassDark: '#74c09a',
  grassLip: '#5ba886',
  soil: '#9a74a8', // plum-tinted earth just under the grass
  soilMid: '#7a5a96',
  soilDark: '#4f3a72',
  rock: '#b4a6dc', // pale lilac strata / stepping-stone sides
  path: '#f4e3c6',
  pathEdge: '#dcc39e',

  // Built things
  cream: '#f7eee0',
  lilac: '#cfc1f3',
  mint: '#bfe8d6',
  roof: '#e37f74',
  roofPlum: '#9a5b9e',
  wood: '#cc935f',
  woodDark: '#9c6b43',
  metal: '#d6d8e2',
  glass: '#a9d9ff',

  // Nature
  leaf: '#86cf9f',
  leafDark: '#56a27c',
  leafTeal: '#6cc4b0',
  leafLilac: '#c3b0f0',
  blossom: '#f4b6d2',
  trunk: '#9a6a52',
  flowerPink: '#ff9fc6',
  flowerSun: '#ffd27a',
  flowerWhite: '#fff6ee',
  cloud: '#f6f1ff',

  // Character (suggested; the character file may keep its own outfit colours)
  skin: '#e2aa84',
  hair: '#1f1824',
  glasses: '#1c1b24',

  // Light / emissive accents (use with toneMapped={false} to feed bloom)
  windowGlow: '#ffd49a',
  screenGlow: '#a796ff',
  lampGlow: '#ffcf8f',
}

// Sky across the story, sampled by scroll progress (0..1):
//   bright childhood morning -> clear day -> golden-hour college/coding ->
//   pink dusk for the first jobs -> deep-purple night for the present day.
// top/mid/horizon: the gradient above the horizon band. haze/deep: the soft
// "sea of air" below the islands. glow: the sun/moon halo; disc: its core.
// key/rim/hemi*: light colours matched to the sky at that moment.
export const SKY = [
  {
    p: 0.0,
    top: '#93a6f2',
    mid: '#bdb6f4',
    horizon: '#ffe0e2',
    haze: '#d9cbf3',
    deep: '#a597e0',
    glow: '#ffe6c4',
    disc: '#fff4e0',
    key: '#ffe6c6',
    rim: '#c7a6ff',
    hemiSky: '#e2e2ff',
    hemiGround: '#9a82b2',
    cloud: '#fbf6ff',
  },
  {
    p: 0.24,
    top: '#86a0f2',
    mid: '#b3c0f6',
    horizon: '#f6ecf6',
    haze: '#cfd0f4',
    deep: '#959fe2',
    glow: '#fff2dc',
    disc: '#fffaf0',
    key: '#fff4e4',
    rim: '#c8b0ff',
    hemiSky: '#e8eeff',
    hemiGround: '#9488ae',
    cloud: '#ffffff',
  },
  {
    p: 0.5,
    top: '#7f80e0',
    mid: '#c5a6ea',
    horizon: '#ffcdb0',
    haze: '#ecc4d8',
    deep: '#b394d0',
    glow: '#ffc98e',
    disc: '#ffe9c4',
    key: '#ffd6a2',
    rim: '#d4a0ff',
    hemiSky: '#e6d4f4',
    hemiGround: '#8c6a96',
    cloud: '#fde8f0',
  },
  {
    p: 0.72,
    top: '#4c3e9e',
    mid: '#9c6cc6',
    horizon: '#f6a0b4',
    haze: '#b880bc',
    deep: '#6e4c98',
    glow: '#ff9a86',
    disc: '#ffd0b0',
    key: '#ffae8c',
    rim: '#b07cff',
    hemiSky: '#c9a2dc',
    hemiGround: '#5e4476',
    cloud: '#e8b8d4',
  },
  {
    p: 1.0,
    top: '#100c28',
    mid: '#2a2064',
    horizon: '#523896',
    haze: '#35286c',
    deep: '#171236',
    glow: '#b8a8ff',
    disc: '#f2eeff',
    key: '#b4aaff',
    rim: '#9a6cff',
    hemiSky: '#6a5cb0',
    hemiGround: '#21183e',
    cloud: '#9886d4',
  },
]
