import React from "react";

export const VISUAL_CATALOG = [
  {
    id: "brain",
    title: "Human Brain – Major Lobes",
    category: "Neuroscience",
    tags: ["Anatomy", "3D Labeled", "Biology"],
    description: "Major cortical lobes with primary cognitive and sensory functions.",
  },
  {
    id: "cell",
    title: "Eukaryotic Cell – Structure",
    category: "Cell Biology",
    tags: ["Organelles", "Labeled", "Functions"],
    description: "Complete eukaryotic cell diagram with labeled organelles and roles.",
  },
  {
    id: "neuron",
    title: "Neuron – Structure",
    category: "Neuroscience",
    tags: ["Synapse", "2D Diagram", "Biology"],
    description: "Motor neuron anatomy showing dendrites, soma, myelin sheath, and axon.",
  },
  {
    id: "dna",
    title: "DNA Double Helix",
    category: "Genetics",
    tags: ["Molecular", "Base Pairs", "3D"],
    description: "Antiparallel sugar-phosphate backbone with complementary base pairing.",
  },
];

export function BrainOverlayDiagram({ compact = false }) {
  return (
    <div
      style={{
        position: "relative",
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        userSelect: "none",
      }}
    >
      {/* Title Pill */}
      <div
        style={{
          background: "linear-gradient(90deg, rgba(124,58,237,0.85), rgba(59,130,246,0.75))",
          border: "1px solid rgba(255,255,255,0.22)",
          borderRadius: "999px",
          padding: compact ? "4px 12px" : "6px 18px",
          fontSize: compact ? "11px" : "13px",
          fontWeight: 600,
          color: "#fff",
          marginBottom: compact ? "6px" : "10px",
          boxShadow: "0 4px 16px rgba(124,58,237,0.4)",
        }}
      >
        Human Brain – Major Lobes
      </div>

      <div style={{ position: "relative", width: compact ? "220px" : "340px", height: compact ? "150px" : "220px" }}>
        {/* Brain SVG */}
        <svg viewBox="0 0 320 220" style={{ width: "100%", height: "100%", filter: "drop-shadow(0 12px 24px rgba(0,0,0,0.55))" }}>
          <defs>
            <linearGradient id="frontalGrad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#A855F7" />
              <stop offset="100%" stopColor="#7C3AED" />
            </linearGradient>
            <linearGradient id="parietalGrad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#38BDF8" />
              <stop offset="100%" stopColor="#2563EB" />
            </linearGradient>
            <linearGradient id="temporalGrad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#F472B6" />
              <stop offset="100%" stopColor="#DB2777" />
            </linearGradient>
            <linearGradient id="occipitalGrad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FBBF24" />
              <stop offset="100%" stopColor="#D97706" />
            </linearGradient>
          </defs>

          {/* Brainstem / Cerebellum */}
          <path d="M185,152 C205,152 225,162 222,182 C218,198 195,196 182,188 L175,208 L158,208 L162,170 Z" fill="#9333EA" opacity="0.85" />

          {/* Frontal Lobe */}
          <path d="M78,125 C65,95 82,48 132,42 C152,40 165,44 172,56 L160,115 C135,118 105,126 78,125 Z" fill="url(#frontalGrad)" stroke="#E9D5FF" strokeWidth="1.5" />
          {/* Parietal Lobe */}
          <path d="M172,56 C205,45 245,62 252,98 L215,120 L160,115 Z" fill="url(#parietalGrad)" stroke="#BAE6FD" strokeWidth="1.5" />
          {/* Temporal Lobe */}
          <path d="M98,126 C130,116 175,112 208,125 C212,145 190,162 150,162 C115,162 92,145 98,126 Z" fill="url(#temporalGrad)" stroke="#FBCFE8" strokeWidth="1.5" />
          {/* Occipital Lobe */}
          <path d="M252,98 C264,118 256,152 226,158 C210,160 205,142 208,125 Z" fill="url(#occipitalGrad)" stroke="#FDE68A" strokeWidth="1.5" />

          {/* Sulci / folds */}
          <path d="M96,85 Q115,75 130,90 M115,62 Q138,58 148,74 M185,68 Q208,65 220,82 M122,140 Q152,135 178,144" fill="none" stroke="rgba(255,255,255,0.35)" strokeWidth="2" strokeLinecap="round" />

          {/* Leader lines */}
          <line x1="105" y1="68" x2="52" y2="48" stroke="#C084FC" strokeWidth="1.5" />
          <circle cx="105" cy="68" r="3" fill="#fff" />

          <line x1="215" y1="72" x2="268" y2="48" stroke="#60A5FA" strokeWidth="1.5" />
          <circle cx="215" cy="72" r="3" fill="#fff" />

          <line x1="145" y1="148" x2="92" y2="175" stroke="#F472B6" strokeWidth="1.5" />
          <circle cx="145" cy="148" r="3" fill="#fff" />

          <line x1="242" y1="136" x2="275" y2="165" stroke="#FBBF24" strokeWidth="1.5" />
          <circle cx="242" cy="136" r="3" fill="#fff" />
        </svg>

        {/* Floating Callout Cards */}
        {!compact && (
          <>
            <div style={{
              position: "absolute", top: "-6px", left: "-46px", width: "136px",
              background: "rgba(15, 20, 42, 0.88)", backdropFilter: "blur(8px)",
              border: "1px solid rgba(192, 132, 252, 0.55)", borderRadius: "10px", padding: "7px 9px",
            }}>
              <div style={{ fontSize: "11px", fontWeight: 700, color: "#E9D5FF" }}>Frontal Lobe</div>
              <div style={{ fontSize: "9.5px", color: "#CBD5E1", lineHeight: 1.3, marginTop: "2px" }}>Decision making, planning & movement</div>
            </div>

            <div style={{
              position: "absolute", top: "-6px", right: "-46px", width: "136px",
              background: "rgba(15, 20, 42, 0.88)", backdropFilter: "blur(8px)",
              border: "1px solid rgba(96, 165, 250, 0.55)", borderRadius: "10px", padding: "7px 9px",
            }}>
              <div style={{ fontSize: "11px", fontWeight: 700, color: "#BAE6FD" }}>Parietal Lobe</div>
              <div style={{ fontSize: "9.5px", color: "#CBD5E1", lineHeight: 1.3, marginTop: "2px" }}>Sensory input (touch, temperature, pain)</div>
            </div>

            <div style={{
              position: "absolute", bottom: "-10px", left: "-32px", width: "132px",
              background: "rgba(15, 20, 42, 0.88)", backdropFilter: "blur(8px)",
              border: "1px solid rgba(244, 114, 182, 0.55)", borderRadius: "10px", padding: "7px 9px",
            }}>
              <div style={{ fontSize: "11px", fontWeight: 700, color: "#FBCFE8" }}>Temporal Lobe</div>
              <div style={{ fontSize: "9.5px", color: "#CBD5E1", lineHeight: 1.3, marginTop: "2px" }}>Memory, hearing & language</div>
            </div>

            <div style={{
              position: "absolute", bottom: "-10px", right: "-42px", width: "130px",
              background: "rgba(15, 20, 42, 0.88)", backdropFilter: "blur(8px)",
              border: "1px solid rgba(251, 191, 36, 0.55)", borderRadius: "10px", padding: "7px 9px",
            }}>
              <div style={{ fontSize: "11px", fontWeight: 700, color: "#FDE68A" }}>Occipital Lobe</div>
              <div style={{ fontSize: "9.5px", color: "#CBD5E1", lineHeight: 1.3, marginTop: "2px" }}>Visual processing (vision)</div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export function EukaryoticCellDiagram() {
  return (
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "12px", background: "#F8FAFC", borderRadius: "12px", color: "#0F172A" }}>
      <div style={{ fontSize: "18px", fontWeight: 700, borderBottom: "2px solid #7C3AED", paddingBottom: "4px", marginBottom: "10px", color: "#1E1B4B" }}>
        Eukaryotic Cell – Structure
      </div>
      <div style={{ position: "relative", width: "100%", maxWidth: "560px", height: "270px", display: "flex", alignItems: "center", justifyContent: "center" }}>
        <svg viewBox="0 0 420 240" style={{ width: "300px", height: "210px" }}>
          <ellipse cx="210" cy="125" rx="145" ry="92" fill="#DDD6FE" stroke="#7C3AED" strokeWidth="4" />
          <ellipse cx="210" cy="120" rx="135" ry="82" fill="#EDE9FE" />
          {/* Nucleus */}
          <circle cx="220" cy="105" r="36" fill="#A855F7" stroke="#6B21A8" strokeWidth="2.5" />
          <circle cx="226" cy="100" r="12" fill="#581C87" />
          {/* ER */}
          <path d="M165,92 Q145,105 162,122 Q142,135 165,148" fill="none" stroke="#3B82F6" strokeWidth="7" strokeLinecap="round" />
          {/* Golgi */}
          <path d="M268,95 Q288,108 268,125 Q290,138 266,152" fill="none" stroke="#F59E0B" strokeWidth="6" strokeLinecap="round" />
          {/* Mitochondria */}
          <ellipse cx="145" cy="162" rx="22" ry="11" fill="#F97316" stroke="#C2410C" strokeWidth="2" transform="rotate(-20 145 162)" />
          <ellipse cx="255" cy="172" rx="20" ry="10" fill="#F97316" stroke="#C2410C" strokeWidth="2" transform="rotate(15 255 172)" />
          {/* Lysosome */}
          <circle cx="295" cy="155" r="10" fill="#06B6D4" stroke="#0E7490" strokeWidth="2" />
        </svg>

        {/* Labels */}
        <div style={{ position: "absolute", top: "4px", left: "50%", transform: "translateX(-50%)", background: "#FFE4E6", border: "1px solid #FB7185", borderRadius: "8px", padding: "5px 10px", fontSize: "10.5px" }}>
          <strong>Nucleus</strong> · Controls cell &amp; stores DNA
        </div>
        <div style={{ position: "absolute", top: "46px", left: "6px", background: "#EDE9FE", border: "1px solid #A78BFA", borderRadius: "8px", padding: "5px 9px", fontSize: "10px", maxWidth: "135px" }}>
          <strong>Endoplasmic Reticulum</strong><br />Protein &amp; lipid synthesis
        </div>
        <div style={{ position: "absolute", bottom: "56px", left: "8px", background: "#DCFCE7", border: "1px solid #4ADE80", borderRadius: "8px", padding: "5px 9px", fontSize: "10px", maxWidth: "130px" }}>
          <strong>Mitochondria</strong><br />Produces ATP energy
        </div>
        <div style={{ position: "absolute", bottom: "6px", left: "26px", background: "#F3E8FF", border: "1px solid #C084FC", borderRadius: "8px", padding: "5px 9px", fontSize: "10px" }}>
          <strong>Cell Membrane</strong> · Selectively permeable
        </div>
        <div style={{ position: "absolute", top: "48px", right: "8px", background: "#FEF3C7", border: "1px solid #FBBF24", borderRadius: "8px", padding: "5px 9px", fontSize: "10px", maxWidth: "135px" }}>
          <strong>Golgi Apparatus</strong><br />Packages &amp; transports proteins
        </div>
        <div style={{ position: "absolute", bottom: "54px", right: "8px", background: "#E0F2FE", border: "1px solid #38BDF8", borderRadius: "8px", padding: "5px 9px", fontSize: "10px", maxWidth: "130px" }}>
          <strong>Lysosome</strong><br />Digestive enzymes
        </div>
        <div style={{ position: "absolute", bottom: "6px", right: "26px", background: "#CCFBF1", border: "1px solid #2DD4BF", borderRadius: "8px", padding: "5px 9px", fontSize: "10px" }}>
          <strong>Cytoplasm</strong> · Site of cell reactions
        </div>
      </div>
    </div>
  );
}

export function NeuronDiagram() {
  return (
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "12px", background: "#FFFFFF", borderRadius: "12px", color: "#0F172A" }}>
      <div style={{ fontSize: "16px", fontWeight: 700, borderBottom: "2px solid #7C3AED", paddingBottom: "3px", marginBottom: "8px", color: "#1E1B4B" }}>
        Neuron – Structure
      </div>
      <svg viewBox="0 0 460 150" style={{ width: "100%", maxWidth: "460px", height: "135px" }}>
        {/* Dendrites */}
        <path d="M95,75 L60,45 M95,75 L52,75 M95,75 L62,105 M60,45 L45,35 M60,45 L50,55" stroke="#7C3AED" strokeWidth="2.5" strokeLinecap="round" />
        {/* Soma */}
        <circle cx="108" cy="75" r="22" fill="#C084FC" stroke="#6B21A8" strokeWidth="2.5" />
        <circle cx="108" cy="75" r="8" fill="#581C87" />
        {/* Axon */}
        <line x1="130" y1="75" x2="345" y2="75" stroke="#475569" strokeWidth="4" />
        {/* Myelin Sheath */}
        <rect x="148" y="66" width="38" height="18" rx="8" fill="#FACC15" stroke="#CA8A04" strokeWidth="2" />
        <rect x="196" y="66" width="38" height="18" rx="8" fill="#FACC15" stroke="#CA8A04" strokeWidth="2" />
        <rect x="244" y="66" width="38" height="18" rx="8" fill="#FACC15" stroke="#CA8A04" strokeWidth="2" />
        <rect x="292" y="66" width="38" height="18" rx="8" fill="#FACC15" stroke="#CA8A04" strokeWidth="2" />
        {/* Axon Terminals */}
        <path d="M345,75 L385,50 M345,75 L392,75 M345,75 L385,102" stroke="#7C3AED" strokeWidth="2.5" strokeLinecap="round" />
        <text x="30" y="25" fontSize="10" fontWeight="700" fill="#1E293B">Dendrites</text>
        <text x="82" y="122" fontSize="10" fontWeight="700" fill="#1E293B">Cell Body (Soma)</text>
        <text x="200" y="48" fontSize="10" fontWeight="700" fill="#1E293B">Myelin Sheath</text>
        <text x="215" y="112" fontSize="10" fontWeight="700" fill="#1E293B">Axon</text>
        <text x="355" y="125" fontSize="10" fontWeight="700" fill="#1E293B">Axon Terminals</text>
      </svg>
    </div>
  );
}
