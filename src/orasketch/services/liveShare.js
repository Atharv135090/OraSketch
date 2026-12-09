import { useCallback, useEffect, useRef, useState } from 'react'
import { API_BASE } from './api'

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

export function createShareSession() {
  return request('/share/sessions', { method: 'POST' })
}

export function getShareNetwork() {
  return request('/share/network')
}

function isLoopbackHost(hostname) {
  return (
    hostname === 'localhost' ||
    hostname === '127.0.0.1' ||
    hostname === '::1' ||
    hostname === '[::1]'
  )
}

export function buildShareUrl(token, network) {
  if (!token) return ''
  const override = import.meta.env.VITE_ORASKETCH_PUBLIC_ORIGIN
  if (override) {
    return `${override.replace(/\/+$/, '')}/orasketch/view/${encodeURIComponent(token)}`
  }

  const { protocol, hostname, port } = window.location
  const loopback = isLoopbackHost(hostname)
  const lanHost = loopback && network?.lan_ip ? network.lan_ip : hostname
  const effectivePort = port || (network?.frontend_port ? String(network.frontend_port) : '')
  const scheme = protocol === 'https:' ? 'https:' : 'http:'
  const defaultPort = scheme === 'https:' ? '443' : '80'
  const portPart =
    effectivePort && effectivePort !== defaultPort ? `:${effectivePort}` : ''

  return `${scheme}//${lanHost}${portPart}/orasketch/view/${encodeURIComponent(token)}`
}

export function buildLiveSocketUrl(token, { role, key } = {}) {
  const scheme = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
  const params = new URLSearchParams()
  if (role) params.set('role', role)
  if (key) params.set('key', key)
  const query = params.size > 0 ? `?${params.toString()}` : ''
  return `${scheme}//${window.location.host}/ws/live/${encodeURIComponent(token)}${query}`
}

export function isLocalShareUrl(url) {
  try {
    const parsed = new URL(url)
    return isLoopbackHost(parsed.hostname)
  } catch {
    return true
  }
}

/**
 * Teacher-side publisher. Keeps a single WebSocket open while sharing is
 * active, sends the latest session state (debounced), and reconnects with
 * backoff if the connection drops.
 */
export function useTeacherShare({ token, teacherKey, state, enabled = true }) {
  const socketRef = useRef(null)
  const stateRef = useRef(state)
  const reconnectTimerRef = useRef(null)
  const attemptRef = useRef(0)
  const closedByUserRef = useRef(false)
  const [status, setStatus] = useState('idle')
  const [viewerCount, setViewerCount] = useState(0)

  stateRef.current = state

  useEffect(() => {
    if (!enabled || !token || !teacherKey) {
      setStatus('idle')
      setViewerCount(0)
      return undefined
    }

    closedByUserRef.current = false
    attemptRef.current = 0
    let disposed = false

    const connect = () => {
      if (disposed) return
      setStatus(attemptRef.current === 0 ? 'connecting' : 'reconnecting')

      let socket
      try {
        socket = new WebSocket(
          buildLiveSocketUrl(token, { role: 'teacher', key: teacherKey }),
        )
      } catch {
        setStatus('error')
        return
      }
      socketRef.current = socket

      socket.onopen = () => {
        attemptRef.current = 0
        setStatus('connected')
        if (stateRef.current) {
          socket.send(JSON.stringify({ type: 'state', state: stateRef.current }))
        }
      }

      socket.onmessage = (event) => {
        let message
        try {
          message = JSON.parse(event.data)
        } catch {
          return
        }
        if (message.type === 'ready') {
          setStatus('connected')
          if (typeof message.viewers === 'number') setViewerCount(message.viewers)
        } else if (message.type === 'viewers') {
          if (typeof message.count === 'number') setViewerCount(message.count)
        } else if (message.type === 'replaced') {
          closedByUserRef.current = true
          setStatus('replaced')
        } else if (message.type === 'ended') {
          closedByUserRef.current = true
          setStatus('ended')
        } else if (message.type === 'error') {
          setStatus(message.code === 'forbidden' ? 'forbidden' : 'error')
        }
      }

      socket.onclose = (event) => {
        if (socketRef.current === socket) socketRef.current = null
        if (disposed || closedByUserRef.current) return
        if (event.code === 4403) {
          setStatus('forbidden')
          return
        }
        if (event.code === 4404) {
          setStatus('expired')
          return
        }
        if (event.code === 4000) {
          setStatus('ended')
          return
        }
        if (event.code === 4001) {
          setStatus('replaced')
          return
        }
        setStatus('reconnecting')
        attemptRef.current += 1
        const delay = Math.min(9000, 900 * 2 ** Math.min(attemptRef.current, 3))
        reconnectTimerRef.current = window.setTimeout(connect, delay)
      }

      socket.onerror = () => {
        try {
          socket.close()
        } catch {
          // The browser is already closing the socket.
        }
      }
    }

    connect()

    return () => {
      disposed = true
      if (reconnectTimerRef.current) {
        window.clearTimeout(reconnectTimerRef.current)
        reconnectTimerRef.current = null
      }
      const socket = socketRef.current
      socketRef.current = null
      if (socket) {
        socket.onclose = null
        try {
          socket.close()
        } catch {
          // The socket may already be closed.
        }
      }
    }
  }, [enabled, teacherKey, token])

  useEffect(() => {
    if (!enabled || !token || !state) return undefined
    const timer = window.setTimeout(() => {
      const socket = socketRef.current
      if (socket?.readyState === WebSocket.OPEN) {
        socket.send(JSON.stringify({ type: 'state', state }))
      }
    }, 70)
    return () => window.clearTimeout(timer)
  }, [enabled, state, token])

  const endShareConnection = useCallback(() => {
    closedByUserRef.current = true
    if (reconnectTimerRef.current) {
      window.clearTimeout(reconnectTimerRef.current)
      reconnectTimerRef.current = null
    }
    const socket = socketRef.current
    if (socket?.readyState === WebSocket.OPEN) {
      try {
        socket.send(JSON.stringify({ type: 'end' }))
      } catch {
        // The socket may already be closed.
      }
    }
    if (socket) {
      socket.onclose = null
      try {
        socket.close()
      } catch {
        // The socket may already be closed.
      }
      socketRef.current = null
    }
    setStatus('ended')
    setViewerCount(0)
  }, [])

  return { status, viewerCount, endShareConnection }
}

/**
 * Read-only viewer subscription with automatic reconnection.
 */
export function useSharedSession(token) {
  const [state, setState] = useState(null)
  const [status, setStatus] = useState(token ? 'connecting' : 'invalid')
  const [viewerCount, setViewerCount] = useState(0)
  const [teacherConnected, setTeacherConnected] = useState(false)
  const [retryKey, setRetryKey] = useState(0)

  useEffect(() => {
    if (!token) {
      setStatus('invalid')
      return undefined
    }

    let disposed = false
    let socket = null
    let reconnectTimer = null
    let heartbeat = null
    let attempt = 0

    const connect = () => {
      if (disposed) return
      setStatus(attempt === 0 ? 'connecting' : 'reconnecting')

      try {
        socket = new WebSocket(buildLiveSocketUrl(token))
      } catch {
        setStatus('error')
        return
      }

      socket.onopen = () => {
        attempt = 0
        setStatus('connected')
        if (heartbeat) window.clearInterval(heartbeat)
        heartbeat = window.setInterval(() => {
          if (socket?.readyState === WebSocket.OPEN) {
            try {
              socket.send('ping')
            } catch {
              // Ignore transient send failures.
            }
          }
        }, 20000)
      }

      socket.onmessage = (event) => {
        let message
        try {
          message = JSON.parse(event.data)
        } catch {
          return
        }
        if (message.type === 'snapshot' || message.type === 'state') {
          setState(message.state && typeof message.state === 'object' ? message.state : null)
          setStatus('connected')
          if (typeof message.viewers === 'number') setViewerCount(message.viewers)
          if (typeof message.teacher_connected === 'boolean') {
            setTeacherConnected(message.teacher_connected)
          }
        } else if (message.type === 'viewers') {
          if (typeof message.count === 'number') setViewerCount(message.count)
        } else if (message.type === 'teacher') {
          setTeacherConnected(Boolean(message.connected))
        } else if (message.type === 'ended') {
          setStatus('ended')
          setTeacherConnected(false)
          if (socket) {
            socket.onclose = null
            try {
              socket.close()
            } catch {
              // The socket may already be closed.
            }
          }
        } else if (message.type === 'error') {
          setStatus(message.code === 'not_found' ? 'invalid' : 'error')
        }
      }

      socket.onclose = (event) => {
        socket = null
        if (heartbeat) {
          window.clearInterval(heartbeat)
          heartbeat = null
        }
        if (disposed) return
        if (event.code === 4404) {
          setStatus('invalid')
          return
        }
        if (event.code === 4000) {
          setStatus('ended')
          return
        }
        setStatus('reconnecting')
        attempt += 1
        const delay = Math.min(10000, 750 * 2 ** Math.min(attempt, 4))
        reconnectTimer = window.setTimeout(connect, delay)
      }

      socket.onerror = () => {
        try {
          socket.close()
        } catch {
          // The browser is already closing the socket.
        }
      }
    }

    connect()

    const handleVisibility = () => {
      if (document.visibilityState === 'visible' && !socket) {
        if (reconnectTimer) window.clearTimeout(reconnectTimer)
        connect()
      }
    }
    document.addEventListener('visibilitychange', handleVisibility)

    return () => {
      disposed = true
      document.removeEventListener('visibilitychange', handleVisibility)
      if (reconnectTimer) window.clearTimeout(reconnectTimer)
      if (heartbeat) window.clearInterval(heartbeat)
      if (socket) {
        socket.onclose = null
        try {
          socket.close()
        } catch {
          // The socket may already be closed.
        }
      }
    }
  }, [retryKey, token])

  const reconnect = useCallback(() => {
    setStatus('connecting')
    setRetryKey((value) => value + 1)
  }, [])

  return { state, status, viewerCount, teacherConnected, reconnect }
}
