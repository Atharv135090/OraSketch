import React, { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Loader } from 'lucide-react';

function SignUp() {
    const[signupCredentialsError,setSignupCredentialsError]=useState('')
    const [imgName, setImageName] = useState('');

    const {
        register,
        handleSubmit,
        watch,
        formState: { errors, isSubmitting }
    } = useForm();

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
            console.log(
                "Data sent successfully"
            )
        }
    }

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
                href="https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;500;600;700;800&display=swap"
                rel="stylesheet"
            />

            <style>{`
                :root {
                    --pu-bg: #080808;
                    --pu-panel: rgba(10, 10, 10, 0.9);
                    --pu-accent-1: #f59e0b; /* Amber */
                    --pu-accent-2: #8b5cf6; /* Violet */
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
                    font-family: 'Aeonik', 'Outfit', sans-serif;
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
                    background: rgba(245, 158, 11, 0.1);
                }

                .pu-glow-two {
                    right: 12%;
                    bottom: 12%;
                    background: rgba(139, 92, 246, 0.1);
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
                    border: 1px solid rgba(245, 158, 11, 0.45);
                    box-shadow:
                        0 0 50px -15px rgba(245, 158, 11, 0.25),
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
                    color: var(--pu-accent-1);
                    font-weight: 700;
                }

                .pu-title {
                    margin: 0;
                    font-size: 32px;
                    line-height: 1.05;
                    color: var(--pu-text);
                    font-weight: 800;
                }

                .pu-form {
                    display: flex;
                    flex-direction: column;
                    gap: 16px;
                }

                .pu-input {
                    width: 100%;
                    padding: 14px 16px;
                    background: rgba(255, 255, 255, 0.03);
                    border: 1px solid rgba(255, 255, 255, 0.05);
                    border-radius: 12px;
                    color: var(--pu-text);
                    font-family: inherit;
                    font-size: 15px;
                    transition: all 0.3s ease;
                }

                .pu-input::placeholder {
                    color: var(--pu-muted);
                    text-transform: capitalize;
                }

                .pu-input:focus {
                    outline: none;
                    background: rgba(245, 158, 11, 0.08);
                    border-color: rgba(245, 158, 11, 0.5);
                    box-shadow: 
                        0 0 20px rgba(245, 158, 11, 0.25),
                        inset 0 0 10px rgba(245, 158, 11, 0.15);
                }

                .pu-btn {
                    width: 100%;
                    padding: 16px;
                    background: rgba(139, 92, 246, 0.08);
                    border: 1px solid rgba(139, 92, 246, 0.4);
                    border-radius: 16px;
                    color: var(--pu-accent-2);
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
                        0 0 12px rgba(139, 92, 246, 0.15),
                        inset 0 0 8px rgba(139, 92, 246, 0.1);
                }

                .pu-btn:hover {
                    background: rgba(139, 92, 246, 0.15);
                    border-color: rgba(139, 92, 246, 0.7);
                    box-shadow: 
                        0 0 25px rgba(139, 92, 246, 0.35),
                        inset 0 0 15px rgba(139, 92, 246, 0.2);
                    text-shadow: 0 0 8px rgba(139, 92, 246, 0.6);
                }

                .pu-btn-submit {
                    background: rgba(245, 158, 11, 0.08);
                    border-color: rgba(245, 158, 11, 0.4);
                    color: var(--pu-accent-1);
                    box-shadow: 
                        0 0 12px rgba(245, 158, 11, 0.15),
                        inset 0 0 8px rgba(245, 158, 11, 0.1);
                    flex-direction: row;
                    gap: 10px;
                }

                .pu-btn-submit:hover:not(:disabled) {
                    background: rgba(245, 158, 11, 0.15);
                    border-color: rgba(245, 158, 11, 0.7);
                    box-shadow: 
                        0 0 25px rgba(245, 158, 11, 0.35),
                        inset 0 0 15px rgba(245, 158, 11, 0.2);
                    text-shadow: 0 0 8px rgba(245, 158, 11, 0.6);
                }

                .pu-btn-submit:disabled {
                    opacity: 0.5;
                    cursor: not-allowed;
                }

                .pu-watermark-filename {
                    color: var(--pu-text);
                    font-size: 13px;
                    font-weight: 500;
                    letter-spacing: normal;
                    text-transform: none;
                    text-shadow: none;
                }

                .pu-message {
                    margin-top: 4px;
                    display: flex;
                    align-items: flex-start;
                    gap: 12px;
                    padding: 12px 16px;
                    border-radius: 12px;
                }

                .pu-message p {
                    margin: 0;
                    font-size: 13px;
                    line-height: 1.4;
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

                .pu-hidden-input {
                    display: none !important;
                }

                .pu-icon-loading {
                    color: var(--pu-accent-1);
                    filter: drop-shadow(0 0 15px rgba(245, 158, 11, 0.5));
                    animation: puSpin 1s linear infinite;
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
                    .pu-page { padding: 18px; }
                    .pu-card { padding: 24px; }
                    .pu-title { font-size: 26px; }
                }
            `}</style>

            <div className="pu-page">
                <div className="pu-glow pu-glow-one" />
                <div className="pu-glow pu-glow-two" />

                <div className="pu-card">
                    <div className="pu-header">
                        <p className="pu-eyebrow">Join Us</p>
                        <h1 className="pu-title">Sign Up</h1>
                    </div>

                    <form action="POST" onSubmit={handleSubmit(submitting)} className="pu-form">
                        <div>
                            <input className="pu-input" placeholder='name' type='text' {...register('name', {
                                required: { value: true, message: "This is a required field" }, minLength: { value: 3, message: "Name should be longer than 3 letters" }, maxLength: {
                                    value: 20, message: "Name cant exceed 20 characters"
                                }, pattern: { value: /^[A-Za-z]+$/, message: "No special characters allowed for username" }
                            })}></input>
                            {errors.name && (
                                <div className="pu-message pu-message-error">
                                    <p>{errors.name.message}</p>
                                </div>
                            )}
                        </div>

                        <div>
                            <input className="pu-input" placeholder='email' type='email' {...register('email', {
                                required: { value: true, message: "Email is required" }, pattern: {
                                    value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/, message: "Please enter a valid email"
                                }
                            })}></input>
                            {errors.email && (
                                <div className="pu-message pu-message-error">
                                    <p>{errors.email.message}</p>
                                </div>
                            )}
                        </div>

                        <div>
                            <input className="pu-input" placeholder='phone' type='tel' {...register('phone', {
                                required: { value: true, message: "Phone is required" }, pattern: {
                                    value: /^(\+91[-\s]?)?[6-9]\d{4}[-\s]?\d{5}$/,
                                    message: "Please enter appropriate phone number"
                                }
                            })}></input>
                            {errors.phone && (
                                <div className="pu-message pu-message-error">
                                    <p>{errors.phone.message}</p>
                                </div>
                            )}
                        </div>

                        <div>
                            <input className="pu-input" placeholder='password' type='password' {...register('password', { required: { value: true, message: "Please enter password" }, minLength: { value: 6, message: "Password must be at least 6 letters long" } ,maxLength: { value: 72, message: "Password must be 72 characters or fewer" }})}>
                            </input>
                            {errors.password && (
                                <div className="pu-message pu-message-error">
                                    <p>{errors.password.message}</p>
                                </div>
                            )}
                        </div>

                        <div>
                            <button type='button' className="pu-btn" onClick={handleClick}>
                                <span>Add profile picture</span>
                                {imgName && <span className="pu-watermark-filename">{imgName}</span>}
                            </button>

                            <input type='file' id="pfp" className="pu-hidden-input" accept='image/*' {...register('image', {
                                validate: (e) => {
                                    const file = e?.[0]
                                    const allowedTypes = ["image/jpeg",
                                        "image/png",
                                        "image/webp"]
                                    if (file) {
                                        if (file.size <= 400000 && allowedTypes.includes(file.type)) {
                                            return true;
                                        }
                                        else {
                                            return "File should be an image with size less than 400KB";
                                        }
                                    }
                                    else {
                                        return true;
                                    }
                                }
                            })}></input>
                            {errors.image && (
                                <div className="pu-message pu-message-error">
                                    <p>{errors.image.message}</p>
                                </div>
                            )}
                        </div>

                        <button type="submit" className="pu-btn pu-btn-submit" disabled={isSubmitting} >
                            {isSubmitting ? <Loader size={20} className="pu-icon-loading" /> : null}
                            <span>Create Account</span>
                        </button>
                        {signupCredentialsError && <div>{signupCredentialsError}</div>}
                    </form>
                </div>
            </div>
        </>
    )
}

export default SignUp