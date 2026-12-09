const STORAGE_KEY = 'orasketch.sessions.v1'

function readSessions() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    const parsed = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function writeSessions(sessions) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(sessions))
    window.dispatchEvent(new CustomEvent('orasketch:sessions'))
  } catch {
    // Storage can be unavailable in private browsing; fail quietly.
  }
}

export function listSessions() {
  return readSessions().sort(
    (a, b) => new Date(b.updatedAt || 0) - new Date(a.updatedAt || 0),
  )
}

export function getSession(id) {
  return readSessions().find((session) => session.id === id) || null
}

export function saveSession(session) {
  const now = new Date().toISOString()
  const id = session.id || `session-${Date.now()}`
  const existing = readSessions()
  const index = existing.findIndex((item) => item.id === id)
  const record = {
    ...session,
    id,
    createdAt: session.createdAt || now,
    updatedAt: now,
  }

  if (index >= 0) {
    existing[index] = record
  } else {
    existing.unshift(record)
  }

  writeSessions(existing)
  return record
}

export function deleteSession(id) {
  writeSessions(readSessions().filter((session) => session.id !== id))
}

export function clearSessions() {
  writeSessions([])
}

export function getLatestSession() {
  return listSessions()[0] || null
}
