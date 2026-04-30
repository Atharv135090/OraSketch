import React, { useState } from "react";
import { Loader } from "lucide-react";
import { useForm } from "react-hook-form";
import { useNavigate } from "react-router-dom";

function Login() {
    const navigate=useNavigate()
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting }
  } = useForm();

  const [loginError, setLoginError] = useState('');

  const handleSignIn=()=>{
    navigate('/signup')
  }

  async function submitting(e) {
    const formData = new FormData();
    formData.append('email', e.email);
    formData.append('password', e.password);

    const res = await fetch("http://localhost:8000/login", { method: "POST", body: formData });
    
    if (!res.ok) {
      let message = 'Couldnt parse error';
      setLoginError('Login Failed');
      try {
        const data = await res.json();
        message = JSON.stringify(data) || message;
      } catch (error) {
        console.log(error);
      }
      throw new Error(message);
    } else {
      const data = await res.json();
      localStorage.setItem("access_token", data.access_token);
      setLoginError('Login Successful');
      navigate("/upload")
    }
  }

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
          /* Deepened the background for more contrast */
          --pu-bg: #050200; 
          --pu-panel: rgba(15, 8, 0, 0.65);
          --pu-primary: #ffaa00;
          --pu-primary-dark: #cc4400;
          --pu-primary-glow: rgba(255, 170, 0, 0.4);
          --pu-text: #ffffff;
          --pu-muted: rgba(255, 255, 255, 0.6);
          --pu-red-bg: rgba(239, 68, 68, 0.08);
          --pu-red-border: rgba(239, 68, 68, 0.3);
          --pu-red-text: #ffb3b3;
          --pu-green-bg: rgba(34, 197, 94, 0.08);
          --pu-green-border: rgba(34, 197, 94, 0.3);
          --pu-green-text: #86efac;
        }

        * {
          box-sizing: border-box;
          margin:0;
          padding:0;
        }

        .btm {
            display: flex;
            align-items: center;
            justify-content: center;
            gap: 6px;
            margin-top: 16px;
        }
        .btm p {
            color: var(--pu-muted);
            font-size: 0.82rem;
            font-weight: 400;
            margin: 0;
        }
        .btm button {
            background: none;
            border: none;
            color: var(--pu-primary);
            font-family: 'Manrope', system-ui, sans-serif;
            font-size: 0.82rem;
            font-weight: 700;
            cursor: pointer;
            padding: 0;
            transition: color 0.3s ease, text-shadow 0.3s ease;
            letter-spacing: 0.01em;
        }
        .btm button:hover {
            color: #ffcc66;
            text-shadow: 0 0 12px rgba(255,170,0,0.4);
        }

        .login-page {
          min-height: 100vh;
          display: flex;
          align-items: center;
          justify-content: center;
          background: radial-gradient(circle at center, #140800 0%, var(--pu-bg) 100%);
          font-family: 'Manrope', system-ui, sans-serif;
          position: relative;
          overflow: hidden;
          padding: 24px;
        }

        /* Upgraded Ambient Background Glows - Now they drift slowly */
        .login-glow {
          position: absolute;
          width: 35rem;
          height: 35rem;
          border-radius: 50%;
          filter: blur(120px);
          pointer-events: none;
          opacity: 0.5;
        }

        .login-glow-one {
          top: -10%;
          left: -5%;
          background: rgba(255, 170, 0, 0.12); 
          animation: driftOne 15s ease-in-out infinite alternate;
        }

        .login-glow-two {
          bottom: -10%;
          right: -5%;
          background: rgba(204, 68, 0, 0.12); 
          animation: driftTwo 18s ease-in-out infinite alternate;
        }

        @keyframes driftOne {
          0% { transform: translate(0, 0) scale(1); }
          100% { transform: translate(50px, 50px) scale(1.1); }
        }

        @keyframes driftTwo {
          0% { transform: translate(0, 0) scale(1); }
          100% { transform: translate(-50px, -50px) scale(1.15); }
        }

        /* Snake Border Animation Setup */
        @property --snake-angle {
          syntax: '<angle>';
          initial-value: 0deg;
          inherits: false;
        }

        @keyframes snake-spin {
          0% { --snake-angle: 0deg; }
          100% { --snake-angle: 360deg; }
        }

        .login-card {
          position: relative;
          z-index: 2;
          width: 100%;
          max-width: 440px;
          padding: 48px 40px;
          border-radius: 28px;
          background: var(--pu-panel);
          /* Added saturation for richer glass effect */
          backdrop-filter: blur(30px) saturate(150%);
          -webkit-backdrop-filter: blur(30px) saturate(150%);
          border: 1px solid transparent; 
          box-shadow:
            0 30px 60px rgba(0, 0, 0, 0.6), 
            0 0 40px -10px rgba(255, 170, 0, 0.15), 
            inset 0 1px 0 rgba(255, 255, 255, 0.08),
            inset 0 -1px 0 rgba(255, 255, 255, 0.02); /* Soft inner rim light */
        }

        /* The Moving Glowy Snake Border */
        .login-card::before {
          content: "";
          position: absolute;
          inset: 0;
          border-radius: 28px;
          padding: 2px;
          background: conic-gradient(
            from var(--snake-angle),
            transparent 65%,
            rgba(204, 68, 0, 0.8) 80%,
            var(--pu-primary) 95%,
            #ffffff 100%
          );
          -webkit-mask: 
            linear-gradient(#fff 0 0) content-box, 
            linear-gradient(#fff 0 0);
          -webkit-mask-composite: xor;
          mask-composite: exclude;
          pointer-events: none;
          animation: snake-spin 3.5s linear infinite;
          filter: drop-shadow(0 0 10px rgba(255, 170, 0, 0.7));
        }

        .login-title {
          margin: 0 0 32px 0;
          font-family: 'Aeonik', 'Outfit', system-ui, sans-serif;
          font-size: 2.4rem;
          line-height: 1.1;
          font-weight: 800;
          letter-spacing: -0.02em;
          text-align: center;
          /* Creative Text Gradient */
          background: linear-gradient(135deg, #ffffff 30%, #ffaa00 100%);
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
          filter: drop-shadow(0 4px 12px rgba(255, 170, 0, 0.15));
        }

        .form-group {
          margin-bottom: 24px;
          display: flex;
          flex-direction: column;
          gap: 10px;
        }

        .form-label {
          color: var(--pu-muted);
          font-size: 13px;
          font-weight: 700;
          letter-spacing: 0.05em;
          text-transform: uppercase;
          margin-left: 4px;
          transition: color 0.3s ease;
        }

        /* Form Input Enhancements */
        .form-input {
          width: 100%;
          padding: 16px 20px;
          background: rgba(0, 0, 0, 0.3);
          border: 1px solid rgba(255, 255, 255, 0.06);
          border-bottom: 2px solid rgba(255, 255, 255, 0.1);
          border-radius: 14px;
          color: var(--pu-text);
          font-family: inherit;
          font-size: 15px;
          outline: none;
          transition: all 0.4s cubic-bezier(0.16, 1, 0.3, 1);
          box-shadow: inset 0 2px 4px rgba(0,0,0,0.2);
        }

        .form-input::placeholder {
          color: rgba(255, 255, 255, 0.15);
        }

        /* Tactile Focus State */
        .form-input:focus {
          border-color: rgba(255, 170, 0, 0.5);
          border-bottom-color: var(--pu-primary);
          background: rgba(255, 170, 0, 0.03);
          transform: translateY(-2px);
          box-shadow: 
            0 10px 20px -10px rgba(255, 170, 0, 0.2), 
            inset 0 0 0 1px rgba(255, 170, 0, 0.1);
        }

        .form-group:focus-within .form-label {
          color: var(--pu-primary);
        }

        .form-error {
          color: var(--pu-red-text);
          font-size: 13px;
          font-weight: 500;
          margin-top: 4px;
          margin-left: 4px;
        }

        /* Button Enhancements with Light Sweep */
        .submit-btn {
          position: relative;
          overflow: hidden;
          width: 100%;
          margin-top: 16px;
          padding: 16px;
          background: linear-gradient(135deg, var(--pu-primary-dark), var(--pu-primary));
          color: #1a0a00;
          border: none;
          border-radius: 14px;
          font-family: inherit;
          font-weight: 800;
          font-size: 16px;
          letter-spacing: 0.02em;
          cursor: pointer;
          transition: all 0.4s cubic-bezier(0.16, 1, 0.3, 1);
          display: flex;
          justify-content: center;
          align-items: center;
          gap: 10px;
          box-shadow: 0 8px 25px rgba(204, 68, 0, 0.4);
        }

        /* The sweeping shine effect */
        .submit-btn::before {
          content: '';
          position: absolute;
          top: 0;
          left: -100%;
          width: 50%;
          height: 100%;
          background: linear-gradient(90deg, transparent, rgba(255,255,255,0.4), transparent);
          transform: skewX(-20deg);
          transition: all 0.6s ease;
        }

        .submit-btn:hover:not(:disabled) {
          transform: translateY(-3px);
          box-shadow: 0 15px 35px rgba(255, 170, 0, 0.5);
          background: linear-gradient(135deg, var(--pu-primary), #ffcc66);
        }

        .submit-btn:hover:not(:disabled)::before {
          left: 150%;
        }

        .submit-btn:disabled {
          opacity: 0.6;
          cursor: not-allowed;
          background: rgba(255, 255, 255, 0.08);
          color: var(--pu-muted);
          box-shadow: none;
        }

        .icon-spin {
          animation: spin 1s linear infinite;
        }

        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }

        .status-message {
          margin-top: 24px;
          padding: 14px;
          border-radius: 10px;
          font-size: 14px;
          font-weight: 600;
          text-align: center;
          animation: slideUp 0.3s ease-out forwards;
        }

        @keyframes slideUp {
          from { opacity: 0; transform: translateY(10px); }
          to { opacity: 1; transform: translateY(0); }
        }

        .status-error {
          background: var(--pu-red-bg);
          border: 1px solid var(--pu-red-border);
          color: var(--pu-red-text);
          box-shadow: 0 4px 15px rgba(239, 68, 68, 0.1);
        }

        .status-success {
          background: var(--pu-green-bg);
          border: 1px solid var(--pu-green-border);
          color: var(--pu-green-text);
          box-shadow: 0 4px 15px rgba(34, 197, 94, 0.1);
        }
      `}</style>

      <div className="login-page">
        <div className="login-glow login-glow-one" />
        <div className="login-glow login-glow-two" />

        <div className="login-card">
          <h1 className="login-title">Welcome Back</h1>
          
          <form action="POST" onSubmit={handleSubmit(submitting)}>
            
            <div className="form-group">
              <label className="form-label">Email</label>
              <input 
                className="form-input"
                placeholder="example@something.com" 
                type="email" 
                {...register('email', { required: { value: true, message: "Email is required" } })} 
              />
              {errors.email && <span className="form-error">{errors.email.message}</span>}
            </div>

            <div className="form-group">
              <label className="form-label">Password</label>
              <input 
                className="form-input"
                placeholder="••••••••" 
                type="password" 
                {...register('password', { required: { value: true, message: "Password field can't be empty" } })} 
              />
              {errors.password && <span className="form-error">{errors.password.message}</span>}
            </div>

            <button className="submit-btn" type="submit" disabled={isSubmitting}>
              {isSubmitting ? (
                <>
                  <Loader className="icon-spin" size={20} />
                  Logging in...
                </>
              ) : (
                "Log in"
              )}
            </button>

            <div className="btm">
                <p>Don't have an Account?</p>
                <button type="button" onClick={handleSignIn}>Create One</button>
            </div>

            {loginError && (
              <div className={`status-message ${loginError === 'Login Successful' ? 'status-success' : 'status-error'}`}>
                {loginError}
              </div>
            )}
            
          </form>
        </div>
      </div>
    </>
  );
}

export default Login;