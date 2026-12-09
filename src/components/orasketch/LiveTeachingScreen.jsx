import React, { useState, useRef, useEffect } from "react";
import { motion } from "framer-motion";
import {
  Mic,
  MicOff,
  Video,
  VideoOff,
  Captions,
  Sparkles,
  PenTool,
  Maximize2,
  SlidersHorizontal,
  Send,
  Plus,
  Undo2,
  Redo2,
  Trash2,
  Download,
  MousePointer,
  Highlighter,
  Eraser,
  Type,
  Square,
  Circle,
  ZoomIn,
  ZoomOut,
  Columns,
  Monitor,
  Camera,
  ChevronLeft,
  ChevronRight,
  Check,
  Clock,
  Edit3,
} from "lucide-react";
import {
  BrainOverlayDiagram,
  EukaryoticCellDiagram,
  NeuronDiagram,
} from "./EducationalDiagrams";

export default function LiveTeachingScreen({ initialView = "overlay" }) {
  const [viewMode, setViewMode] = useState(initialView); // 'overlay' | 'whiteboard' | 'split'
  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(true);
  const [showOverlay, setShowOverlay] = useState(true);
  const [showTranscript, setShowTranscript] = useState(true);
  const [aiTab, setAiTab] = useState("chat"); // 'chat' | 'suggestions' | 'history'
  const [promptInput, setPromptInput] = useState("");
  const [activeSlide, setActiveSlide] = useState(1);
  const [zoom, setZoom] = useState(100);
  const [activeTool, setActiveTool] = useState("select");
  const [messages, setMessages] = useState([
    {
      role: "user",
      text: "Show the human brain with labeled lobes.",
    },
    {
      role: "assistant",
      text: "Here is the human brain with major lobes labeled. The diagram has been added to your live view.",
      hasPreview: true,
    },
  ]);

  const videoRef = useRef(null);
  const [cameraStream, setCameraStream] = useState(null);

  useEffect(() => {
    if (!camOn) {
      if (cameraStream) {
        cameraStream.getTracks().forEach((t) => t.stop());
        setCameraStream(null);
      }
      return;
    }
    let cancelled = false;
    if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
      navigator.mediaDevices
        .getUserMedia({ video: true, audio: false })
        .then((stream) => {
          if (cancelled) {
            stream.getTracks().forEach((t) => t.stop());
            return;
          }
          setCameraStream(stream);
          if (videoRef.current) {
            videoRef.current.srcObject = stream;
          }
        })
        .catch(() => {
          // Fallback to studio preview if camera permission is unavailable
        });
    }
    return () => {
      cancelled = true;
    };
  }, [camOn]);

  const handleSendPrompt = (e) => {
    e.preventDefault();
    if (!promptInput.trim()) return;
    const text = promptInput.trim();
    setMessages((prev) => [
      ...prev,
      { role: "user", text },
      {
        role: "assistant",
        text: `Generated visual & annotations for "${text}". Ready to insert into your live view or whiteboard.`,
        hasPreview: false,
      },
    ]);
    setPromptInput("");
  };

  const renderCameraFeed = (compact = false) => (
    <div
      style={{
        position: "relative",
        width: "100%",
        height: compact ? "210px" : viewMode === "split" ? "290px" : "410px",
        borderRadius: "16px",
        overflow: "hidden",
        background: "linear-gradient(135deg, #111827 0%, #1E1B4B 55%, #0F172A 100%)",
        border: "1px solid var(--os-border)",
        boxShadow: "var(--os-shadow-card)",
      }}
    >
      {/* Real Camera Video if available */}
      {camOn && cameraStream ? (
        <video
          ref={videoRef}
          autoPlay
          muted
          playsInline
          style={{
            width: "100%",
            height: "100%",
            objectFit: "cover",
            transform: "scaleX(-1)",
          }}
        />
      ) : (
        /* Studio Presenter Placeholder */
        <div
          style={{
            width: "100%",
            height: "100%",
            display: "flex",
            alignItems: "center",
            justifyContent: compact ? "center" : "flex-start",
            paddingLeft: compact ? "0" : "8%",
            background:
              "radial-gradient(circle at 28% 35%, rgba(124,58,237,0.22), transparent 55%), linear-gradient(135deg, #0F172A, #1E1B4B)",
          }}
        >
          <div style={{ textAlign: "center" }}>
            <div
              style={{
                width: compact ? "68px" : "96px",
                height: compact ? "68px" : "96px",
                borderRadius: "50%",
                background: "linear-gradient(135deg, #4F46E5, #7C3AED)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                margin: "0 auto 10px",
                fontSize: compact ? "22px" : "30px",
                fontWeight: 700,
                color: "#fff",
                border: "3px solid rgba(255,255,255,0.18)",
                boxShadow: "0 0 30px rgba(124,58,237,0.45)",
              }}
            >
              AS
            </div>
            <div style={{ fontSize: "13px", fontWeight: 600, color: "#E2E8F0" }}>
              {camOn ? "Atharv Shinde (Studio Feed)" : "Camera Paused"}
            </div>
            <div style={{ fontSize: "11px", color: "#94A3B8", marginTop: "2px" }}>
              {camOn ? "HD 1080p • AI Framing Active" : "Click camera icon to resume"}
            </div>
          </div>
        </div>
      )}

      {/* Live Badge */}
      <div
        style={{
          position: "absolute",
          top: "12px",
          left: "12px",
          display: "inline-flex",
          alignItems: "center",
          gap: "6px",
          padding: "4px 10px",
          borderRadius: "999px",
          background: "rgba(15, 23, 42, 0.78)",
          backdropFilter: "blur(8px)",
          border: "1px solid rgba(16, 185, 129, 0.4)",
          fontSize: "11.5px",
          fontWeight: 600,
          color: "#34D399",
        }}
      >
        <span className="os-dot-live" />
        Live
      </div>

      {/* AI Visual Overlay on Camera Feed */}
      {!compact && showOverlay && (
        <motion.div
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.25 }}
          style={{
            position: "absolute",
            top: "14px",
            right: "28px",
            width: viewMode === "split" ? "46%" : "52%",
            height: "calc(100% - 76px)",
            pointerEvents: "none",
          }}
        >
          <BrainOverlayDiagram compact={viewMode === "split"} />
        </motion.div>
      )}

      {/* Floating Bottom Control Bar */}
      <div
        style={{
          position: "absolute",
          bottom: "12px",
          left: "50%",
          transform: "translateX(-50%)",
          display: "flex",
          alignItems: "center",
          gap: "8px",
          padding: "6px 12px",
          borderRadius: "999px",
          background: "rgba(11, 15, 32, 0.84)",
          backdropFilter: "blur(12px)",
          border: "1px solid rgba(255,255,255,0.12)",
        }}
      >
        <button
          onClick={() => setMicOn(!micOn)}
          title={micOn ? "Mute Mic" : "Unmute Mic"}
          style={{
            width: "34px",
            height: "34px",
            borderRadius: "50%",
            border: "none",
            background: micOn ? "rgba(255,255,255,0.08)" : "rgba(239,68,68,0.25)",
            color: micOn ? "#F8FAFC" : "#FCA5A5",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            cursor: "pointer",
          }}
        >
          {micOn ? <Mic size={16} /> : <MicOff size={16} />}
        </button>

        <button
          onClick={() => setCamOn(!camOn)}
          title={camOn ? "Turn Off Camera" : "Turn On Camera"}
          style={{
            width: "34px",
            height: "34px",
            borderRadius: "50%",
            border: "none",
            background: camOn ? "rgba(255,255,255,0.08)" : "rgba(239,68,68,0.25)",
            color: camOn ? "#F8FAFC" : "#FCA5A5",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            cursor: "pointer",
          }}
        >
          {camOn ? <Video size={16} /> : <VideoOff size={16} />}
        </button>

        {!compact && (
          <>
            <button
              onClick={() => setShowTranscript(!showTranscript)}
              title="Toggle Transcript"
              style={{
                width: "34px",
                height: "34px",
                borderRadius: "50%",
                border: "none",
                background: showTranscript ? "rgba(59,130,246,0.25)" : "rgba(255,255,255,0.08)",
                color: "#F8FAFC",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                cursor: "pointer",
              }}
            >
              <Captions size={16} />
            </button>

            <button
              onClick={() => setShowOverlay(!showOverlay)}
              title="Toggle AI Visual Overlay"
              style={{
                width: "38px",
                height: "38px",
                borderRadius: "50%",
                border: "none",
                background: showOverlay ? "var(--os-gradient-brand)" : "rgba(255,255,255,0.1)",
                color: "#fff",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                cursor: "pointer",
                boxShadow: showOverlay ? "var(--os-shadow-glow)" : "none",
              }}
            >
              <Sparkles size={17} />
            </button>

            <button
              onClick={() => setViewMode("whiteboard")}
              title="Open Whiteboard"
              style={{
                width: "34px",
                height: "34px",
                borderRadius: "50%",
                border: "none",
                background: "rgba(255,255,255,0.08)",
                color: "#F8FAFC",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                cursor: "pointer",
              }}
            >
              <PenTool size={15} />
            </button>

            <button
              title="Overlay Settings"
              style={{
                width: "34px",
                height: "34px",
                borderRadius: "50%",
                border: "none",
                background: "rgba(255,255,255,0.08)",
                color: "#F8FAFC",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                cursor: "pointer",
              }}
            >
              <SlidersHorizontal size={15} />
            </button>

            <button
              title="Fullscreen"
              style={{
                width: "34px",
                height: "34px",
                borderRadius: "50%",
                border: "none",
                background: "rgba(255,255,255,0.08)",
                color: "#F8FAFC",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                cursor: "pointer",
              }}
            >
              <Maximize2 size={15} />
            </button>
          </>
        )}
      </div>
    </div>
  );

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "14px", height: "100%" }}>
      {/* Top Session Sub-bar with View Mode Switcher */}
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "12px",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          <h2 style={{ margin: 0, fontSize: "17px", fontWeight: 700, color: "var(--os-text-primary)" }}>
            {viewMode === "whiteboard" ? "Cell Structure – Eukaryotic Cell" : "Human Brain – Major Lobes"}
          </h2>
          <Edit3 size={14} style={{ color: "var(--os-text-secondary)", cursor: "pointer" }} />
        </div>

        {/* Camera Overlay / Whiteboard / Split View Switcher */}
        <div
          style={{
            display: "inline-flex",
            padding: "4px",
            borderRadius: "12px",
            background: "var(--os-bg-panel)",
            border: "1px solid var(--os-border-subtle)",
            gap: "4px",
          }}
        >
          {[
            { id: "overlay", label: "Camera Overlay", icon: Camera },
            { id: "whiteboard", label: "Whiteboard", icon: Monitor },
            { id: "split", label: "Split View", icon: Columns },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = viewMode === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setViewMode(tab.id)}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  padding: "6px 12px",
                  borderRadius: "8px",
                  border: "none",
                  fontSize: "12.5px",
                  fontWeight: 600,
                  cursor: "pointer",
                  background: active ? "var(--os-gradient-brand)" : "transparent",
                  color: active ? "#fff" : "var(--os-text-secondary)",
                  transition: "all 0.15s ease",
                }}
              >
                <Icon size={14} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main 2-Column Workspace: Stage (Left) + AI Assistant Panel (Right) */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "minmax(0, 1fr) 320px",
          gap: "16px",
          alignItems: "start",
        }}
      >
        {/* Left Stage */}
        <div style={{ display: "flex", flexDirection: "column", gap: "14px", minWidth: 0 }}>
          {viewMode === "overlay" && (
            <>
              {renderCameraFeed(false)}
              {showTranscript && (
                <div className="os-card" style={{ padding: "12px 16px" }}>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "6px" }}>
                    <span style={{ fontSize: "12px", fontWeight: 600, color: "var(--os-purple-light)", display: "inline-flex", alignItems: "center", gap: "6px" }}>
                      <Captions size={14} /> Live Transcript
                    </span>
                    <span style={{ fontSize: "11px", color: "var(--os-green)" }}>● Listening</span>
                  </div>
                  <p style={{ margin: 0, fontSize: "13px", lineHeight: 1.5, color: "var(--os-text-secondary)" }}>
                    “Notice how the frontal lobe governs decision making and planning, while the occipital lobe at the back processes visual information from our eyes...”
                  </p>
                </div>
              )}
            </>
          )}

          {viewMode === "split" && (
            <>
              {renderCameraFeed(false)}
              {/* Interactive Whiteboard below camera */}
              <div className="os-card" style={{ padding: "12px" }}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "10px" }}>
                  <span style={{ fontSize: "13px", fontWeight: 600, display: "inline-flex", alignItems: "center", gap: "7px" }}>
                    <PenTool size={15} style={{ color: "var(--os-purple-light)" }} />
                    Interactive Whiteboard
                  </span>
                  <div style={{ display: "flex", gap: "6px" }}>
                    <button className="os-btn-secondary" style={{ padding: "5px 8px" }}><Undo2 size={14} /></button>
                    <button className="os-btn-secondary" style={{ padding: "5px 8px" }}><Redo2 size={14} /></button>
                    <button className="os-btn-secondary" style={{ padding: "5px 8px" }}><Trash2 size={14} /></button>
                    <button className="os-btn-secondary" style={{ padding: "5px 8px" }}><Download size={14} /></button>
                  </div>
                </div>
                <NeuronDiagram />
              </div>
            </>
          )}

          {viewMode === "whiteboard" && (
            <>
              <div style={{ display: "grid", gridTemplateColumns: "230px minmax(0, 1fr)", gap: "14px" }}>
                {/* Compact Camera + Live Transcript */}
                <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                  {renderCameraFeed(true)}
                  <div className="os-card" style={{ padding: "12px", flex: 1 }}>
                    <div style={{ fontSize: "12px", fontWeight: 600, color: "var(--os-text-primary)", marginBottom: "6px", display: "flex", alignItems: "center", gap: "6px" }}>
                      <Captions size={14} style={{ color: "var(--os-purple-light)" }} />
                      Live Transcript
                    </div>
                    <p style={{ margin: 0, fontSize: "12px", lineHeight: 1.5, color: "var(--os-text-secondary)" }}>
                      The eukaryotic cell has a well-defined nucleus, which controls the cell activities. It also contains membrane-bound organelles like mitochondria, endoplasmic reticulum and Golgi apparatus.
                    </p>
                  </div>
                </div>

                {/* Large Whiteboard Area */}
                <div className="os-card" style={{ padding: "12px", display: "flex", flexDirection: "column", gap: "10px" }}>
                  <EukaryoticCellDiagram />
                  {/* Whiteboard Toolbar */}
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "8px", paddingTop: "4px" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "4px", background: "var(--os-bg-secondary)", padding: "4px", borderRadius: "10px" }}>
                      {[
                        { id: "select", icon: MousePointer },
                        { id: "pen", icon: PenTool },
                        { id: "highlight", icon: Highlighter },
                        { id: "eraser", icon: Eraser },
                        { id: "text", icon: Type },
                        { id: "rect", icon: Square },
                        { id: "circle", icon: Circle },
                      ].map((t) => {
                        const Icon = t.icon;
                        return (
                          <button
                            key={t.id}
                            onClick={() => setActiveTool(t.id)}
                            style={{
                              width: "30px",
                              height: "30px",
                              borderRadius: "7px",
                              border: "none",
                              background: activeTool === t.id ? "var(--os-purple)" : "transparent",
                              color: activeTool === t.id ? "#fff" : "var(--os-text-secondary)",
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center",
                              cursor: "pointer",
                            }}
                          >
                            <Icon size={14} />
                          </button>
                        );
                      })}
                    </div>

                    <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                      <button className="os-btn-secondary" style={{ padding: "5px 8px" }} onClick={() => setZoom((z) => Math.max(50, z - 10))}>
                        <ZoomOut size={13} />
                      </button>
                      <span style={{ fontSize: "12px", fontWeight: 600, minWidth: "38px", textAlign: "center" }}>{zoom}%</span>
                      <button className="os-btn-secondary" style={{ padding: "5px 8px" }} onClick={() => setZoom((z) => Math.min(200, z + 10))}>
                        <ZoomIn size={13} />
                      </button>
                      <button className="os-btn-secondary" style={{ padding: "5px 8px" }}><Undo2 size={13} /></button>
                      <button className="os-btn-secondary" style={{ padding: "5px 8px" }}><Redo2 size={13} /></button>
                      <button className="os-btn-secondary" style={{ padding: "5px 8px" }}><Trash2 size={13} /></button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Bottom Slide Strip */}
              <div className="os-card" style={{ padding: "10px 14px", display: "flex", alignItems: "center", gap: "12px", overflowX: "auto" }}>
                <button className="os-btn-secondary" style={{ whiteSpace: "nowrap" }}>
                  <Plus size={14} /> Add Slide
                </button>
                <ChevronLeft size={16} style={{ color: "var(--os-text-muted)", cursor: "pointer" }} />
                {[1, 2, 3, 4].map((num) => (
                  <button
                    key={num}
                    onClick={() => setActiveSlide(num)}
                    style={{
                      width: "92px",
                      height: "52px",
                      borderRadius: "8px",
                      border: activeSlide === num ? "2px solid var(--os-purple-light)" : "1px solid var(--os-border-subtle)",
                      background: "var(--os-bg-card)",
                      color: "var(--os-text-primary)",
                      fontSize: "11px",
                      fontWeight: 600,
                      cursor: "pointer",
                      display: "flex",
                      alignItems: "flex-end",
                      justifyContent: "flex-start",
                      padding: "4px 6px",
                      flexShrink: 0,
                    }}
                  >
                    Slide {num}
                  </button>
                ))}
                <ChevronRight size={16} style={{ color: "var(--os-text-muted)", cursor: "pointer" }} />
              </div>
            </>
          )}
        </div>

        {/* Right-side AI Assistant Panel */}
        <aside
          className="os-card"
          style={{
            padding: "14px",
            display: "flex",
            flexDirection: "column",
            gap: "12px",
            height: "100%",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <Sparkles size={17} style={{ color: "var(--os-purple-light)" }} />
            <span style={{ fontSize: "15px", fontWeight: 700 }}>AI Assistant</span>
          </div>

          {/* Tabs */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(3, 1fr)",
              gap: "4px",
              background: "var(--os-bg-secondary)",
              padding: "4px",
              borderRadius: "10px",
            }}
          >
            {[
              { id: "chat", label: "Chat" },
              { id: "suggestions", label: "Suggestions" },
              { id: "history", label: "History" },
            ].map((t) => (
              <button
                key={t.id}
                onClick={() => setAiTab(t.id)}
                style={{
                  padding: "6px 8px",
                  borderRadius: "7px",
                  border: "none",
                  fontSize: "12px",
                  fontWeight: 600,
                  cursor: "pointer",
                  background: aiTab === t.id ? "var(--os-gradient-brand)" : "transparent",
                  color: aiTab === t.id ? "#fff" : "var(--os-text-secondary)",
                }}
              >
                {t.label}
              </button>
            ))}
          </div>

          {/* Tab Content */}
          {aiTab === "chat" && (
            <div style={{ display: "flex", flexDirection: "column", gap: "10px", flex: 1 }}>
              {messages.map((m, idx) => (
                <div
                  key={idx}
                  style={{
                    background: m.role === "user" ? "rgba(124, 58, 237, 0.2)" : "var(--os-bg-card)",
                    border: `1px solid ${m.role === "user" ? "rgba(139, 92, 246, 0.4)" : "var(--os-border-subtle)"}`,
                    borderRadius: "12px",
                    padding: "10px 12px",
                    fontSize: "12.5px",
                    lineHeight: 1.45,
                  }}
                >
                  <div>{m.text}</div>
                  {m.hasPreview && (
                    <div style={{ marginTop: "10px" }}>
                      <div
                        style={{
                          background: "rgba(8, 11, 26, 0.7)",
                          borderRadius: "10px",
                          padding: "8px",
                          height: "110px",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                        }}
                      >
                        <BrainOverlayDiagram compact />
                      </div>
                      <div style={{ display: "flex", gap: "8px", marginTop: "8px" }}>
                        <button
                          onClick={() => setViewMode("whiteboard")}
                          className="os-btn-secondary"
                          style={{ flex: 1, justifyContent: "center", fontSize: "11.5px", padding: "6px 8px" }}
                        >
                          <Plus size={13} /> Add to Whiteboard
                        </button>
                        <button
                          className="os-btn-secondary"
                          style={{ fontSize: "11.5px", padding: "6px 10px" }}
                        >
                          Modify
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ))}

              <div style={{ fontSize: "11.5px", color: "var(--os-text-secondary)", marginTop: "4px" }}>
                You can also try:
              </div>
              {[
                "Add function of each lobe",
                "Show a 2D labeled diagram",
                "Compare brain lobes in a table",
                "Explain with a flowchart",
              ].map((s) => (
                <button
                  key={s}
                  onClick={() => setPromptInput(s)}
                  className="os-btn-secondary"
                  style={{ justifyContent: "flex-start", fontSize: "12px", padding: "7px 10px" }}
                >
                  {s}
                </button>
              ))}
            </div>
          )}

          {aiTab === "suggestions" && (
            <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
              {[
                "Highlight Mitochondria & ATP",
                "Show Synapse Transmission",
                "Compare Prokaryotic vs Eukaryotic",
              ].map((item) => (
                <button
                  key={item}
                  onClick={() => {
                    setPromptInput(item);
                    setAiTab("chat");
                  }}
                  className="os-btn-secondary"
                  style={{ justifyContent: "space-between", fontSize: "12px" }}
                >
                  <span>{item}</span>
                  <Plus size={13} />
                </button>
              ))}
            </div>
          )}

          {aiTab === "history" && (
            <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
              {[
                "Show eukaryotic cell diagram",
                "Add labels and functions",
                "Highlight mitochondria",
              ].map((cmd) => (
                <div
                  key={cmd}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    padding: "8px 10px",
                    borderRadius: "10px",
                    background: "var(--os-bg-card)",
                    fontSize: "12px",
                  }}
                >
                  <span style={{ display: "inline-flex", alignItems: "center", gap: "7px", color: "var(--os-text-secondary)" }}>
                    <Clock size={13} /> {cmd}
                  </span>
                  <Check size={13} style={{ color: "var(--os-green)" }} />
                </div>
              ))}
            </div>
          )}

          {/* Bottom Input */}
          <form onSubmit={handleSendPrompt} style={{ display: "flex", gap: "8px", marginTop: "auto", paddingTop: "6px" }}>
            <div
              style={{
                flex: 1,
                display: "flex",
                alignItems: "center",
                gap: "8px",
                background: "var(--os-bg-secondary)",
                border: "1px solid var(--os-border-subtle)",
                borderRadius: "10px",
                padding: "6px 10px",
              }}
            >
              <Mic size={15} style={{ color: "var(--os-purple-light)", flexShrink: 0 }} />
              <input
                value={promptInput}
                onChange={(e) => setPromptInput(e.target.value)}
                placeholder="Type a command or speak..."
                style={{
                  background: "transparent",
                  border: "none",
                  outline: "none",
                  color: "var(--os-text-primary)",
                  fontSize: "12.5px",
                  width: "100%",
                }}
              />
            </div>
            <button type="submit" className="os-btn-primary" style={{ padding: "8px 10px" }}>
              <Send size={14} />
            </button>
          </form>
        </aside>
      </div>
    </div>
  );
}
