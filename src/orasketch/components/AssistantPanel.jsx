import { useState } from 'react'
import {
  AlertCircle,
  CheckCircle2,
  History,
  Image as ImageIcon,
  Loader2,
  Mic,
  MicOff,
  Monitor,
  PanelRightClose,
  ScanFace,
  Send,
  Sparkles,
  Wand2,
  X,
} from 'lucide-react'
import { imageProxyUrl } from '../services/api'

const SUGGESTIONS = [
  'Show me a square',
  'Show a 3D human heart',
  'Show the solar system',
  'Place the diagram over the camera',
  'Move the visual to the left',
  'Make the visual larger',
]

function formatTime(value) {
  if (!value) return ''
  try {
    return new Date(value).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    })
  } catch {
    return ''
  }
}

export default function AssistantPanel({
  transcript = [],
  interimText = '',
  isListening,
  onToggleMic,
  micError,
  audioLevel = 0,
  command,
  commandHistory = [],
  imageResults = [],
  onSelectImage,
  onOverlayImage,
  onSendCommand,
  busy,
  currentVisual,
  showSuggestions = true,
  collapsed = false,
  onCollapse,
  commandError = '',
  onDismissError,
}) {
  const [input, setInput] = useState('')

  const submit = (event) => {
    event.preventDefault()
    const text = input.trim()
    if (!text || busy) return
    onSendCommand?.(text)
    setInput('')
  }

  return (
    <aside className={`os-assistant ${collapsed ? 'is-collapsed' : ''}`}>
      <div className="os-assistant-head">
        <div>
          <span className="os-eyebrow">
            <Sparkles size={13} /> AI visual assistant
          </span>
          <h2>Speak. Visualize. Teach.</h2>
        </div>
        <div className="os-assistant-head-actions">
          <span className={`os-status-pill ${isListening ? 'live' : ''}`}>
            <span className="os-status-dot" />
            {isListening ? 'Listening' : 'Ready'}
          </span>
          {onCollapse && (
            <button
              type="button"
              className="os-assistant-collapse"
              onClick={onCollapse}
              title="Collapse AI panel"
              aria-label="Collapse AI panel"
            >
              <PanelRightClose size={15} />
            </button>
          )}
        </div>
      </div>

      <div className="os-transcript-card">
        <div className="os-card-label">
          <span>Live transcript</span>
          <span className="os-muted-small">
            {transcript.length} {transcript.length === 1 ? 'line' : 'lines'}
          </span>
        </div>
        <div className="os-transcript-lines">
          {transcript.length === 0 && !interimText && (
            <p className="os-empty-copy">
              Start the microphone or type a teaching command below.
            </p>
          )}
          {transcript.slice(-4).map((line) => (
            <div className="os-transcript-line" key={line.id}>
              <span className="os-transcript-time">{formatTime(line.at)}</span>
              <span>{line.text}</span>
            </div>
          ))}
          {interimText && (
            <div className="os-transcript-line interim">
              <span className="os-transcript-time">now</span>
              <span>{interimText}</span>
            </div>
          )}
        </div>

        <div className="os-mic-row">
          <button
            type="button"
            className={`os-mic-btn ${isListening ? 'live' : ''}`}
            onClick={onToggleMic}
            style={{
              boxShadow: isListening
                ? `0 0 ${Math.min(34, 12 + audioLevel * 0.32)}px rgba(139, 92, 246, 0.45)`
                : 'none',
            }}
          >
            {isListening ? <Mic size={19} /> : <MicOff size={19} />}
          </button>
          <div>
            <strong>{isListening ? 'Microphone live' : 'Microphone off'}</strong>
            <span>
              {isListening
                ? 'Speak naturally. Final phrases become commands.'
                : 'Click to start live command capture.'}
            </span>
          </div>
        </div>

        {micError && (
          <div className="os-inline-alert">
            <AlertCircle size={14} />
            <span>{micError}</span>
          </div>
        )}
      </div>

      <form className="os-command-form" onSubmit={submit}>
        <label htmlFor="os-command-input">Text command</label>
        <div className="os-command-input-row">
          <input
            id="os-command-input"
            value={input}
            onChange={(event) => setInput(event.target.value)}
            placeholder='e.g. "Explain photosynthesis"'
          />
          <button
            type="submit"
            className="os-btn os-btn-primary os-btn-icon"
            disabled={!input.trim() || busy}
            title="Send command"
          >
            {busy ? <Loader2 size={17} className="spin" /> : <Send size={17} />}
          </button>
        </div>
      </form>

      {commandError && (
        <div className="os-inline-alert os-assistant-error">
          <AlertCircle size={14} />
          <span>{commandError}</span>
          <button
            type="button"
            className="os-inline-dismiss"
            onClick={onDismissError}
            title="Dismiss"
            aria-label="Dismiss error"
          >
            <X size={13} />
          </button>
        </div>
      )}

      {showSuggestions && (
        <div className="os-suggestion-row">
          {SUGGESTIONS.map((suggestion) => (
            <button
              key={suggestion}
              type="button"
              className="os-chip"
              onClick={() => onSendCommand?.(suggestion)}
              disabled={busy}
            >
              {suggestion}
            </button>
          ))}
        </div>
      )}

      {command && (
        <div className="os-understood-card">
          <div className="os-card-label">
            <span>
              <Wand2 size={13} /> AI understood
            </span>
            <span className="os-confidence">
              {Math.round((command.confidence || 0) * 100)}% confidence
            </span>
          </div>
          <div className="os-understood-grid">
            <div>
              <span>Intent</span>
              <strong>{command.intent?.replaceAll('_', ' ')}</strong>
            </div>
            <div>
              <span>Topic</span>
              <strong>{command.topic || '—'}</strong>
            </div>
            <div>
              <span>Subject</span>
              <strong>{command.subject || '—'}</strong>
            </div>
            <div>
              <span>Display</span>
              <strong>{command.display_mode?.replaceAll('_', ' ')}</strong>
            </div>
          </div>
          {command.labels?.length > 0 && (
            <div className="os-label-pills">
              {command.labels.slice(0, 8).map((label) => (
                <span key={label}>{label}</span>
              ))}
            </div>
          )}
          <p className="os-understood-copy">{command.explanation}</p>
        </div>
      )}

      {currentVisual && (
        <div className="os-current-visual">
          <div>
            <span className="os-card-label">Current visual</span>
            <strong>{currentVisual.title || 'Untitled visual'}</strong>
          </div>
          <div className="os-current-actions">
            <button
              type="button"
              className="os-btn os-btn-ghost os-btn-sm"
              onClick={() => onSelectImage?.(currentVisual, 'canvas')}
            >
              <Monitor size={14} /> Whiteboard
            </button>
            <button
              type="button"
              className="os-btn os-btn-ghost os-btn-sm"
              onClick={() => onOverlayImage?.(currentVisual)}
            >
              <ScanFace size={14} /> Overlay
            </button>
          </div>
        </div>
      )}

      {imageResults.length > 0 && (
        <div className="os-image-results">
          <div className="os-card-label">
            <span>
              <ImageIcon size={13} /> Image results
            </span>
            <span className="os-muted-small">Click to place</span>
          </div>
          <div className="os-image-grid">
            {imageResults.slice(0, 6).map((image) => (
              <div className="os-image-card" key={image.id || image.url}>
                <img
                  src={imageProxyUrl(image.url)}
                  alt={image.title}
                  loading="lazy"
                />
                <div className="os-image-card-body">
                  <strong>{image.title}</strong>
                  <span>{image.source}</span>
                  <div className="os-image-card-actions">
                    <button
                      type="button"
                      className="os-mini-btn"
                      onClick={() => onSelectImage?.(image, 'canvas')}
                    >
                      <Monitor size={12} /> Canvas
                    </button>
                    <button
                      type="button"
                      className="os-mini-btn"
                      onClick={() => onOverlayImage?.(image)}
                    >
                      <ScanFace size={12} /> Overlay
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="os-history-card">
        <div className="os-card-label">
          <span>
            <History size={13} /> Recent commands
          </span>
        </div>
        {commandHistory.length === 0 ? (
          <p className="os-empty-copy">No commands yet.</p>
        ) : (
          <div className="os-history-list">
            {commandHistory.slice(0, 6).map((item) => (
              <div className="os-history-item" key={item.id}>
                <CheckCircle2 size={14} />
                <div>
                  <strong>{item.text}</strong>
                  <span>{item.intent?.replaceAll('_', ' ')}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </aside>
  )
}
