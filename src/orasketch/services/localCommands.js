import { detect3DModel } from './threeDModels'

const SHOW_VERB = /\b(show|display|place|put|move|send|bring|switch|go|open)\b/
const MOVE_VERB = /\b(move|shift|place|position|push|drag|bring|put|nudge)\b/

function anyModelMention(value) {
  if (/\bheart\b|\bcardiac\b/.test(value)) return 'heart'
  if (/\bbrain\b|\bcerebrum\b|\bcerebellum\b/.test(value)) return 'brain'
  if (/\bskeleton\b|\bskeletal\b/.test(value)) return 'skeleton'
  if (/\bsolar\b|\bplanets?\b|\borbits?\b/.test(value)) return 'solar'
  if (/\bcube\b|\bcuboid\b/.test(value)) return 'cube'
  if (/\bcar\b|\bautomobile\b|\bvehicle\b|\bsedan\b/.test(value)) return 'car'
  if (/\bpen\b|\bballpoint\b/.test(value)) return 'pen'
  return null
}

/**
 * Resolve commands that can be handled instantly in the browser without a
 * backend round-trip. Returning null falls through to the existing AI command
 * service so the original diagram/image pipeline stays intact.
 */
export function resolveLocalCommand(text, context = {}) {
  const value = String(text || '').toLowerCase().trim()
  if (!value) return null

  const hasVisual = Boolean(context.hasVisual)
  const has3DVisual = Boolean(context.has3DVisual)
  const explicit3D = /\b3d\b|\b3-d\b|three[- ]dimensional|interactive model/.test(
    value,
  )
  const modelMention = anyModelMention(value)
  const model = detect3DModel(value)

  // A generic "reset the visual/overlay/frame" must reset the overlay frame,
  // not the camera inside a 3D model.
  if (
    has3DVisual &&
    /\breset\b/.test(value) &&
    /\b(visual|overlay|frame|position|size|placement|layout)\b/.test(value) &&
    !/\bmodel\b/.test(value)
  ) {
    return { kind: 'reset' }
  }

  const modelAction =
    (/\b(rotate|spin|turn|zoom|reset|auto.?rotate|stop rotating|closer)\b/.test(
      value,
    ) &&
      (Boolean(modelMention) ||
        /\bmodel\b/.test(value) ||
        explicit3D ||
        (has3DVisual && /\b(it|this|that|visual)\b/.test(value)))) ||
    (has3DVisual &&
      /\b(zoom in|zoom into|zoom out|rotate|spin|turn|reset|auto.?rotate|stop rotating)\b/.test(
        value,
      ))

  if (modelAction) {
    if (!has3DVisual) {
      const requested = model || (modelMention ? detect3DModel(`show ${modelMention}`) : null)
      if (requested) return { kind: 'show3d', model: requested }
      return null
    }
    if (/\b(reset|recenter|center)\b/.test(value)) {
      return { kind: 'modelReset' }
    }
    if (/\b(auto.?rotate|stop rotating|keep rotating|spin on)\b/.test(value)) {
      return { kind: 'modelAutoRotate' }
    }
    if (/\b(zoom out|smaller|farther|back up)\b/.test(value)) {
      return { kind: 'modelZoom', factor: 0.8 }
    }
    if (/\b(zoom in|zoom into|closer|magnify)\b/.test(value)) {
      return { kind: 'modelZoom', factor: 1.25 }
    }
    if (/\b(rotate|spin|turn)\b/.test(value)) {
      return { kind: 'modelRotate', x: 0.12, y: 0.7 }
    }
  }

  if (model) {
    return { kind: 'show3d', model }
  }

  if (
    /\b(start|turn on|open|enable|switch on)\b.*\bcamera\b/.test(value) ||
    /\bcamera on\b/.test(value)
  ) {
    return { kind: 'startCamera' }
  }

  if (
    /\b(stop|turn off|close|disable|switch off)\b.*\bcamera\b/.test(value) ||
    /\bcamera off\b/.test(value)
  ) {
    return { kind: 'stopCamera' }
  }

  if (
    /\b(share|qr|pair)\b/.test(value) &&
    /\b(session|class|screen|link|code|qr|students?)\b/.test(value)
  ) {
    return { kind: 'share' }
  }

  const destinationCamera = /\b(camera|overlay|camera overlay)\b/.test(value)
  const destinationWhiteboard = /\b(whiteboard|board)\b/.test(value)
  const refersToVisual =
    /\b(diagram|visual|overlay|image|it|this|that|model)\b/.test(value)
  const switchOnly = /\bswitch\b|\bgo\b|\btake me\b/.test(value)
  const wantsDestination =
    SHOW_VERB.test(value) ||
    value === 'camera overlay' ||
    value === 'whiteboard' ||
    value === 'camera'

  if (
    destinationCamera &&
    wantsDestination &&
    !destinationWhiteboard &&
    (refersToVisual || switchOnly || value === 'camera overlay' || value === 'camera')
  ) {
    return { kind: 'camera' }
  }
  if (
    destinationWhiteboard &&
    wantsDestination &&
    !destinationCamera &&
    (refersToVisual || switchOnly || value === 'whiteboard')
  ) {
    return { kind: 'whiteboard' }
  }

  if (/\b(clear|erase|wipe)\b.*\b(canvas|board|whiteboard|everything|visuals?)\b/.test(value)) {
    return { kind: 'clear' }
  }

  if (
    /\b(remove|delete|get rid of|take away)\b/.test(value) &&
    /\b(visual|diagram|image|overlay|model|it|this|that)\b/.test(value)
  ) {
    return { kind: 'remove' }
  }

  if (
    /\b(hide|dismiss|minimi[sz]e)\b/.test(value) &&
    /\b(visual|diagram|image|overlay|model|it|this|that)\b/.test(value)
  ) {
    return { kind: 'hide' }
  }

  if (
    /\b(show|unhide|restore|bring back)\b/.test(value) &&
    /\b(hidden|visual|diagram|image|overlay)\b/.test(value) &&
    !/\b(a|an|new|of)\b/.test(value)
  ) {
    return hasVisual ? { kind: 'show' } : null
  }

  if (
    /\breset\b/.test(value) &&
    /\b(visual|diagram|overlay|position|size|frame|layout|placement)\b/.test(value)
  ) {
    return { kind: 'reset' }
  }

  if (
    /\b(larger|bigger|increase|grow|scale up|enlarge)\b/.test(value) ||
    /\bmake\b.*\b(bigger|larger)\b/.test(value)
  ) {
    return hasVisual ? { kind: 'resize', factor: 1.18 } : null
  }

  if (/\b(smaller|shrink|decrease|scale down|reduce)\b/.test(value)) {
    return hasVisual ? { kind: 'resize', factor: 0.84 } : null
  }

  if (
    hasVisual &&
    /\b(zoom in|zoom into)\b/.test(value) &&
    !has3DVisual
  ) {
    return { kind: 'resize', factor: 1.2 }
  }

  if (
    hasVisual &&
    /\b(zoom out)\b/.test(value) &&
    !has3DVisual
  ) {
    return { kind: 'resize', factor: 0.84 }
  }

  const direction =
    (/\b(left)\b/.test(value) && /\b(move|shift|push|drag|nudge|bring|put|position)\b/.test(value)
      ? 'left'
      : null) ||
    (/\b(right)\b/.test(value) && /\b(move|shift|push|drag|nudge|bring|put|position)\b/.test(value)
      ? 'right'
      : null) ||
    (/\b(up|top)\b/.test(value) && MOVE_VERB.test(value) ? 'up' : null) ||
    (/\b(down|bottom)\b/.test(value) && MOVE_VERB.test(value) ? 'down' : null)

  if (direction) {
    if (!hasVisual) return null
    if (direction === 'left') return { kind: 'move', dx: -60, dy: 0 }
    if (direction === 'right') return { kind: 'move', dx: 60, dy: 0 }
    if (direction === 'up') return { kind: 'move', dx: 0, dy: -60 }
    return { kind: 'move', dx: 0, dy: 60 }
  }

  if (hasVisual && /\b(rotate|tilt)\b/.test(value)) {
    return { kind: 'rotate', degrees: 90 }
  }

  return null
}
