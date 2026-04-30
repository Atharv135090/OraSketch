import React from "react";
import { motion } from "framer-motion";
import { useNavigate } from "react-router-dom";

function Navbar() {

  const navigate=useNavigate()
  const token=localStorage.getItem("access_token")
  const isLoggedIn = !!token;

  const handleHome=()=>{
    navigate('/')
  }
  const handleLogout=()=>{
    localStorage.removeItem("access_token");
  navigate("/");
  }

  function goResumes() {
  if (isLoggedIn) {
    navigate("/resumes");
  } else {
    navigate("/signup");
  }
}

function goUpload() {
  if (isLoggedIn) {
    navigate("/upload");
  } else {
    navigate("/signup");
  }
}

  return (
    <>
      <style>{`
        .navbar-container {
          display: flex;
          justify-content: center;
          padding: 1rem 2rem;
          position: relative;
          z-index: 100;
        }

        #pill {
          display: flex;
          align-items: center;
          justify-content: space-between;
          width: 100%;
          /* Dynamically resize based on login status */
          max-width: ${isLoggedIn ? '800px' : '550px'};
          padding: 0.6rem 1.5rem;

          /* Distinct Whitish Blur Effect */
          background: rgba(255, 255, 255, 0.12);
          backdrop-filter: blur(40px);
          -webkit-backdrop-filter: blur(40px);
          border: 1px solid rgba(255, 255, 255, 0.25);
          border-radius: 60px;
          box-shadow: 
            0 0 0 1px rgba(255, 255, 255, 0.15) inset,
            0 25px 50px -12px rgba(0, 0, 0, 0.5),
            0 0 60px rgba(255, 255, 255, 0.15);

          font-family: 'Inter', system-ui, sans-serif;
          transition: max-width 0.5s cubic-bezier(0.16, 1, 0.3, 1), border-color 0.4s ease, background 0.4s ease, box-shadow 0.4s ease;
        }

        #pill:hover {
          background: rgba(255, 255, 255, 0.18);
          border-color: rgba(255, 255, 255, 0.35);
          box-shadow: 
            0 0 0 1px rgba(255, 255, 255, 0.2) inset, 
            0 25px 50px -12px rgba(0, 0, 0, 0.6),
            0 0 80px rgba(255, 255, 255, 0.25);
        }

        /* Flex Layout Sections to space items properly */
        .nav-section {
          display: flex;
          align-items: center;
        }
        .nav-left {
          flex: 1;
          justify-content: flex-start;
        }
        .nav-center {
          flex: 2; /* Gives more room for buttons while keeping them centered */
          justify-content: center;
        }
        .nav-right {
          flex: 1;
          justify-content: flex-end;
        }

        #logo {
          display: flex;
          align-items: center;
          gap: 0.5rem;
          font-size: 0.95rem;
          font-weight: 500;
          color: #ffffff;
          letter-spacing: 0.02em;
          white-space: nowrap;
          cursor:pointer;
        }

        .glowing-r-icon {
          width: 20px;
          height: 20px;
          filter: drop-shadow(0 0 8px rgba(255, 170, 0, 0.7)) drop-shadow(0 0 16px rgba(255, 170, 0, 0.5)); 
          transition: filter 0.3s ease;
        }

        .navbar-container:hover .glowing-r-icon {
          filter: drop-shadow(0 0 12px rgba(255, 170, 0, 0.8)) drop-shadow(0 0 24px rgba(255, 170, 0, 0.6)); 
        }

        #navButtons {
          display: flex;
          list-style: none;
          gap: 0.5rem;
          color: rgba(255, 255, 255, 0.8);
          margin: 0;
          padding: 0;
          align-items: center;
          font-size: 0.85rem;
          font-weight: 500;
        }

        #navButtons li {
          padding: 0.4rem 0.8rem;
          border-radius: 30px;
          cursor: pointer;
          transition: background 0.3s ease, color 0.3s ease;
          white-space: nowrap;
          letter-spacing: 0.01em;
        }

        #navButtons li:hover {
          color: #ffffff;
          background: rgba(255, 255, 255, 0.15);
        }

        /* Logout Button - Orange Theme */
        #logout-btn {
          background: rgba(255, 170, 0, 0.85);
          border: 1px solid #ffaa00;
          color: #ffffff;
          padding: 0.4rem 1.25rem;
          border-radius: 30px;
          font-family: inherit;
          font-size: 0.85rem;
          font-weight: 600;
          cursor: pointer;
          transition: all 0.3s ease;
          box-shadow: 0 4px 12px rgba(255, 170, 0, 0.25);
        }

        #logout-btn:hover {
          background: #ffaa00;
          border-color: #ffaa00;
          box-shadow: 0 0 20px rgba(255, 170, 0, 0.6);
          color: #000000;
        }
      `}</style>

      <div className="navbar-container">
        <motion.div
          id="pill"
          initial={{ y: -20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
        >
          {/* LEFT: Logo */}
          <div className="nav-section nav-left">
            <div onClick={handleHome} id="logo">
              <svg viewBox="0 0 24 24" fill="none" stroke="#ffaa00" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="glowing-r-icon">
                <path d="M10 3v18"></path>
                <path d="M10 3h6a5 5 0 0 1 0 10H10"></path>
                <path d="M16 13l4 8"></path>
              </svg>
              Resume Parser
            </div>
          </div>

          {/* DYNAMIC: Buttons in center if logged in, right if logged out */}
          <div className={`nav-section ${isLoggedIn ? 'nav-center' : 'nav-right'}`}>
            <ul id="navButtons">
              <motion.li onClick={goUpload} whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
                Home
              </motion.li>
              <motion.li onClick={goResumes} whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
                Resumes
              </motion.li>
              <motion.li whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
                About
              </motion.li>
            </ul>
          </div>

          {/* RIGHT: Logout Button (Only when logged in) */}
          {isLoggedIn && (
            <div className="nav-section nav-right">
              <button id="logout-btn" onClick={handleLogout}>
                Logout
              </button>
            </div>
          )}
        </motion.div>
      </div>
    </>
  );
}

export default Navbar;