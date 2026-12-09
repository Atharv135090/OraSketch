import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Clock,
  Download,
  FolderOpen,
  Plus,
  Search,
  Trash2,
  Video,
} from 'lucide-react'
import { downloadJSON } from '../services/export'
import {
  deleteSession,
  listSessions,
} from '../services/sessions'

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

export default function SessionsPage() {
  const navigate = useNavigate()
  const [sessions, setSessions] = useState(() => listSessions())
  const [query, setQuery] = useState('')

  useEffect(() => {
    const refresh = () => setSessions(listSessions())
    window.addEventListener('orasketch:sessions', refresh)
    return () => window.removeEventListener('orasketch:sessions', refresh)
  }, [])

  const filtered = useMemo(() => {
    const value = query.trim().toLowerCase()
    if (!value) return sessions
    return sessions.filter((session) =>
      `${session.title} ${session.transcript?.map((line) => line.text).join(' ')}`
        .toLowerCase()
        .includes(value),
    )
  }, [query, sessions])

  const handleDelete = (session) => {
    if (!window.confirm(`Delete "${session.title}"? This cannot be undone.`)) return
    deleteSession(session.id)
    setSessions(listSessions())
  }

  return (
    <div className="os-page">
      <header className="os-page-header">
        <div>
          <span className="os-eyebrow">
            <FolderOpen size={13} /> Local session library
          </span>
          <h1>Saved sessions</h1>
          <p>
            Sessions are stored in this browser with their transcript, command
            history, and whiteboard snapshot. No camera footage is recorded.
          </p>
        </div>
        <button
          type="button"
          className="os-btn os-btn-primary"
          onClick={() => navigate('/orasketch/session')}
        >
          <Plus size={16} /> New session
        </button>
      </header>

      <div className="os-sessions-toolbar">
        <div className="os-search">
          <Search size={16} />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search sessions or transcripts"
          />
        </div>
        <span className="os-muted-small">
          {filtered.length} of {sessions.length} sessions
        </span>
      </div>

      {filtered.length === 0 ? (
        <div className="os-empty-panel large">
          <FolderOpen size={28} />
          <strong>{sessions.length === 0 ? 'No saved sessions yet' : 'No matching sessions'}</strong>
          <span>
            {sessions.length === 0
              ? 'Start a teaching session, add visuals, then click Save.'
              : 'Try a different search term.'}
          </span>
          {sessions.length === 0 && (
            <button
              type="button"
              className="os-btn os-btn-primary"
              onClick={() => navigate('/orasketch/session')}
            >
              <Plus size={16} /> Start teaching
            </button>
          )}
        </div>
      ) : (
        <div className="os-session-grid">
          {filtered.map((session) => (
            <article className="os-session-card" key={session.id}>
              <div className="os-session-card-head">
                <div className="os-session-icon">
                  <Video size={19} />
                </div>
                <div>
                  <h2>{session.title}</h2>
                  <span>
                    <Clock size={13} /> {formatDate(session.updatedAt)}
                  </span>
                </div>
              </div>

              <div className="os-session-card-stats">
                <div>
                  <span>Transcript</span>
                  <strong>{session.transcript?.length || 0} lines</strong>
                </div>
                <div>
                  <span>Commands</span>
                  <strong>{session.commandHistory?.length || 0}</strong>
                </div>
                <div>
                  <span>Visual</span>
                  <strong>{session.visual?.title || 'Canvas only'}</strong>
                </div>
              </div>

              <p className="os-session-preview">
                {session.transcript?.slice(-1)[0]?.text ||
                  'No transcript captured for this session.'}
              </p>

              <div className="os-session-actions">
                <button
                  type="button"
                  className="os-btn os-btn-primary os-btn-sm"
                  onClick={() =>
                    navigate(`/orasketch/session?session=${session.id}`)
                  }
                >
                  Open session
                </button>
                <button
                  type="button"
                  className="os-btn os-btn-ghost os-btn-sm"
                  onClick={() =>
                    downloadJSON(session, `orasketch-${session.id}`)
                  }
                >
                  <Download size={14} /> JSON
                </button>
                <button
                  type="button"
                  className="os-btn os-btn-ghost os-btn-sm danger"
                  onClick={() => handleDelete(session)}
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  )
}
