import { useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { UploadCloud, Loader2, AlertCircle, CheckCircle, ToggleLeft, ToggleRight } from "lucide-react";
import SignUp from "./components/signUp";
import Login from "./components/login";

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


function App() {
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
          body: formData,
        });
      } else {
        res = await fetch(`${API_BASE_URL}/parse-original`, {
          method: "POST",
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
        href="https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;500;600;700;800&display=swap"
        rel="stylesheet"
      />

      <style>{`
        :root {
          --pu-bg: #080808;
          --pu-panel: rgba(10, 10, 10, 0.9);
          --pu-cyan: #03b3c3;
          --pu-magenta: #d856bf;
          --pu-text: #e8edf2;
          --pu-muted: rgba(232, 237, 242, 0.72);
          --pu-red-bg: #1a0505;
          --pu-red-border: #ef4444;
          --pu-red-text: #fca5a5;
          --pu-green-bg: #051a0d;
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
          font-family: 'Outfit', sans-serif;
          background: var(--pu-bg);
        }

        .pu-glow {
          position: absolute;
          width: 24rem;
          height: 24rem;
          border-radius: 999px;
          filter: blur(120px);
          pointer-events: none;
          animation: puPulse 4s ease-in-out infinite;
        }

        .pu-glow-one {
          top: 12%;
          left: 12%;
          background: rgba(3, 179, 195, 0.1);
        }

        .pu-glow-two {
          right: 12%;
          bottom: 12%;
          background: rgba(216, 86, 191, 0.1);
          animation-delay: 1s;
        }

        .pu-card {
          position: relative;
          z-index: 2;
          width: 100%;
          max-width: 460px;
          padding: 32px;
          border-radius: 24px;
          background: var(--pu-panel);
          backdrop-filter: blur(18px);
          border: 1px solid rgba(3, 179, 195, 0.45);
          box-shadow:
            0 0 50px -15px rgba(3, 179, 195, 0.25),
            inset 0 0 0 1px rgba(255,255,255,0.04);
        }

        .pu-header {
          text-align: center;
          margin-bottom: 24px;
        }

        .pu-eyebrow {
          margin: 0 0 8px;
          font-size: 12px;
          letter-spacing: 0.22em;
          text-transform: uppercase;
          color: var(--pu-cyan);
          font-weight: 700;
        }

        .pu-title {
          margin: 0;
          font-size: 32px;
          line-height: 1.05;
          color: var(--pu-text);
          font-weight: 800;
        }

        .pu-subtitle {
          margin: 12px 0 0;
          color: var(--pu-muted);
          font-size: 15px;
          line-height: 1.6;
        }

        /* Improved Glowy Toggle Wrapper */
        .pu-toggle-wrapper {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 10px;
          margin-top: 18px;
          padding: 8px 16px;
          background: rgba(255, 255, 255, 0.03);
          border-radius: 12px;
          border: 1px solid rgba(255, 255, 255, 0.05);
          width: max-content;
          margin-inline: auto;
          transition: all 0.3s ease;
        }

        .pu-toggle-wrapper.active-glow {
          background: rgba(3, 179, 195, 0.08);
          border-color: rgba(3, 179, 195, 0.5);
          box-shadow: 
            0 0 20px rgba(3, 179, 195, 0.25),
            inset 0 0 10px rgba(3, 179, 195, 0.15);
        }

        .pu-toggle-label {
          color: var(--pu-muted);
          font-size: 13px;
          font-weight: 600;
          transition: all 0.3s ease;
        }

        .pu-toggle-wrapper.active-glow .pu-toggle-label {
          color: var(--pu-text);
          text-shadow: 0 0 10px rgba(3, 179, 195, 0.6);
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
          color: var(--pu-cyan);
        }

        .pu-toggle-btn.active {
          color: var(--pu-cyan);
          filter: drop-shadow(0 0 12px rgba(3, 179, 195, 0.9));
        }

        .pu-dropzone {
          position: relative;
          width: 100%;
          min-height: 230px;
          border-radius: 20px;
          overflow: hidden;
          display: flex;
          align-items: center;
          justify-content: center;
          text-align: center;
          transition: all 0.35s ease;
          padding: 24px;
        }

        .pu-dropzone-idle {
          cursor: pointer;
          border: 2px dashed var(--pu-cyan);
          background: rgba(3, 179, 195, 0.06);
          box-shadow:
            inset 0 0 18px rgba(3, 179, 195, 0.11),
            0 0 18px rgba(3, 179, 195, 0.08);
        }

        .pu-dropzone-idle:hover {
          background: rgba(3, 179, 195, 0.11);
          border-style: solid;
          box-shadow:
            inset 0 0 36px rgba(3, 179, 195, 0.18),
            0 0 30px rgba(3, 179, 195, 0.14);
        }

        .pu-dropzone-loading {
          cursor: not-allowed;
          border: 2px solid var(--pu-magenta);
          background: rgba(216, 86, 191, 0.1);
          box-shadow:
            inset 0 0 30px rgba(216, 86, 191, 0.18),
            0 0 30px rgba(216, 86, 191, 0.14);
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
          color: var(--pu-cyan);
          filter: drop-shadow(0 0 15px rgba(3, 179, 195, 0.4));
          transition: transform 0.35s ease;
        }

        .pu-dropzone-idle:hover .pu-icon-upload {
          transform: translateY(-6px) scale(1.08);
        }

        .pu-icon-loading {
          color: var(--pu-magenta);
          filter: drop-shadow(0 0 15px rgba(216, 86, 191, 0.5));
          animation: puSpin 1s linear infinite;
        }

        .pu-main-text {
          margin-top: 18px;
          color: var(--pu-text);
          font-size: 20px;
          font-weight: 600;
        }

        .pu-loading-text {
          margin-top: 20px;
          color: var(--pu-magenta);
          font-size: 12px;
          font-weight: 800;
          letter-spacing: 0.2em;
          text-transform: uppercase;
          text-shadow: 0 0 8px rgba(216, 86, 191, 0.4);
        }

        .pu-support-text {
          margin-top: 10px;
          color: rgba(3, 179, 195, 0.75);
          font-size: 12px;
          font-weight: 700;
          letter-spacing: 0.16em;
          text-transform: uppercase;
        }

        /* Improved Glowy Watermark Button */
        .pu-btn-watermark {
          width: 100%;
          margin-top: 16px;
          padding: 16px;
          background: rgba(216, 86, 191, 0.08);
          border: 1px solid rgba(216, 86, 191, 0.4);
          border-radius: 16px;
          color: var(--pu-magenta);
          font-family: inherit;
          font-size: 12px;
          font-weight: 700;
          letter-spacing: 0.1em;
          text-transform: uppercase;
          cursor: pointer;
          transition: all 0.3s ease;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 4px;
          box-shadow: 
            0 0 12px rgba(216, 86, 191, 0.15),
            inset 0 0 8px rgba(216, 86, 191, 0.1);
        }

        .pu-btn-watermark:hover {
          background: rgba(216, 86, 191, 0.15);
          border-color: rgba(216, 86, 191, 0.7);
          box-shadow: 
            0 0 25px rgba(216, 86, 191, 0.35),
            inset 0 0 15px rgba(216, 86, 191, 0.2);
          text-shadow: 0 0 8px rgba(216, 86, 191, 0.6);
        }

        .pu-watermark-filename {
          color: var(--pu-text);
          font-size: 13px;
          font-weight: 500;
          letter-spacing: normal;
          text-transform: none;
          text-shadow: none; /* Keep filename clean and readable */
        }

        .pu-message {
          margin-top: 22px;
          display: flex;
          align-items: flex-start;
          gap: 12px;
          padding: 16px;
          border-radius: 16px;
        }

        .pu-message p {
          margin: 0;
          font-size: 14px;
          line-height: 1.55;
          font-weight: 500;
        }

        .pu-message-error {
          background: var(--pu-red-bg);
          border: 1px solid var(--pu-red-border);
          box-shadow:
            inset 0 0 20px rgba(239, 68, 68, 0.18),
            0 0 20px rgba(239, 68, 68, 0.14);
          color: var(--pu-red-text);
        }

        .pu-message-success {
          background: var(--pu-green-bg);
          border: 1px solid var(--pu-green-border);
          box-shadow:
            inset 0 0 20px rgba(34, 197, 94, 0.18),
            0 0 20px rgba(34, 197, 94, 0.14);
          color: var(--pu-green-text);
        }

        .pu-message-icon {
          margin-top: 2px;
          flex-shrink: 0;
        }

        .pu-message-error .pu-message-icon {
          color: #ef4444;
          filter: drop-shadow(0 0 10px rgba(239, 68, 68, 0.5));
        }

        .pu-message-success .pu-message-icon {
          color: #22c55e;
          filter: drop-shadow(0 0 10px rgba(34, 197, 94, 0.5));
        }

        @keyframes puSpin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }

        @keyframes puPulse {
          0%, 100% { transform: scale(1); opacity: 0.7; }
          50% { transform: scale(1.08); opacity: 1; }
        }

        @media (max-width: 640px) {
          .pu-page {
            padding: 18px;
          }

          .pu-card {
            padding: 24px;
          }

          .pu-title {
            font-size: 26px;
          }

          .pu-dropzone {
            min-height: 210px;
          }

          .pu-main-text {
            font-size: 18px;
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
        <SignUp />
        <Login />
      </div>
    </>
  );
}

export default App;