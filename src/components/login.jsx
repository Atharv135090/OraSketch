import React, { useState } from "react";
import { Loader } from "lucide-react";
import { useForm } from "react-hook-form";
import { useNavigate } from "react-router-dom";

function Login() {
    const navigate = useNavigate()
    const {
        register,
        handleSubmit,
        formState: { errors, isSubmitting }
    } = useForm();

    const [loginError, setLoginError] = useState('');

    const handleSignUp = () => {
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
            navigate("/upload");
        }
    }

    return (
        <>
            <link rel="preconnect" href="https://fonts.googleapis.com" />
            <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
            <link
                href="https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;500;600;700;800&family=Manrope:wght@200..800&display=swap"
                rel="stylesheet"
            />

            <style>{`
                :root {
                    --gold: #e8a030;
                    --gold-dim: #c47f1a;
                    --gold-bright: #f5b848;
                    --dark: #080400;
                    --text: #f0ece4;
                    --muted: rgba(240, 236, 228, 0.45);
                    --red-bg: #1a0505;
                    --red-border: rgba(239, 68, 68, 0.5);
                    --red-text: #fca5a5;
                    --green-bg: rgba(34, 197, 94, 0.08);
                    --green-border: rgba(34, 197, 94, 0.3);
                    --green-text: #86efac;
                }

                * { box-sizing: border-box; }
                body { margin: 0; background: var(--dark); }

                .btm {
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    gap: 6px;
                    margin-top: 4px;
                }
                .btm p {
                    color: var(--muted);
                    font-size: 0.85rem;
                    font-weight: 400;
                    margin: 0;
                }
                .btm button {
                    background: none;
                    border: none;
                    color: var(--gold);
                    font-family: 'Manrope', system-ui, sans-serif;
                    font-size: 0.85rem;
                    font-weight: 700;
                    cursor: pointer;
                    padding: 0;
                    transition: color 0.3s ease, text-shadow 0.3s ease;
                    letter-spacing: 0.01em;
                }
                .btm button:hover {
                    color: var(--gold-bright);
                    text-shadow: 0 0 12px rgba(232,160,48,0.4);
                }

                .lg-page {
                    min-height: 100vh;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    padding: 24px;
                    font-family: 'Manrope', system-ui, sans-serif;
                    background-color: #030100;
                    background-image:
                        radial-gradient(circle at 20% 0%, rgba(232, 160, 48, 0.15) 0%, transparent 50%),
                        radial-gradient(circle at 80% 100%, rgba(180, 100, 10, 0.1) 0%, transparent 50%),
                        linear-gradient(rgba(232, 160, 48, 0.03) 1px, transparent 1px),
                        linear-gradient(90deg, rgba(232, 160, 48, 0.03) 1px, transparent 1px);
                    background-size: 100% 100%, 100% 100%, 40px 40px, 40px 40px;
                    background-position: 0 0, 0 0, -1px -1px, -1px -1px;
                    position: relative;
                    overflow: hidden;
                }

                .lg-glow {
                    position: absolute;
                    border-radius: 999px;
                    filter: blur(110px);
                    pointer-events: none;
                    animation: lgPulse 5s ease-in-out infinite;
                }
                .lg-glow-one {
                    width: 28rem; height: 28rem;
                    top: -8%; left: -10%;
                    background: rgba(232, 160, 48, 0.07);
                }
                .lg-glow-two {
                    width: 22rem; height: 22rem;
                    bottom: -8%; right: -8%;
                    background: rgba(180, 100, 10, 0.06);
                    animation-delay: 2s;
                }

                .lg-card {
                    position: relative;
                    z-index: 2;
                    width: 100%;
                    max-width: 440px;
                    padding: 44px 36px;
                    border-radius: 12px;
                    background: linear-gradient(160deg, rgba(18, 10, 2, 0.98) 0%, rgba(10, 6, 1, 0.96) 100%);
                    backdrop-filter: blur(20px);
                    border: 2px solid rgba(232, 160, 48, 0.7);
                    box-shadow:
                        0 12px 50px rgba(0, 0, 0, 0.8),
                        0 0 30px rgba(232, 160, 48, 0.25),
                        0 0 15px rgba(232, 160, 48, 0.15) inset;
                    animation: lgFadeUp 0.7s ease forwards;
                }

                .lg-header {
                    text-align: center;
                    margin-bottom: 44px;
                }

                .lg-eyebrow {
                    margin: 0 0 10px;
                    font-size: 0.68rem;
                    letter-spacing: 0.22em;
                    text-transform: uppercase;
                    color: var(--gold);
                    font-weight: 700;
                }

                .lg-title {
                    margin: 0 0 12px;
                    font-family: 'Outfit', 'Manrope', sans-serif;
                    font-size: 2.8rem;
                    font-weight: 800;
                    color: var(--text);
                    line-height: 1.05;
                    letter-spacing: -0.02em;
                }

                .lg-subtitle {
                    margin: 0;
                    font-size: 0.9rem;
                    font-weight: 400;
                    color: var(--muted);
                    line-height: 1.6;
                }

                .lg-form {
                    display: flex;
                    flex-direction: column;
                    gap: 20px;
                }

                .lg-field-label {
                    display: block;
                    font-size: 0.7rem;
                    font-weight: 600;
                    letter-spacing: 0.12em;
                    text-transform: uppercase;
                    color: rgba(240,236,228,0.45);
                    margin-bottom: 8px;
                    margin-left: 6px;
                }

                .lg-input {
                    width: 100%;
                    padding: 15px 22px;
                    background: rgba(255, 255, 255, 0.03);
                    border: 1px solid rgba(255, 255, 255, 0.07);
                    border-radius: 50px;
                    color: var(--text);
                    font-family: 'Manrope', system-ui, sans-serif;
                    font-size: 0.95rem;
                    font-weight: 400;
                    transition: all 0.3s ease;
                }
                .lg-input::placeholder { color: var(--muted); }
                .lg-input:focus {
                    outline: none;
                    background: rgba(232, 160, 48, 0.05);
                    border-color: rgba(232, 160, 48, 0.45);
                    box-shadow: 0 0 0 3px rgba(232,160,48,0.08), 0 0 16px rgba(232,160,48,0.12);
                }

                .lg-divider {
                    display: flex;
                    align-items: center;
                    gap: 14px;
                    margin: 4px 0;
                }
                .lg-divider-line {
                    flex: 1;
                    height: 1px;
                    background: rgba(255,255,255,0.06);
                }
                .lg-divider-text {
                    font-size: 0.7rem;
                    color: rgba(240,236,228,0.25);
                    letter-spacing: 0.1em;
                    text-transform: uppercase;
                }

                .lg-btn-submit {
                    width: 100%;
                    padding: 16px 2.2rem;
                    margin-top: 4px;
                    background: linear-gradient(135deg, var(--gold-dim), var(--gold));
                    color: #1a0a00;
                    border: none;
                    border-radius: 50px;
                    font-family: 'Manrope', system-ui, sans-serif;
                    font-size: 0.92rem;
                    font-weight: 800;
                    letter-spacing: 0.05em;
                    cursor: pointer;
                    transition: all 0.3s ease;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    gap: 10px;
                    box-shadow:
                        0 4px 20px rgba(232, 160, 48, 0.3),
                        0 1px 0 rgba(255,255,255,0.15) inset;
                }
                .lg-btn-submit:hover:not(:disabled) {
                    transform: translateY(-2px);
                    background: linear-gradient(135deg, var(--gold), var(--gold-bright));
                    box-shadow:
                        0 8px 32px rgba(232, 160, 48, 0.45),
                        0 1px 0 rgba(255,255,255,0.15) inset;
                }
                .lg-btn-submit:disabled {
                    opacity: 0.55;
                    cursor: not-allowed;
                }

                .lg-error {
                    margin-top: 6px;
                    padding: 10px 18px;
                    border-radius: 50px;
                    background: var(--red-bg);
                    border: 1px solid var(--red-border);
                    color: var(--red-text);
                    font-size: 0.78rem;
                    font-weight: 500;
                    line-height: 1.4;
                }

                .lg-status {
                    padding: 13px 18px;
                    border-radius: 50px;
                    font-size: 0.84rem;
                    font-weight: 500;
                    text-align: center;
                }
                .lg-status-error {
                    background: var(--red-bg);
                    border: 1px solid var(--red-border);
                    color: var(--red-text);
                }
                .lg-status-success {
                    background: var(--green-bg);
                    border: 1px solid var(--green-border);
                    color: var(--green-text);
                }

                .lg-icon-loading {
                    color: #1a0a00;
                    animation: lgSpin 1s linear infinite;
                }

                @keyframes lgSpin {
                    from { transform: rotate(0deg); }
                    to   { transform: rotate(360deg); }
                }
                @keyframes lgPulse {
                    0%, 100% { opacity: 0.7; transform: scale(1); }
                    50%      { opacity: 1;   transform: scale(1.06); }
                }
                @keyframes lgFadeUp {
                    from { opacity: 0; transform: translateY(20px); }
                    to   { opacity: 1; transform: translateY(0); }
                }

                @media (max-width: 600px) {
                    .lg-card { padding: 36px 24px; max-width: 100%; }
                    .lg-title { font-size: 2rem; }
                    .lg-page { padding: 16px; }
                }
            `}</style>

            <div className="lg-page">
                <div className="lg-glow lg-glow-one" />
                <div className="lg-glow lg-glow-two" />

                <div className="lg-card">
                    <div className="lg-header">
                        <p className="lg-eyebrow">Welcome Back</p>
                        <h1 className="lg-title">Log In</h1>
                        <p className="lg-subtitle">Enter your credentials to access your account</p>
                    </div>

                    <form onSubmit={handleSubmit(submitting)} className="lg-form">
                        <div>
                            <label className="lg-field-label">Email Address</label>
                            <input
                                className="lg-input"
                                placeholder="example@email.com"
                                type="email"
                                {...register('email', {
                                    required: { value: true, message: "Email is required" },
                                    pattern: { value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/, message: "Please enter a valid email" }
                                })}
                            />
                            {errors.email && <div className="lg-error">{errors.email.message}</div>}
                        </div>

                        <div>
                            <label className="lg-field-label">Password</label>
                            <input
                                className="lg-input"
                                placeholder="••••••••"
                                type="password"
                                {...register('password', {
                                    required: { value: true, message: "Password can't be empty" },
                                    minLength: { value: 6, message: "Password must be at least 6 characters" }
                                })}
                            />
                            {errors.password && <div className="lg-error">{errors.password.message}</div>}
                        </div>

                        <button type="submit" className="lg-btn-submit" disabled={isSubmitting}>
                            {isSubmitting ? <Loader size={18} className="lg-icon-loading" /> : null}
                            <span>{isSubmitting ? 'Logging in...' : 'Log In'}</span>
                        </button>

                        <div className="lg-divider">
                            <span className="lg-divider-line" />
                            <span className="lg-divider-text">or</span>
                            <span className="lg-divider-line" />
                        </div>

                        <div className="btm">
                            <p>Don't have an account?</p>
                            <button type="button" onClick={handleSignUp}>Sign Up</button>
                        </div>

                        {loginError && (
                            <div className={`lg-status ${loginError === 'Login Successful' ? 'lg-status-success' : 'lg-status-error'}`}>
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