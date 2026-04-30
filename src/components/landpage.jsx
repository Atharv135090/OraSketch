import React from "react";
import Navbar from "./navbar.jsx";
import { useNavigate } from "react-router-dom";


function LandPage() {
    const navigate = useNavigate();
const token = localStorage.getItem("access_token");
const isLoggedIn = !!token;

function handleResumeUpload(){
    if (isLoggedIn) {
    navigate("/upload");
  } else {
    navigate("/signup");
  }
}
function handleGetStarted(){
  if (isLoggedIn) {
    navigate("/upload");
  } else {
    navigate("/signup");
  }
}



  return (
    <>
      <link rel="preconnect" href="https://fonts.googleapis.com" />
      <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="true" />
      <link href='https://fonts.googleapis.com/css2?family=ABeeZee:ital@0;1&family=DM+Sans:ital,opsz,wght@0,9..40,100..1000;1,9..40,100..1000&family=Jost:ital,wght@0,100..900;1,100..900&family=Manrope:wght@200..800&family=Outfit:wght@100..900&family=Quicksand:wght@300..700&display=swap' rel="stylesheet" />

      <style>{`
      *{
      margin:0;
      padding:0;
      }
        #bg {
          background-image: url('/hero.webp');
          background-size: cover;
          background-position: center;
          background-repeat: no-repeat;
          min-height: 100vh;
          display: flex;
          flex-direction: column;
          font-family: 'Manrope', system-ui, sans-serif;
          position: relative;
        }

        #bg::before {
          content: '';
          position: absolute;
          inset: 0;
          background:
            radial-gradient(ellipse 80% 50% at 50% 0%, rgba(232,160,48,0.1) 0%, transparent 60%),
            linear-gradient(
              180deg,
              rgba(8, 4, 0, 0.32) 0%,
              rgba(8, 4, 0, 0.52) 50%,
              rgba(4, 2, 0, 0.75) 100%
            );
          z-index: 1;
        }

        #bg > * {
          position: relative;
          z-index: 2;
        }

        .content-wrapper {
          flex: 1;
          display: flex;
          flex-direction: column;
          justify-content: center;
          align-items: center;
          text-align: center;
          padding: 2rem;
          gap: 1.2rem;
        }

        .hero-text {
          font-family: 'Aeonik', 'Outfit', 'Manrope', system-ui, sans-serif;
          font-size: 3.5rem;
          font-weight: 800;
          color: #ffffff;
          margin: 0;
          line-height: 1.1;
          letter-spacing: -0.02em;
          max-width: 600px;
          opacity: 0;
          animation: fadeUp 0.75s ease 0.15s forwards;
        }

        .hero-text .accent {
          color: #e8a030;
          text-shadow:
            0 0 40px rgba(232, 160, 48, 0.4),
            0 0 80px rgba(232, 160, 48, 0.15);
        }

        .subhero-text {
          font-family: 'Manrope', system-ui, sans-serif;
          font-size: 1rem;
          font-weight: 400;
          color: rgba(255, 255, 255, 0.65);
          margin: 0;
          max-width: 450px;
          line-height: 1.6;
          letter-spacing: 0.01em;
          opacity: 0;
          animation: fadeUp 0.75s ease 0.3s forwards;
        }

        .cta-row {
          display: flex;
          gap: 1rem;
          margin-top: 1.5rem;
          flex-wrap: wrap;
          justify-content: center;
          opacity: 0;
          animation: fadeUp 0.75s ease 0.45s forwards;
        }

        .cta-primary {
          padding: 0.8rem 2.2rem;
          background: linear-gradient(135deg, #d4882e, #e8a030);
          color: #1a0a00;
          border: none;
          border-radius: 50px;
          font-family: 'Manrope', system-ui, sans-serif;
          font-size: 0.95rem;
          font-weight: 700;
          cursor: pointer;
          transition: all 0.3s ease;
          letter-spacing: 0.02em;
          box-shadow:
            0 4px 20px rgba(232, 160, 48, 0.35),
            0 1px 0 rgba(255,255,255,0.15) inset;
        }

        .cta-primary:hover {
          transform: translateY(-2px);
          box-shadow:
            0 8px 32px rgba(232, 160, 48, 0.5),
            0 1px 0 rgba(255,255,255,0.15) inset;
          background: linear-gradient(135deg, #e8a030, #f0b848);
        }

        .cta-secondary {
          padding: 0.8rem 2.2rem;
          background: rgba(255, 255, 255, 0.04);
          color: rgba(255, 255, 255, 0.8);
          border: 1px solid rgba(255, 255, 255, 0.18);
          border-radius: 50px;
          font-family: 'Manrope', system-ui, sans-serif;
          font-size: 0.95rem;
          font-weight: 500;
          cursor: pointer;
          transition: all 0.3s ease;
          letter-spacing: 0.02em;
          backdrop-filter: blur(8px);
        }

        .cta-secondary:hover {
          border-color: rgba(255, 255, 255, 0.4);
          background: rgba(255, 255, 255, 0.09);
          color: #ffffff;
          transform: translateY(-2px);
        }

        .glow-strip {
          width: 60%;
          max-width: 600px;
          height: 2px;
          margin: 0 auto;
          background: linear-gradient(90deg, transparent, #e8a030, #d4882e, #e8a030, transparent);
          border-radius: 2px;
          box-shadow: 0 0 24px rgba(232, 160, 48, 0.5), 0 0 80px rgba(232, 160, 48, 0.2);
          position: absolute;
          top: 0;
          left: 50%;
          transform: translateX(-50%);
          z-index: 3;
        }

        @keyframes fadeUp {
          from { opacity: 0; transform: translateY(16px); }
          to   { opacity: 1; transform: translateY(0); }
        }
      `}</style>

      <div id="bg">
        <div className="glow-strip"></div>
        <Navbar />
        <div className="content-wrapper">
          <h1 className="hero-text">
            Resume <span className="accent">Redactor</span>
          </h1>
          <p className="subhero-text">Censor details or Construct ATS Friendly Resumes</p>
          <div className="cta-row">
            <button onClick={handleResumeUpload} className="cta-primary">Redact My Resume</button>
            <button onClick={handleGetStarted} className="cta-secondary">Get Started →</button>
          </div>
        </div>
      </div>
    </>
  );
}

export default LandPage;