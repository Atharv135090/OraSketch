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

export async function createShareSession() {
  const data = await request('/share/sessions', { method: 'POST' })
  return {
    ...data,
    // Backend uses snake_case; the React layer uses camelCase.
    teacherKey: data.teacherKey || data.teacher_key || '',
  }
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
 * Optional ICE servers. Same-Wi-Fi sessions work with host candidates only,
 * which avoids depending on the internet. Deployments with a TURN server can
 * provide JSON via VITE_ORASKETCH_ICE_SERVERS.
 */
function getIceServers() {
  const raw = import.meta.env.VITE_ORASKETCH_ICE_SERVERS
  if (!raw) return []
  try {
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function stopStream(stream) {
  if (!stream) return
  try {
    stream.getTracks().forEach((track) => track.stop())
  } catch {
    // The stream may already be closed.
  }
}

const CAMERA_REQUESTING = 'requesting'

/**
 * Teacher-side publisher. Keeps a single WebSocket open while sharing is
 * active, sends the latest session state (debounced), relays WebRTC
 * signaling, and streams the teacher camera directly to every viewer.
 */
export function useTeacherShare({ token, teacherKey, state, enabled = true }) {
  const socketRef = useRef(null)
  const stateRef = useRef(state)
  const reconnectTimerRef = useRef(null)
  const attemptRef = useRef(0)
  const closedByUserRef = useRef(false)
  const cameraStreamRef = useRef(null)
  const peersRef = useRef(new Map())
  const pendingOffersRef = useRef(new Map())
  const pendingCandidatesRef = useRef(new Map())
  const offerChainsRef = useRef(new Map())
  const handleOfferRef = useRef(null)
  const cameraStatusRef = useRef('idle')
  const [status, setStatus] = useState('idle')
  const [viewerCount, setViewerCount] = useState(0)
  const [cameraStatus, setCameraStatusState] = useState('idle')
  const [cameraError, setCameraError] = useState('')
  const [cameraRetryKey, setCameraRetryKey] = useState(0)

  stateRef.current = state

  const setCameraStatus = useCallback((next, message = '') => {
    cameraStatusRef.current = next
    setCameraStatusState(next)
    setCameraError(message)
  }, [])

  const closePeer = useCallback((viewerId) => {
    const entry = peersRef.current.get(viewerId)
    if (!entry) return
    peersRef.current.delete(viewerId)
    try {
      entry.pc.onicecandidate = null
      entry.pc.ontrack = null
      entry.pc.onconnectionstatechange = null
      entry.pc.close()
    } catch {
      // Already closed.
    }
  }, [])

  const closeAllPeers = useCallback(() => {
    for (const viewerId of [...peersRef.current.keys()]) closePeer(viewerId)
    pendingOffersRef.current.clear()
    pendingCandidatesRef.current.clear()
    offerChainsRef.current.clear()
  }, [closePeer])

  const retryCamera = useCallback(() => {
    const stream = cameraStreamRef.current
    cameraStreamRef.current = null
    stopStream(stream)
    setCameraRetryKey((value) => value + 1)
  }, [])

  // Acquire and release the teacher camera with the share session.
  useEffect(() => {
    if (!enabled || !token || !teacherKey) {
      setCameraStatus('idle')
      return undefined
    }

    let disposed = false
    let stream = null
    setCameraStatus(CAMERA_REQUESTING)

    const start = async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraStatus(
          'unavailable',
          'This browser cannot access a camera. Use a recent Chrome, Edge, or Safari.',
        )
        return
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: {
            width: { ideal: 1280 },
            height: { ideal: 720 },
            frameRate: { ideal: 24, max: 30 },
          },
        })
      } catch (error) {
        if (disposed) return
        const denied =
          error?.name === 'NotAllowedError' || error?.name === 'SecurityError'
        setCameraStatus(
          denied ? 'denied' : 'unavailable',
          denied
            ? 'Camera permission was blocked. Allow camera access in the browser and try again.'
            : 'No camera was found or it is in use by another app.',
        )
        return
      }

      if (disposed) {
        stopStream(stream)
        return
      }

      cameraStreamRef.current = stream
      const tracks = stream.getVideoTracks()

      // Peers created before the camera settled receive the tracks now.
      for (const entry of peersRef.current.values()) {
        try {
          if (entry.pc.signalingState === 'closed') continue
          const senders = entry.pc.getSenders()
          tracks.forEach((track) => {
            if (!senders.some((sender) => sender.track === track)) {
              entry.pc.addTrack(track, stream)
            }
          })
        } catch {
          // Peer closed while the camera was starting.
        }
      }

      setCameraStatus('live')
      const pending = [...pendingOffersRef.current.entries()]
      pendingOffersRef.current.clear()
      pending.forEach(([viewerId, sdp]) => handleOfferRef.current?.(viewerId, sdp))
    }

    start()

    return () => {
      disposed = true
      const current = cameraStreamRef.current
      if (current === stream) cameraStreamRef.current = null
      stopStream(stream)
    }
  }, [cameraRetryKey, enabled, setCameraStatus, teacherKey, token])

  // Publish camera status so viewers can show permission/network hints.
  useEffect(() => {
    if (!enabled) return
    const socket = socketRef.current
    if (socket?.readyState === WebSocket.OPEN) {
      try {
        socket.send(JSON.stringify({ type: 'camera', status: cameraStatus }))
      } catch {
        // The socket may be reconnecting.
      }
    }
  }, [cameraStatus, enabled])

  useEffect(() => {
    if (!enabled || !token || !teacherKey) {
      setStatus('idle')
      setViewerCount(0)
      closeAllPeers()
      return undefined
    }

    closedByUserRef.current = false
    attemptRef.current = 0
    let disposed = false
    const iceServers = getIceServers()

    const sendSignal = (viewerId, signal) => {
      const socket = socketRef.current
      if (!socket || socket.readyState !== WebSocket.OPEN) return
      try {
        socket.send(JSON.stringify({ type: 'signal', to: viewerId, signal }))
      } catch {
        // Ignore transient send failures.
      }
    }

    const createPeer = (viewerId) => {
      const existing = peersRef.current.get(viewerId)
      if (
        existing &&
        existing.pc.signalingState !== 'closed' &&
        existing.pc.connectionState !== 'failed'
      ) {
        return existing
      }
      if (existing) closePeer(viewerId)

      const pc = new RTCPeerConnection({ iceServers })
      const entry = { pc, remoteSet: false }
      peersRef.current.set(viewerId, entry)

      const stream = cameraStreamRef.current
      if (stream) {
        stream.getVideoTracks().forEach((track) => {
          try {
            pc.addTrack(track, stream)
          } catch {
            // Ignore duplicate track errors.
          }
        })
      }

      pc.onicecandidate = (event) => {
        if (event.candidate) {
          sendSignal(viewerId, {
            type: 'ice',
            candidate: event.candidate.toJSON ? event.candidate.toJSON() : event.candidate,
          })
        }
      }
      pc.onconnectionstatechange = () => {
        if (pc.connectionState === 'failed' || pc.connectionState === 'closed') {
          closePeer(viewerId)
        }
      }
      return entry
    }

    const flushCandidates = async (entry) => {
      const queued = entry.queued || []
      entry.queued = []
      for (const candidate of queued) {
        try {
          await entry.pc.addIceCandidate(candidate)
        } catch {
          // Ignore stale candidates from a previous negotiation.
        }
      }
    }

    const answerOffer = async (viewerId, sdp) => {
      if (!viewerId || !sdp) return
      if (cameraStatusRef.current === CAMERA_REQUESTING && !cameraStreamRef.current) {
        pendingOffersRef.current.set(viewerId, sdp)
        return
      }
      try {
        const entry = createPeer(viewerId)
        await entry.pc.setRemoteDescription({ type: 'offer', sdp })
        entry.remoteSet = true
        const early = pendingCandidatesRef.current.get(viewerId) || []
        pendingCandidatesRef.current.delete(viewerId)
        entry.queued = [...early, ...(entry.queued || [])]
        await flushCandidates(entry)
        const answer = await entry.pc.createAnswer()
        await entry.pc.setLocalDescription(answer)
        sendSignal(viewerId, {
          type: 'answer',
          sdp: entry.pc.localDescription.sdp,
        })
      } catch {
        closePeer(viewerId)
        // A fresh viewer offer will retry the negotiation.
      }
    }

    const queueOffer = (viewerId, sdp) => {
      const previous = offerChainsRef.current.get(viewerId) || Promise.resolve()
      const next = previous
        .catch(() => {})
        .then(() => answerOffer(viewerId, sdp))
        .finally(() => {
          if (offerChainsRef.current.get(viewerId) === next) {
            offerChainsRef.current.delete(viewerId)
          }
        })
      offerChainsRef.current.set(viewerId, next)
    }
    handleOfferRef.current = queueOffer

    const handleIce = async (viewerId, candidate) => {
      if (!viewerId || !candidate) return
      const entry = peersRef.current.get(viewerId)
      if (entry && entry.remoteSet) {
        try {
          await entry.pc.addIceCandidate(candidate)
          return
        } catch {
          // Fall through and queue it.
        }
      }
      if (entry) {
        entry.queued = entry.queued || []
        entry.queued.push(candidate)
        return
      }
      const queued = pendingCandidatesRef.current.get(viewerId) || []
      queued.push(candidate)
      pendingCandidatesRef.current.set(viewerId, queued)
    }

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
        if (cameraStatusRef.current !== 'idle') {
          socket.send(
            JSON.stringify({ type: 'camera', status: cameraStatusRef.current }),
          )
        }
        // A fresh socket means viewers will reconnect and renegotiate.
        closeAllPeers()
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
        } else if (message.type === 'viewer_joined') {
          if (message.viewer_id) {
            const queued = pendingCandidatesRef.current.get(message.viewer_id)
            if (queued) {
              // Candidates that arrived before the offer are safe to drop;
              // the viewer sends a fresh offer on its own connection.
              pendingCandidatesRef.current.delete(message.viewer_id)
            }
          }
        } else if (message.type === 'viewer_left') {
          if (message.viewer_id) {
            closePeer(message.viewer_id)
            pendingOffersRef.current.delete(message.viewer_id)
            pendingCandidatesRef.current.delete(message.viewer_id)
            offerChainsRef.current.delete(message.viewer_id)
          }
        } else if (message.type === 'signal') {
          const signal = message.signal
          if (!signal || typeof signal !== 'object') return
          if (signal.type === 'offer') {
            queueOffer(message.from, signal.sdp)
          } else if (signal.type === 'ice') {
            handleIce(message.from, signal.candidate)
          }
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
        closeAllPeers()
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
      closeAllPeers()
      handleOfferRef.current = null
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
  }, [closeAllPeers, closePeer, enabled, teacherKey, token])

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
    closeAllPeers()
    const stream = cameraStreamRef.current
    cameraStreamRef.current = null
    stopStream(stream)
    setCameraStatus('off')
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
  }, [closeAllPeers, setCameraStatus])

  return {
    status,
    viewerCount,
    endShareConnection,
    cameraStatus,
    cameraError,
    retryCamera,
  }
}

/**
 * Read-only viewer subscription with automatic reconnect and WebRTC
 * negotiation. The viewer initiates offers so the teacher can answer each
 * student independently over the shared signaling socket.
 */
export function useSharedSession(token) {
  const [state, setState] = useState(null)
  const [status, setStatus] = useState(token ? 'connecting' : 'invalid')
  const [viewerCount, setViewerCount] = useState(0)
  const [teacherConnected, setTeacherConnected] = useState(false)
  const [cameraStatus, setCameraStatus] = useState('off')
  const [remoteStream, setRemoteStream] = useState(null)
  const [mediaState, setMediaState] = useState('idle')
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
    let viewerId = ''
    let teacherOnline = false
    let pc = null
    let pendingIce = []
    let renegotiateTimer = null
    let hasVideo = false
    let remote = null

    const closePeer = () => {
      hasVideo = false
      pendingIce = []
      if (renegotiateTimer) {
        window.clearTimeout(renegotiateTimer)
        renegotiateTimer = null
      }
      if (pc) {
        try {
          pc.onicecandidate = null
          pc.ontrack = null
          pc.onconnectionstatechange = null
          pc.close()
        } catch {
          // Already closed.
        }
        pc = null
      }
      if (remote) {
        try {
          remote.getTracks().forEach((track) => track.stop())
        } catch {
          // Already closed.
        }
        remote = null
      }
      setRemoteStream(null)
      setMediaState('idle')
    }

    const sendSignal = (signal) => {
      if (!socket || socket.readyState !== WebSocket.OPEN) return
      try {
        socket.send(JSON.stringify({ type: 'signal', signal }))
      } catch {
        // Ignore transient send failures.
      }
    }

    const ensurePeer = () => {
      if (pc) return pc
      const connection = new RTCPeerConnection({ iceServers: getIceServers() })
      pc = connection
      setMediaState('connecting')

      connection.onicecandidate = (event) => {
        if (event.candidate) {
          sendSignal({
            type: 'ice',
            candidate: event.candidate.toJSON ? event.candidate.toJSON() : event.candidate,
          })
        }
      }
      connection.ontrack = (event) => {
        hasVideo = hasVideo || event.track.kind === 'video'
        const stream = event.streams?.[0] || new MediaStream([event.track])
        remote = stream
        setRemoteStream(stream)
        setMediaState('live')
      }
      connection.onconnectionstatechange = () => {
        if (disposed || pc !== connection) return
        const next = connection.connectionState
        if (next === 'connected') {
          setMediaState('live')
        } else if (next === 'disconnected') {
          setMediaState('reconnecting')
          scheduleNegotiation(2200)
        } else if (next === 'failed') {
          setMediaState('reconnecting')
          scheduleNegotiation(700)
        }
      }
      return connection
    }

    const negotiate = async () => {
      if (disposed || !teacherOnline || !viewerId) return
      try {
        const connection = ensurePeer()
        if (connection.signalingState !== 'stable') return
        const offer = await connection.createOffer({
          offerToReceiveAudio: false,
          offerToReceiveVideo: true,
        })
        await connection.setLocalDescription(offer)
        sendSignal({ type: 'offer', sdp: connection.localDescription.sdp })
      } catch {
        closePeer()
        scheduleNegotiation(1200)
      }
    }

    function scheduleNegotiation(delay = 250) {
      if (disposed) return
      if (renegotiateTimer) window.clearTimeout(renegotiateTimer)
      renegotiateTimer = window.setTimeout(() => {
        renegotiateTimer = null
        if (!disposed) negotiate()
      }, delay)
    }

    const restartNegotiation = (delay = 150) => {
      closePeer()
      scheduleNegotiation(delay)
    }

    const flushIce = async () => {
      if (!pc) return
      const queued = pendingIce
      pendingIce = []
      for (const candidate of queued) {
        try {
          await pc.addIceCandidate(candidate)
        } catch {
          // Ignore stale candidates.
        }
      }
    }

    const handleSignal = async (signal) => {
      if (!signal || typeof signal !== 'object') return
      if (signal.type === 'answer') {
        if (!pc) return
        try {
          if (pc.signalingState !== 'have-local-offer') return
          await pc.setRemoteDescription({ type: 'answer', sdp: signal.sdp })
          await flushIce()
        } catch {
          restartNegotiation()
        }
      } else if (signal.type === 'ice') {
        if (!signal.candidate) return
        if (!pc || !pc.remoteDescription) {
          pendingIce.push(signal.candidate)
          return
        }
        try {
          await pc.addIceCandidate(signal.candidate)
        } catch {
          pendingIce.push(signal.candidate)
        }
      }
    }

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
            teacherOnline = message.teacher_connected
            setTeacherConnected(teacherOnline)
          }
          if (message.viewer_id) {
            const nextViewerId = String(message.viewer_id)
            if (viewerId && nextViewerId !== viewerId) {
              closePeer()
              scheduleNegotiation()
            }
            viewerId = nextViewerId
          }
          if (typeof message.camera === 'string') setCameraStatus(message.camera)
          if (teacherOnline) scheduleNegotiation(300)
        } else if (message.type === 'viewers') {
          if (typeof message.count === 'number') setViewerCount(message.count)
        } else if (message.type === 'teacher') {
          teacherOnline = Boolean(message.connected)
          setTeacherConnected(teacherOnline)
          if (teacherOnline) {
            restartNegotiation(250)
          } else {
            closePeer()
          }
        } else if (message.type === 'camera') {
          const next = String(message.status || 'off')
          setCameraStatus(next)
          if (next === 'live' && teacherOnline && !hasVideo) {
            restartNegotiation(250)
          }
        } else if (message.type === 'signal') {
          handleSignal(message.signal)
        } else if (message.type === 'ended') {
          setStatus('ended')
          teacherOnline = false
          setTeacherConnected(false)
          closePeer()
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
        teacherOnline = false
        setTeacherConnected(false)
        closePeer()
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
          // The socket may already be closing.
        }
      }
    }

    connect()

    const handleVisibility = () => {
      if (document.visibilityState === 'visible' && !socket) {
        if (reconnectTimer) window.clearTimeout(reconnectTimer)
        connect()
      } else if (document.visibilityState === 'visible' && teacherOnline) {
        if (!pc || pc.connectionState === 'failed' || pc.connectionState === 'disconnected') {
          restartNegotiation(200)
        }
      }
    }
    document.addEventListener('visibilitychange', handleVisibility)

    return () => {
      disposed = true
      document.removeEventListener('visibilitychange', handleVisibility)
      if (reconnectTimer) window.clearTimeout(reconnectTimer)
      if (heartbeat) window.clearInterval(heartbeat)
      if (renegotiateTimer) window.clearTimeout(renegotiateTimer)
      if (socket) {
        socket.onclose = null
        try {
          socket.close()
        } catch {
          // The socket may already be closed.
        }
      }
      closePeer()
    }
  }, [retryKey, token])

  const reconnect = useCallback(() => {
    setStatus('connecting')
    setRetryKey((value) => value + 1)
  }, [])

  return {
    state,
    status,
    viewerCount,
    teacherConnected,
    cameraStatus,
    remoteStream,
    mediaState,
    reconnect,
  }
}
