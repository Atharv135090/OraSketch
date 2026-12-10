import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useParams } from 'react-router-dom'
import * as fabric from 'fabric'
import {
  AlertTriangle,
  Camera,
  CameraOff,
  Loader2,
  MonitorPlay,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Video,
  Wifi,
  WifiOff,
} from 'lucide-react'
import ThreeDVisual from '../components/ThreeDVisual'
import { imageProxyUrl } from '../services/api'
import { useSharedSession } from '../services/liveShare'
import '../orasketch.css'

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, Number.isFinite(value) ? value : min))
}

function statusLabel(status, teacherConnected) {
  if (status === 'connecting') return 'Connecting'
  if (status === 'reconnecting') return 'Reconnecting'
  if (status === 'ended') return 'Session ended'
  if (status === 'invalid') return 'Link expired'
  if (status === 'error') return 'Connection error'
  return teacherConnected ? 'Live' : 'Waiting for teacher'
}

function cameraLabel(cameraStatus, mediaState, live, playbackState) {
  if (live) return 'Live camera'
  if (playbackState === 'blocked') return 'Tap to start camera'
  if (playbackState === 'error') return 'Video playback error'
  if (cameraStatus === 'denied') return 'Camera permission denied'
  if (cameraStatus === 'unavailable') return 'Camera unavailable'
  if (cameraStatus === 'error') return 'Camera error'
  if (cameraStatus === 'off' || cameraStatus === 'idle') return 'Camera off'
  if (mediaState === 'reconnecting' || mediaState === 'failed') {
    return 'Reconnecting camera…'
  }
  return 'Connecting camera…'
}

function parseBoardDocument(json) {
  if (!json) return null
  try {
    const document = typeof json === 'string' ? JSON.parse(json) : json
    if (!document || typeof document !== 'object') return null
    const objects = Array.isArray(document.objects) ? document.objects : []
    return {
      document,
      objectCount: objects.length,
      hasContent: objects.some((object) => object && object.visible !== false),
    }
  } catch {
    return null
  }
}

function frameStyleFor(frame) {
  if (!frame) return undefined
  const width = clamp(frame.width, 0.16, 1)
  const height = clamp(frame.height, 0.12, 1)
  return {
    left: `${clamp(frame.x, 0, Math.max(0, 1 - width)) * 100}%`,
    top: `${clamp(frame.y, 0, Math.max(0, 1 - height)) * 100}%`,
    width: `${width * 100}%`,
    height: `${height * 100}%`,
    transform: `rotate(${frame.rotation || 0}deg)`,
  }
}

function VisualContent({ visual, modelState, className = '' }) {
  if (!visual) return null
  if (visual.type === 'svg') {
    return (
      <div
        className={`os-viewer-visual ${className}`}
        dangerouslySetInnerHTML={{ __html: visual.svg }}
      />
    )
  }
  if (visual.type === 'image') {
    return (
      <div className={`os-viewer-visual is-image ${className}`}>
        <img
          src={imageProxyUrl(visual.url)}
          alt={visual.title || 'Shared teaching visual'}
          draggable={false}
        />
      </div>
    )
  }
  if (visual.type === '3d') {
    return (
      <div className={`os-viewer-3d ${className}`}>
        <div className="os-viewer-model-frame">
          <ThreeDVisual
            key={visual.id || visual.model || 'shared-model'}
            model={visual.model || 'cube'}
            initialAutoRotate={Boolean(modelState?.autoRotate)}
            lightIntensity={modelState?.lightIntensity}
            viewRotation={modelState?.rotation}
            viewCamera={modelState?.camera}
          />
        </div>
      </div>
    )
  }
  return null
}

/**
 * Read-only render of the teacher's fabric whiteboard snapshot. Kept as a
 * static canvas so students cannot edit it, while line work stays sharp at
 * every screen size.
 */
function WhiteboardSnapshot({ document, onStatus }) {
  const canvasRef = useRef(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    const element = canvasRef.current
    if (!element || !document) return undefined
    let disposed = false
    let canvas = null

    const load = async () => {
      try {
        const parsed = document
        const width = clamp(Number(parsed.width) || 1280, 320, 4096)
        const height = clamp(Number(parsed.height) || 720, 240, 4096)
        canvas = new fabric.StaticCanvas(element, {
          width,
          height,
          backgroundColor: '#f8fafc',
          selection: false,
          renderOnAddRemove: false,
        })
        await canvas.loadFromJSON(parsed)
        if (disposed) return
        canvas.backgroundColor = '#f8fafc'
        canvas.selection = false
        canvas.forEachObject((object) => {
          object.selectable = false
          object.evented = false
        })

        // Crop the teacher's empty canvas margins so diagrams fill the
        // student screen instead of shrinking inside a mostly blank board.
        let bounds = null
        canvas.getObjects().forEach((object) => {
          try {
            const rect = object.getBoundingRect()
            if (!rect || rect.width <= 0 || rect.height <= 0) return
            bounds = bounds
              ? {
                  left: Math.min(bounds.left, rect.left),
                  top: Math.min(bounds.top, rect.top),
                  right: Math.max(bounds.right, rect.left + rect.width),
                  bottom: Math.max(bounds.bottom, rect.top + rect.height),
                }
              : {
                  left: rect.left,
                  top: rect.top,
                  right: rect.left + rect.width,
                  bottom: rect.top + rect.height,
                }
          } catch {
            // Skip objects that cannot report bounds.
          }
        })

        if (bounds) {
          const padding = 26
          const width = clamp(bounds.right - bounds.left + padding * 2, 180, 4096)
          const height = clamp(bounds.bottom - bounds.top + padding * 2, 140, 4096)
          canvas.setDimensions({
            width: Math.round(width),
            height: Math.round(height),
          })
          canvas.setViewportTransform([
            1,
            0,
            0,
            1,
            Math.round(padding - bounds.left),
            Math.round(padding - bounds.top),
          ])
        }

        canvas.renderAll()
        setFailed(false)
        onStatus?.('ready')
      } catch {
        if (!disposed) {
          setFailed(true)
          onStatus?.('error')
        }
      }
    }

    load()

    return () => {
      disposed = true
      try {
        canvas?.dispose()
      } catch {
        // Already disposed.
      }
    }
  }, [document, onStatus])

  if (failed) return null
  return (
    <div className="os-viewer-board-snapshot">
      <canvas ref={canvasRef} aria-label="Teacher whiteboard" />
    </div>
  )
}

/**
 * Attach the remote stream and only report `live` after the phone actually
 * presents a video frame. A MediaStream can exist for tens of seconds before
 * ICE finds a path, and mobile autoplay can reject playback; neither should be
 * labelled as a live camera.
 */
function useVideoPlayback(remoteStream) {
  const videoRef = useRef(null)
  const [playback, setPlayback] = useState({
    state: 'idle',
    width: 0,
    height: 0,
    error: '',
  })
  const playRef = useRef(null)

  useEffect(() => {
    const video = videoRef.current
    if (!video || !remoteStream) {
      setPlayback({ state: 'idle', width: 0, height: 0, error: '' })
      return undefined
    }

    let disposed = false
    let frameHandle = null
    let pollTimer = null
    let retryTimer = null
    let lastTime = -1
    let currentState = 'waiting'

    const update = (next, error = '') => {
      if (disposed) return
      currentState = next
      setPlayback((previous) => {
        const width = video.videoWidth || 0
        const height = video.videoHeight || 0
        if (
          previous.state === next &&
          previous.width === width &&
          previous.height === height &&
          previous.error === error
        ) {
          return previous
        }
        return { state: next, width, height, error }
      })
    }

    const cancelFrame = () => {
      if (
        frameHandle != null &&
        typeof video.cancelVideoFrameCallback === 'function'
      ) {
        try {
          video.cancelVideoFrameCallback(frameHandle)
        } catch {
          // The element may already be detached.
        }
      }
      frameHandle = null
    }

    const scheduleFrame = () => {
      if (disposed || frameHandle != null) return
      if (typeof video.requestVideoFrameCallback !== 'function') return
      try {
        frameHandle = video.requestVideoFrameCallback(() => {
          frameHandle = null
          if (disposed) return
          if (video.videoWidth > 0 && video.videoHeight > 0) update('live')
          scheduleFrame()
        })
      } catch {
        // Fall back to the current-time poll below.
      }
    }

    const poll = () => {
      if (disposed) return
      const hasSize = video.videoWidth > 0 && video.videoHeight > 0
      const progressed =
        video.readyState >= 2 && !video.paused && video.currentTime !== lastTime
      if (hasSize && progressed) {
        lastTime = video.currentTime
        if (currentState !== 'live') update('live')
        scheduleFrame()
      }
      pollTimer = window.setTimeout(poll, 500)
    }

    const play = async () => {
      if (disposed) return
      try {
        video.muted = true
        video.defaultMuted = true
        video.playsInline = true
        video.setAttribute('playsinline', '')
        video.setAttribute('webkit-playsinline', '')
        if (video.srcObject !== remoteStream) video.srcObject = remoteStream
        if (video.paused) await video.play()
        if (disposed) return
        if (currentState !== 'live') update('starting')
        scheduleFrame()
      } catch (error) {
        if (disposed) return
        const blocked = error?.name === 'NotAllowedError'
        update(
          blocked ? 'blocked' : 'error',
          error?.message || 'Video playback was blocked by this browser.',
        )
        if (!blocked) {
          if (retryTimer) window.clearTimeout(retryTimer)
          retryTimer = window.setTimeout(play, 1000)
        }
      }
    }

    const onLoadedMetadata = () => {
      if (!disposed && currentState !== 'live') update('starting')
      scheduleFrame()
      play()
    }
    const onCanPlay = () => play()
    const onPlaying = () => {
      if (!disposed && currentState !== 'live' && currentState !== 'blocked') {
        update('starting')
      }
      scheduleFrame()
    }
    const onWaiting = () => {
      if (!disposed && currentState !== 'live' && currentState !== 'blocked') {
        update('waiting')
      }
    }
    const onStalled = onWaiting
    const onError = () => {
      update(
        'error',
        video.error?.message || 'This phone could not play the camera stream.',
      )
    }
    const onVisibility = () => {
      if (document.visibilityState === 'visible') play()
    }

    video.addEventListener('loadedmetadata', onLoadedMetadata)
    video.addEventListener('canplay', onCanPlay)
    video.addEventListener('playing', onPlaying)
    video.addEventListener('waiting', onWaiting)
    video.addEventListener('stalled', onStalled)
    video.addEventListener('error', onError)
    document.addEventListener('visibilitychange', onVisibility)

    update('waiting')
    play()
    poll()
    retryTimer = window.setTimeout(() => {
      if (!disposed && video.paused && currentState !== 'blocked') play()
    }, 1500)
    playRef.current = play

    return () => {
      disposed = true
      playRef.current = null
      cancelFrame()
      if (pollTimer) window.clearTimeout(pollTimer)
      if (retryTimer) window.clearTimeout(retryTimer)
      video.removeEventListener('loadedmetadata', onLoadedMetadata)
      video.removeEventListener('canplay', onCanPlay)
      video.removeEventListener('playing', onPlaying)
      video.removeEventListener('waiting', onWaiting)
      video.removeEventListener('stalled', onStalled)
      video.removeEventListener('error', onError)
      document.removeEventListener('visibilitychange', onVisibility)
      if (video.srcObject === remoteStream) video.srcObject = null
    }
  }, [remoteStream])

  const playNow = useCallback(() => {
    playRef.current?.()
  }, [])

  return { videoRef, playback, playNow }
}

function CameraFeed({
  remoteStream,
  cameraStatus,
  mediaState,
  peerState,
  iceState,
  iceGatheringState,
  iceDiagnostics,
  onRetryMedia,
  className = '',
  showBadge = true,
}) {
  const { videoRef, playback, playNow } = useVideoPlayback(remoteStream)
  const [stalled, setStalled] = useState(false)
  const hasStream = Boolean(remoteStream)
  const live = playback.state === 'live'
  const blocked = playback.state === 'blocked'
  const failed = playback.state === 'error'
  const off =
    cameraStatus === 'denied' ||
    cameraStatus === 'unavailable' ||
    cameraStatus === 'error'
  const label = cameraLabel(
    cameraStatus,
    mediaState,
    live,
    playback.state,
  )
  const diagnostics = iceDiagnostics || {}
  const candidateSummary = (counts) =>
    Object.entries(counts || {})
      .map(([type, count]) => `${type}×${count}`)
      .join(', ') || 'none'
  const inbound = diagnostics.inbound
  const pair = diagnostics.selectedPair
  const track = diagnostics.track

  useEffect(() => {
    if (!hasStream || live || blocked) {
      setStalled(false)
      return undefined
    }
    const timer = window.setTimeout(() => setStalled(true), 9000)
    return () => window.clearTimeout(timer)
  }, [blocked, hasStream, live, remoteStream])

  return (
    <div
      className={`os-viewer-camera-feed ${className}`}
      data-peer-state={peerState || 'new'}
      data-ice-state={iceState || 'new'}
      data-media-state={mediaState || 'idle'}
      data-video-state={playback.state}
    >
      {hasStream ? (
        <video
          ref={videoRef}
          className="os-viewer-camera-video"
          autoPlay
          muted
          playsInline
          onClick={playNow}
        />
      ) : (
        <div className="os-viewer-camera-placeholder">
          {off ? <CameraOff size={30} /> : <Camera size={30} />}
          {!off && <Loader2 size={18} className="spin" />}
          <strong>{label}</strong>
          <span>
            {off
              ? 'The teacher can still share the whiteboard and diagrams.'
              : 'The teacher’s camera will appear here automatically.'}
          </span>
          {!off && (
            <span className="os-viewer-camera-diagnostic">
              Peer {peerState || 'new'} · ICE {iceState || 'new'} · Gather{' '}
              {iceGatheringState || 'new'}
            </span>
          )}
          {!off && (
            <span className="os-viewer-camera-diagnostic">
              L {candidateSummary(diagnostics.localCandidates)} · R{' '}
              {candidateSummary(diagnostics.remoteCandidates)}
            </span>
          )}
        </div>
      )}

      {hasStream && !live && (
        <div
          className={`os-viewer-camera-waiting ${blocked ? 'is-actionable' : ''}`}
        >
          {blocked ? (
            <button type="button" className="os-viewer-play-button" onClick={playNow}>
              <Video size={22} />
              <strong>Tap to start camera</strong>
              <span>Your browser blocked autoplay.</span>
            </button>
          ) : failed ? (
            <>
              <CameraOff size={24} />
              <strong>Video could not start</strong>
              <span>{playback.error || 'Tap reconnect to try again.'}</span>
            </>
          ) : (
            <>
              <Loader2 size={22} className="spin" />
              <strong>
                {mediaState === 'reconnecting'
                  ? 'Reconnecting camera…'
                  : stalled
                    ? 'Camera connected, waiting for video'
                    : 'Starting video…'}
              </strong>
              <span>
                {stalled
                  ? 'The connection is open but no video frames arrived.'
                  : 'Connecting the teacher’s camera to this device.'}
              </span>
            </>
          )}
          {!live && (
            <span className="os-viewer-camera-diagnostic">
              Peer {peerState || 'new'} · ICE {iceState || 'new'}/{iceGatheringState || 'new'} ·
              Pair{' '}
              {pair
                ? `${pair.state} ${pair.local || '?'}→${pair.remote || '?'}`
                : 'none'}
            </span>
          )}
          {!live && (
            <span className="os-viewer-camera-diagnostic">
              L {candidateSummary(diagnostics.localCandidates)} · R{' '}
              {candidateSummary(diagnostics.remoteCandidates)} · RTP{' '}
              {inbound?.frames ?? 0}f {Math.round((inbound?.bytes || 0) / 1024)}KB{' '}
              {inbound?.packets ?? 0}p · Track{' '}
              {track
                ? `${track.readyState}${track.muted ? '/muted' : ''}`
                : 'none'}
            </span>
          )}
          {(failed || stalled || mediaState === 'failed') && onRetryMedia && (
            <button
              type="button"
              className="os-btn os-btn-ghost os-btn-sm"
              onClick={onRetryMedia}
            >
              <RefreshCw size={13} /> Reconnect camera
            </button>
          )}
        </div>
      )}

      {showBadge && (
        <span
          className={`os-viewer-camera-badge ${live ? 'is-live' : ''}`}
          title={`connection=${peerState || 'new'}, ice=${iceState || 'new'}, gathering=${iceGatheringState || 'new'}, video=${playback.state}`}
        >
          {live ? <Video size={12} /> : <CameraOff size={12} />}
          {label}
        </span>
      )}
    </div>
  )
}

export default function SharedSessionViewer() {
  const { token } = useParams()
  const {
    state,
    status,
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
  } = useSharedSession(token)

  const topic = state?.topic || 'Live teaching session'
  const visual = state?.visual || null
  const overlay = state?.overlay || null
  const overlayVisual = overlay?.visual || (overlay ? visual : null)
  const overlayVisible =
    Boolean(overlay) &&
    !overlay.hidden &&
    Boolean(overlayVisual) &&
    overlay.visible !== false
  const boardJSON = state?.whiteboard?.json || ''
  const teacherView = state?.viewMode || 'camera'
  const displayMode = state?.displayMode || 'WHITEBOARD'

  const layout =
    displayMode === 'CAMERA_OVERLAY' ||
    teacherView === 'camera' ||
    teacherView === 'fullscreen'
      ? 'camera'
      : teacherView === 'split'
        ? 'split'
        : 'whiteboard'

  const overlayFrame = overlay?.frame
  const frameStyle = useMemo(() => frameStyleFor(overlayFrame), [overlayFrame])

  const board = useMemo(() => parseBoardDocument(boardJSON), [boardJSON])
  const [failedBoard, setFailedBoard] = useState(null)

  const handleBoardStatus = useCallback(
    (next) => {
      if (next === 'ready') setFailedBoard(null)
      if (next === 'error') setFailedBoard(board?.document || null)
    },
    [board?.document],
  )

  const boardRenderFailed =
    Boolean(board?.document) && failedBoard === board?.document

  const boardHasContent = Boolean(board?.hasContent) && !boardRenderFailed
  const cameraOverlayVisual = overlayVisible
    ? overlayVisual
    : displayMode === 'CAMERA_OVERLAY' &&
        overlay?.hidden !== true &&
        overlay?.visible !== false
      ? visual
      : null
  const cameraOverlayIs3D = cameraOverlayVisual?.type === '3d'

  const label = statusLabel(status, teacherConnected)
  const connected = status === 'connected'
  const waiting = connected && !teacherConnected
  const endedOrInvalid = status === 'invalid' || status === 'error' || status === 'ended'
  const visualBoardContent = visual ? (
    <VisualContent
      visual={visual}
      modelState={state?.model}
      className="is-board"
    />
  ) : null
  const boardContent = boardHasContent ? (
    <WhiteboardSnapshot document={board.document} onStatus={handleBoardStatus} />
  ) : (
    visualBoardContent
  )
  const sharedVisualTitle =
    visual?.title ||
    (!overlay?.hidden ? overlayVisual?.title : '') ||
    (boardHasContent ? 'Shared whiteboard' : '')
  const sharedContentVisible = Boolean(boardContent || sharedVisualTitle)

  return (
    <div className={`os-viewer-page is-${layout}`}>
      <header className="os-viewer-header">
        <div className="os-viewer-brand">
          <span className="os-viewer-brand-mark">
            <Sparkles size={18} />
          </span>
          <span>
            <strong>OraSketch</strong>
            <small>Live student view</small>
          </span>
        </div>
        <div className="os-viewer-header-meta">
          <span
            className={`os-viewer-status ${connected ? 'live' : ''} ${
              waiting ? 'waiting' : ''
            } ${status === 'reconnecting' ? 'reconnecting' : ''}`}
          >
            <span className="os-status-dot" />
            {label}
          </span>
          <span className="os-viewer-readonly">
            <ShieldCheck size={13} /> Read-only
          </span>
        </div>
      </header>

      <main className="os-viewer-main">
        <div className="os-viewer-topic">
          <span className="os-eyebrow">
            <MonitorPlay size={13} /> Live teaching topic
          </span>
          <h1>{topic}</h1>
          <p>
            {sharedContentVisible
              ? sharedVisualTitle || 'Shared teaching visual'
              : 'Your teacher has not shared a visual yet.'}
          </p>
        </div>

        {status === 'reconnecting' && (
          <div className="os-viewer-banner">
            <WifiOff size={15} />
            <span>Connection lost. Reconnecting automatically…</span>
            <button type="button" onClick={reconnect}>
              Retry now
            </button>
          </div>
        )}

        {waiting && (
          <div className="os-viewer-banner is-warning">
            <Wifi size={15} />
            <span>
              Connected to the session, but the teacher&apos;s screen is offline.
              Keep this page open — it will resume automatically.
            </span>
          </div>
        )}

        <section className="os-viewer-stage-wrap" aria-live="polite">
          {endedOrInvalid ? (
            <div className="os-viewer-stage os-viewer-stage-message">
              <div className={`os-viewer-empty ${status === 'invalid' ? 'is-error' : ''}`}>
                {status === 'ended' ? (
                  <MonitorPlay size={30} />
                ) : (
                  <AlertTriangle size={30} />
                )}
                <strong>
                  {status === 'invalid'
                    ? 'This session link is invalid or has expired'
                    : status === 'ended'
                      ? 'This live session has ended'
                      : 'The student view could not connect'}
                </strong>
                <p>
                  {status === 'invalid'
                    ? 'Ask your teacher to share a fresh QR code.'
                    : status === 'ended'
                      ? 'Ask your teacher for a new QR code to join another lesson.'
                      : 'Check that the phone and computer are on the same Wi-Fi network, then try again.'}
                </p>
                {status !== 'ended' && (
                  <button
                    type="button"
                    className="os-btn os-btn-primary"
                    onClick={reconnect}
                  >
                    <RefreshCw size={15} /> Try again
                  </button>
                )}
              </div>
            </div>
          ) : layout === 'camera' ? (
            <div className="os-viewer-stage os-viewer-stage-camera">
              <CameraFeed
                remoteStream={remoteStream}
                cameraStatus={cameraStatus}
                mediaState={mediaState}
                peerState={peerState}
                iceState={iceState}
                iceGatheringState={iceGatheringState}
                iceDiagnostics={iceDiagnostics}
                onRetryMedia={reconnectMedia}
              />

              {cameraOverlayVisual?.type === '3d' && (
                <div
                  className={`os-viewer-3d os-viewer-camera-3d ${
                    frameStyle ? 'is-framed' : ''
                  }`}
                  style={frameStyle}
                >
                  <div className="os-viewer-model-frame">
                    <ThreeDVisual
                      key={
                        cameraOverlayVisual.id ||
                        cameraOverlayVisual.model ||
                        'overlay-model'
                      }
                      model={cameraOverlayVisual.model || 'cube'}
                      initialAutoRotate={Boolean(state?.model?.autoRotate)}
                      lightIntensity={state?.model?.lightIntensity}
                      viewRotation={state?.model?.rotation}
                      viewCamera={state?.model?.camera}
                    />
                  </div>
                </div>
              )}

              {cameraOverlayVisual?.type === 'svg' && (
                <div
                  className={`os-viewer-camera-overlay ${frameStyle ? 'is-framed' : ''}`}
                  style={frameStyle}
                  dangerouslySetInnerHTML={{ __html: cameraOverlayVisual.svg }}
                />
              )}

              {cameraOverlayVisual?.type === 'image' && (
                <div
                  className={`os-viewer-camera-overlay is-image ${
                    frameStyle ? 'is-framed' : ''
                  }`}
                  style={frameStyle}
                >
                  <img
                    src={imageProxyUrl(cameraOverlayVisual.url)}
                    alt={cameraOverlayVisual.title || 'Shared overlay'}
                    draggable={false}
                  />
                </div>
              )}

              {overlay?.hidden && (
                <span className="os-viewer-overlay-note">
                  <MonitorPlay size={13} /> Overlay hidden by teacher
                </span>
              )}
            </div>
          ) : layout === 'split' ? (
            <div className="os-viewer-split">
              <div className="os-viewer-stage os-viewer-stage-camera">
                <CameraFeed
                  remoteStream={remoteStream}
                  cameraStatus={cameraStatus}
                  mediaState={mediaState}
                  peerState={peerState}
                  iceState={iceState}
                  iceGatheringState={iceGatheringState}
                  iceDiagnostics={iceDiagnostics}
                  onRetryMedia={reconnectMedia}
                />
              </div>
              <div className="os-viewer-stage os-viewer-stage-board">
                {boardContent || (
                  <div className="os-viewer-empty">
                    <MonitorPlay size={26} />
                    <strong>Whiteboard is empty</strong>
                    <p>Drawing and diagrams appear here as the teacher works.</p>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="os-viewer-stage os-viewer-stage-whiteboard">
              {boardContent || (
                <div className="os-viewer-empty">
                  {status === 'connecting' ? (
                    <Loader2 size={28} className="spin" />
                  ) : (
                    <MonitorPlay size={30} />
                  )}
                  <strong>
                    {status === 'connecting'
                      ? 'Connecting to the lesson…'
                      : 'Waiting for the whiteboard'}
                  </strong>
                  <p>
                    {status === 'connecting'
                      ? 'This usually takes a moment.'
                      : 'Drawings and diagrams appear here automatically.'}
                  </p>
                </div>
              )}
              <div className="os-viewer-pip">
                <CameraFeed
                  remoteStream={remoteStream}
                  cameraStatus={cameraStatus}
                  mediaState={mediaState}
                  peerState={peerState}
                  iceState={iceState}
                  iceGatheringState={iceGatheringState}
                  iceDiagnostics={iceDiagnostics}
                  onRetryMedia={reconnectMedia}
                  showBadge={false}
                />
              </div>
            </div>
          )}
        </section>

        <div className="os-viewer-caption">
          <span>
            <span className={`os-status-dot ${connected ? 'live' : ''}`} />
            {layout === 'camera' && cameraOverlayIs3D
              ? 'Drag the model to explore · Pinch or scroll to zoom'
              : layout === 'camera'
                ? 'Live teacher camera with shared diagrams'
                : 'Whiteboard updates automatically as the teacher presents'}
          </span>
          <span className="os-viewer-caption-meta">
            {layout === 'camera'
              ? 'Camera'
              : layout === 'split'
                ? 'Split view'
                : 'Whiteboard'}
          </span>
        </div>
      </main>

      <footer className="os-viewer-footer">
        <span>Student view · No teacher controls</span>
        <span>Camera video is never recorded</span>
      </footer>
    </div>
  )
}
