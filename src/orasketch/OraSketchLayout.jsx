import { useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import {
  ArrowUpRight,
  Brain,
  FolderOpen,
  LayoutDashboard,
  Menu,
  PenTool,
  Settings,
  Sparkles,
  Video,
  X,
} from 'lucide-react'
import './orasketch.css'

const NAV_ITEMS = [
  { to: '/orasketch', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/orasketch/session', label: 'Live session', icon: Video },
  { to: '/orasketch/whiteboard', label: 'Whiteboard', icon: PenTool },
  { to: '/orasketch/training', label: 'Model training', icon: Brain },
  { to: '/orasketch/sessions', label: 'Saved sessions', icon: FolderOpen },
  { to: '/orasketch/settings', label: 'Settings', icon: Settings },
]

export default function OraSketchLayout() {
  const [menuOpen, setMenuOpen] = useState(false)
  const location = useLocation()

  useEffect(() => {
    setMenuOpen(false)
  }, [location.pathname])

  return (
    <div className="orasketch-app">
      <button
        type="button"
        className="os-mobile-menu-btn"
        onClick={() => setMenuOpen((value) => !value)}
        aria-label="Toggle navigation"
      >
        {menuOpen ? <X size={20} /> : <Menu size={20} />}
      </button>

      {menuOpen && (
        <button
          type="button"
          className="os-sidebar-scrim"
          aria-label="Close navigation"
          onClick={() => setMenuOpen(false)}
        />
      )}

      <aside className={`os-sidebar ${menuOpen ? 'open' : ''}`}>
        <NavLink to="/orasketch" className="os-brand" end>
          <span className="os-brand-mark">
            <Sparkles size={20} />
          </span>
          <span>
            <strong>OraSketch</strong>
            <small>AI-Powered Visual Teaching Assistant</small>
          </span>
        </NavLink>

        <nav className="os-nav" aria-label="OraSketch navigation">
          <span className="os-nav-label">Workspace</span>
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `os-nav-link ${isActive ? 'active' : ''}`
                }
              >
                <Icon size={18} />
                <span>{item.label}</span>
              </NavLink>
            )
          })}
        </nav>

        <div className="os-sidebar-card">
          <span className="os-sidebar-card-icon">
            <Sparkles size={16} />
          </span>
          <strong>Voice Canvas demo</strong>
          <p>The original speech-to-image prototype is still available.</p>
          <NavLink to="/demo" className="os-sidebar-link">
            Open demo <ArrowUpRight size={14} />
          </NavLink>
        </div>

        <div className="os-sidebar-footer">
          <span className="os-avatar">OS</span>
          <div>
            <strong>Educator workspace</strong>
            <small>Local-first • secure backend</small>
          </div>
        </div>
      </aside>

      <main className="os-main">
        <Outlet />
      </main>
    </div>
  )
}
