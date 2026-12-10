/**
 * OraSketch visual asset registry.
 *
 * Single source of truth for the educational assets the app can render. Each
 * entry records what the asset is, which topics it covers, how it should be
 * rendered, where it came from and which interactions it supports. The visual
 * resolver walks the fallback chain:
 *
 *   exact 3D model -> accurate SVG diagram -> quality educational image
 *   -> clearly reported unavailable asset
 *
 * Keep every path local so QR/LAN sessions work without internet access.
 */

const BASE = import.meta.env.BASE_URL || '/'

export const ASSET_TYPES = {
  MODEL_3D: '3D_MODEL',
  DIAGRAM: 'DIAGRAM',
  IMAGE: 'IMAGE',
  UNAVAILABLE: 'UNAVAILABLE',
}

export const MODEL_ASSETS = [
  {
    id: 'heart',
    title: '3D Human Heart',
    topic: 'Human Heart',
    subject: 'Biology',
    assetType: ASSET_TYPES.MODEL_3D,
    format: 'GLB',
    description: 'Anatomical human heart with atria, ventricles and aorta.',
    aliases: ['heart', 'cardiac', 'human heart', 'anatomical heart'],
    labels: ['Aorta', 'Left ventricle', 'Right ventricle', 'Right atrium'],
    source: {
      name: 'Mint Modeler',
      license: 'CC0 1.0',
      url: 'https://mint.gg/free-3d-models/anatomical-human-heart',
    },
    modelPath: `${BASE}models/heart.glb`,
    // Kept in sync with public/ASSETS.md
    file: 'public/models/heart.glb',
    renderer: 'gltf',
    materialMode: 'heart',
    maxSize: 2.3,
    rotation: [0, 0.3, 0],
    camera: {
      position: [0, 0.1, 4.4],
      target: [0, 0, 0],
      minDistance: 2.6,
      maxDistance: 8,
    },
    interactions: [
      'rotate',
      'zoom',
      'drag',
      'resize',
      'reset',
      'auto-rotate',
      'lighting',
    ],
    fallback: { assetType: ASSET_TYPES.DIAGRAM, topic: 'human heart' },
  },
  {
    id: 'brain',
    title: '3D Human Brain',
    topic: 'Human Brain',
    subject: 'Biology',
    assetType: ASSET_TYPES.MODEL_3D,
    format: 'GLB',
    description:
      'Region-segmented anatomical brain including lobes, cerebellum and brainstem.',
    aliases: ['brain', 'human brain', 'cerebrum', 'cerebellum', 'brainstem'],
    labels: ['Frontal lobe', 'Parietal lobe', 'Temporal lobe', 'Cerebellum'],
    source: {
      name: 'OrganUI / BodyParts3D (DBCLS)',
      license: 'CC BY 4.0',
      url: 'https://github.com/organui/brain-3d',
    },
    modelPath: `${BASE}models/brain.glb`,
    file: 'public/models/brain.glb',
    renderer: 'gltf',
    materialMode: 'brain',
    maxSize: 2.55,
    rotation: [0.06, 0.72, 0],
    camera: {
      position: [0, 0.45, 4.7],
      target: [0, 0, 0],
      minDistance: 2.6,
      maxDistance: 8,
    },
    interactions: [
      'rotate',
      'zoom',
      'drag',
      'resize',
      'reset',
      'auto-rotate',
      'lighting',
    ],
    fallback: { assetType: ASSET_TYPES.DIAGRAM, topic: 'human brain' },
  },
  {
    id: 'skeleton',
    title: '3D Human Skeleton',
    topic: 'Human Skeleton',
    subject: 'Biology',
    assetType: ASSET_TYPES.MODEL_3D,
    format: 'GLB',
    description: 'Full-body human skeleton model for anatomy teaching.',
    aliases: [
      'skeleton',
      'human skeleton',
      'skeletal system',
      'bones',
      'skull and bones',
    ],
    labels: ['Skull', 'Rib cage', 'Spine', 'Pelvis', 'Femur'],
    source: {
      name: 'Quaternius',
      license: 'CC0 1.0',
      url: 'https://poly.pizza/m/wODZYCgX5Z',
    },
    modelPath: `${BASE}models/skeleton.glb`,
    file: 'public/models/skeleton.glb',
    renderer: 'gltf',
    maxSize: 3.1,
    rotation: [0, 0.22, 0],
    camera: {
      position: [0, 0.2, 5.1],
      target: [0, 0, 0],
      minDistance: 3,
      maxDistance: 9,
    },
    interactions: [
      'rotate',
      'zoom',
      'drag',
      'resize',
      'reset',
      'auto-rotate',
      'lighting',
    ],
    fallback: { assetType: ASSET_TYPES.IMAGE, topic: 'human skeleton anatomy' },
  },
  {
    id: 'car',
    title: '3D Car',
    topic: 'Car',
    subject: 'Engineering',
    assetType: ASSET_TYPES.MODEL_3D,
    format: 'GLB',
    description: 'Interactive car model with wheels, chassis and body.',
    aliases: [
      'car',
      'automobile',
      'vehicle',
      'sedan',
      'sports car',
      'hatchback',
    ],
    labels: ['Wheel', 'Body', 'Windshield', 'Headlight'],
    source: {
      name: 'Poly by Google',
      license: 'CC BY 3.0',
      url: 'https://poly.pizza/m/75h3mi6uHuC',
    },
    modelPath: `${BASE}models/car.glb`,
    file: 'public/models/car.glb',
    renderer: 'gltf',
    maxSize: 2.85,
    rotation: [0, -0.62, 0],
    camera: {
      position: [0, 0.9, 5.4],
      target: [0, 0, 0],
      minDistance: 3.2,
      maxDistance: 10,
    },
    interactions: [
      'rotate',
      'zoom',
      'drag',
      'resize',
      'reset',
      'auto-rotate',
      'lighting',
    ],
    fallback: { assetType: ASSET_TYPES.IMAGE, topic: 'car automobile' },
  },
  {
    id: 'pen',
    title: '3D Pen',
    topic: 'Pen',
    subject: 'General',
    assetType: ASSET_TYPES.MODEL_3D,
    format: 'GLB',
    description: 'Interactive ballpoint pen model with cap, barrel and tip.',
    aliases: ['pen', 'ballpoint', 'ballpoint pen', 'writing pen'],
    labels: ['Cap', 'Barrel', 'Grip', 'Tip'],
    source: {
      name: 'Poly by Google',
      license: 'CC BY 3.0',
      url: 'https://poly.pizza/m/c8-OE_JtLxV',
    },
    modelPath: `${BASE}models/pen.glb`,
    file: 'public/models/pen.glb',
    renderer: 'gltf',
    maxSize: 2.9,
    rotation: [0, 0.15, -0.24],
    camera: {
      position: [0, 0.2, 4.9],
      target: [0, 0, 0],
      minDistance: 2.8,
      maxDistance: 9,
    },
    interactions: [
      'rotate',
      'zoom',
      'drag',
      'resize',
      'reset',
      'auto-rotate',
      'lighting',
    ],
    fallback: { assetType: ASSET_TYPES.IMAGE, topic: 'pen stationery' },
  },
  {
    id: 'solar',
    title: '3D Solar System',
    topic: 'Solar System',
    subject: 'Astronomy',
    assetType: ASSET_TYPES.MODEL_3D,
    format: 'Procedural + JPG textures',
    description:
      'Sun and eight planets on animated orbits with NASA-derived 2K textures.',
    aliases: [
      'solar system',
      'solar',
      'planets',
      'planet',
      'sun and planets',
      'orbit',
      'eight planets',
    ],
    labels: ['Sun', 'Inner planets', 'Outer planets', 'Orbit'],
    source: {
      name: 'Solar System Scope textures',
      license: 'CC BY 4.0',
      url: 'https://www.solarsystemscope.com/textures/',
    },
    modelPath: `${BASE}textures/planets/`,
    file: 'public/textures/planets/',
    renderer: 'solar',
    maxSize: 3.8,
    rotation: [0, 0.2, 0],
    camera: {
      position: [0, 5.4, 8.3],
      target: [0, 0, 0],
      minDistance: 5,
      maxDistance: 16,
    },
    interactions: [
      'rotate',
      'zoom',
      'drag',
      'resize',
      'reset',
      'auto-rotate',
      'lighting',
    ],
    fallback: { assetType: ASSET_TYPES.DIAGRAM, topic: 'solar system' },
  },
  {
    id: 'cube',
    title: '3D Cube',
    topic: 'Cube',
    subject: 'Mathematics',
    assetType: ASSET_TYPES.MODEL_3D,
    format: 'Procedural',
    description: 'Edge-highlighted 3D cube for geometry teaching.',
    aliases: ['cube', '3d cube', 'cuboid'],
    labels: ['Edge', 'Face', 'Vertex'],
    source: { name: 'OraSketch', license: 'Project asset', url: '' },
    modelPath: '',
    file: '',
    renderer: 'cube',
    maxSize: 1.85,
    rotation: [0.32, 0.58, 0],
    camera: {
      position: [3.1, 2.2, 4.2],
      target: [0, 0, 0],
      minDistance: 2.6,
      maxDistance: 9,
    },
    interactions: [
      'rotate',
      'zoom',
      'drag',
      'resize',
      'reset',
      'auto-rotate',
      'lighting',
    ],
    fallback: { assetType: ASSET_TYPES.DIAGRAM, topic: 'cube' },
  },
]

export const DIAGRAM_ASSETS = [
  {
    id: 'square',
    title: 'Square',
    topic: 'square',
    subject: 'Mathematics',
    aliases: ['square'],
    builder: 'square',
    interactions: ['whiteboard', 'export'],
    fallback: { assetType: ASSET_TYPES.IMAGE, topic: 'square geometry' },
  },
  {
    id: 'rectangle',
    title: 'Rectangle',
    topic: 'rectangle',
    subject: 'Mathematics',
    aliases: ['rectangle', 'oblong'],
    builder: 'rectangle',
    interactions: ['whiteboard', 'export'],
    fallback: { assetType: ASSET_TYPES.IMAGE, topic: 'rectangle geometry' },
  },
  {
    id: 'circle',
    title: 'Circle',
    topic: 'circle',
    subject: 'Mathematics',
    aliases: ['circle'],
    builder: 'circle',
    interactions: ['whiteboard', 'export'],
    fallback: { assetType: ASSET_TYPES.IMAGE, topic: 'circle geometry' },
  },
  {
    id: 'triangle',
    title: 'Triangle',
    topic: 'triangle',
    subject: 'Mathematics',
    aliases: ['triangle'],
    builder: 'triangle',
    interactions: ['whiteboard', 'export'],
    fallback: { assetType: ASSET_TYPES.IMAGE, topic: 'triangle geometry' },
  },
  {
    id: 'heart-diagram',
    title: 'Heart Diagram',
    topic: 'human heart',
    subject: 'Biology',
    aliases: ['heart diagram', 'heart structure', 'heart anatomy'],
    builder: 'heart',
    interactions: ['whiteboard', 'export'],
    fallback: { assetType: ASSET_TYPES.IMAGE, topic: 'human heart anatomy' },
  },
  {
    id: 'brain-diagram',
    title: 'Brain Diagram',
    topic: 'human brain',
    subject: 'Biology',
    aliases: ['brain diagram', 'brain structure', 'brain anatomy'],
    builder: 'brain',
    interactions: ['whiteboard', 'export'],
    fallback: { assetType: ASSET_TYPES.IMAGE, topic: 'human brain anatomy' },
  },
  {
    id: 'photosynthesis',
    title: 'Photosynthesis',
    topic: 'photosynthesis',
    subject: 'Biology',
    aliases: ['photosynthesis'],
    builder: 'photosynthesis',
    interactions: ['whiteboard', 'export'],
    fallback: { assetType: ASSET_TYPES.IMAGE, topic: 'photosynthesis diagram' },
  },
  {
    id: 'water-cycle',
    title: 'Water Cycle',
    topic: 'water cycle',
    subject: 'Geography',
    aliases: ['water cycle', 'hydrologic cycle'],
    builder: 'water_cycle',
    interactions: ['whiteboard', 'export'],
    fallback: { assetType: ASSET_TYPES.IMAGE, topic: 'water cycle diagram' },
  },
  {
    id: 'solar-diagram',
    title: 'Solar System Diagram',
    topic: 'solar system',
    subject: 'Astronomy',
    aliases: ['solar system diagram', 'planets diagram', 'orbit diagram'],
    builder: 'solar_system',
    interactions: ['whiteboard', 'export'],
    fallback: { assetType: ASSET_TYPES.IMAGE, topic: 'solar system diagram' },
  },
  {
    id: 'plant-cell',
    title: 'Plant Cell',
    topic: 'plant cell',
    subject: 'Biology',
    aliases: ['plant cell'],
    builder: 'plant_cell',
    interactions: ['whiteboard', 'export'],
    fallback: { assetType: ASSET_TYPES.IMAGE, topic: 'plant cell diagram' },
  },
  {
    id: 'atom',
    title: 'Atom',
    topic: 'atom',
    subject: 'Chemistry',
    aliases: ['atom', 'atomic structure'],
    builder: 'atom',
    interactions: ['whiteboard', 'export'],
    fallback: { assetType: ASSET_TYPES.IMAGE, topic: 'atom diagram' },
  },
  {
    id: 'flowchart',
    title: 'Flowchart',
    topic: 'flowchart',
    subject: 'Computer Science',
    aliases: ['flowchart', 'flow chart', 'process diagram', 'algorithm'],
    builder: 'flowchart',
    interactions: ['whiteboard', 'export'],
    fallback: { assetType: ASSET_TYPES.IMAGE, topic: 'flowchart diagram' },
  },
  {
    id: 'graph',
    title: 'Graph',
    topic: 'graph',
    subject: 'Mathematics',
    aliases: ['graph', 'plot', 'parabola', 'function graph'],
    builder: 'graph',
    interactions: ['whiteboard', 'export'],
    fallback: { assetType: ASSET_TYPES.IMAGE, topic: 'mathematics graph' },
  },
]

export const ASSET_REGISTRY = [...MODEL_ASSETS, ...DIAGRAM_ASSETS]

const IMAGE_ONLY_WORDS = /\b(picture|photo|photograph|image|jpeg|png)\s+of\b/
const DIAGRAM_WORDS = /\b(diagram|schematic|chart|drawing|labelled|labeled)\b/
const EXPLICIT_3D = /\b3d\b|\b3-d\b|three[- ]dimensional|interactive model|3d model/
const VISUAL_VERB =
  /\b(show|display|open|render|draw|generate|visuali[sz]e|make|bring|put|place|load)\b/

export function normalizeAssetText(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
}

export function assetById(id) {
  return ASSET_REGISTRY.find((asset) => asset.id === id) || null
}

export function getModelAsset(id) {
  return MODEL_ASSETS.find((asset) => asset.id === id) || MODEL_ASSETS[0]
}

/**
 * Decide whether a command asks for one of the registered 3D models.
 * Explicit "picture of" / "diagram of" requests deliberately fall through so
 * the image or SVG branch wins instead of forcing a 3D model.
 */
export function find3DModelRequest(text) {
  const value = normalizeAssetText(text)
  if (!value) return null
  if (IMAGE_ONLY_WORDS.test(value)) return null
  if (DIAGRAM_WORDS.test(value) && !EXPLICIT_3D.test(value)) return null

  const wantsVisual = VISUAL_VERB.test(value) || EXPLICIT_3D.test(value)
  if (!wantsVisual) return null

  const matches = []
  for (const asset of MODEL_ASSETS) {
    for (const alias of asset.aliases) {
      if (value.includes(alias)) {
        matches.push({ asset, alias })
      }
    }
  }
  if (!matches.length) return null
  // Prefer the most specific alias ("human heart" over "heart").
  matches.sort((left, right) => right.alias.length - left.alias.length)
  return matches[0].asset
}

export function findDiagramAsset(text) {
  const value = normalizeAssetText(text)
  if (!value) return null
  const matches = []
  for (const asset of DIAGRAM_ASSETS) {
    for (const alias of asset.aliases) {
      if (value.includes(alias)) matches.push({ asset, alias })
    }
  }
  if (!matches.length) return null
  matches.sort((left, right) => right.alias.length - left.alias.length)
  return matches[0].asset
}

export function assetSummary(asset) {
  if (!asset) return null
  return {
    id: asset.id,
    topic: asset.topic,
    subject: asset.subject,
    assetType: asset.assetType || ASSET_TYPES.DIAGRAM,
    format: asset.format || 'SVG',
    source: asset.source || null,
    interactions: asset.interactions || [],
  }
}
