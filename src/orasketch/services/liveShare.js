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

const ICE_CONFIG_TIMEOUT = 2500
let iceServersPromise = null

function normalizeIceServers(value) {
  if (!Array.isArray(value)) return []
  return value.filter((server) => {
    if (!server || typeof server !== 'object') return false
    const urls = Array.isArray(server.urls) ? server.urls : [server.urls]
    return urls.some((url) => typeof url === 'string' && url.trim().length > 0)
  })
}

/**
 * Load STUN/TURN configuration from the backend so a relay can be enabled at
 * runtime without rebuilding the frontend. `VITE_ORASKETCH_ICE_SERVERS` still
 * overrides everything for deployments that prefer build-time configuration.
 */
export function resolveIceServers() {
  if (iceServersPromise) return iceServersPromise

  const raw = import.meta.env.VITE_ORASKETCH_ICE_SERVERS
  if (raw) {
    try {
      const parsed = normalizeIceServers(JSON.parse(raw))
      if (parsed.length > 0) {
        iceServersPromise = Promise.resolve(parsed)
        return iceServersPromise
      }
    } catch {
      // Fall through to the backend/default configuration.
    }
  }

  iceServersPromise = (async () => {
    const controller =
      typeof AbortController !== 'undefined' ? new AbortController() : null
    const timer = controller
      ? window.setTimeout(() => controller.abort(), ICE_CONFIG_TIMEOUT)
      : null
    try {
      const data = await request('/share/ice', {
        signal: controller?.signal,
      })
      const parsed = normalizeIceServers(data?.iceServers)
      if (parsed.length > 0) {
        rtcLog('config', 'ICE servers loaded', {
          servers: parsed.length,
          turn: Boolean(data?.turnConfigured),
        })
        return parsed
      }
    } catch (error) {
      rtcLog('config', 'ICE config unavailable, using defaults', {
        error: error?.message || String(error),
      })
    } finally {
      if (timer) window.clearTimeout(timer)
    }
    return DEFAULT_ICE_SERVERS
  })()
  return iceServersPromise
}

function createPeerConnection(iceServers = DEFAULT_ICE_SERVERS) {
  return new RTCPeerConnection({
    iceServers,
    iceTransportPolicy: 'all',
    iceCandidatePoolSize: 2,
    bundlePolicy: 'max-bundle',
    rtcpMuxPolicy: 'require',
  })
}

function createNegotiationId() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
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
  const raw =
    typeof candidate.candidate === 'string' ? candidate.candidate.trim() : ''
  const parts = raw.replace(/^candidate:/i, '').split(/\s+/)
  const raddrIndex = parts.indexOf('raddr')
  const rportIndex = parts.indexOf('rport')
  // Raw candidate format: foundation component transport priority address
  // port typ type [raddr ...]. Android/browser toJSON() output omits the
  // parsed fields, so keep the raw string for real-device diagnostics.
  return {
    type: candidate.type || parts[7] || 'unknown',
    protocol: candidate.protocol || parts[2]?.toLowerCase() || 'unknown',
    address: candidate.address || parts[4] || '(hidden)',
    port: candidate.port || Number(parts[5]) || 0,
    relatedAddress:
      candidate.relatedAddress ||
      (raddrIndex >= 0 ? parts[raddrIndex + 1] : '') ||
      '',
    relatedPort:
      candidate.relatedPort ||
      (rportIndex >= 0 ? Number(parts[rportIndex + 1]) : 0) ||
      0,
    foundation: candidate.foundation || parts[0] || '',
    raw,
  }
}

function summarizeSdp(sdp) {
  if (!sdp) return null
  const lines = String(sdp).split(/\r\n|\n/)
  return {
    media: lines.filter((line) => line.startsWith('m=')).map((line) => line.slice(2)),
    directions: lines.filter((line) =>
      /^a=(sendrecv|sendonly|recvonly|inactive)$/.test(line),
    ),
    candidates: lines.filter((line) => line.startsWith('a=candidate:')).length,
    iceUfrag: lines.some((line) => line.startsWith('a=ice-ufrag:')),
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
  sourceStream,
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

    // LiveSession always passes the preview stream (or null while the camera
    // is off). In that mode sharing must never open a second camera: mirror
    // the preview exactly. An omitted prop keeps the standalone fallback.
    const followsPreview = sourceStream !== undefined
    if (
      followsPreview &&
      !sourceStream
        ?.getVideoTracks?.()
        .some((candidate) => candidate.readyState === 'live')
    ) {
      rtcLog('teacher', 'teacher preview camera is off; sharing is paused')
      setCameraStatus('off')
      closeAllPeers()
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
          // A sender can exist with a null track when the answer was created
          // before the camera finished opening. Replace that sender rather
          // than adding a second (renegotiation-triggering) transceiver.
          const transceiver = entry.pc
            .getTransceivers()
            .find(
              (candidate) =>
                candidate.sender?.track?.kind === 'video' ||
                candidate.receiver?.track?.kind === 'video',
            )
          const sender =
            transceiver?.sender ||
            entry.pc.getSenders().find((candidate) => candidate.track?.kind === 'video')
          if (sender) {
            if (sender.track !== track) {
              sender
                .replaceTrack(track)
                .then(() =>
                  rtcLog('teacher', 'attached camera track to existing sender', {
                    viewerId,
                  }),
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
      pending.forEach(([viewerId, offer]) =>
        handleOfferRef.current?.(viewerId, offer.sdp, offer.negotiationId),
      )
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

    const createPeer = (viewerId, negotiationId, iceServers) => {
      const existing = peersRef.current.get(viewerId)
      if (
        existing &&
        (!negotiationId || existing.negotiationId === negotiationId) &&
        existing.pc.signalingState !== 'closed' &&
        existing.pc.connectionState !== 'failed'
      ) {
        return existing
      }
      if (existing) closePeer(viewerId)

      const pc = createPeerConnection(iceServers)
      const entry = {
        pc,
        negotiationId: negotiationId || createNegotiationId(),
        remoteSet: false,
        statsLogged: false,
        candidateTypes: new Set(),
        queued: [],
      }
      peersRef.current.set(viewerId, entry)
      rtcLog('teacher', 'created peer connection', {
        viewerId,
        negotiationId: entry.negotiationId,
      })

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
        if (summary) {
          entry.candidateTypes.add(summary.type)
          rtcLog('teacher', 'sending ICE candidate', {
            viewerId,
            negotiationId: entry.negotiationId,
            ...summary,
          })
        }
        sendSignal(viewerId, {
          type: 'ice',
          candidate: event.candidate.toJSON ? event.candidate.toJSON() : event.candidate,
          negotiationId: entry.negotiationId,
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
        rtcLog('teacher', `ICE gathering ${pc.iceGatheringState}`, {
          viewerId,
          peer: pc.connectionState,
          ice: pc.iceConnectionState,
          signaling: pc.signalingState,
        })
      }
      pc.oniceconnectionstatechange = () => {
        rtcLog('teacher', `ICE connection ${pc.iceConnectionState}`, {
          viewerId,
          peer: pc.connectionState,
          signaling: pc.signalingState,
          gathering: pc.iceGatheringState,
        })
        if (pc.iceConnectionState === 'failed') closePeer(viewerId)
      }
      pc.onsignalingstatechange = () => {
        rtcLog('teacher', `signaling ${pc.signalingState}`, {
          viewerId,
          peer: pc.connectionState,
          ice: pc.iceConnectionState,
          gathering: pc.iceGatheringState,
        })
      }
      pc.onconnectionstatechange = () => {
        rtcLog('teacher', `peer connection ${pc.connectionState}`, {
          viewerId,
          ice: pc.iceConnectionState,
          signaling: pc.signalingState,
          gathering: pc.iceGatheringState,
        })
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
        for (const item of queued) {
          const candidate = item?.candidate ?? item
          if (
            item?.negotiationId &&
            entry.negotiationId &&
            item.negotiationId !== entry.negotiationId
          ) {
            continue
          }
          try {
            await entry.pc.addIceCandidate(candidate)
          } catch {
            // Ignore stale candidates from a previous negotiation.
          }
        }
      }
    }

    const answerOffer = async (viewerId, sdp, negotiationId = '') => {
      if (!viewerId || !sdp) return
      rtcLog('teacher', 'offer received', {
        viewerId,
        negotiationId,
        sdpBytes: sdp.length,
        sdp: summarizeSdp(sdp),
      })
      if (cameraStatusRef.current === CAMERA_REQUESTING && !cameraStreamRef.current) {
        pendingOffersRef.current.set(viewerId, { sdp, negotiationId })
        return
      }
      try {
        const iceServers = await resolveIceServers()
        if (disposed) return
        const entry = createPeer(viewerId, negotiationId, iceServers)
        await entry.pc.setRemoteDescription({ type: 'offer', sdp })
        entry.remoteSet = true

        // The viewer offer is recvonly. If the camera opened after the peer
        // was created, attach the track to the existing sender now so the
        // answer advertises an active video section.
        const stream = cameraStreamRef.current
        const track = stream
          ?.getVideoTracks()
          .find((candidate) => candidate.readyState === 'live')
        if (stream && track && !entry.pc.getSenders().some((sender) => sender.track === track)) {
          const transceiver = entry.pc
            .getTransceivers()
            .find(
              (candidate) =>
                candidate.receiver?.track?.kind === 'video' ||
                candidate.sender?.track?.kind === 'video',
            )
          try {
            if (transceiver?.sender) {
              await transceiver.sender.replaceTrack(track)
              rtcLog('teacher', 'attached camera to negotiated video sender', {
                viewerId,
              })
            } else {
              entry.pc.addTrack(track, stream)
            }
          } catch (error) {
            rtcLog('teacher', 'could not attach camera before answer', {
              viewerId,
              error: error?.message || String(error),
            })
          }
        }

        const early = pendingCandidatesRef.current.get(viewerId) || []
        pendingCandidatesRef.current.delete(viewerId)
        entry.queued = [...early, ...(entry.queued || [])]
        await flushCandidates(entry)

        const answer = await entry.pc.createAnswer()
        await entry.pc.setLocalDescription(answer)
        // Include locally gathered candidates in the answer SDP as well as
        // trickling them, so a mobile browser cannot miss the only candidate.
        await waitForIceGathering(entry.pc, 2200)
        if (disposed) {
          closePeer(viewerId)
          return
        }
        sendSignal(viewerId, {
          type: 'answer',
          sdp: entry.pc.localDescription.sdp,
          negotiationId: entry.negotiationId,
        })
        rtcLog('teacher', 'answer sent', {
          viewerId,
          negotiationId: entry.negotiationId,
          sdpBytes: entry.pc.localDescription.sdp.length,
          sdp: summarizeSdp(entry.pc.localDescription.sdp),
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

    const queueOffer = (viewerId, sdp, negotiationId = '') => {
      const previous = offerChainsRef.current.get(viewerId) || Promise.resolve()
      const next = previous
        .catch(() => {})
        .then(() => answerOffer(viewerId, sdp, negotiationId))
        .finally(() => {
          if (offerChainsRef.current.get(viewerId) === next) {
            offerChainsRef.current.delete(viewerId)
          }
        })
      offerChainsRef.current.set(viewerId, next)
    }
    handleOfferRef.current = queueOffer

    const handleIce = async (viewerId, candidate, negotiationId = '') => {
      if (!viewerId || !candidate) return
      rtcLog('teacher', 'received ICE candidate', {
        viewerId,
        negotiationId,
        ...summarizeCandidate(candidate),
      })
      const entry = peersRef.current.get(viewerId)
      const matches =
        entry &&
        (!negotiationId ||
          !entry.negotiationId ||
          negotiationId === entry.negotiationId)
      if (matches && entry.remoteSet) {
        try {
          await entry.pc.addIceCandidate(candidate)
          return
        } catch {
          // Fall through and queue it.
        }
      }
      if (matches) {
        entry.queued = entry.queued || []
        entry.queued.push({ candidate, negotiationId })
        return
      }
      const queued = pendingCandidatesRef.current.get(viewerId) || []
      // Keep memory bounded if a viewer never sends its offer.
      if (queued.length < 120) queued.push({ candidate, negotiationId })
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
          // Keep any early ICE candidates. A mobile viewer can send trickled
          // candidates before its offer finishes crossing the relay.
          rtcLog('teacher', 'viewer joined', { viewerId: message.viewer_id })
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
            queueOffer(message.from, signal.sdp, signal.negotiationId)
          } else if (signal.type === 'ice') {
            handleIce(message.from, signal.candidate, signal.negotiationId)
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
  const [iceDiagnostics, setIceDiagnostics] = useState({
    localCandidates: {},
    remoteCandidates: {},
    inbound: null,
    selectedPair: null,
    track: null,
  })
  const [retryKey, setRetryKey] = useState(0)
  const retryMediaRef = useRef(null)

  useEffect(() => {
    if (!token) {
      setStatus('invalid')
      return undefined
    }

    const MAX_AUTO_MEDIA_RETRIES = 3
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
    let negotiationId = ''
    let renegotiateTimer = null
    let offerTimer = null
    let disconnectTimer = null
    let muteTimer = null
    let statsTimer = null
    let iceChain = Promise.resolve()
    let hasVideo = false
    let remote = null
    let trackListeners = []
    let statsLogged = false
    let autoRetries = 0
    let negotiating = false
    let iceServers = null
    const localCandidateCounts = {}
    const remoteCandidateCounts = {}

    const candidateKey = (summary) =>
      `${summary?.type || 'unknown'}/${summary?.protocol || 'unknown'}`
    const publishCandidates = () => {
      setIceDiagnostics((previous) => ({
        ...previous,
        localCandidates: { ...localCandidateCounts },
        remoteCandidates: { ...remoteCandidateCounts },
      }))
    }
    const publishTrack = (track) => {
      if (!track) return
      setIceDiagnostics((previous) => ({
        ...previous,
        track: {
          kind: track.kind,
          label: track.label || '',
          muted: Boolean(track.muted),
          readyState: track.readyState,
        },
      }))
    }

    const clearTimer = (timer) => {
      if (timer) window.clearTimeout(timer)
      return null
    }
    const clearOfferTimer = () => {
      offerTimer = clearTimer(offerTimer)
    }
    const clearDisconnectTimer = () => {
      disconnectTimer = clearTimer(disconnectTimer)
    }
    const clearMuteTimer = () => {
      muteTimer = clearTimer(muteTimer)
    }
    const clearStatsTimer = () => {
      statsTimer = clearTimer(statsTimer)
    }

    const closePeer = (reason = '') => {
      hasVideo = false
      statsLogged = false
      negotiating = false
      pendingIce = []
      clearOfferTimer()
      clearDisconnectTimer()
      clearMuteTimer()
      clearStatsTimer()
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
      const connection = pc
      pc = null
      negotiationId = ''
      if (connection) {
        try {
          connection.onicecandidate = null
          connection.onicecandidateerror = null
          connection.onicegatheringstatechange = null
          connection.oniceconnectionstatechange = null
          connection.ontrack = null
          connection.onconnectionstatechange = null
          connection.onsignalingstatechange = null
          connection.close()
        } catch {
          // Already closed.
        }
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
      rtcLog('viewer', 'peer connection closed', reason ? { reason } : undefined)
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

    // A phone can take several seconds to complete ICE + DTLS + receive the
    // first keyframe. Tearing the peer connection down after a single 2 s
    // check caused a reconnect loop on Android ("ICE checking" forever).
    // Keep polling and only renegotiate after sustained zero RTP.
    const verifyVideoFlow = (connection, delay = 2500) => {
      clearStatsTimer()
      let attempts = 0
      const check = async () => {
        statsTimer = null
        if (disposed || pc !== connection) return
        attempts += 1
        try {
          const stats = await connection.getStats()
          let frames = 0
          let bytes = 0
          let packets = 0
          let pair = null
          let pairId = ''
          stats.forEach((report) => {
            if (
              report.type === 'inbound-rtp' &&
              (report.kind === 'video' || report.mediaType === 'video')
            ) {
              frames += report.framesDecoded || 0
              bytes += report.bytesReceived || 0
              packets += report.packetsReceived || 0
            }
            if (report.type === 'transport' && report.selectedCandidatePairId) {
              pairId = report.selectedCandidatePairId
            }
          })
          if (pairId) pair = stats.get(pairId) || null
          if (!pair) {
            stats.forEach((report) => {
              if (
                report.type === 'candidate-pair' &&
                (report.nominated || report.state === 'succeeded') &&
                report.bytesReceived > 0
              ) {
                pair = report
              }
            })
          }
          const localCandidate = pair?.localCandidateId
            ? stats.get(pair.localCandidateId)
            : null
          const remoteCandidate = pair?.remoteCandidateId
            ? stats.get(pair.remoteCandidateId)
            : null
          const videoTrack = remote
            ?.getVideoTracks()
            .find((track) => track.readyState === 'live')
          setIceDiagnostics((previous) => ({
            ...previous,
            inbound: {
              frames,
              bytes,
              packets,
              attempts,
              at: Date.now(),
            },
            selectedPair: pair
              ? {
                  state: pair.state,
                  nominated: Boolean(pair.nominated),
                  local: localCandidate
                    ? `${localCandidate.candidateType || '?'}/${localCandidate.protocol || '?'}`
                    : '',
                  remote: remoteCandidate
                    ? `${remoteCandidate.candidateType || '?'}/${remoteCandidate.protocol || '?'}`
                    : '',
                  rtt: pair.currentRoundTripTime ?? null,
                }
              : null,
            track: videoTrack
              ? {
                  kind: videoTrack.kind,
                  label: videoTrack.label || '',
                  muted: Boolean(videoTrack.muted),
                  readyState: videoTrack.readyState,
                }
              : null,
          }))
          const flowing = bytes > 0 || packets > 0
          if (frames > 0 || flowing) {
            autoRetries = 0
            setMediaState(
              frames > 0 && videoTrack && !videoTrack.muted
                ? 'live'
                : 'connected',
            )
            // Packets may arrive before the first decodable frame. Keep
            // checking until the video element reports live, but never tear
            // down a path that is carrying RTP.
            if (frames === 0 && attempts < 8) {
              statsTimer = window.setTimeout(check, 2000)
            }
            return
          }
          rtcLog('viewer', 'peer connected but no video RTP arrived', {
            peer: connection.connectionState,
            ice: connection.iceConnectionState,
            gathering: connection.iceGatheringState,
            attempt: attempts,
            selectedPair: pair
              ? {
                  state: pair.state,
                  local: localCandidate?.candidateType,
                  remote: remoteCandidate?.candidateType,
                }
              : null,
          })
          if (attempts < 4 && !disposed && pc === connection) {
            statsTimer = window.setTimeout(check, 2500)
            return
          }
          restartNegotiation(800, 'no-video-rtp')
        } catch (error) {
          rtcLog('viewer', 'could not verify video RTP', {
            error: error?.message || String(error),
            attempt: attempts,
          })
          if (attempts < 4 && !disposed && pc === connection) {
            statsTimer = window.setTimeout(check, 2500)
          }
        }
      }
      statsTimer = window.setTimeout(check, delay)
    }

    const ensurePeer = (servers) => {
      if (pc) return pc
      const connection = createPeerConnection(servers || iceServers || DEFAULT_ICE_SERVERS)
      const connectionNegotiationId = createNegotiationId()
      pc = connection
      negotiationId = connectionNegotiationId
      setMediaState('connecting')
      setPeerState(connection.connectionState)
      setIceState(connection.iceConnectionState)
      setIceGatheringState(connection.iceGatheringState)
      rtcLog('viewer', 'created peer connection', {
        viewerId,
        negotiationId: connectionNegotiationId,
      })

      connection.onicecandidate = (event) => {
        if (disposed || pc !== connection) return
        if (!event.candidate) {
          rtcLog('viewer', 'ICE gathering complete', {
            negotiationId: connectionNegotiationId,
          })
          return
        }
        const summary = summarizeCandidate(event.candidate)
        if (summary) {
          const key = candidateKey(summary)
          localCandidateCounts[key] = (localCandidateCounts[key] || 0) + 1
          publishCandidates()
          rtcLog('viewer', 'sending ICE candidate', {
            negotiationId: connectionNegotiationId,
            ...summary,
          })
        }
        sendSignal({
          type: 'ice',
          candidate: event.candidate.toJSON
            ? event.candidate.toJSON()
            : event.candidate,
          negotiationId: connectionNegotiationId,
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
        if (disposed || pc !== connection) return
        setIceGatheringState(connection.iceGatheringState)
        rtcLog('viewer', `ICE gathering ${connection.iceGatheringState}`, {
          viewerId,
          signaling: connection.signalingState,
        })
      }
      connection.onsignalingstatechange = () => {
        if (disposed || pc !== connection) return
        rtcLog('viewer', `signaling ${connection.signalingState}`, {
          viewerId,
          iceGathering: connection.iceGatheringState,
          ice: connection.iceConnectionState,
        })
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
        publishTrack(track)
        setRemoteStream(stream)
        setMediaState('connected')

        const updateFromTrack = () => {
          if (disposed || pc !== connection) return
          publishTrack(track)
          if (track.readyState === 'ended') {
            setMediaState('reconnecting')
            clearMuteTimer()
          } else if (track.muted) {
            // Tracks start muted until RTP arrives. Stay in "connected" and
            // verify the path instead of flashing "Reconnecting camera…".
            clearMuteTimer()
            muteTimer = window.setTimeout(() => {
              muteTimer = null
              if (
                !disposed &&
                pc === connection &&
                (track.muted || track.readyState === 'ended')
              ) {
                rtcLog('viewer', 'remote video stayed muted', {
                  readyState: track.readyState,
                  peer: connection.connectionState,
                  ice: connection.iceConnectionState,
                })
                verifyVideoFlow(connection, 0)
              }
            }, 10000)
          } else {
            clearMuteTimer()
            if (connection.connectionState === 'connected') setMediaState('live')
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
          if (track.kind === 'video') restartNegotiation(700, 'remote-track-ended')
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
          gathering: connection.iceGatheringState,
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
          verifyVideoFlow(connection, 2500)
        } else if (next === 'disconnected') {
          setMediaState('reconnecting')
          clearDisconnectTimer()
          disconnectTimer = window.setTimeout(() => {
            disconnectTimer = null
            if (disposed || pc !== connection) return
            if (connection.connectionState === 'disconnected') {
              rtcLog('viewer', 'peer stayed disconnected, renegotiating')
              restartNegotiation(400, 'peer-disconnected')
            }
          }, 6000)
        } else if (next === 'failed') {
          setMediaState('failed')
          rtcLog('viewer', 'peer connection failed, restarting')
          restartNegotiation(350, 'peer-failed')
        } else if (next === 'closed') {
          setMediaState('idle')
        }
      }
      connection.oniceconnectionstatechange = () => {
        if (disposed || pc !== connection) return
        const next = connection.iceConnectionState
        setIceState(next)
        rtcLog('viewer', `ICE connection ${next}`, {
          viewerId,
          gathering: connection.iceGatheringState,
          signaling: connection.signalingState,
        })
        if (next === 'connected' || next === 'completed') {
          clearDisconnectTimer()
          if (!statsLogged) {
            statsLogged = true
            logSelectedCandidatePair(connection, 'viewer')
          }
          verifyVideoFlow(connection, 2500)
        } else if (next === 'failed') {
          setMediaState('failed')
          restartNegotiation(350, 'ice-failed')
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
        // Mobile ICE can legitimately stay in "checking" for a while on a
        // busy Wi-Fi network. Only give up after 30 s of no progress.
        rtcLog('viewer', 'negotiation watchdog fired without a connected peer', {
          peer: connection.connectionState,
          ice: connection.iceConnectionState,
          signaling: connection.signalingState,
          gathering: connection.iceGatheringState,
        })
        restartNegotiation(500, 'offer-timeout')
      }, 30000)
    }

    function scheduleNegotiation(delay = 250) {
      if (disposed) return
      if (renegotiateTimer) window.clearTimeout(renegotiateTimer)
      renegotiateTimer = window.setTimeout(() => {
        renegotiateTimer = null
        if (!disposed) negotiate()
      }, delay)
    }

    function restartNegotiation(delay = 150, reason = '', manual = false) {
      if (disposed) return
      if (!manual && autoRetries >= MAX_AUTO_MEDIA_RETRIES) {
        rtcLog('viewer', 'automatic media retries exhausted', { reason })
        setMediaState('failed')
        closePeer('retries-exhausted')
        return
      }
      if (!manual) autoRetries += 1
      rtcLog('viewer', 'restarting negotiation', { reason, attempt: autoRetries })
      closePeer(reason)
      scheduleNegotiation(delay)
    }

    const flushIce = () => {
      iceChain = iceChain
        .then(async () => {
          for (let round = 0; round < 8; round += 1) {
            const connection = pc
            if (!connection || !connection.remoteDescription) return
            const queued = pendingIce
            if (queued.length === 0) return
            pendingIce = []
            let added = 0
            for (const item of queued) {
              if (
                item.negotiationId &&
                negotiationId &&
                item.negotiationId !== negotiationId
              ) {
                continue
              }
              try {
                await connection.addIceCandidate(item.candidate)
                added += 1
              } catch {
                // Ignore candidates that belong to a previous negotiation.
              }
            }
            if (added === 0) return
          }
        })
        .catch(() => {})
      return iceChain
    }

    const handleSignal = async (signal) => {
      if (!signal || typeof signal !== 'object') return
      if (signal.type === 'answer') {
        const connection = pc
        if (!connection) return
        if (
          signal.negotiationId &&
          negotiationId &&
          signal.negotiationId !== negotiationId
        ) {
          rtcLog('viewer', 'ignored answer for an old negotiation', {
            signalId: signal.negotiationId,
            negotiationId,
          })
          return
        }
        if (connection.signalingState !== 'have-local-offer') {
          rtcLog('viewer', 'ignored answer in signaling state', {
            signaling: connection.signalingState,
          })
          return
        }
        try {
          await connection.setRemoteDescription({ type: 'answer', sdp: signal.sdp })
          rtcLog('viewer', 'answer applied', {
            sdpBytes: signal.sdp?.length || 0,
            peer: connection.connectionState,
            ice: connection.iceConnectionState,
          })
          await flushIce()
          if (
            connection.connectionState === 'connected' ||
            connection.iceConnectionState === 'connected' ||
            connection.iceConnectionState === 'completed'
          ) {
            verifyVideoFlow(connection, 1200)
          }
        } catch (error) {
          rtcLog('viewer', 'answer failed', error?.message || String(error))
          restartNegotiation(500, 'answer-failed')
        }
      } else if (signal.type === 'ice') {
        if (!signal.candidate) return
        const summary = summarizeCandidate(signal.candidate)
        if (summary) {
          const key = candidateKey(summary)
          remoteCandidateCounts[key] = (remoteCandidateCounts[key] || 0) + 1
          publishCandidates()
        }
        rtcLog('viewer', 'remote ICE candidate', {
          negotiationId: signal.negotiationId || '',
          ...summary,
        })
        pendingIce.push({
          candidate: signal.candidate,
          negotiationId: signal.negotiationId || '',
        })
        if (pendingIce.length > 160) pendingIce = pendingIce.slice(-120)
        if (pc?.remoteDescription) flushIce()
      }
    }

    const maybeNegotiate = (delay = 250) => {
      if (disposed || !teacherOnline || !cameraLive || !viewerId) return
      if (pc && pc.signalingState === 'have-local-offer') return
      if (pc && pc.connectionState === 'connected' && hasVideo) return
      if (
        pc &&
        (pc.connectionState === 'new' || pc.connectionState === 'connecting')
      ) {
        // ICE/SDP is already in flight. Scheduling another offer here
        // renegotiates every snapshot and can stall real phones, so only the
        // 30 s watchdog is allowed to replace this connection.
        return
      }
      if (pc && pc.connectionState === 'connected') {
        // Connected but no track yet: check RTP instead of renegotiating.
        verifyVideoFlow(pc, 500)
        return
      }
      if (
        pc &&
        pc.connectionState !== 'failed' &&
        pc.connectionState !== 'closed' &&
        pc.connectionState !== 'disconnected'
      ) {
        return
      }
      autoRetries = 0
      restartNegotiation(delay, 'media-needed')
    }

    const negotiate = async () => {
      if (disposed || !teacherOnline || !cameraLive || !viewerId) return
      if (negotiating || (pc && pc.signalingState === 'have-local-offer')) return
      negotiating = true
      try {
        if (!iceServers) {
          iceServers = await resolveIceServers()
          if (disposed) return
        }
        const connection = ensurePeer(iceServers)
        if (disposed || pc !== connection) return
        if (connection.signalingState !== 'stable') {
          rtcLog('viewer', 'negotiation skipped in signaling state', {
            signaling: connection.signalingState,
          })
          return
        }
        if (
          !connection
            .getTransceivers()
            .some(
              (transceiver) =>
                transceiver.receiver?.track?.kind === 'video' ||
                transceiver.sender?.track?.kind === 'video',
            )
        ) {
          connection.addTransceiver('video', { direction: 'recvonly' })
        }
        const offer = await connection.createOffer()
        await connection.setLocalDescription(offer)
        if (disposed || pc !== connection) return
        sendSignal({
          type: 'offer',
          sdp: connection.localDescription.sdp,
          negotiationId,
        })
        rtcLog('viewer', 'offer sent', {
          viewerId,
          negotiationId,
          sdpBytes: connection.localDescription.sdp.length,
          iceGathering: connection.iceGatheringState,
        })
        armOfferTimer(connection)
      } catch (error) {
        rtcLog('viewer', 'failed to create offer', error?.message || String(error))
        negotiating = false
        restartNegotiation(1200, 'offer-create-failed')
        return
      } finally {
        negotiating = false
      }
    }

    retryMediaRef.current = () => {
      rtcLog('viewer', 'manual camera retry requested')
      autoRetries = 0
      setMediaState('connecting')
      restartNegotiation(80, 'manual-retry', true)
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
        autoRetries = 0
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
              closePeer('viewer id changed')
            }
            viewerId = nextViewerId
          }
          if (typeof message.camera === 'string') {
            cameraLive = message.camera === 'live'
            setCameraStatus(message.camera)
          }
          if (teacherOnline && cameraLive) maybeNegotiate(300)
        } else if (message.type === 'viewers') {
          if (typeof message.count === 'number') setViewerCount(message.count)
        } else if (message.type === 'teacher') {
          teacherOnline = Boolean(message.connected)
          setTeacherConnected(teacherOnline)
          if (teacherOnline) {
            autoRetries = 0
            if (cameraLive) maybeNegotiate(250)
          } else {
            closePeer('teacher offline')
          }
        } else if (message.type === 'camera') {
          const next = String(message.status || 'off')
          cameraLive = next === 'live'
          setCameraStatus(next)
          if (cameraLive && teacherOnline) {
            maybeNegotiate(250)
          } else {
            closePeer('camera not live')
          }
        } else if (message.type === 'signal') {
          handleSignal(message.signal)
        } else if (message.type === 'ended') {
          setStatus('ended')
          teacherOnline = false
          setTeacherConnected(false)
          closePeer('session ended')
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
        closePeer('signaling socket closed')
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
      if (document.visibilityState !== 'visible') return
      if (!socket) {
        if (reconnectTimer) window.clearTimeout(reconnectTimer)
        reconnectTimer = null
        connect()
        return
      }
      if (!teacherOnline || !cameraLive) return
      if (
        !pc ||
        pc.connectionState === 'failed' ||
        pc.connectionState === 'disconnected' ||
        pc.connectionState === 'closed'
      ) {
        autoRetries = 0
        restartNegotiation(200, 'page-visible')
      } else if (pc.connectionState === 'connected') {
        verifyVideoFlow(pc, 250)
      }
    }
    const handleOnline = () => {
      if (!socket) {
        if (reconnectTimer) window.clearTimeout(reconnectTimer)
        reconnectTimer = null
        connect()
        return
      }
      if (teacherOnline && cameraLive) {
        autoRetries = 0
        if (!pc || pc.connectionState !== 'connected') {
          restartNegotiation(200, 'network-online')
        } else {
          verifyVideoFlow(pc, 250)
        }
      }
    }
    const handleOffline = () => setMediaState('reconnecting')
    const handlePageShow = (event) => {
      if (event.persisted) handleVisibility()
    }
    document.addEventListener('visibilitychange', handleVisibility)
    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)
    window.addEventListener('pageshow', handlePageShow)

    return () => {
      disposed = true
      retryMediaRef.current = null
      document.removeEventListener('visibilitychange', handleVisibility)
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
      window.removeEventListener('pageshow', handlePageShow)
      if (reconnectTimer) window.clearTimeout(reconnectTimer)
      if (heartbeat) window.clearInterval(heartbeat)
      if (renegotiateTimer) window.clearTimeout(renegotiateTimer)
      clearOfferTimer()
      clearDisconnectTimer()
      clearMuteTimer()
      clearStatsTimer()
      if (socket) {
        socket.onclose = null
        try {
          socket.close()
        } catch {
          // The socket may already be closed.
        }
      }
      closePeer('viewer unmounted')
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
    iceDiagnostics,
    reconnect,
    reconnectMedia,
  }
}
