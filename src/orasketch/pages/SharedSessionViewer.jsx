import { useMemo } from 'react'
import { useParams } from 'react-router-dom'
import {
  AlertTriangle,
  Loader2,
  MonitorPlay,
  RefreshCw,
  ShieldCheck,
  Sparkles,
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

export default function SharedSessionViewer() {
  const { token } = useParams()
  const { state, status, teacherConnected, reconnect } = useSharedSession(token)

  const topic = state?.topic || 'Live teaching session'
  const visual = state?.visual || null
  const overlayFrame =
    state?.displayMode === 'CAMERA_OVERLAY' ? state?.overlay?.frame : null
  const hidden =
    state?.displayMode === 'CAMERA_OVERLAY' && Boolean(state?.overlay?.hidden)
  const is3D = visual?.type === '3d'

  const frameStyle = useMemo(() => {
    if (!visual || is3D || !overlayFrame) return undefined
    return {
      left: `${clamp(overlayFrame.x, 0, 0.98) * 100}%`,
      top: `${clamp(overlayFrame.y, 0, 0.98) * 100}%`,
      width: `${clamp(overlayFrame.width, 0.16, 1) * 100}%`,
      height: `${clamp(overlayFrame.height, 0.12, 1) * 100}%`,
      transform: `rotate(${overlayFrame.rotation || 0}deg)`,
    }
  }, [is3D, overlayFrame, visual])

  const label = statusLabel(status, teacherConnected)
  const connected = status === 'connected'
  const waiting = connected && !teacherConnected

  return (
    <div className="os-viewer-page">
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
            {visual
              ? visual.title || 'Shared teaching visual'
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
          <div className="os-viewer-stage">
            {status === 'invalid' || status === 'error' ? (
              <div className="os-viewer-empty is-error">
                <AlertTriangle size={30} />
                <strong>
                  {status === 'invalid'
                    ? 'This session link is invalid or has expired'
                    : 'The student view could not connect'}
                </strong>
                <p>
                  {status === 'invalid'
                    ? 'Ask your teacher to share a fresh QR code.'
                    : 'Check that the phone and computer are on the same Wi-Fi network, then try again.'}
                </p>
                <button type="button" className="os-btn os-btn-primary" onClick={reconnect}>
                  <RefreshCw size={15} /> Try again
                </button>
              </div>
            ) : status === 'ended' ? (
              <div className="os-viewer-empty">
                <MonitorPlay size={30} />
                <strong>This live session has ended</strong>
                <p>Ask your teacher for a new QR code to join another lesson.</p>
              </div>
            ) : hidden ? (
              <div className="os-viewer-empty">
                <MonitorPlay size={30} />
                <strong>The visual is hidden</strong>
                <p>Your teacher will show it again when ready.</p>
              </div>
            ) : visual?.type === '3d' ? (
              <div className="os-viewer-3d">
                <ThreeDVisual
                  key={visual.id || visual.model || 'model'}
                  model={visual.model || 'cube'}
                  initialAutoRotate={Boolean(state?.model?.autoRotate)}
                  lightIntensity={state?.model?.lightIntensity}
                  viewRotation={state?.model?.rotation}
                />
              </div>
            ) : visual?.type === 'svg' ? (
              <div
                className={`os-viewer-visual ${overlayFrame ? 'is-framed' : 'is-board'}`}
                style={frameStyle}
                dangerouslySetInnerHTML={{ __html: visual.svg }}
              />
            ) : visual?.type === 'image' ? (
              <div
                className={`os-viewer-visual is-image ${
                  overlayFrame ? 'is-framed' : 'is-board'
                }`}
                style={frameStyle}
              >
                <img
                  src={imageProxyUrl(visual.url)}
                  alt={visual.title || 'Shared teaching visual'}
                  draggable={false}
                />
              </div>
            ) : (
              <div className="os-viewer-empty">
                {status === 'connecting' ? (
                  <Loader2 size={28} className="spin" />
                ) : (
                  <MonitorPlay size={30} />
                )}
                <strong>
                  {status === 'connecting'
                    ? 'Connecting to the lesson…'
                    : 'Waiting for a visual'}
                </strong>
                <p>
                  {status === 'connecting'
                    ? 'This usually takes a moment.'
                    : 'Keep this page open — visuals appear here automatically.'}
                </p>
              </div>
            )}
          </div>

          <div className="os-viewer-caption">
            <span>
              <span className={`os-status-dot ${connected ? 'live' : ''}`} />
              {visual?.type === '3d'
                ? 'Drag to rotate · Pinch or scroll to zoom'
                : 'Updates automatically as the teacher presents'}
            </span>
            <span className="os-viewer-caption-meta">
              {state?.displayMode === 'CAMERA_OVERLAY'
                ? 'Camera overlay'
                : 'Whiteboard'}
            </span>
          </div>
        </section>
      </main>

      <footer className="os-viewer-footer">
        <span>Student view · No teacher controls</span>
        <span>OraSketch live session</span>
      </footer>
    </div>
  )
}
