export const THREE_D_MODELS = {
  heart: {
    id: 'heart',
    title: '3D Human Heart',
    labels: ['Aorta', 'Left ventricle', 'Right ventricle', 'Atrium'],
    aliases: ['heart', 'cardiac'],
  },
  brain: {
    id: 'brain',
    title: '3D Human Brain',
    labels: ['Cerebrum', 'Cerebellum', 'Brain stem'],
    aliases: ['brain', 'cerebrum', 'cerebellum'],
  },
  solar: {
    id: 'solar',
    title: '3D Solar System',
    labels: ['Sun', 'Inner planets', 'Outer planets', 'Orbit'],
    aliases: [
      'solar system',
      'solar',
      'planets',
      'planet',
      'sun and planets',
      'orbit',
    ],
  },
  cube: {
    id: 'cube',
    title: '3D Cube',
    labels: ['Edge', 'Face', 'Vertex'],
    aliases: ['cube'],
  },
}

const SHOW_WORDS =
  /\b(show|display|open|render|draw|generate|visuali[sz]e|make|bring|put)\b/

export function detect3DModel(text) {
  const value = String(text || '').toLowerCase()
  if (!value) return null

  const entries = Object.values(THREE_D_MODELS)
  for (const model of entries) {
    if (model.aliases.some((alias) => value.includes(alias))) {
      const explicit3D =
        /\b3d\b|\b3-d\b|three[- ]dimensional|interactive model|3d model/.test(value)
      if (explicit3D) return model

      const wantsVisual = SHOW_WORDS.test(value)
      const anatomy =
        model.id === 'heart' || model.id === 'brain'
          ? /\b(human|anatomy|anatomical|organ)\b/.test(value)
          : false

      if (model.id === 'solar' && wantsVisual) return model
      if (anatomy && wantsVisual) return model
    }
  }

  return null
}

export function modelById(id) {
  return THREE_D_MODELS[id] || THREE_D_MODELS.cube
}
