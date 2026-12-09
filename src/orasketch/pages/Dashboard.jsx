import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  ArrowRight,
  BarChart3,
  Brain,
  Camera,
  Clock,
  FolderOpen,
  LayoutDashboard,
  Mic,
  PenTool,
  Play,
  Plus,
  Server,
  Settings,
  Sparkles,
  Video,
  Wifi,
  WifiOff,
} from 'lucide-react'
import { getHealth, getModelInfo } from '../services/api'
import { listSessions } from '../services/sessions'

function formatDate(value) {
  if (!value) return 'Unknown date'
  try {
    return new Date(value).toLocaleString([], {
      dateStyle: 'medium',
      timeStyle: 'short',
    })
  } catch {
    return 'Unknown date'
  }
}

export default function Dashboard() {
  const navigate = useNavigate()
  const [health, setHealth] = useState(null)
  const [healthError, setHealthError] = useState('')
  const [modelInfo, setModelInfo] = useState(null)
  const [sessions, setSessions] = useState(() => listSessions())

  useEffect(() => {
    let active = true
    getHealth()
      .then((data) => {
        if (active) {
          setHealth(data)
          setHealthError('')
        }
      })
      .catch((error) => {
        if (active) setHealthError(error.message)
      })
    getModelInfo()
      .then((data) => {
        if (active) setModelInfo(data)
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    const refresh = () => setSessions(listSessions())
    window.addEventListener('orasketch:sessions', refresh)
    return () => window.removeEventListener('orasketch:sessions', refresh)
  }, [])

  const latest = sessions[0]
  const mediaSupported =
    typeof navigator !== 'undefined' &&
    Boolean(navigator.mediaDevices?.getUserMedia)

  const modelReady = modelInfo?.status === 'trained'
  const modelAccuracy =
    modelReady && typeof modelInfo.accuracy === 'number'
      ? `${Math.round(modelInfo.accuracy * 100)}%`
      : 'Not trained'

  const stats = useMemo(
    () => [
      {
        label: 'Saved sessions',
        value: sessions.length,
        hint: latest ? `Last saved ${formatDate(latest.updatedAt)}` : 'No sessions yet',
        icon: FolderOpen,
      },
      {
        label: 'Intent model',
        value: modelReady ? modelInfo.model_name : 'Not trained',
        hint: modelReady ? `Test accuracy ${modelAccuracy}` : 'Open Model Training',
        icon: Brain,
      },
      {
        label: 'Secure backend',
        value: health ? 'Online' : healthError ? 'Offline' : 'Checking',
        hint: health ? 'Keys stay server-side' : healthError || 'Connecting to FastAPI',
        icon: Server,
      },
      {
        label: 'Device access',
        value: mediaSupported ? 'Ready' : 'Limited',
        hint: mediaSupported ? 'Camera and microphone supported' : 'Use Chrome or Edge',
        icon: Camera,
      },
    ],
    [health, healthError, latest, mediaSupported, modelAccuracy, modelInfo, modelReady, sessions.length],
  )

  const modules = [
    {
      title: 'New teaching session',
      description: 'Start a live camera + whiteboard session with voice commands.',
      icon: Video,
      to: '/orasketch/session',
      action: 'Start session',
    },
    {
      title: 'Interactive whiteboard',
      description: 'Draw, add shapes, images, editable SVG diagrams, and export.',
      icon: PenTool,
      to: '/orasketch/whiteboard',
      action: 'Open whiteboard',
    },
    {
      title: 'AI visual assistant',
      description: 'Use voice or text commands to understand and place visuals.',
      icon: Sparkles,
      to: '/orasketch/session',
      action: 'Open assistant',
    },
    {
      title: 'Model training',
      description: 'Review real accuracy, precision, recall, F1, and confusion matrix.',
      icon: BarChart3,
      to: '/orasketch/training',
      action: 'View metrics',
    },
    {
      title: 'Saved sessions',
      description: 'Resume previous teaching sessions stored in this browser.',
      icon: FolderOpen,
      to: '/orasketch/sessions',
      action: 'View sessions',
    },
    {
      title: 'Settings',
      description: 'Check backend readiness, media preferences, and local data.',
      icon: Settings,
      to: '/orasketch/settings',
      action: 'Open settings',
    },
  ]

  return (
    <div className="os-dashboard">
      <section className="os-hero">
        <div className="os-hero-copy">
          <span className="os-eyebrow">
            <Sparkles size={14} /> OraSketch – AI-Powered Visual Teaching Assistant
          </span>
          <h1>
            Your voice becomes
            <span> a live visual classroom.</span>
          </h1>
          <p>
            OraSketch listens to your explanation, understands the teaching
            intent, and places relevant diagrams or images on your whiteboard
            and camera overlay.
          </p>
          <div className="os-hero-actions">
            <button
              type="button"
              className="os-btn os-btn-primary os-btn-lg"
              onClick={() => navigate('/orasketch/session')}
            >
              <Plus size={18} /> New teaching session
            </button>
            <button
              type="button"
              className="os-btn os-btn-ghost os-btn-lg"
              onClick={() =>
                navigate(latest ? `/orasketch/session?session=${latest.id}` : '/orasketch/sessions')
              }
            >
              <Play size={17} /> Resume previous session
            </button>
          </div>
        </div>

        <div className="os-hero-visual" aria-hidden="true">
          <div className="os-orbit orbit-one" />
          <div className="os-orbit orbit-two" />
          <div className="os-hero-camera">
            <div className="os-hero-camera-bar">
              <span className="os-status-dot live" />
              Live classroom
            </div>
            <div className="os-hero-camera-body">
              <div className="os-hero-mic">
                <Mic size={28} />
              </div>
              <div className="os-hero-wave">
                <span />
                <span />
                <span />
                <span />
                <span />
                <span />
                <span />
              </div>
              <div className="os-hero-visual-card">
                <div className="os-hero-visual-title">Photosynthesis</div>
                <div className="os-hero-diagram">
                  <span className="sun" />
                  <span className="leaf" />
                  <span className="arrow" />
                </div>
                <div className="os-hero-tags">
                  <span>Sunlight</span>
                  <span>O₂</span>
                  <span>Glucose</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="os-stat-grid">
        {stats.map((stat) => {
          const Icon = stat.icon
          return (
            <div className="os-stat-card" key={stat.label}>
              <div className="os-stat-icon">
                <Icon size={19} />
              </div>
              <div>
                <span>{stat.label}</span>
                <strong>{stat.value}</strong>
                <small>{stat.hint}</small>
              </div>
            </div>
          )
        })}
      </section>

      <section className="os-section">
        <div className="os-section-head">
          <div>
            <span className="os-eyebrow">
              <LayoutDashboard size={13} /> Workspace
            </span>
            <h2>Everything you need for a live lesson</h2>
          </div>
          <span className="os-muted-small">
            {health ? (
              <span className="os-inline-status">
                <Wifi size={14} /> Backend online
              </span>
            ) : (
              <span className="os-inline-status warning">
                <WifiOff size={14} /> Backend offline
              </span>
            )}
          </span>
        </div>

        <div className="os-module-grid">
          {modules.map((module) => {
            const Icon = module.icon
            return (
              <Link className="os-module-card" to={module.to} key={module.title}>
                <div className="os-module-icon">
                  <Icon size={20} />
                </div>
                <div>
                  <h3>{module.title}</h3>
                  <p>{module.description}</p>
                  <span className="os-module-action">
                    {module.action} <ArrowRight size={14} />
                  </span>
                </div>
              </Link>
            )
          })}
        </div>
      </section>

      <section className="os-dashboard-lower">
        <div className="os-panel">
          <div className="os-panel-head">
            <div>
              <span className="os-card-label">
                <Clock size={13} /> Recent sessions
              </span>
              <h2>Pick up where you left off</h2>
            </div>
            <Link className="os-text-link" to="/orasketch/sessions">
              View all <ArrowRight size={14} />
            </Link>
          </div>

          {sessions.length === 0 ? (
            <div className="os-empty-panel">
              <FolderOpen size={22} />
              <strong>No saved sessions yet</strong>
              <span>Start a teaching session and click Save to keep it here.</span>
            </div>
          ) : (
            <div className="os-session-list compact">
              {sessions.slice(0, 3).map((session) => (
                <button
                  type="button"
                  className="os-session-row"
                  key={session.id}
                  onClick={() =>
                    navigate(`/orasketch/session?session=${session.id}`)
                  }
                >
                  <div className="os-session-row-icon">
                    <Video size={17} />
                  </div>
                  <div>
                    <strong>{session.title}</strong>
                    <span>
                      {formatDate(session.updatedAt)} •{' '}
                      {session.transcript?.length || 0} transcript lines
                    </span>
                  </div>
                  <ArrowRight size={16} />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="os-panel os-readiness-panel">
          <div className="os-panel-head">
            <div>
              <span className="os-card-label">System readiness</span>
              <h2>Secure by design</h2>
            </div>
          </div>
          <div className="os-readiness-list">
            <div>
              <span className={`os-readiness-dot ${health ? 'ok' : 'warn'}`} />
              <div>
                <strong>FastAPI backend</strong>
                <span>{health ? 'Connected on port 8000' : healthError || 'Not running'}</span>
              </div>
            </div>
            <div>
              <span className={`os-readiness-dot ${health?.deepgram_configured ? 'ok' : 'warn'}`} />
              <div>
                <strong>Deepgram speech</strong>
                <span>{health?.deepgram_configured ? 'Server-side key configured' : 'Key missing'}</span>
              </div>
            </div>
            <div>
              <span className={`os-readiness-dot ${health?.gemini_configured ? 'ok' : 'warn'}`} />
              <div>
                <strong>Gemini understanding</strong>
                <span>{health?.gemini_configured ? 'Context parsing available' : 'Key missing'}</span>
              </div>
            </div>
            <div>
              <span className={`os-readiness-dot ${modelReady ? 'ok' : 'warn'}`} />
              <div>
                <strong>Custom intent model</strong>
                <span>{modelReady ? `${modelInfo.model_name} • ${modelAccuracy}` : 'Train the model'}</span>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}
