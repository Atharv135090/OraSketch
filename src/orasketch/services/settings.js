const STORAGE_KEY = 'orasketch.settings.v1'

const DEFAULTS = {
  cameraLayout: 'split',
  defaultDisplayMode: 'WHITEBOARD',
  showCommandSuggestions: true,
}

export function getSettings() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    const parsed = raw ? JSON.parse(raw) : {}
    return { ...DEFAULTS, ...parsed }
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
