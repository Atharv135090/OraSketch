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
 * Chromium hides LAN host candidates behind mDNS `.local` names. Some Android
 * browsers and in-app browsers cannot resolve those, which produces a
 * connected-looking video element with no frames. Public STUN gives both peers
 * a server-reflexive candidate as well, and VITE_ORASKETCH_ICE_SERVERS can add
 * a TURN relay for networks that block direct UDP.
 */
const DEFAULT_ICE_SERVERS = [
  {
    urls: [
      'stun:stun.l.google.com:19302',
      'stun:stun1.l.google.com:19302',
      'stun:stun.cloudflare.com:3478',
    ],
  },
]

function getIceServers() {
  const raw = import.meta.env.VITE_ORASKETCH_ICE_SERVERS
  if (!raw) return DEFAULT_ICE_SERVERS
  try {
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_ICE_SERVERS
  } catch {
    return DEFAULT_ICE_SERVERS
  }
}

function createPeerConnection() {
  return new RTCPeerConnection({
    iceServers: getIceServers(),
    iceTransportPolicy: 'all',
    bundlePolicy: 'max-bundle',
    rtcpMuxPolicy: 'require',
  })
}

function rtcLog(role, message, detail) {
  const prefix = `[OraSketch WebRTC ${role}]`
  if (detail === undefined) {
    console.info(prefix, message)
  } else {
    console.info(prefix, message, detail)
  }
}

function summarizeCandidate(candidate) {
  if (!candidate) return null
  return {
    type: candidate.type,
    protocol: candidate.protocol,
    address: candidate.address || '(mDNS/private)',
    port: candidate.port,
    relatedAddress: candidate.relatedAddress || '',
    relatedPort: candidate.relatedPort || 0,
  }
}

/**
 * Send SDP only after ICE gathering has produced candidates (or after a short
 * timeout). This keeps the SDP self-contained even when a trickled candidate
 * is lost while the other peer is still applying its remote description.
 * Trickle ICE remains enabled for any candidates gathered after this point.
 */
function waitForIceGathering(pc, timeout = 1800) {
  if (pc.iceGatheringState === 'complete') return Promise.resolve()
  return new Promise((resolve) => {
    let finished = false
    const finish = () => {
      if (finished) return
      finished = true
      window.clearTimeout(timer)
      pc.removeEventListener('icegatheringstatechange', check)
      resolve()
    }
    const check = () => {
      if (pc.iceGatheringState === 'complete') finish()
    }
    const timer = window.setTimeout(finish, timeout)
    pc.addEventListener('icegatheringstatechange', check)
    check()
  })
}

async function logSelectedCandidatePair(pc, role, label = '') {
  try {
    const stats = await pc.getStats()
    const local = new Map()
    const remote = new Map()
    let pair = null
    stats.forEach((report) => {
      if (report.type === 'local-candidate') local.set(report.id, report)
      if (report.type === 'remote-candidate') remote.set(report.id, report)
      if (
        report.type === 'candidate-pair' &&
        (report.selected || (report.state === 'succeeded' && report.nominated))
      ) {
        pair = report
      }
    })
    if (!pair) {
      rtcLog(role, 'connected without a nominated candidate pair', label)
      return
    }
    const localCandidate = local.get(pair.localCandidateId)
    const remoteCandidate = remote.get(pair.remoteCandidateId)
    rtcLog(role, 'selected ICE candidate pair', {
      label,
      local: localCandidate
        ? {
            type: localCandidate.candidateType,
            protocol: localCandidate.protocol,
            address: localCandidate.address || '(mDNS/private)',
            port: localCandidate.port,
          }
        : null,
      remote: remoteCandidate
        ? {
            type: remoteCandidate.candidateType,
            protocol: remoteCandidate.protocol,
            address: remoteCandidate.address || '(mDNS/private)',
            port: remoteCandidate.port,
          }
        : null,
    })
  } catch (error) {
    rtcLog(role, 'could not read candidate stats', error?.message || error)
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
export function useTeacherShare({
  token,
  teacherKey,
  state,
  enabled = true,
  sourceStream = null,
}) {
  const socketRef = useRef(null)
  const stateRef = useRef(state)
  const reconnectTimerRef = useRef(null)
  const attemptRef = useRef(0)
  const closedByUserRef = useRef(false)
  const cameraStreamRef = useRef(null)
  const ownedStreamRef = useRef(false)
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
    // Never stop the teacher preview stream while reusing it for sharing.
    if (ownedStreamRef.current) stopStream(stream)
    ownedStreamRef.current = false
    setCameraRetryKey((value) => value + 1)
  }, [])

  // Reuse the teacher's already-working preview camera when possible. Opening
  // a second camera stream can succeed but deliver no frames on some drivers.
  useEffect(() => {
    if (!enabled || !token || !teacherKey) {
      setCameraStatus('idle')
      return undefined
    }

    let disposed = false
    let stream = null
    let ownsStream = false
    let videoTrack = null
    setCameraStatus(CAMERA_REQUESTING)

    const attachToExistingPeers = (mediaStream) => {
      const track = mediaStream?.getVideoTracks?.().find(
        (candidate) => candidate.readyState === 'live',
      )
      if (!track) return
      for (const [viewerId, entry] of peersRef.current.entries()) {
        try {
          if (entry.pc.signalingState === 'closed') continue
          const sender = entry.pc
            .getSenders()
            .find((candidate) => candidate.track?.kind === 'video')
          if (sender) {
            if (sender.track !== track) {
              sender
                .replaceTrack(track)
                .then(() =>
                  rtcLog('teacher', 'replaced outgoing camera track', { viewerId }),
                )
                .catch((error) =>
                  rtcLog('teacher', 'could not replace camera track', {
                    viewerId,
                    error: error?.message || String(error),
                  }),
                )
            }
          } else {
            entry.pc.addTrack(track, mediaStream)
            rtcLog('teacher', 'added camera track to peer', { viewerId })
          }
        } catch {
          // Peer closed while the camera was starting.
        }
      }
    }

    const handleTrackEnded = () => {
      if (disposed) return
      rtcLog('teacher', 'camera track ended')
      setCameraStatus('error', 'The camera stream ended. Click Retry to restart it.')
      closeAllPeers()
    }
    const handleTrackMute = () => rtcLog('teacher', 'camera track muted')
    const handleTrackUnmute = () => {
      rtcLog('teacher', 'camera track unmuted')
      if (!disposed && cameraStatusRef.current !== 'live') setCameraStatus('live')
    }

    const start = async () => {
      const previewTrack = sourceStream
        ?.getVideoTracks?.()
        .find((candidate) => candidate.readyState === 'live')
      if (previewTrack) {
        stream = sourceStream
        ownsStream = false
        rtcLog('teacher', 'reusing the teacher preview camera stream', {
          width: previewTrack.getSettings?.().width || 0,
          height: previewTrack.getSettings?.().height || 0,
          muted: Boolean(previewTrack.muted),
        })
      } else {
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
          ownsStream = true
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
      }

      if (disposed) {
        if (ownsStream) stopStream(stream)
        return
      }

      videoTrack = stream.getVideoTracks().find(
        (candidate) => candidate.readyState === 'live',
      )
      if (!videoTrack) {
        if (ownsStream) stopStream(stream)
        setCameraStatus('error', 'The camera opened without a usable video track.')
        return
      }

      cameraStreamRef.current = stream
      ownedStreamRef.current = ownsStream
      rtcLog('teacher', 'camera track ready', {
        source: ownsStream ? 'share-camera' : 'teacher-preview',
        muted: videoTrack.muted,
        readyState: videoTrack.readyState,
        settings: videoTrack.getSettings?.() || {},
      })
      videoTrack.addEventListener('ended', handleTrackEnded)
      videoTrack.addEventListener('mute', handleTrackMute)
      videoTrack.addEventListener('unmute', handleTrackUnmute)

      attachToExistingPeers(stream)
      setCameraStatus('live')
      const pending = [...pendingOffersRef.current.entries()]
      pendingOffersRef.current.clear()
      pending.forEach(([viewerId, sdp]) => handleOfferRef.current?.(viewerId, sdp))
    }

    start()

    return () => {
      disposed = true
      if (videoTrack) {
        videoTrack.removeEventListener('ended', handleTrackEnded)
        videoTrack.removeEventListener('mute', handleTrackMute)
        videoTrack.removeEventListener('unmute', handleTrackUnmute)
      }
      const current = cameraStreamRef.current
      if (current === stream) {
        cameraStreamRef.current = null
        ownedStreamRef.current = false
      }
      if (ownsStream) stopStream(stream)
    }
  }, [
    cameraRetryKey,
    closeAllPeers,
    enabled,
    setCameraStatus,
    sourceStream,
    teacherKey,
    token,
  ])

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

      const pc = createPeerConnection()
      const entry = {
        pc,
        remoteSet: false,
        statsLogged: false,
        candidateTypes: new Set(),
      }
      peersRef.current.set(viewerId, entry)
      rtcLog('teacher', 'created peer connection', { viewerId })

      const stream = cameraStreamRef.current
      const track = stream
        ?.getVideoTracks()
        .find((candidate) => candidate.readyState === 'live')
      if (stream && track) {
        try {
          pc.addTrack(track, stream)
          rtcLog('teacher', 'attached camera track to new peer', {
            viewerId,
            muted: track.muted,
            readyState: track.readyState,
          })
        } catch (error) {
          rtcLog('teacher', 'could not attach camera track', {
            viewerId,
            error: error?.message || String(error),
          })
        }
      }

      pc.onicecandidate = (event) => {
        if (!event.candidate) {
          rtcLog('teacher', 'ICE gathering complete', { viewerId })
          return
        }
        const summary = summarizeCandidate(event.candidate)
        if (summary && !entry.candidateTypes.has(summary.type)) {
          entry.candidateTypes.add(summary.type)
          rtcLog('teacher', 'gathered ICE candidate type', { viewerId, ...summary })
        }
        sendSignal(viewerId, {
          type: 'ice',
          candidate: event.candidate.toJSON ? event.candidate.toJSON() : event.candidate,
        })
      }
      pc.onicecandidateerror = (event) => {
        rtcLog('teacher', 'ICE candidate error', {
          viewerId,
          url: event.url,
          code: event.errorCode,
          text: event.errorText,
        })
      }
      pc.onicegatheringstatechange = () => {
        rtcLog('teacher', `ICE gathering ${pc.iceGatheringState}`, { viewerId })
      }
      pc.oniceconnectionstatechange = () => {
        rtcLog('teacher', `ICE connection ${pc.iceConnectionState}`, { viewerId })
        if (pc.iceConnectionState === 'failed') closePeer(viewerId)
      }
      pc.onsignalingstatechange = () => {
        rtcLog('teacher', `signaling ${pc.signalingState}`, { viewerId })
      }
      pc.onconnectionstatechange = () => {
        rtcLog('teacher', `peer connection ${pc.connectionState}`, { viewerId })
        if (pc.connectionState === 'connected' && !entry.statsLogged) {
          entry.statsLogged = true
          logSelectedCandidatePair(pc, 'teacher', viewerId)
        }
        if (pc.connectionState === 'failed' || pc.connectionState === 'closed') {
          closePeer(viewerId)
        }
      }
      return entry
    }

    const flushCandidates = async (entry) => {
      // Candidates can arrive while addIceCandidate is awaiting, so drain
      // repeatedly until the queue stays empty.
      for (let round = 0; round < 8; round += 1) {
        const queued = entry.queued || []
        if (queued.length === 0) return
        entry.queued = []
        for (const candidate of queued) {
          try {
            await entry.pc.addIceCandidate(candidate)
          } catch {
            // Ignore stale candidates from a previous negotiation.
          }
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
        // Include locally gathered candidates in the answer SDP as well as
        // trickling them, so an Android browser cannot miss the only candidate.
        await waitForIceGathering(entry.pc, 2200)
        if (disposed) {
          closePeer(viewerId)
          return
        }
        sendSignal(viewerId, {
          type: 'answer',
          sdp: entry.pc.localDescription.sdp,
        })
        rtcLog('teacher', 'answer sent', {
          viewerId,
          sdpBytes: entry.pc.localDescription.sdp.length,
          connectionState: entry.pc.connectionState,
          iceConnectionState: entry.pc.iceConnectionState,
        })
      } catch (error) {
        rtcLog('teacher', 'offer handling failed', {
          viewerId,
          error: error?.message || String(error),
        })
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
    if (ownedStreamRef.current) stopStream(stream)
    ownedStreamRef.current = false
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
  const [peerState, setPeerState] = useState('new')
  const [iceState, setIceState] = useState('new')
  const [iceGatheringState, setIceGatheringState] = useState('new')
  const [retryKey, setRetryKey] = useState(0)
  const retryMediaRef = useRef(null)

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
    let cameraLive = false
    let pc = null
    let pendingIce = []
    let renegotiateTimer = null
    let offerTimer = null
    let disconnectTimer = null
    let hasVideo = false
    let remote = null
    let trackListeners = []
    let statsLogged = false

    const clearOfferTimer = () => {
      if (offerTimer) {
        window.clearTimeout(offerTimer)
        offerTimer = null
      }
    }

    const clearDisconnectTimer = () => {
      if (disconnectTimer) {
        window.clearTimeout(disconnectTimer)
        disconnectTimer = null
      }
    }

    const closePeer = () => {
      hasVideo = false
      statsLogged = false
      pendingIce = []
      clearOfferTimer()
      clearDisconnectTimer()
      if (renegotiateTimer) {
        window.clearTimeout(renegotiateTimer)
        renegotiateTimer = null
      }
      trackListeners.forEach(({ track, onUnmute, onMute, onEnded }) => {
        try {
          track.removeEventListener('unmute', onUnmute)
          track.removeEventListener('mute', onMute)
          track.removeEventListener('ended', onEnded)
        } catch {
          // Track already closed.
        }
      })
      trackListeners = []
      if (pc) {
        try {
          pc.onicecandidate = null
          pc.onicecandidateerror = null
          pc.onicegatheringstatechange = null
          pc.oniceconnectionstatechange = null
          pc.ontrack = null
          pc.onconnectionstatechange = null
          pc.onsignalingstatechange = null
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
      setPeerState('closed')
      setIceState('closed')
      setIceGatheringState('complete')
      rtcLog('viewer', 'peer connection closed')
    }

    const sendSignal = (signal) => {
      if (!socket || socket.readyState !== WebSocket.OPEN) {
        if (signal?.type === 'offer') {
          rtcLog('viewer', 'dropped offer because the signaling socket is closed')
        }
        return
      }
      try {
        socket.send(JSON.stringify({ type: 'signal', signal }))
      } catch (error) {
        rtcLog('viewer', 'failed to send signal', error?.message || String(error))
      }
    }

    const ensurePeer = () => {
      if (pc) return pc
      const connection = createPeerConnection()
      pc = connection
      setMediaState('connecting')
      setPeerState(connection.connectionState)
      setIceState(connection.iceConnectionState)
      setIceGatheringState(connection.iceGatheringState)
      rtcLog('viewer', 'created peer connection', { viewerId, cameraStatus })

      connection.onicecandidate = (event) => {
        if (!event.candidate) {
          rtcLog('viewer', 'ICE gathering complete', { viewerId })
          return
        }
        sendSignal({
          type: 'ice',
          candidate: event.candidate.toJSON ? event.candidate.toJSON() : event.candidate,
        })
      }
      connection.onicecandidateerror = (event) => {
        rtcLog('viewer', 'ICE candidate error', {
          url: event.url,
          code: event.errorCode,
          text: event.errorText,
        })
      }
      connection.onicegatheringstatechange = () => {
        setIceGatheringState(connection.iceGatheringState)
        rtcLog('viewer', `ICE gathering ${connection.iceGatheringState}`)
      }
      connection.onsignalingstatechange = () => {
        rtcLog('viewer', `signaling ${connection.signalingState}`, { viewerId })
      }
      connection.ontrack = (event) => {
        if (disposed || pc !== connection) return
        const { track } = event
        hasVideo = hasVideo || track.kind === 'video'
        let stream = event.streams?.[0] || null
        if (!stream) {
          if (!remote) remote = new MediaStream()
          if (!remote.getTracks().includes(track)) remote.addTrack(track)
          stream = remote
        } else {
          remote = stream
        }
        rtcLog('viewer', 'remote track received', {
          kind: track.kind,
          id: track.id,
          label: track.label,
          muted: track.muted,
          readyState: track.readyState,
          streams: event.streams?.length || 0,
          settings: track.getSettings?.() || {},
        })
        setRemoteStream(stream)
        setMediaState('connected')

        const updateFromTrack = () => {
          if (disposed || pc !== connection) return
          if (track.readyState === 'ended' || track.muted) {
            setMediaState('reconnecting')
          } else if (connection.connectionState === 'connected') {
            setMediaState('live')
          }
        }
        const onUnmute = () => {
          rtcLog('viewer', 'remote track unmuted', { kind: track.kind })
          updateFromTrack()
        }
        const onMute = () => {
          rtcLog('viewer', 'remote track muted', { kind: track.kind })
          updateFromTrack()
        }
        const onEnded = () => {
          rtcLog('viewer', 'remote track ended', { kind: track.kind })
          updateFromTrack()
          if (track.kind === 'video') scheduleNegotiation(900)
        }
        track.addEventListener('unmute', onUnmute)
        track.addEventListener('mute', onMute)
        track.addEventListener('ended', onEnded)
        trackListeners.push({ track, onUnmute, onMute, onEnded })
        updateFromTrack()
      }
      connection.onconnectionstatechange = () => {
        if (disposed || pc !== connection) return
        const next = connection.connectionState
        setPeerState(next)
        rtcLog('viewer', `peer connection ${next}`, {
          ice: connection.iceConnectionState,
          signaling: connection.signalingState,
        })
        if (next === 'connected') {
          clearOfferTimer()
          clearDisconnectTimer()
          if (!statsLogged) {
            statsLogged = true
            logSelectedCandidatePair(connection, 'viewer')
          }
          const videoTrack = remote
            ?.getVideoTracks()
            .find((track) => track.readyState === 'live')
          setMediaState(videoTrack && !videoTrack.muted ? 'live' : 'connected')
        } else if (next === 'disconnected') {
          setMediaState('reconnecting')
          clearDisconnectTimer()
          disconnectTimer = window.setTimeout(() => {
            disconnectTimer = null
            if (disposed || pc !== connection) return
            if (connection.connectionState === 'disconnected') {
              rtcLog('viewer', 'peer stayed disconnected, renegotiating')
              restartNegotiation(300)
            }
          }, 3500)
        } else if (next === 'failed') {
          setMediaState('failed')
          rtcLog('viewer', 'peer connection failed, restarting')
          restartNegotiation(400)
        } else if (next === 'closed') {
          setMediaState('idle')
        }
      }
      connection.oniceconnectionstatechange = () => {
        if (disposed || pc !== connection) return
        const next = connection.iceConnectionState
        setIceState(next)
        rtcLog('viewer', `ICE connection ${next}`, { viewerId })
        if (next === 'connected' || next === 'completed') {
          clearDisconnectTimer()
          if (!statsLogged) {
            statsLogged = true
            logSelectedCandidatePair(connection, 'viewer')
          }
        } else if (next === 'failed') {
          setMediaState('failed')
          restartNegotiation(350)
        }
      }
      return connection
    }

    const armOfferTimer = (connection) => {
      clearOfferTimer()
      offerTimer = window.setTimeout(() => {
        offerTimer = null
        if (disposed || pc !== connection) return
        if (
          connection.connectionState === 'connected' ||
          connection.iceConnectionState === 'connected' ||
          connection.iceConnectionState === 'completed'
        ) {
          return
        }
        rtcLog('viewer', 'negotiation watchdog fired without a connected peer', {
          peer: connection.connectionState,
          ice: connection.iceConnectionState,
          signaling: connection.signalingState,
        })
        restartNegotiation(300)
      }, 12000)
    }

    const negotiate = async () => {
      if (disposed || !teacherOnline || !cameraLive || !viewerId) return
      try {
        const connection = ensurePeer()
        if (connection.signalingState !== 'stable') return
        const offer = await connection.createOffer({
          offerToReceiveAudio: false,
          offerToReceiveVideo: true,
        })
        await connection.setLocalDescription(offer)
        // Give ICE gathering a moment so the offer SDP already contains the
        // LAN/STUN candidates. Trickle ICE still sends any later candidates.
        await waitForIceGathering(connection, 1800)
        if (disposed || pc !== connection) return
        sendSignal({ type: 'offer', sdp: connection.localDescription.sdp })
        rtcLog('viewer', 'offer sent', {
          viewerId,
          sdpBytes: connection.localDescription.sdp.length,
          iceGathering: connection.iceGatheringState,
        })
        armOfferTimer(connection)
      } catch (error) {
        rtcLog('viewer', 'failed to create offer', error?.message || String(error))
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
      // Drain candidates repeatedly because they can arrive while an
      // addIceCandidate call is awaiting.
      for (let round = 0; round < 8; round += 1) {
        if (!pc) return
        const queued = pendingIce
        if (queued.length === 0) return
        pendingIce = []
        for (const candidate of queued) {
          try {
            await pc.addIceCandidate(candidate)
          } catch {
            // Ignore stale candidates.
          }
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
          rtcLog('viewer', 'answer applied', {
            sdpBytes: signal.sdp?.length || 0,
            peer: pc.connectionState,
            ice: pc.iceConnectionState,
          })
          await flushIce()
        } catch (error) {
          rtcLog('viewer', 'answer failed', error?.message || String(error))
          restartNegotiation()
        }
      } else if (signal.type === 'ice') {
        if (!signal.candidate) return
        rtcLog('viewer', 'remote ICE candidate', summarizeCandidate(signal.candidate))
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

    retryMediaRef.current = () => {
      rtcLog('viewer', 'manual camera retry requested')
      restartNegotiation(80)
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
          if (typeof message.camera === 'string') {
            cameraLive = message.camera === 'live'
            setCameraStatus(message.camera)
          }
          if (teacherOnline && cameraLive) scheduleNegotiation(300)
        } else if (message.type === 'viewers') {
          if (typeof message.count === 'number') setViewerCount(message.count)
        } else if (message.type === 'teacher') {
          teacherOnline = Boolean(message.connected)
          setTeacherConnected(teacherOnline)
          if (teacherOnline && cameraLive) {
            restartNegotiation(250)
          } else {
            closePeer()
          }
        } else if (message.type === 'camera') {
          const next = String(message.status || 'off')
          cameraLive = next === 'live'
          setCameraStatus(next)
          if (cameraLive && teacherOnline) {
            if (!hasVideo || !pc) {
              restartNegotiation(250)
            } else {
              scheduleNegotiation(500)
            }
          } else {
            // Camera stopped, denied, or restarting: do not keep a black
            // video stream on screen.
            closePeer()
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
      } else if (
        document.visibilityState === 'visible' &&
        teacherOnline &&
        cameraLive &&
        (!pc || pc.connectionState === 'failed' || pc.connectionState === 'disconnected')
      ) {
        restartNegotiation(200)
      }
    }
    document.addEventListener('visibilitychange', handleVisibility)

    return () => {
      disposed = true
      retryMediaRef.current = null
      document.removeEventListener('visibilitychange', handleVisibility)
      if (reconnectTimer) window.clearTimeout(reconnectTimer)
      if (heartbeat) window.clearInterval(heartbeat)
      if (renegotiateTimer) window.clearTimeout(renegotiateTimer)
      clearOfferTimer()
      clearDisconnectTimer()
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

  const reconnectMedia = useCallback(() => {
    if (retryMediaRef.current) {
      retryMediaRef.current()
    } else {
      setRetryKey((value) => value + 1)
    }
  }, [])

  return {
    state,
    status,
    viewerCount,
    teacherConnected,
    cameraStatus,
    remoteStream,
    mediaState,
    peerState,
    iceState,
    iceGatheringState,
    reconnect,
    reconnectMedia,
  }
}
