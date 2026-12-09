import React from "react";
import {
  Home,
  Video,
  PenTool,
  Sparkles,
  Image as ImageIcon,
  Cpu,
  Calendar,
  Settings,
  Users,
  Square,
  AudioWaveform,
  Zap,
} from "lucide-react";
import "./orasketch.css";

const NAV_ITEMS = [
  { id: "dashboard", label: "Dashboard", icon: Home },
  { id: "live", label: "Live Teaching", icon: Video },
  { id: "whiteboard", label: "Whiteboard", icon: PenTool },
  { id: "assistant", label: "AI Assistant", icon: Sparkles },
  { id: "visuals", label: "AI Visuals", icon: ImageIcon },
  { id: "training", label: "Model Training", icon: Cpu },
  { id: "sessions", label: "Sessions", icon: Calendar },
  { id: "settings", label: "Settings", icon: Settings },
];

export default function OraSketchLayout({
  activeScreen,
  onNavigate,
  sessionSeconds = 1476,
  isRecording = true,
  onToggleSession,
  children,
}) {
  const formatTime = (secs) => {
    const h = String(Math.floor(secs / 3600)).padStart(2, "0");
    const m = String(Math.floor((secs % 3600) / 60)).padStart(2, "0");
    const s = String(secs % 60).padStart(2, "0");
    return `${h}:${m}:${s}`;
  };

  return (
    <div className="os-root">
      {/* Top Header */}
      <header className="os-header">
        <div className="os-brand">
          <div className="os-logo-badge">
            <AudioWaveform size={18} />
          </div>
          <span className="os-brand-name">OraSketch</span>
          <span className="os-brand-divider" />
          <span className="os-brand-sub">AI-Powered Visual Teaching Assistant</span>
        </div>

        <div className="os-header-right">
          <div className="os-pill os-pill-live">
            <span className="os-dot-live" />
            <span>Live Session</span>
            <span style={{ opacity: 0.6 }}>•</span>
            <span style={{ fontVariantNumeric: "tabular-nums" }}>{formatTime(sessionSeconds)}</span>
          </div>

          <div className="os-pill">
            <Users size={14} style={{ color: "var(--os-text-secondary)" }} />
            <span>42</span>
          </div>

          {isRecording && (
            <div className="os-pill" style={{ borderColor: "rgba(239,68,68,0.35)", color: "#FCA5A5" }}>
              <span className="os-dot-rec" />
              <span>REC</span>
            </div>
          )}

          <button className="os-btn-primary" onClick={onToggleSession}>
            <Square size={13} fill="currentColor" />
            <span>End Session</span>
          </button>

          <div className="os-avatar" title="Atharv Shinde">
            AS
          </div>
        </div>
      </header>

      {/* Body */}
      <div className="os-body">
        {/* Left Sidebar */}
        <aside className="os-sidebar">
          <nav className="os-nav-list">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeScreen === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => onNavigate(item.id)}
                  className={`os-nav-item ${isActive ? "active" : ""}`}
                >
                  <Icon size={17} />
                  <span className="os-nav-label">{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="os-sidebar-footer">
            <div className="os-usage-card">
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: "12px" }}>
                <span style={{ display: "inline-flex", alignItems: "center", gap: "5px", color: "var(--os-text-secondary)", fontWeight: 500 }}>
                  <Zap size={13} style={{ color: "var(--os-purple-light)" }} />
                  AI Usage
                </span>
                <span style={{ color: "var(--os-text-primary)", fontWeight: 600 }}>420 / 1,000</span>
              </div>
              <div className="os-usage-bar">
                <div className="os-usage-fill" />
              </div>
            </div>

            <div className="os-profile-card">
              <div className="os-avatar" style={{ width: "32px", height: "32px", fontSize: "11px" }}>
                AS
              </div>
              <div className="os-profile-info" style={{ overflow: "hidden" }}>
                <div style={{ fontSize: "12.5px", fontWeight: 600, color: "var(--os-text-primary)", whiteSpace: "nowrap", textOverflow: "ellipsis", overflow: "hidden" }}>
                  Atharv Shinde
                </div>
                <div style={{ fontSize: "11px", color: "var(--os-text-secondary)" }}>Teacher</div>
              </div>
            </div>
          </div>
        </aside>

        {/* Main Content */}
        <main className="os-main os-scroll">{children}</main>
      </div>
    </div>
  );
}
