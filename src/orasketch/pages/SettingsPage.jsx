import { useEffect, useState } from 'react'
import {
  AlertCircle,
  CheckCircle2,
  Database,
  KeyRound,
  RefreshCw,
  Settings,
  ShieldCheck,
  Trash2,
} from 'lucide-react'
import { getHealth } from '../services/api'
import { clearSessions, listSessions } from '../services/sessions'
import {
  getSettings,
  resetSettings,
  saveSettings,
} from '../services/settings'

export default function SettingsPage() {
  const [health, setHealth] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [settings, setSettings] = useState(() => getSettings())
  const [sessions, setSessions] = useState(() => listSessions())
  const [notice, setNotice] = useState('')

  const loadHealth = async () => {
    setLoading(true)
    setError('')
    try {
      setHealth(await getHealth())
    } catch (healthError) {
      setHealth(null)
      setError(healthError.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadHealth()
  }, [])

  const updateSetting = (key, value) => {
    const next = saveSettings({ [key]: value })
    setSettings(next)
    setNotice('Preference saved')
  }

  const handleClearSessions = () => {
    if (!window.confirm('Delete all saved sessions from this browser?')) return
    clearSessions()
    setSessions([])
    setNotice('Saved sessions cleared')
  }

  const handleResetEverything = () => {
    if (!window.confirm('Reset local settings and delete all saved sessions?')) return
    clearSessions()
    resetSettings()
    setSettings(getSettings())
    setSessions([])
    setNotice('Local OraSketch data reset')
  }

  const statusItems = [
    {
      label: 'FastAPI backend',
      ready: Boolean(health),
      detail: health ? 'Connected' : error || 'Not running',
      icon: Database,
    },
    {
      label: 'Deepgram speech key',
      ready: Boolean(health?.deepgram_configured),
      detail: health?.deepgram_configured
        ? 'Configured server-side'
        : 'Missing from server environment',
      icon: KeyRound,
    },
    {
      label: 'Gemini understanding key',
      ready: Boolean(health?.gemini_configured),
      detail: health?.gemini_configured
        ? 'Configured server-side'
        : 'Missing from server environment',
      icon: ShieldCheck,
    },
    {
      label: 'Intent model',
      ready: Boolean(health?.model_available),
      detail: health?.model_available ? 'Model artifact loaded' : 'Train the model',
      icon: Settings,
    },
  ]

  return (
    <div className="os-page">
      <header className="os-page-header">
        <div>
          <span className="os-eyebrow">
            <Settings size={13} /> Workspace settings
          </span>
          <h1>Settings & readiness</h1>
          <p>
            Media permissions, backend status, and local session data. API
            secrets are only stored on the backend.
          </p>
        </div>
        <button
          type="button"
          className="os-btn os-btn-ghost"
          onClick={loadHealth}
          disabled={loading}
        >
          <RefreshCw size={16} className={loading ? 'spin' : ''} /> Refresh status
        </button>
      </header>

      {notice && (
        <div className="os-toast inline">
          <CheckCircle2 size={15} /> {notice}
        </div>
      )}

      <section className="os-panel">
        <div className="os-panel-head">
          <div>
            <span className="os-card-label">System status</span>
            <h2>Secure service configuration</h2>
          </div>
          <span className={`os-status-pill ${health ? 'live' : ''}`}>
            <span className="os-status-dot" />
            {health ? 'Online' : 'Offline'}
          </span>
        </div>

        {error && (
          <div className="os-page-alert">
            <AlertCircle size={15} />
            <span>{error}</span>
          </div>
        )}

        <div className="os-settings-status-grid">
          {statusItems.map((item) => {
            const Icon = item.icon
            return (
              <div className="os-settings-status" key={item.label}>
                <div className={`os-settings-status-icon ${item.ready ? 'ok' : 'warn'}`}>
                  <Icon size={18} />
                </div>
                <div>
                  <strong>{item.label}</strong>
                  <span>{item.detail}</span>
                </div>
                {item.ready ? (
                  <CheckCircle2 size={16} className="os-ok-text" />
                ) : (
                  <AlertCircle size={16} className="os-warn-text" />
                )}
              </div>
            )
          })}
        </div>
      </section>

      <section className="os-settings-columns">
        <div className="os-panel">
          <div className="os-panel-head">
            <div>
              <span className="os-card-label">Preferences</span>
              <h2>Teaching defaults</h2>
            </div>
          </div>

          <div className="os-form-field">
            <label htmlFor="os-camera-layout">Default camera layout</label>
            <select
              id="os-camera-layout"
              value={settings.cameraLayout}
              onChange={(event) => updateSetting('cameraLayout', event.target.value)}
            >
              <option value="split">Split screen</option>
              <option value="pip">Floating picture-in-picture</option>
              <option value="full">Full camera</option>
            </select>
            <small>Applied when a new live teaching session opens.</small>
          </div>

          <div className="os-form-field">
            <label htmlFor="os-display-mode">Default visual destination</label>
            <select
              id="os-display-mode"
              value={settings.defaultDisplayMode}
              onChange={(event) =>
                updateSetting('defaultDisplayMode', event.target.value)
              }
            >
              <option value="WHITEBOARD">Whiteboard</option>
              <option value="CAMERA_OVERLAY">Camera overlay</option>
            </select>
            <small>New AI visuals are placed here unless you switch modes.</small>
          </div>

          <label className="os-toggle-row">
            <input
              type="checkbox"
              checked={settings.showCommandSuggestions}
              onChange={(event) =>
                updateSetting('showCommandSuggestions', event.target.checked)
              }
            />
            <span>
              <strong>Show command suggestions</strong>
              <small>Display quick teaching prompts in the assistant panel.</small>
            </span>
          </label>
        </div>

        <div className="os-panel">
          <div className="os-panel-head">
            <div>
              <span className="os-card-label">Local data</span>
              <h2>Privacy & storage</h2>
            </div>
          </div>

          <div className="os-privacy-card">
            <ShieldCheck size={20} />
            <div>
              <strong>No camera recording</strong>
              <span>
                The camera feed is processed in the browser for display only.
                OraSketch does not record or upload video.
              </span>
            </div>
          </div>

          <div className="os-storage-row">
            <div>
              <strong>Saved sessions</strong>
              <span>{sessions.length} session(s) stored in this browser</span>
            </div>
            <button
              type="button"
              className="os-btn os-btn-ghost os-btn-sm danger"
              onClick={handleClearSessions}
              disabled={sessions.length === 0}
            >
              <Trash2 size={14} /> Clear
            </button>
          </div>

          <div className="os-storage-row">
            <div>
              <strong>Reset local workspace</strong>
              <span>Delete sessions and restore default preferences.</span>
            </div>
            <button
              type="button"
              className="os-btn os-btn-ghost os-btn-sm danger"
              onClick={handleResetEverything}
            >
              Reset
            </button>
          </div>

          <div className="os-security-note">
            <KeyRound size={16} />
            <p>
              Deepgram and Gemini keys are read by FastAPI from the project
              <code> .env</code> file. They are never bundled into the frontend.
            </p>
          </div>
        </div>
      </section>
    </div>
  )
}
