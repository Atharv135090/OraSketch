const API_BASE = import.meta.env.VITE_ORASKETCH_API || '/api/orasketch'

async function request(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  })

  if (!response.ok) {
    let detail = ''
    try {
      const data = await response.json()
      detail = data.detail || data.message || JSON.stringify(data)
    } catch {
      detail = await response.text().catch(() => '')
    }
    throw new Error(detail || `Request failed with status ${response.status}`)
  }

  return response.json()
}

export function getHealth() {
  return request('/health')
}

export function parseCommand(text) {
  return request('/command', {
    method: 'POST',
    body: JSON.stringify({ text }),
  })
}

export function searchImages(query, limit = 6) {
  return request(`/visuals?q=${encodeURIComponent(query)}&limit=${limit}`)
}

export function generateSvg({
  topic,
  labels = [],
  visualType = '',
  intent = '',
}) {
  const params = new URLSearchParams({ topic })
  if (labels.length > 0) params.set('labels', labels.join('|'))
  if (visualType) params.set('visual_type', visualType)
  if (intent) params.set('intent', intent)
  return request(`/visual/svg?${params.toString()}`)
}

export function getModelInfo() {
  return request('/ml/info')
}

export function trainModel() {
  return request('/ml/train', { method: 'POST' })
}

export function predictIntent(text) {
  return request('/ml/predict', {
    method: 'POST',
    body: JSON.stringify({ text }),
  })
}

export function imageProxyUrl(url) {
  if (!url) return ''
  return `${API_BASE}/images/proxy?url=${encodeURIComponent(url)}`
}

export { API_BASE }
