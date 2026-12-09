import { useCallback, useEffect, useRef, useState } from 'react'
import {
  AlertCircle,
  Camera,
  CameraOff,
  LayoutPanelTop,
  Maximize,
  Minimize,
  ScanFace,
} from 'lucide-react'
import FloatingVisual from './FloatingVisual'

export default function CameraPanel({
  cameraOn,
  onCameraChange,
  displayMode,
  onDisplayModeChange,
  overlay,
  overlayRef,
  onRemoveOverlay,
  onOverlayFrameChange,
  onOverlayModelChange,
  forceOverlay = false,
  isFullscreen = false,
  onEnterFullscreen,
  onExitFullscreen,
  onStreamChange,
  className = '',
}) {
  const videoRef = useRef(null)
  const containerRef = useRef(null)
  const streamRef = useRef(null)
  const [error, setError] = useState('')
  const [starting, setStarting] = useState(false)

  const stopCamera = useCallback(
    (notify = true) => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop())
        streamRef.current = null
      }
      if (videoRef.current) videoRef.current.srcObject = null
      setStarting(false)
      if (notify) onStreamChange?.(null)
    },
    [onStreamChange],
  )

  const startCamera = useCallback(async () => {
    setError('')
    if (!navigator.mediaDevices?.getUserMedia) {
      setError('Camera access is not supported in this browser.')
      onCameraChange?.(false)
      return
    }
    setStarting(true)
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 1280 },
          height: { ideal: 720 },
          facingMode: 'user',
        },
        audio: false,
      })
      streamRef.current = stream
      if (videoRef.current) {
        videoRef.current.srcObject = stream
        await videoRef.current.play().catch(() => {})
      }
      onStreamChange?.(stream)
      onCameraChange?.(true)
    } catch (cameraError) {
      const message =
        cameraError?.name === 'NotAllowedError'
          ? 'Camera permission was denied. Allow camera access in your browser address bar.'
          : cameraError?.message || 'Could not start the camera.'
      setError(message)
      onCameraChange?.(false)
      stopCamera()
    } finally {
      setStarting(false)
    }
  }, [onCameraChange, onStreamChange, stopCamera])

  useEffect(() => {
    if (cameraOn && !streamRef.current) {
      startCamera()
    }
    if (!cameraOn && streamRef.current) {
      stopCamera()
    }
  }, [cameraOn, startCamera, stopCamera])

  useEffect(
    () => () => {
      // Do not notify the parent during teardown; the parent is unmounting too.
      stopCamera(false)
    },
    [stopCamera],
  )

  const showOverlay =
    Boolean(overlay) && (displayMode === 'CAMERA_OVERLAY' || forceOverlay)

  return (
    <section className={`os-camera-panel ${className}`} ref={containerRef}>
      <div className="os-camera-head">
        <div className="os-camera-title">
          <span className={`os-status-dot ${cameraOn ? 'live' : ''}`} />
          <Camera size={16} />
          <span>Live camera</span>
        </div>
        <button
          type="button"
          className={`os-btn os-btn-sm ${cameraOn ? 'os-btn-ghost' : 'os-btn-primary'}`}
          onClick={() => onCameraChange?.(!cameraOn)}
          disabled={starting}
        >
          {starting ? 'Starting...' : cameraOn ? 'Stop' : 'Start camera'}
        </button>
      </div>

      <div className="os-camera-view">
        {cameraOn ? (
          <video
            ref={videoRef}
            className="os-camera-video"
            autoPlay
            muted
            playsInline
          />
        ) : (
          <div className="os-camera-placeholder">
            <div className="os-camera-placeholder-icon">
              <CameraOff size={28} />
            </div>
            <strong>Camera is off</strong>
            <span>Start the camera to enable the AI overlay preview.</span>
          </div>
        )}

        {showOverlay && (
          <FloatingVisual
            ref={overlayRef}
            visual={overlay}
            onRemove={onRemoveOverlay}
            onFrameChange={onOverlayFrameChange}
            onModelStateChange={onOverlayModelChange}
          />
        )}

        {!showOverlay && (displayMode === 'CAMERA_OVERLAY' || forceOverlay) && (
          <div className="os-camera-overlay-hint">
            <ScanFace size={17} />
            Ask the assistant for a visual to place it here.
          </div>
        )}

        <div className="os-camera-corner-label">
          <span className={`os-status-dot ${cameraOn ? 'live' : ''}`} />
          {displayMode === 'CAMERA_OVERLAY' || forceOverlay
            ? 'AI overlay mode'
            : 'Camera preview'}
        </div>
      </div>

      {error && (
        <div className="os-inline-alert">
          <AlertCircle size={15} />
          <span>{error}</span>
        </div>
      )}

      <div className="os-camera-controls">
        {!forceOverlay && (
          <button
            type="button"
            className={`os-btn os-btn-sm ${
              displayMode === 'CAMERA_OVERLAY' ? 'os-btn-primary' : 'os-btn-ghost'
            }`}
            onClick={() =>
              onDisplayModeChange?.(
                displayMode === 'CAMERA_OVERLAY' ? 'WHITEBOARD' : 'CAMERA_OVERLAY',
              )
            }
          >
            {displayMode === 'CAMERA_OVERLAY' ? (
              <LayoutPanelTop size={15} />
            ) : (
              <ScanFace size={15} />
            )}
            {displayMode === 'CAMERA_OVERLAY' ? 'Whiteboard mode' : 'Overlay visual'}
          </button>
        )}
        <button
          type="button"
          className="os-btn os-btn-ghost os-btn-sm"
          onClick={() => {
            if (isFullscreen) onExitFullscreen?.()
            else onEnterFullscreen?.()
          }}
        >
          {isFullscreen ? <Minimize size={15} /> : <Maximize size={15} />}
          {isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
        </button>
      </div>
    </section>
  )
}
