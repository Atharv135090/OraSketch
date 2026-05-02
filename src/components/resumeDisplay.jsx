import React, { useEffect, useState } from "react";

function ResumeDisplay() {
    const [resumes, setResumes] = useState([]);
    const [error, setError] = useState('');

   function handleDownload(url) {
    const a = document.createElement("a");
    a.href = url;
    document.body.appendChild(a);
    a.click();
    a.remove();
}



    useEffect(() => {
        async function loadResumes() {
            const token = localStorage.getItem("access_token");

            if (!token) {
                setError('Please Login First');
                return;
            }

            try {
                const res = await fetch('http://localhost:8000/resumes', {
                    method: "GET",
                    headers: { Authorization: `Bearer ${token}` }
                });

                if (!res.ok) throw new Error("Failed to fetch data");

                const data = await res.json();
                setResumes(data.resumes || []);
            } catch (error) {
                setError(error.message || 'Error reaching server');
            }
        }

        loadResumes();
    }, []);

    return (
        <>
            <link rel="preconnect" href="https://fonts.googleapis.com" />
            <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
            <link href="https://fonts.googleapis.com/css2?family=Manrope:wght@200..800&family=Outfit:wght@300;400;600;800&display=swap" rel="stylesheet" />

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
                    --red-border: rgba(239,68,68,0.5);
                    --red-text: #fca5a5;
                }

                body {
                    margin: 0;
                    background: var(--dark);
                }

                .rd-page {
                    min-height: 100vh;
                    padding: 0;
                    font-family: 'Manrope', system-ui, sans-serif;
                    background:
                        radial-gradient(ellipse 70% 50% at 50% 0%, rgba(232,160,48,0.07) 0%, transparent 65%),
                        linear-gradient(160deg, #0d0700 0%, #060300 60%, #000000 100%);
                    position: relative;
                    overflow: hidden;
                }

                .rd-body {
                    padding: 2rem 2rem 3rem;
                }

                .rd-glow-strip {
                    position: absolute;
                    top: 0; left: 50%;
                    transform: translateX(-50%);
                    width: 55%; max-width: 500px;
                    height: 1px;
                    background: linear-gradient(90deg, transparent, var(--gold-dim) 20%, var(--gold-bright) 50%, var(--gold-dim) 80%, transparent);
                    box-shadow: 0 0 24px rgba(232,160,48,0.4), 0 0 60px rgba(232,160,48,0.12);
                }

                .rd-glow {
                    position: absolute;
                    border-radius: 999px;
                    filter: blur(110px);
                    pointer-events: none;
                    animation: rdPulse 5s ease-in-out infinite;
                }
                .rd-glow-one {
                    width: 26rem; height: 26rem;
                    top: -10%; left: -8%;
                    background: rgba(232,160,48,0.06);
                }
                .rd-glow-two {
                    width: 20rem; height: 20rem;
                    bottom: -8%; right: -6%;
                    background: rgba(180,100,10,0.05);
                    animation-delay: 2.5s;
                }

                .rd-content {
                    position: relative;
                    z-index: 2;
                    max-width: 960px;
                    margin: 0 auto;
                }

                /* Page heading */
                .rd-heading {
                    text-align: center;
                    margin-bottom: 2.5rem;
                    animation: rdFadeUp 0.7s ease forwards;
                }
                .rd-eyebrow {
                    font-size: 0.68rem;
                    font-weight: 700;
                    letter-spacing: 0.22em;
                    text-transform: uppercase;
                    color: var(--gold);
                    margin: 0 0 6px;
                }
                .rd-title {
                    font-family: 'Aeonik', 'Outfit', 'Manrope', sans-serif;
                    font-size: 2rem;
                    font-weight: 800;
                    color: var(--text);
                    margin: 0;
                    letter-spacing: -0.02em;
                }

                /* Two-column layout */
                .separation {
                    display: grid;
                    grid-template-columns: 1fr 1fr;
                    gap: 1.5rem;
                }

                /* Each column card */
                .rd-col {
                    background: var(--panel);
                    border: 1px solid rgba(232,160,48,0.14);
                    border-radius: 4px;
                    padding: 24px;
                    position: relative;
                    backdrop-filter: blur(16px);
                    box-shadow: 0 4px 40px rgba(0,0,0,0.5), 0 0 0 1px rgba(255,255,255,0.03) inset;
                    animation: rdFadeUp 0.75s ease forwards;
                }
                .rd-col::before {
                    content: '';
                    position: absolute;
                    top: 0; left: 10%; right: 10%;
                    height: 1px;
                    background: linear-gradient(90deg, transparent, rgba(232,160,48,0.5), transparent);
                }
                .rd-col:nth-child(3) { animation-delay: 0.1s; }

                /* Column header */
                .rd-col-title {
                    font-size: 0.72rem;
                    font-weight: 700;
                    letter-spacing: 0.2em;
                    text-transform: uppercase;
                    color: var(--gold);
                    margin: 0 0 16px;
                    padding-bottom: 12px;
                    border-bottom: 1px solid rgba(232,160,48,0.1);
                }

                /* Resume links */
                .rd-item {
                    margin-bottom: 10px;
                }
                .rd-item a {
                    display: block;
                    padding: 10px 16px;
                    border: 1px solid rgba(255,255,255,0.07);
                    border-radius: 50px;
                    color: var(--muted);
                    text-decoration: none;
                    font-size: 0.82rem;
                    font-weight: 400;
                    white-space: nowrap;
                    overflow: hidden;
                    text-overflow: ellipsis;
                    transition: all 0.25s ease;
                    background: rgba(255,255,255,0.02);
                }
                .rd-item a:hover {
                    border-color: rgba(232,160,48,0.4);
                    background: rgba(232,160,48,0.05);
                    color: var(--gold-bright);
                    box-shadow: 0 0 16px rgba(232,160,48,0.1);
                    transform: translateX(3px);
                }

                /* Empty state */
                .rd-empty {
                    font-size: 0.82rem;
                    color: rgba(240,236,228,0.25);
                    font-style: italic;
                    padding: 8px 0;
                }

                /* Error */
                .rd-error {
                    margin-top: 1.5rem;
                    padding: 12px 20px;
                    border-radius: 50px;
                    background: var(--red-bg);
                    border: 1px solid var(--red-border);
                    color: var(--red-text);
                    font-size: 0.82rem;
                    font-weight: 500;
                    text-align: center;
                    animation: rdFadeUp 0.6s ease forwards;
                }

                @keyframes rdFadeUp {
                    from { opacity: 0; transform: translateY(16px); }
                    to   { opacity: 1; transform: translateY(0); }
                }
                @keyframes rdPulse {
                    0%, 100% { opacity: 0.7; transform: scale(1); }
                    50%      { opacity: 1;   transform: scale(1.06); }
                }

                /* Download button */
                .rd-download-btn {
                    display: inline-flex;
                    align-items: center;
                    gap: 6px;
                    margin-top: 8px;
                    padding: 6px 18px;
                    background: linear-gradient(135deg, var(--gold-dim), var(--gold));
                    color: #1a0a00;
                    border: none;
                    border-radius: 50px;
                    font-family: 'Manrope', system-ui, sans-serif;
                    font-size: 0.75rem;
                    font-weight: 700;
                    letter-spacing: 0.03em;
                    cursor: pointer;
                    transition: all 0.3s ease;
                    box-shadow: 0 2px 12px rgba(232,160,48,0.25);
                }
                .rd-download-btn:hover {
                    transform: translateY(-1px);
                    background: linear-gradient(135deg, var(--gold), var(--gold-bright));
                    box-shadow: 0 4px 20px rgba(232,160,48,0.4);
                }

                @media (max-width: 640px) {
                    .separation { grid-template-columns: 1fr; }
                    .rd-body { padding: 1.5rem 1rem; }
                }
            `}</style>

            <div className="rd-page">
                <div className="rd-glow-strip" />
                <div className="rd-glow rd-glow-one" />
                <div className="rd-glow rd-glow-two" />

                <div className="rd-body">
                    <div className="rd-content">
                        <div className="rd-heading">
                            <p className="rd-eyebrow">Your Documents</p>
                            <h1 className="rd-title">My Resumes</h1>

                        </div>

                        <div className="separation">
                            <div className="rd-col">
                                <p className="rd-col-title">Masked Resumes</p>
                                {resumes && resumes.length > 0
                                    ? resumes.map((e) => (
                                        <div className="rd-item" key={e.id}>
                                            <a href={e.masked_preview_url} target="_blank" rel="noreferrer">
                                                {e.masked_file_name}
                                            </a>
                                            <button className="rd-download-btn" onClick={() => handleDownload(e.masked_download_url)}>Download</button>




                                        </div>


                                    ))
                                    : <p className="rd-empty">No masked resumes yet</p>
                                }
                            </div>

                            <div className="rd-col">
                                <p className="rd-col-title">Unmasked Resumes</p>
                                {resumes && resumes.length > 0
                                    ? resumes.map((e) => (
                                        <div className="rd-item" key={e.id}>
                                            <a href={e.unmasked_preview_url} target="_blank" rel="noreferrer">
                                                {e.unmasked_file_name}
                                            </a>
                                            <button className="rd-download-btn" onClick={() => handleDownload(e.unmasked_download_url)}>Download</button>


                                        </div>
                                    ))
                                    : <p className="rd-empty">No unmasked resumes yet</p>
                                }
                            </div>
                        </div>

                        {error && <div className="rd-error">{error}</div>}
                    </div>
                </div>
            </div>
        </>
    );
}

export default ResumeDisplay;