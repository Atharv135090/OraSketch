import React, { useState } from "react";
import {
  Video,
  PenTool,
  Sparkles,
  Image as ImageIcon,
  Users,
  Clock,
  TrendingUp,
  Search,
  Play,
  Download,
  Cpu,
  CheckCircle2,
  Sliders,
  Mic,
  Camera,
  Bell,
  ArrowRight,
  Plus,
} from "lucide-react";
import {
  VISUAL_CATALOG,
  BrainOverlayDiagram,
  EukaryoticCellDiagram,
  NeuronDiagram,
} from "./EducationalDiagrams";

export function DashboardScreen({ onNavigate }) {
  const stats = [
    { label: "Live Sessions This Week", value: "14", delta: "+18%", icon: Video, color: "#A78BFA" },
    { label: "AI Diagrams Generated", value: "128", delta: "+32%", icon: Sparkles, color: "#60A5FA" },
    { label: "Avg. Student Engagement", value: "94%", delta: "+6%", icon: TrendingUp, color: "#34D399" },
    { label: "Total Teaching Hours", value: "36.5h", delta: "+4.2h", icon: Clock, color: "#FBBF24" },
  ];

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "12px" }}>
        <div>
          <h1 style={{ margin: 0, fontSize: "22px", fontWeight: 700 }}>Welcome back, Atharv</h1>
          <p style={{ margin: "4px 0 0", fontSize: "13.5px", color: "var(--os-text-secondary)" }}>
            Your AI-powered visual teaching studio is ready.
          </p>
        </div>
        <button className="os-btn-primary" onClick={() => onNavigate("live")}>
          <Video size={15} /> Start Live Teaching
        </button>
      </div>

      {/* Stats Grid */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: "14px" }}>
        {stats.map((s) => {
          const Icon = s.icon;
          return (
            <div key={s.label} className="os-card" style={{ padding: "16px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span style={{ fontSize: "12.5px", color: "var(--os-text-secondary)" }}>{s.label}</span>
                <Icon size={17} style={{ color: s.color }} />
              </div>
              <div style={{ display: "flex", alignItems: "baseline", gap: "10px", marginTop: "10px" }}>
                <span style={{ fontSize: "24px", fontWeight: 700 }}>{s.value}</span>
                <span style={{ fontSize: "11.5px", color: "#34D399", fontWeight: 600 }}>{s.delta}</span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Quick Actions */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: "14px" }}>
        {[
          {
            title: "Camera Overlay Mode",
            desc: "Project AI-labeled diagrams directly over your live camera feed.",
            action: "Launch Studio",
            target: "live",
            icon: Camera,
          },
          {
            title: "Interactive Whiteboard",
            desc: "Draw, annotate, and insert multi-slide AI diagrams.",
            action: "Open Whiteboard",
            target: "whiteboard",
            icon: PenTool,
          },
          {
            title: "AI Visual Library",
            desc: "Browse ready-to-teach biology, physics, and CS diagrams.",
            action: "Browse Visuals",
            target: "visuals",
            icon: ImageIcon,
          },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.title} className="os-card" style={{ padding: "18px", display: "flex", flexDirection: "column", gap: "10px" }}>
              <div style={{ width: "38px", height: "38px", borderRadius: "10px", background: "rgba(124,58,237,0.18)", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--os-purple-light)" }}>
                <Icon size={18} />
              </div>
              <div style={{ fontSize: "15px", fontWeight: 600 }}>{card.title}</div>
              <div style={{ fontSize: "12.5px", color: "var(--os-text-secondary)", lineHeight: 1.5, flex: 1 }}>{card.desc}</div>
              <button className="os-btn-secondary" onClick={() => onNavigate(card.target)} style={{ alignSelf: "flex-start" }}>
                {card.action} <ArrowRight size={13} />
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function AIAssistantScreen({ onNavigate }) {
  const [query, setQuery] = useState("Explain the structure of a eukaryotic cell with labeled organelles");
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
      <div>
        <h1 style={{ margin: 0, fontSize: "20px", fontWeight: 700 }}>AI Teaching Assistant</h1>
        <p style={{ margin: "4px 0 0", fontSize: "13px", color: "var(--os-text-secondary)" }}>
          Generate diagrams, lesson explanations, and interactive callouts in seconds.
        </p>
      </div>

      <div className="os-card" style={{ padding: "18px", display: "flex", flexDirection: "column", gap: "12px" }}>
        <textarea
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          rows={3}
          style={{
            width: "100%",
            background: "var(--os-bg-secondary)",
            border: "1px solid var(--os-border-subtle)",
            borderRadius: "12px",
            padding: "12px",
            color: "var(--os-text-primary)",
            fontSize: "13.5px",
            resize: "vertical",
            outline: "none",
          }}
        />
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "10px" }}>
          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
            {["Biology", "Neuroscience", "Physics", "Computer Science"].map((tag) => (
              <span key={tag} className="os-pill" style={{ fontSize: "11.5px" }}>{tag}</span>
            ))}
          </div>
          <button className="os-btn-primary" onClick={() => onNavigate("live")}>
            <Sparkles size={14} /> Generate &amp; Open in Live View
          </button>
        </div>
      </div>

      <div className="os-card" style={{ padding: "16px" }}>
        <div style={{ fontSize: "13px", fontWeight: 600, marginBottom: "10px", color: "var(--os-text-secondary)" }}>
          Latest Generated Visual Preview
        </div>
        <EukaryoticCellDiagram />
      </div>
    </div>
  );
}

export function VisualLibraryScreen({ onNavigate }) {
  const [search, setSearch] = useState("");
  const filtered = VISUAL_CATALOG.filter(
    (v) =>
      v.title.toLowerCase().includes(search.toLowerCase()) ||
      v.category.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "12px" }}>
        <div>
          <h1 style={{ margin: 0, fontSize: "20px", fontWeight: 700 }}>AI Visual Library</h1>
          <p style={{ margin: "4px 0 0", fontSize: "13px", color: "var(--os-text-secondary)" }}>
            Curated educational diagrams ready for Camera Overlay or Whiteboard.
          </p>
        </div>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "8px",
            background: "var(--os-bg-panel)",
            border: "1px solid var(--os-border-subtle)",
            borderRadius: "10px",
            padding: "7px 12px",
            width: "260px",
          }}
        >
          <Search size={15} style={{ color: "var(--os-text-secondary)" }} />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search diagrams..."
            style={{ background: "transparent", border: "none", outline: "none", color: "var(--os-text-primary)", fontSize: "13px", width: "100%" }}
          />
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))", gap: "16px" }}>
        {filtered.map((item) => (
          <div key={item.id} className="os-card" style={{ padding: "14px", display: "flex", flexDirection: "column", gap: "10px" }}>
            <div style={{ height: "150px", borderRadius: "10px", background: "var(--os-bg-secondary)", overflow: "hidden", display: "flex", alignItems: "center", justifyContent: "center", padding: "8px" }}>
              {item.id === "brain" && <BrainOverlayDiagram compact />}
              {item.id === "cell" && <div style={{ transform: "scale(0.52)", width: "180%" }}><EukaryoticCellDiagram /></div>}
              {item.id === "neuron" && <div style={{ transform: "scale(0.65)", width: "145%" }}><NeuronDiagram /></div>}
              {item.id === "dna" && <Sparkles size={36} style={{ color: "var(--os-purple-light)" }} />}
            </div>
            <div style={{ fontSize: "14.5px", fontWeight: 600 }}>{item.title}</div>
            <div style={{ fontSize: "12px", color: "var(--os-text-secondary)", lineHeight: 1.4, flex: 1 }}>{item.description}</div>
            <div style={{ display: "flex", gap: "8px" }}>
              <button className="os-btn-primary" style={{ flex: 1, justifyContent: "center", fontSize: "12px" }} onClick={() => onNavigate("live")}>
                Use in Live View
              </button>
              <button className="os-btn-secondary" style={{ fontSize: "12px" }} onClick={() => onNavigate("whiteboard")}>
                <Plus size={13} /> Board
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function ModelTrainingScreen() {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
      <div>
        <h1 style={{ margin: 0, fontSize: "20px", fontWeight: 700 }}>Model Training Dashboard</h1>
        <p style={{ margin: "4px 0 0", fontSize: "13px", color: "var(--os-text-secondary)" }}>
          Fine-tune diagram style, subject taxonomy, and voice-to-visual alignment.
        </p>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "14px" }}>
        {[
          { label: "Active Model", value: "OraSketch-Vision v2.4" },
          { label: "Diagram Accuracy", value: "96.4%" },
          { label: "Training Samples", value: "12,480" },
          { label: "Avg. Latency", value: "1.2s" },
        ].map((m) => (
          <div key={m.label} className="os-card" style={{ padding: "16px" }}>
            <div style={{ fontSize: "12px", color: "var(--os-text-secondary)" }}>{m.label}</div>
            <div style={{ fontSize: "20px", fontWeight: 700, marginTop: "6px" }}>{m.value}</div>
          </div>
        ))}
      </div>

      <div className="os-card" style={{ padding: "18px", display: "flex", flexDirection: "column", gap: "12px" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <span style={{ fontSize: "14.5px", fontWeight: 600, display: "inline-flex", alignItems: "center", gap: "8px" }}>
            <Cpu size={16} style={{ color: "var(--os-purple-light)" }} /> Recent Fine-Tuning Runs
          </span>
          <span className="os-badge" style={{ background: "rgba(16,185,129,0.15)", color: "#34D399" }}>
            <CheckCircle2 size={12} /> Healthy
          </span>
        </div>
        {[
          { name: "Biology & Anatomy Labeled Pack", epoch: "Epoch 12/12", acc: "96.4%", status: "Completed" },
          { name: "Whiteboard Sketch Style Adapter", epoch: "Epoch 8/8", acc: "94.1%", status: "Completed" },
        ].map((run) => (
          <div key={run.name} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "12px", borderRadius: "10px", background: "var(--os-bg-card)" }}>
            <div>
              <div style={{ fontSize: "13.5px", fontWeight: 600 }}>{run.name}</div>
              <div style={{ fontSize: "12px", color: "var(--os-text-secondary)" }}>{run.epoch} • Accuracy {run.acc}</div>
            </div>
            <span className="os-pill" style={{ color: "#34D399", borderColor: "rgba(16,185,129,0.35)" }}>{run.status}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function SavedSessionsScreen({ onNavigate }) {
  const sessions = [
    { title: "Human Brain – Major Lobes", date: "Today, 10:30 AM", duration: "24m 36s", students: 42, visuals: 6 },
    { title: "Eukaryotic Cell – Structure", date: "Yesterday, 2:15 PM", duration: "41m 12s", students: 38, visuals: 9 },
    { title: "Neuron & Synaptic Transmission", date: "Dec 5, 11:00 AM", duration: "35m 50s", students: 45, visuals: 7 },
  ];

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
      <div>
        <h1 style={{ margin: 0, fontSize: "20px", fontWeight: 700 }}>Saved Sessions</h1>
        <p style={{ margin: "4px 0 0", fontSize: "13px", color: "var(--os-text-secondary)" }}>
          Review past recordings, transcripts, and generated diagrams.
        </p>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
        {sessions.map((s) => (
          <div key={s.title} className="os-card" style={{ padding: "16px", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "12px" }}>
            <div>
              <div style={{ fontSize: "15px", fontWeight: 600 }}>{s.title}</div>
              <div style={{ fontSize: "12.5px", color: "var(--os-text-secondary)", marginTop: "4px", display: "flex", gap: "14px", flexWrap: "wrap" }}>
                <span>{s.date}</span>
                <span><Clock size={12} style={{ verticalAlign: "middle" }} /> {s.duration}</span>
                <span><Users size={12} style={{ verticalAlign: "middle" }} /> {s.students} students</span>
                <span>{s.visuals} AI visuals</span>
              </div>
            </div>
            <div style={{ display: "flex", gap: "8px" }}>
              <button className="os-btn-secondary" onClick={() => onNavigate("live")}>
                <Play size={13} /> Resume
              </button>
              <button className="os-btn-secondary">
                <Download size={13} /> Export
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function SettingsScreen() {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "16px", maxWidth: "760px" }}>
      <div>
        <h1 style={{ margin: 0, fontSize: "20px", fontWeight: 700 }}>Settings</h1>
        <p style={{ margin: "4px 0 0", fontSize: "13px", color: "var(--os-text-secondary)" }}>
          Configure your camera, microphone, and AI visual preferences.
        </p>
      </div>

      {[
        { icon: Camera, title: "Camera & Video", desc: "HD 1080p • Auto AI Framing enabled" },
        { icon: Mic, title: "Microphone & Speech", desc: "Real-time voice-to-diagram trigger enabled" },
        { icon: Sliders, title: "Whiteboard Defaults", desc: "Light canvas with high-contrast educational labels" },
        { icon: Bell, title: "Session Notifications", desc: "Notify when students join or request a diagram" },
      ].map((item) => {
        const Icon = item.icon;
        return (
          <div key={item.title} className="os-card" style={{ padding: "16px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
              <div style={{ width: "36px", height: "36px", borderRadius: "10px", background: "rgba(124,58,237,0.16)", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--os-purple-light)" }}>
                <Icon size={17} />
              </div>
              <div>
                <div style={{ fontSize: "14px", fontWeight: 600 }}>{item.title}</div>
                <div style={{ fontSize: "12px", color: "var(--os-text-secondary)" }}>{item.desc}</div>
              </div>
            </div>
            <button className="os-btn-secondary">Configure</button>
          </div>
        );
      })}
    </div>
  );
}
