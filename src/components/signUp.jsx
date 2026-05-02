import React, { useState, useRef, useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { Loader } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

function SignUp() {
    const navigate = useNavigate()
    const videoSpeed = useRef(null)
    const [signupCredentialsError, setSignupCredentialsError] = useState('')
    const [imgName, setImageName] = useState('');

    const {
        register,
        handleSubmit,
        watch,
        formState: { errors, isSubmitting }
    } = useForm();

    const handleLogin = () => {
        navigate('/login')
    }

    async function submitting(e) {
        const formData = new FormData();
        formData.append('name', e.name)
        formData.append('email', e.email)
        formData.append('phone', e.phone)
        formData.append('password', e.password)

        if (e.image?.[0]) {
            formData.append('image', e.image[0])
        }

        const res = await fetch('http://localhost:8000/signup', { method: 'POST', body: formData })

        if (!res.ok) {
            let message = "Problem in Signing Up"
            try {
                const data = await res.json()
                message = JSON.stringify(data) || message
                setSignupCredentialsError(message)
            }
            catch (error) {
                console.log(error)
            }
            throw new Error(message);
        }
        else {
            const data = await res.json();
            localStorage.setItem("access_token", data.access_token);
            setSignupCredentialsError('')
            navigate("/upload");
        }
    }

    useEffect(() => {
        if (videoSpeed.current) {
            videoSpeed.current.playbackRate = 0.7
        }
    })

    async function handleClick() {
        const pfp = document.getElementById("pfp")
        pfp.click();
        const img = await watch('image')
        if (img) {
            setImageName(img.name)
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
                    --panel: rgba(14, 9, 2, 0.92);
                    --text: #f0ece4;
                    --muted: rgba(240, 236, 228, 0.45);
                    --red-bg: #1a0505;
                    --red-border: rgba(239, 68, 68, 0.5);
                    --red-text: #fca5a5;
                }

                * { box-sizing: border-box; }

                body {
                    margin: 0;
                    background: var(--dark);
                }

                .btm {
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    gap: 6px;
                    margin-top: 8px;
                }
                .btm p {
                    color: var(--muted);
                    font-size: 0.82rem;
                    font-weight: 400;
                    margin: 0;
                }
                .btm button {
                    background: none;
                    border: none;
                    color: var(--gold);
                    font-family: 'Manrope', system-ui, sans-serif;
                    font-size: 0.82rem;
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

                .su-page {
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

                /* Ambient glow orbs */
                .su-glow {
                    position: absolute;
                    border-radius: 999px;
                    filter: blur(110px);
                    pointer-events: none;
                    animation: suPulse 5s ease-in-out infinite;
                }
                .su-glow-one {
                    width: 28rem; height: 28rem;
                    top: -8%; left: -10%;
                    background: rgba(232, 160, 48, 0.07);
                }
                .su-glow-two {
                    width: 22rem; height: 22rem;
                    bottom: -8%; right: -8%;
                    background: rgba(180, 100, 10, 0.06);
                    animation-delay: 2s;
                }

                /* Card — clean border, no pseudo-element bleed */
                .su-card {
                    position: relative;
                    z-index: 2;
                    width: 100%;
                    max-width: 880px;
                    display: flex;
                    overflow: hidden;
                    border-radius: 12px;
                    background: var(--panel);
                    backdrop-filter: blur(20px);
                    border: 2px solid rgba(232, 160, 48, 0.7);
                    box-shadow:
                        0 12px 50px rgba(0, 0, 0, 0.8),
                        0 0 30px rgba(232, 160, 48, 0.25),
                        0 0 15px rgba(232, 160, 48, 0.15) inset;
                    animation: suFadeUp 0.7s ease forwards;
                }

                /* Form section */
                .su-form-section {
                    flex: 1;
                    padding: 36px 32px;
                    max-width: 440px;
                    width: 100%;
                    background: linear-gradient(160deg, rgba(18, 10, 2, 0.98) 0%, rgba(10, 6, 1, 0.96) 100%);
                    position: relative;
                }
                .su-form-section::after {
                    content: "";
                    position: absolute;
                    top: 5%;
                    right: 0;
                    width: 2px;
                    height: 90%;
                    background: linear-gradient(to bottom, transparent, rgba(232,160,48,0.7), transparent);
                }

                /* Video section */
                .su-media-section {
                    flex: 1;
                    background: #080400;
                    position: relative;
                }

                .su-header {
                    text-align: center;
                    margin-bottom: 28px;
                }

                .su-eyebrow {
                    margin: 0 0 6px;
                    font-size: 0.68rem;
                    letter-spacing: 0.22em;
                    text-transform: uppercase;
                    color: var(--gold);
                    font-weight: 700;
                }

                .su-title {
                    margin: 0;
                    font-family: 'Outfit', 'Manrope', sans-serif;
                    font-size: 2.2rem;
                    font-weight: 800;
                    color: var(--text);
                    line-height: 1.05;
                    letter-spacing: -0.02em;
                }

                .su-form {
                    display: flex;
                    flex-direction: column;
                    gap: 14px;
                }

                /* Inputs */
                .su-input {
                    width: 100%;
                    padding: 13px 18px;
                    background: rgba(255, 255, 255, 0.03);
                    border: 1px solid rgba(255, 255, 255, 0.07);
                    border-radius: 50px;
                    color: var(--text);
                    font-family: 'Manrope', system-ui, sans-serif;
                    font-size: 0.9rem;
                    font-weight: 400;
                    transition: all 0.3s ease;
                }
                .su-input::placeholder {
                    color: var(--muted);
                    text-transform: capitalize;
                }
                .su-input:focus {
                    outline: none;
                    background: rgba(232, 160, 48, 0.05);
                    border-color: rgba(232, 160, 48, 0.45);
                    box-shadow: 0 0 0 3px rgba(232,160,48,0.08), 0 0 16px rgba(232,160,48,0.12);
                }

                /* Profile picture button */
                .su-btn-pfp {
                    width: 100%;
                    padding: 13px 18px;
                    background: transparent;
                    color: rgba(255, 255, 255, 0.6);
                    border: 1px solid rgba(255, 255, 255, 0.12);
                    border-radius: 50px;
                    font-family: 'Manrope', system-ui, sans-serif;
                    font-size: 0.88rem;
                    font-weight: 500;
                    letter-spacing: 0.03em;
                    cursor: pointer;
                    transition: all 0.3s ease;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    gap: 8px;
                }
                .su-btn-pfp:hover {
                    border-color: rgba(255, 255, 255, 0.3);
                    background: rgba(255, 255, 255, 0.04);
                    color: rgba(255, 255, 255, 0.9);
                    transform: translateY(-1px);
                }
                .su-filename {
                    font-size: 0.8rem;
                    color: var(--gold);
                    font-weight: 600;
                    max-width: 180px;
                    overflow: hidden;
                    text-overflow: ellipsis;
                    white-space: nowrap;
                }

                /* Submit button */
                .su-btn-submit {
                    width: 100%;
                    padding: 14px 2.2rem;
                    margin-top: 4px;
                    background: linear-gradient(135deg, var(--gold-dim), var(--gold));
                    color: #1a0a00;
                    border: none;
                    border-radius: 50px;
                    font-family: 'Manrope', system-ui, sans-serif;
                    font-size: 0.88rem;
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
                .su-btn-submit:hover:not(:disabled) {
                    transform: translateY(-2px);
                    background: linear-gradient(135deg, var(--gold), var(--gold-bright));
                    box-shadow:
                        0 8px 32px rgba(232, 160, 48, 0.45),
                        0 1px 0 rgba(255,255,255,0.15) inset;
                }
                .su-btn-submit:disabled {
                    opacity: 0.55;
                    cursor: not-allowed;
                }

                /* Error messages */
                .su-error {
                    margin-top: 6px;
                    padding: 10px 16px;
                    border-radius: 50px;
                    background: var(--red-bg);
                    border: 1px solid var(--red-border);
                    color: var(--red-text);
                    font-size: 0.78rem;
                    font-weight: 500;
                    line-height: 1.4;
                }

                .su-credentials-error {
                    padding: 12px 16px;
                    border-radius: 50px;
                    background: var(--red-bg);
                    border: 1px solid var(--red-border);
                    color: var(--red-text);
                    font-size: 0.82rem;
                    font-weight: 500;
                    text-align: center;
                }

                .su-hidden-input { display: none !important; }

                .su-icon-loading {
                    color: #1a0a00;
                    animation: suSpin 1s linear infinite;
                }

                @keyframes suSpin {
                    from { transform: rotate(0deg); }
                    to   { transform: rotate(360deg); }
                }
                @keyframes suPulse {
                    0%, 100% { opacity: 0.7; transform: scale(1); }
                    50%      { opacity: 1;   transform: scale(1.06); }
                }
                @keyframes suFadeUp {
                    from { opacity: 0; transform: translateY(20px); }
                    to   { opacity: 1; transform: translateY(0); }
                }

                @media (max-width: 800px) {
                    .su-card { flex-direction: column; max-width: 440px; }
                    .su-media-section { display: none; }
                    .su-form-section { padding: 28px 20px; max-width: 100%; border-right: none; }
                    .su-form-section::after { display: none; }
                    .su-page { padding: 16px; }
                    .su-title { font-size: 1.8rem; }
                }
            `}</style>

            <div className="su-page">
                <div className="su-glow su-glow-one" />
                <div className="su-glow su-glow-two" />

                <div className="su-card">
                    {/* Left: Form */}
                    <div className="su-form-section">
                        <div className="su-header">
                            <p className="su-eyebrow">Join Us</p>
                            <h1 className="su-title">Sign Up</h1>
                        </div>

                        <form action="POST" onSubmit={handleSubmit(submitting)} className="su-form">
                            <div>
                                <input className="su-input" placeholder='name' type='text' {...register('name', {
                                    required: { value: true, message: "This is a required field" },
                                    minLength: { value: 3, message: "Name should be longer than 3 letters" },
                                    maxLength: { value: 20, message: "Name can't exceed 20 characters" },
                                    pattern: { value: /^[A-Za-z]+$/, message: "No special characters allowed for username" }
                                })} />
                                {errors.name && <div className="su-error">{errors.name.message}</div>}
                            </div>

                            <div>
                                <input className="su-input" placeholder='email' type='email' {...register('email', {
                                    required: { value: true, message: "Email is required" },
                                    pattern: { value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/, message: "Please enter a valid email" }
                                })} />
                                {errors.email && <div className="su-error">{errors.email.message}</div>}
                            </div>

                            <div>
                                <input className="su-input" placeholder='phone' type='tel' {...register('phone', {
                                    required: { value: true, message: "Phone is required" },
                                    pattern: { value: /^(\+91[-\s]?)?[6-9]\d{4}[-\s]?\d{5}$/, message: "Please enter appropriate phone number" }
                                })} />
                                {errors.phone && <div className="su-error">{errors.phone.message}</div>}
                            </div>

                            <div>
                                <input className="su-input" placeholder='password' type='password' {...register('password', {
                                    required: { value: true, message: "Please enter password" },
                                    minLength: { value: 6, message: "Password must be at least 6 letters long" },
                                    maxLength: { value: 72, message: "Password must be 72 characters or fewer" }
                                })} />
                                {errors.password && <div className="su-error">{errors.password.message}</div>}
                            </div>

                            <div>
                                <button type='button' className="su-btn-pfp" onClick={handleClick}>
                                    <span>Add profile picture</span>
                                    {imgName && <span className="su-filename">{imgName}</span>}
                                </button>
                                <input type='file' id="pfp" className="su-hidden-input" accept='image/*' {...register('image', {
                                    validate: (e) => {
                                        const file = e?.[0]
                                        const allowedTypes = ["image/jpeg", "image/png", "image/webp"]
                                        if (file) {
                                            if (file.size <= 400000 && allowedTypes.includes(file.type)) return true;
                                            else return "File should be an image with size less than 400KB";
                                        }
                                        else return true;
                                    }
                                })} />
                                {errors.image && <div className="su-error">{errors.image.message}</div>}
                            </div>

                            <button type="submit" className="su-btn-submit" disabled={isSubmitting}>
                                {isSubmitting ? <Loader size={18} className="su-icon-loading" /> : null}
                                <span>Create Account</span>
                            </button>

                            <div className='btm'>
                                <p>Have an Account?</p>
                                <button type="button" onClick={handleLogin}>Login</button>
                            </div>

                            {signupCredentialsError && (
                                <div className="su-credentials-error">{signupCredentialsError}</div>
                            )}
                        </form>
                    </div>

                    {/* Right: Video */}
                    <div className="su-media-section">
                        <video
                            ref={videoSpeed}
                            autoPlay
                            loop
                            muted
                            playsInline
                            style={{
                                width: '100%',
                                height: '100%',
                                objectFit: 'cover',
                                position: 'absolute',
                                top: 0,
                                left: 0
                            }}
                        >
                            <source src="/vid1.mp4" type="video/mp4" />
                        </video>
                    </div>
                </div>
            </div>
        </>
    )
}

export default SignUp