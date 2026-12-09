import { useCallback, useEffect, useRef, useState } from 'react'
import QRCode from 'qrcode'
import {
  AlertCircle,
  Camera,
  CameraOff,
  Check,
  Copy,
  Loader2,
  QrCode,
  ShieldCheck,
  Smartphone,
  Video,
  Wifi,
  X,
} from 'lucide-react'
import { isLocalShareUrl } from '../services/liveShare'

const STATUS_LABELS = {
  idle: 'Preparing secure link…',
  connecting: 'Connecting…',
  connected: 'Live now',
  reconnecting: 'Reconnecting…',
  replaced: 'Opened in another tab',
  expired: 'Session expired',
  forbidden: 'Invalid teacher key',
  ended: 'Sharing ended',
  error: 'Connection error',
}

const CAMERA_LABELS = {
  idle: 'Camera off',
  off: 'Camera off',
  requesting: 'Requesting camera…',
  live: 'Camera live',
  denied: 'Camera permission blocked',
  unavailable: 'Camera unavailable',
  error: 'Camera error',
}

async function copyToClipboard(text) {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text)
    return
  }
  const field = document.createElement('textarea')
  field.value = text
  field.setAttribute('readonly', '')
  field.style.position = 'fixed'
  field.style.opacity = '0'
  document.body.appendChild(field)
  field.select()
  document.execCommand('copy')
  document.body.removeChild(field)
}

export default function ShareSessionModal({
  open,
  onClose,
  onStart,
  onEnd,
  share,
  status = 'idle',
  viewerCount = 0,
  cameraStatus = 'idle',
  cameraError = '',
  onRetryCamera,
  busy = false,
  error = '',
}) {
  const [qr, setQr] = useState('')
  const [qrError, setQrError] = useState('')
  const [copied, setCopied] = useState(false)
  const copyTimerRef = useRef(null)

  useEffect(() => {
    if (!open || !share?.url) {
      setQr('')
      setQrError('')
      return undefined
    }
    let cancelled = false
    QRCode.toDataURL(share.url, {
      width: 640,
      margin: 1,
      errorCorrectionLevel: 'M',
      color: { dark: '#0b1220', light: '#ffffff' },
    })
      .then((dataUrl) => {
        if (!cancelled) {
          setQr(dataUrl)
          setQrError('')
        }
      })
      .catch(() => {
        if (!cancelled) {
          setQr('')
          setQrError('The QR code could not be generated. Copy the link instead.')
        }
      })
    return () => {
      cancelled = true
    }
  }, [open, share?.url])

  useEffect(() => {
    if (!open) return undefined
    const handleKey = (event) => {
      if (event.key === 'Escape') onClose?.()
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [onClose, open])

  useEffect(
    () => () => {
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current)
    },
    [],
  )

  const handleCopy = useCallback(async () => {
    if (!share?.url) return
    try {
      await copyToClipboard(share.url)
      setCopied(true)
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current)
      copyTimerRef.current = window.setTimeout(() => setCopied(false), 2200)
    } catch {
      setCopied(false)
    }
  }, [share?.url])

  if (!open) return null

  const localOnly = Boolean(share?.url) && isLocalShareUrl(share.url)
  const statusLabel = STATUS_LABELS[status] || STATUS_LABELS.idle
  const live = status === 'connected'
  const cameraLive = cameraStatus === 'live'
  const cameraProblem =
    cameraStatus === 'denied' ||
    cameraStatus === 'unavailable' ||
    cameraStatus === 'error'
  const cameraLabel = CAMERA_LABELS[cameraStatus] || CAMERA_LABELS.idle

  return (
    <div
      className="os-modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose?.()
      }}
      role="presentation"
    >
      <div
        className="os-share-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="os-share-title"
      >
        <div className="os-share-head">
          <div>
            <span className="os-card-label">
              <QrCode size={13} /> Mobile student view
            </span>
            <h2 id="os-share-title">Share this session</h2>
          </div>
          <button
            type="button"
            className="os-share-close"
            onClick={onClose}
            aria-label="Close share dialog"
          >
            <X size={17} />
          </button>
        </div>

        {!share ? (
          <>
            <div className="os-share-intro">
              <div className="os-share-intro-icon">
                <Smartphone size={24} />
              </div>
              <div>
                <strong>Open the lesson on your phone</strong>
                <p>
                  Generate a private, read-only link and scan it with a phone on
                  the same Wi-Fi network. Students see your live camera, topic,
                  diagrams, and interactive 3D models — never your controls.
                  Camera access is requested only on this device and nothing is
                  recorded.
                </p>
              </div>
            </div>

            <ul className="os-share-notes">
              <li>
                <Wifi size={14} /> Computer and phone must share the same Wi-Fi.
              </li>
              <li>
                <ShieldCheck size={14} /> The viewer link is read-only and expires
                automatically.
              </li>
            </ul>

            {error && (
              <div className="os-inline-alert">
                <AlertCircle size={15} />
                <span>{error}</span>
              </div>
            )}

            <div className="os-share-footer">
              <span className="os-muted-small">No API keys are shared.</span>
              <div className="os-share-footer-actions">
                <button type="button" className="os-btn os-btn-ghost" onClick={onClose}>
                  Cancel
                </button>
                <button
                  type="button"
                  className="os-btn os-btn-primary"
                  onClick={onStart}
                  disabled={busy}
                >
                  {busy ? (
                    <Loader2 size={15} className="spin" />
                  ) : (
                    <QrCode size={15} />
                  )}
                  {busy ? 'Creating link…' : 'Generate QR code'}
                </button>
              </div>
            </div>
          </>
        ) : (
          <>
            <div className="os-share-body">
              <div className="os-qr-card">
                {qr ? (
                  <img src={qr} alt="QR code for the live session viewer link" />
                ) : (
                  <div className="os-qr-loading">
                    <Loader2 size={22} className="spin" />
                    <span>Generating QR…</span>
                  </div>
                )}
                <span className="os-qr-caption">Scan with your phone camera</span>
              </div>

              <div className="os-share-details">
                <div className={`os-share-status ${live ? 'live' : ''}`}>
                  <span className="os-status-dot" />
                  <strong>{statusLabel}</strong>
                  {live && (
                    <span className="os-share-viewers">
                      {viewerCount} {viewerCount === 1 ? 'viewer' : 'viewers'}
                    </span>
                  )}
                </div>

                <div
                  className={`os-share-camera ${cameraLive ? 'is-live' : ''} ${
                    cameraProblem ? 'is-error' : ''
                  }`}
                >
                  <span className="os-share-camera-icon">
                    {cameraLive ? <Video size={15} /> : <CameraOff size={15} />}
                  </span>
                  <span>
                    <strong>{cameraLabel}</strong>
                    {cameraStatus === 'requesting' && (
                      <small>Allow camera access in the browser prompt.</small>
                    )}
                    {cameraLive && (
                      <small>
                        Streaming directly to students over your local network.
                        Video is never recorded or stored.
                      </small>
                    )}
                    {cameraProblem && (
                      <small>
                        {cameraError ||
                          'Students can still follow the whiteboard and diagrams.'}
                      </small>
                    )}
                  </span>
                  {cameraProblem && onRetryCamera && (
                    <button
                      type="button"
                      className="os-btn os-btn-ghost os-btn-sm"
                      onClick={onRetryCamera}
                    >
                      <Camera size={13} /> Retry
                    </button>
                  )}
                </div>

                <p className="os-share-copy">
                  Scan the code to open the student view. The page updates in real
                  time as you change the topic, diagram, overlay, or 3D model.
                </p>

                <div className="os-share-link">
                  <input
                    readOnly
                    value={share.url}
                    aria-label="Session viewer link"
                    onFocus={(event) => event.target.select()}
                  />
                  <button
                    type="button"
                    className="os-btn os-btn-ghost os-btn-sm"
                    onClick={handleCopy}
                  >
                    {copied ? <Check size={14} /> : <Copy size={14} />}
                    {copied ? 'Copied' : 'Copy'}
                  </button>
                </div>

                {localOnly && (
                  <div className="os-inline-alert">
                    <AlertCircle size={15} />
                    <span>
                      This link still points to localhost. Set
                      <code> VITE_ORASKETCH_PUBLIC_ORIGIN </code>
                      or open OraSketch using the computer&apos;s LAN address.
                    </span>
                  </div>
                )}

                {(qrError || error || status === 'replaced') && (
                  <div className="os-inline-alert">
                    <AlertCircle size={15} />
                    <span>
                      {status === 'replaced'
                        ? 'This share was opened in another tab. Regenerate a new QR code to continue.'
                        : qrError || error}
                    </span>
                  </div>
                )}

                <ul className="os-share-notes">
                  <li>
                    <Wifi size={14} /> Keep this tab open while students are
                    watching.
                  </li>
                  <li>
                    <ShieldCheck size={14} /> Camera video goes directly to
                    students and is never recorded or stored.
                  </li>
                  <li>
                    <ShieldCheck size={14} /> Student view is read-only; only this
                    device controls the lesson.
                  </li>
                </ul>
              </div>
            </div>

            <div className="os-share-footer">
              <span className="os-muted-small">
                Session link stays private to your network.
              </span>
              <div className="os-share-footer-actions">
                <button type="button" className="os-btn os-btn-ghost" onClick={onEnd}>
                  Stop sharing
                </button>
                <button type="button" className="os-btn os-btn-primary" onClick={onClose}>
                  Done
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
