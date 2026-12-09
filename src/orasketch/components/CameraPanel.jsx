import { useCallback, useEffect, useRef, useState } from 'react'
import {
  AlertCircle,
  Camera,
  CameraOff,
  LayoutPanelTop,
  Maximize,
  PictureInPicture2,
  ScanFace,
  Square,
} from 'lucide-react'
import FloatingVisual from './FloatingVisual'

export default function CameraPanel({
  cameraOn,
  onCameraChange,
  displayMode,
  onDisplayModeChange,
  mode,
  onModeChange,
  overlay,
  overlayRef,
  onRemoveOverlay,
  className = '',
}) {
  const videoRef = useRef(null)
  const containerRef = useRef(null)
  const streamRef = useRef(null)
  const [error, setError] = useState('')
  const [starting, setStarting] = useState(false)

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop())
      streamRef.current = null
    }
    if (videoRef.current) videoRef.current.srcObject = null
    setStarting(false)
  }, [])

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
  }, [onCameraChange, stopCamera])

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
      stopCamera()
    },
    [stopCamera],
  )

  const toggleFullscreen = async () => {
    const element = containerRef.current
    if (!element) return
    try {
      if (!document.fullscreenElement) {
        await element.requestFullscreen()
      } else {
        await document.exitFullscreen()
      }
    } catch {
      // Fullscreen may be blocked; the layout still works.
    }
  }

  const modes = [
    { id: 'split', label: 'Split', icon: Square },
    { id: 'pip', label: 'PiP', icon: PictureInPicture2 },
    { id: 'full', label: 'Full', icon: Maximize },
  ]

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

        {displayMode === 'CAMERA_OVERLAY' && overlay && (
          <FloatingVisual
            ref={overlayRef}
            visual={overlay}
            onRemove={onRemoveOverlay}
          />
        )}

        {displayMode === 'CAMERA_OVERLAY' && !overlay && (
          <div className="os-camera-overlay-hint">
            <ScanFace size={17} />
            Ask the assistant for a visual to place it here.
          </div>
        )}

        <div className="os-camera-corner-label">
          <span className={`os-status-dot ${cameraOn ? 'live' : ''}`} />
          {displayMode === 'CAMERA_OVERLAY' ? 'AI overlay mode' : 'Camera preview'}
        </div>
      </div>

      {error && (
        <div className="os-inline-alert">
          <AlertCircle size={15} />
          <span>{error}</span>
        </div>
      )}

      <div className="os-camera-controls">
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
        <button
          type="button"
          className="os-btn os-btn-ghost os-btn-sm"
          onClick={toggleFullscreen}
        >
          <Maximize size={15} /> Fullscreen
        </button>
      </div>

      <div className="os-camera-modes" role="group" aria-label="Camera layout">
        {modes.map((item) => {
          const Icon = item.icon
          return (
            <button
              key={item.id}
              type="button"
              className={`os-mode-btn ${mode === item.id ? 'active' : ''}`}
              onClick={() => onModeChange?.(item.id)}
              title={`${item.label} camera layout`}
            >
              <Icon size={14} /> {item.label}
            </button>
          )
        })}
      </div>
    </section>
  )
}
