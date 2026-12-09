const STORAGE_KEY = 'orasketch.settings.v1'

const DEFAULTS = {
  cameraLayout: 'split',
  defaultDisplayMode: 'WHITEBOARD',
  showCommandSuggestions: true,
}

const CAMERA_LAYOUT_ALIASES = {
  full: 'camera',
  pip: 'whiteboard',
}

const CAMERA_LAYOUTS = new Set(['split', 'camera', 'whiteboard'])

export function getSettings() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    const parsed = raw ? JSON.parse(raw) : {}
    const settings = { ...DEFAULTS, ...parsed }
    settings.cameraLayout =
      CAMERA_LAYOUT_ALIASES[settings.cameraLayout] ||
      (CAMERA_LAYOUTS.has(settings.cameraLayout) ? settings.cameraLayout : DEFAULTS.cameraLayout)
    return settings
  } catch {
    return { ...DEFAULTS }
  }
}

export function saveSettings(patch) {
  const next = { ...getSettings(), ...patch }
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
  } catch {
    // Storage may be unavailable; keep the in-memory update.
  }
  return next
}

export function resetSettings() {
  try {
    localStorage.removeItem(STORAGE_KEY)
  } catch {
    // Ignore storage errors.
  }
  return { ...DEFAULTS }
}
