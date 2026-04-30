import { useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { UploadCloud, Loader2, AlertCircle, CheckCircle, ToggleLeft, ToggleRight } from "lucide-react";


const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024;
const MIN_FILE_SIZE_BYTES = 1024;
const API_BASE_URL = (import.meta.env.VITE_FASTAPI_URL || "http://localhost:8000").replace(/\/$/, "");

const getDownloadFileName = (contentDisposition, originalFileName) => {
  if (!contentDisposition) {
    if (originalFileName?.toLowerCase().endsWith(".docx")) {
      return "redacted_resume.docx";
    }
    return "redacted_resume.pdf";
  }

  const utfMatch = contentDisposition.match(/filename\*=UTF-8''([^;]+)/i);
  if (utfMatch?.[1]) {
    return decodeURIComponent(utfMatch[1]);
  }

  const match = contentDisposition.match(/filename="?([^"]+)"?/i);
  if (match?.[1]) {
    return match[1];
  }

  if (originalFileName?.toLowerCase().endsWith(".docx")) {
    return "redacted_resume.docx";
  }
  return "redacted_resume.pdf";
};


function UploadPage() {
  const [reconstructPDF, setReconstructPDF] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [imageSend, setImageSend] = useState(null);
  const [defaultWatermark, setDefaultWatermark] = useState(false);
  const fileInputRef = useRef(null);

  const handleWatermark = () => {
    const fileClicker = document.getElementById("watermark-src");
    fileClicker.click();
  };

  const handleWatermarkUplod = (e) => {
    const img = e.target.files[0];
    if (!img) {
      return;
    }
    if (img.size > MAX_FILE_SIZE_BYTES) {
      setError("Please choose an image smaller than 5MB.");
      return;
    }

    if (img) {
      setError("");
      setImageSend(img);
      setDefaultWatermark(true);
    }
  };

  const handleUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > MAX_FILE_SIZE_BYTES || file.size < MIN_FILE_SIZE_BYTES) {
      setError("File should be between 1KB and 5MB.");
      return;
    }

    setError("");
    setSuccess("");

    const fileName = file.name.toLowerCase();
    const isSupported =
      fileName.endsWith(".pdf") ||
      fileName.endsWith(".docx") ||
      file.type === "application/pdf" ||
      file.type ===
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

    if (!isSupported) {
      setError("Unsupported file type. Please upload a PDF or DOCX file.");
      e.target.value = "";
      return;
    }
    
    //token for JWT
    const token=localStorage.getItem("access_token")
    if (!token) {
  setError("Please log in first.");
  return;
}

    const formData = new FormData();
    formData.append("file", file);
    if (defaultWatermark) {
      formData.append("imageSend", imageSend);
    }

    try {
      setLoading(true);

      let res;

      if (reconstructPDF) {
        res = await fetch(`${API_BASE_URL}/parse`, {
          method: "POST",
          headers:{Authorization:`Bearer ${token}`},
          body: formData,
        });
      } else {
        res = await fetch(`${API_BASE_URL}/parse-original`, {
          method: "POST",
          headers:{Authorization:`Bearer ${token}`},
          body: formData,
        });
      }

      if (!res.ok) {
        let message = "Failed to process file.";
        try {
          const errData = await res.json();
          message = errData.detail || message;
        } catch {
          // ignore parsing failure
        }
        throw new Error(message);
      }

      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const downloadFileName = getDownloadFileName(
      res.headers.get("content-disposition"),
      file.name
);


      const a = document.createElement("a");
      a.href = url;
      a.download = downloadFileName;
      document.body.appendChild(a);
      a.click();
a.remove();

setTimeout(() => {
  window.URL.revokeObjectURL(url);
}, 1000);

      setSuccess("File processed successfully.");
    } catch (err) {
      setError(err.message || "Something went wrong.");
    } finally {
      setLoading(false);
      e.target.value = "";
    }
  };

  return (
    <>
      <link rel="preconnect" href="https://fonts.googleapis.com" />
      <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
      <link
        href="https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;500;600;700;800&family=Manrope:wght@300;400;500;600;700;800&display=swap"
        rel="stylesheet"
      />

      <style>{`
        :root {
          /* Updated to your dark, warm theme */
          --pu-bg: #0a0500; /* Very dark brownish-black */
          --pu-panel: rgba(15, 8, 0, 0.85); /* Slightly lighter panel */
          --pu-primary: #ffaa00; /* The main orange glow */
          --pu-primary-dark: #cc4400; /* Darker orange for gradients/depth */
          --pu-primary-light: #ffd480; /* Lighter tint for highlights */
          
          /* Supporting colors */
          --pu-text: #ffffff;
          --pu-muted: rgba(255, 255, 255, 0.7);
          
          --pu-red-bg: #1a0a00; /* Warmer red background */
          --pu-red-border: #ff4d4d;
          --pu-red-text: #ffb3b3;
          
          --pu-green-bg: #0a1a05; /* Warmer green background */
          --pu-green-border: #22c55e;
          --pu-green-text: #86efac;
        }

        * {
          box-sizing: border-box;
        }

        body {
          margin: 0;
          background: var(--pu-bg);
        }

        .pu-page {
          min-height: 100vh;
          position: relative;
          overflow: hidden;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 24px;
          font-family: 'Manrope', system-ui, sans-serif;
          background: transparent; 
        }

        .pu-glow {
          position: absolute;
          width: 30rem;
          height: 30rem;
          border-radius: 999px;
          filter: blur(150px);
          pointer-events: none;
          animation: puPulse 6s ease-in-out infinite alternate;
        }

        .pu-glow-one {
          top: 5%;
          left: 5%;
          background: rgba(255, 170, 0, 0.08); 
        }

        .pu-glow-two {
          right: 5%;
          bottom: 5%;
          background: rgba(204, 68, 0, 0.08); 
          animation-delay: -3s;
        }

        /* Variables for the snake animation */
        @property --snake-angle {
          syntax: '<angle>';
          initial-value: 0deg;
          inherits: false;
        }

        @keyframes snake-spin {
          0% { --snake-angle: 0deg; }
          100% { --snake-angle: 360deg; }
        }

        .pu-card {
          position: relative;
          z-index: 2;
          width: 100%;
          max-width: 480px;
          padding: 40px;
          border-radius: 24px;
          background: var(--pu-panel);
          backdrop-filter: blur(24px);
          -webkit-backdrop-filter: blur(24px);
          /* Swapped static border for a transparent one so the snake shines */
          border: 1px solid transparent; 
          box-shadow:
            0 20px 60px rgba(0, 0, 0, 0.5), 
            0 0 40px -10px rgba(255, 170, 0, 0.1), 
            inset 0 1px 0 rgba(255, 255, 255, 0.05); 
        }

        /* The Moving Glowy Snake Border */
        .pu-card::before {
          content: "";
          position: absolute;
          inset: 0;
          border-radius: 24px;
          padding: 2px; /* Border thickness */
          background: conic-gradient(
            from var(--snake-angle),
            transparent 70%,
            var(--pu-primary-dark) 85%,
            var(--pu-primary) 95%,
            #ffffff 100% /* Bright white tip */
          );
          -webkit-mask: 
            linear-gradient(#fff 0 0) content-box, 
            linear-gradient(#fff 0 0);
          -webkit-mask-composite: xor;
          mask-composite: exclude;
          pointer-events: none;
          animation: snake-spin 3s linear infinite;
          /* Drops a soft glow out from the snake */
          filter: drop-shadow(0 0 8px rgba(255, 170, 0, 0.6));
        }

        .pu-header {
          text-align: center;
          margin-bottom: 32px;
        }

        .pu-eyebrow {
          margin: 0 0 12px;
          font-size: 13px;
          letter-spacing: 0.15em;
          text-transform: uppercase;
          color: var(--pu-primary);
          font-weight: 700;
          text-shadow: 0 0 10px rgba(255, 170, 0, 0.4);
        }

        .pu-title {
          margin: 0;
          font-family: 'Aeonik', 'Outfit', system-ui, sans-serif;
          font-size: 2.5rem;
          line-height: 1.1;
          color: var(--pu-text);
          font-weight: 800;
          letter-spacing: -0.02em;
        }

        .pu-subtitle {
          margin: 16px 0 0;
          color: var(--pu-muted);
          font-size: 16px;
          line-height: 1.6;
        }

        .pu-toggle-wrapper {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 12px;
          margin-top: 24px;
          padding: 10px 20px;
          background: rgba(255, 255, 255, 0.02);
          border-radius: 100px; 
          border: 1px solid rgba(255, 255, 255, 0.05);
          width: max-content;
          margin-inline: auto;
          transition: all 0.3s ease;
        }

        .pu-toggle-wrapper.active-glow {
          background: rgba(255, 170, 0, 0.05);
          border-color: rgba(255, 170, 0, 0.3);
          box-shadow: 
            0 0 20px rgba(255, 170, 0, 0.15),
            inset 0 0 10px rgba(255, 170, 0, 0.05);
        }

        .pu-toggle-label {
          color: var(--pu-muted);
          font-size: 14px;
          font-weight: 600;
          transition: all 0.3s ease;
        }

        .pu-toggle-wrapper.active-glow .pu-toggle-label {
          color: var(--pu-text);
          text-shadow: 0 0 12px rgba(255, 170, 0, 0.5);
        }

        .pu-toggle-btn {
          background: none;
          border: none;
          padding: 0;
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          color: var(--pu-muted);
          transition: all 0.3s ease;
        }

        .pu-toggle-btn:hover {
          color: var(--pu-primary-light);
        }

        .pu-toggle-btn.active {
          color: var(--pu-primary);
          filter: drop-shadow(0 0 12px rgba(255, 170, 0, 0.8));
        }

        .pu-dropzone {
          position: relative;
          width: 100%;
          min-height: 240px;
          border-radius: 20px;
          overflow: hidden;
          display: flex;
          align-items: center;
          justify-content: center;
          text-align: center;
          transition: all 0.3s ease;
          padding: 24px;
          background: rgba(255, 255, 255, 0.01);
        }

        .pu-dropzone-idle {
          cursor: pointer;
          border: 1px dashed rgba(255, 170, 0, 0.4); 
        }

        .pu-dropzone-idle:hover {
          background: rgba(255, 170, 0, 0.03);
          border-color: rgba(255, 170, 0, 0.8);
          box-shadow:
            inset 0 0 40px rgba(255, 170, 0, 0.05),
            0 0 20px rgba(255, 170, 0, 0.1);
        }

        .pu-dropzone-loading {
          cursor: not-allowed;
          border: 1px solid var(--pu-primary);
          background: rgba(255, 170, 0, 0.05);
          box-shadow:
            inset 0 0 30px rgba(255, 170, 0, 0.1),
            0 0 30px rgba(255, 170, 0, 0.1);
        }

        .pu-hidden-input {
          display: none;
        }

        .pu-state {
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
        }

        .pu-icon-upload {
          color: var(--pu-primary);
          filter: drop-shadow(0 0 15px rgba(255, 170, 0, 0.6));
          transition: transform 0.3s ease;
        }

        .pu-dropzone-idle:hover .pu-icon-upload {
          transform: translateY(-5px);
        }

        .pu-icon-loading {
          color: var(--pu-primary);
          filter: drop-shadow(0 0 15px rgba(255, 170, 0, 0.6));
          animation: puSpin 1s linear infinite;
        }

        .pu-main-text {
          margin-top: 20px;
          color: var(--pu-text);
          font-size: 20px;
          font-weight: 600;
          letter-spacing: -0.01em;
        }

        .pu-loading-text {
          margin-top: 20px;
          color: var(--pu-primary);
          font-size: 13px;
          font-weight: 700;
          letter-spacing: 0.1em;
          text-transform: uppercase;
          text-shadow: 0 0 10px rgba(255, 170, 0, 0.3);
        }

        .pu-support-text {
          margin-top: 8px;
          color: var(--pu-muted);
          font-size: 14px;
          font-weight: 500;
        }

        .pu-btn-watermark {
          width: 100%;
          margin-top: 24px;
          padding: 16px;
          background: transparent;
          border: 1px solid rgba(255, 255, 255, 0.15);
          border-radius: 100px; 
          color: var(--pu-text);
          font-family: inherit;
          font-size: 14px;
          font-weight: 600;
          cursor: pointer;
          transition: all 0.3s ease;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 6px;
        }

        .pu-btn-watermark:hover {
          background: rgba(255, 255, 255, 0.05);
          border-color: rgba(255, 255, 255, 0.3);
        }

        .pu-watermark-filename {
          color: var(--pu-primary);
          font-size: 13px;
          font-weight: 500;
        }

        .pu-message {
          margin-top: 24px;
          display: flex;
          align-items: flex-start;
          gap: 12px;
          padding: 16px;
          border-radius: 12px;
        }

        .pu-message p {
          margin: 0;
          font-size: 14px;
          line-height: 1.5;
          font-weight: 500;
        }

        .pu-message-error {
          background: rgba(239, 68, 68, 0.05);
          border: 1px solid rgba(239, 68, 68, 0.2);
          color: #ffb3b3;
        }

        .pu-message-success {
          background: rgba(34, 197, 94, 0.05);
          border: 1px solid rgba(34, 197, 94, 0.2);
          color: #86efac;
        }

        .pu-message-icon {
          margin-top: 2px;
          flex-shrink: 0;
        }

        .pu-message-error .pu-message-icon {
          color: #ef4444;
          filter: drop-shadow(0 0 8px rgba(239, 68, 68, 0.4));
        }

        .pu-message-success .pu-message-icon {
          color: #22c55e;
          filter: drop-shadow(0 0 8px rgba(34, 197, 94, 0.4));
        }

        @keyframes puSpin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }

        @keyframes puPulse {
          0% { transform: scale(1); opacity: 0.5; }
          100% { transform: scale(1.1); opacity: 0.8; }
        }

        @media (max-width: 640px) {
          .pu-page {
            padding: 16px;
          }
          .pu-card {
            padding: 24px;
          }
          .pu-title {
            font-size: 2rem;
          }
          .pu-dropzone {
            min-height: 200px;
          }
        }
      `}</style>

      <div className="pu-page">
        <div className="pu-glow pu-glow-one" />
        <div className="pu-glow pu-glow-two" />

        <motion.div
          initial={{ opacity: 0, y: 22 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: "easeOut" }}
          className="pu-card"
        >
          <div className="pu-header">
            <p className="pu-eyebrow">Resume Redaction</p>
            <h1 className="pu-title">File Upload</h1>
            <p className="pu-subtitle">
              Upload a PDF or DOCX and get a redacted file back.
            </p>

            <div className={`pu-toggle-wrapper ${reconstructPDF ? "active-glow" : ""}`}>
              <span className="pu-toggle-label">Reconstruct PDF</span>
              <button
                type="button"
                className={`pu-toggle-btn ${reconstructPDF ? "active" : ""}`}
                onClick={() => setReconstructPDF(!reconstructPDF)}
                aria-label="Toggle PDF Reconstruction"
              >
                {reconstructPDF ? <ToggleRight size={28} /> : <ToggleLeft size={28} />}
              </button>
            </div>
          </div>

          <div
            onClick={() => !loading && fileInputRef.current?.click()}
            className={`pu-dropzone ${loading ? "pu-dropzone-loading" : "pu-dropzone-idle"}`}
          >
            <input
              type="file"
              accept=".pdf,.docx"
              onChange={handleUpload}
              disabled={loading}
              ref={fileInputRef}
              className="pu-hidden-input"
            />

            <AnimatePresence mode="wait">
              {loading ? (
                <motion.div
                  key="loading"
                  initial={{ opacity: 0, scale: 0.88 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.88 }}
                  className="pu-state"
                >
                  <Loader2 size={58} className="pu-icon-loading" />
                  <p className="pu-loading-text">Processing file, please wait...</p>
                  {!defaultWatermark && <span className="pu-loading-text">Continuing with default watermark</span>}
                </motion.div>
              ) : (
                <motion.div
                  key="upload"
                  initial={{ opacity: 0, scale: 0.88 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.88 }}
                  className="pu-state"
                >
                  <UploadCloud size={64} className="pu-icon-upload" />
                  <p className="pu-main-text">Click to select file</p>
                  <p className="pu-support-text">Supports PDF and DOCX</p>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <button type="button" className="pu-btn-watermark" onClick={handleWatermark}>
            <span>Add custom watermark</span>
            {defaultWatermark && <span className="pu-watermark-filename">{imageSend.name}</span>}
          </button>

          <input
            type="file"
            onChange={handleWatermarkUplod}
            accept="image/*"
            id="watermark-src"
            className="pu-hidden-input"
          />

          <AnimatePresence mode="popLayout">
            {error && (
              <motion.div
                key="error"
                initial={{ opacity: 0, y: 14, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -14, scale: 0.96 }}
                className="pu-message pu-message-error"
              >
                <AlertCircle size={22} className="pu-message-icon" />
                <p>{error}</p>
              </motion.div>
            )}

            {success && (
              <motion.div
                key="success"
                initial={{ opacity: 0, y: 14, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -14, scale: 0.96 }}
                className="pu-message pu-message-success"
              >
                <CheckCircle size={22} className="pu-message-icon" />
                <p>{success}</p>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      </div>
      
    </>
  );
}

export default UploadPage;