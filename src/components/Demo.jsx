import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  Mic,
  MicOff,
  Image as ImageIcon,
  Check,
  Trash2,
  ExternalLink,
  Sparkles,
  AlertCircle,
} from 'lucide-react';
import {
  startLiveStreaming,
  stopLiveStreaming,
} from '../services/deepgramService';
import { filterNoiseAndExtractKeywords } from '../services/noiseFilterEngine';
import { fetchImagesWithGemini } from '../services/geminiImageService';
import './Demo.css';

export default function Demo() {
  const [isLive, setIsLive] = useState(false);
  const [liveTranscript, setLiveTranscript] = useState('');
  const [activeKeyword, setActiveKeyword] = useState('solar system');
  const [images, setImages] = useState([]);
  const [selectedImage, setSelectedImage] = useState(null);
  const [isUpdatingImages, setIsUpdatingImages] = useState(false);
  const [audioLevel, setAudioLevel] = useState(0);
  const [micError, setMicError] = useState('');

  // Stable references to prevent callback recreation in lifecycle
  const lastProcessedKeyword = useRef('');
  const debounceTimer = useRef(null);

  // Dynamic image fetcher
  const triggerDynamicSearch = useCallback(async (keyword) => {
    if (!keyword) return;
    const clean = keyword.trim().toLowerCase();
    if (clean === lastProcessedKeyword.current) return;

    lastProcessedKeyword.current = clean;
    setActiveKeyword(clean);
    setIsUpdatingImages(true);

    try {
      const results = await fetchImagesWithGemini(clean);
      if (results && results.length > 0) {
        setImages(results);
      }
    } catch (err) {
      console.warn('Dynamic image search error:', err);
    } finally {
      setIsUpdatingImages(false);
    }
  }, []);

  // Stable ref for triggerDynamicSearch
  const triggerDynamicSearchRef = useRef(triggerDynamicSearch);
  triggerDynamicSearchRef.current = triggerDynamicSearch;

  // Handle incoming live speech words in real time
  const handleLiveTranscript = useCallback(({ text }) => {
    if (!text) return;
    setLiveTranscript(text);

    // Run noise filter engine on the live incoming words
    const analysis = filterNoiseAndExtractKeywords(text);
    const detectedTopic = analysis.primaryKeyword || analysis.cleanedText;

    if (
      detectedTopic &&
      detectedTopic.trim().toLowerCase() !== lastProcessedKeyword.current
    ) {
      if (debounceTimer.current) clearTimeout(debounceTimer.current);
      debounceTimer.current = setTimeout(() => {
        triggerDynamicSearchRef.current(detectedTopic);
      }, 200);
    }
  }, []);

  const handleLiveTranscriptRef = useRef(handleLiveTranscript);
  handleLiveTranscriptRef.current = handleLiveTranscript;

  // Toggle listening on direct user click
  const toggleListening = async () => {
    setMicError('');

    if (isLive) {
      stopLiveStreaming();
      setIsLive(false);
      setAudioLevel(0);
    } else {
      try {
        await startLiveStreaming({
          onTranscript: (data) => handleLiveTranscriptRef.current(data),
          onAudioLevel: (lvl) => setAudioLevel(lvl),
          onError: (err) => {
            console.warn('Microphone error:', err);
            setMicError(err.message || 'Microphone error');
            setIsLive(false);
          },
        });
        setIsLive(true);
      } catch (err) {
        console.warn('Failed to start microphone:', err);
        setMicError(
          'Microphone permission was denied. Please allow microphone access in your browser address bar.'
        );
        setIsLive(false);
      }
    }
  };

  // Run ONCE on mount: load default "solar system" images
  useEffect(() => {
    triggerDynamicSearch('solar system');

    return () => {
      stopLiveStreaming();
      if (debounceTimer.current) clearTimeout(debounceTimer.current);
    };
  }, [triggerDynamicSearch]);

  // Click on any of the top 3 results -> displays on the white page
  const handleSelectImage = (img) => {
    setSelectedImage(img);
  };

  return (
    <div className="minimal-container">
      {/* Top Minimal Bar */}
      <header className="minimal-header">
        <div className="minimal-brand">
          <div className="brand-dot" />
          <span className="brand-name">OraSketch</span>
          <span className="brand-subname">Voice Canvas demo</span>
        </div>

        <div className="minimal-header-actions">
          <Link to="/orasketch" className="demo-back-link">
            Dashboard
          </Link>
          <button
            type="button"
            className={`live-status-pill ${isLive ? 'active' : ''}`}
            onClick={toggleListening}
          >
            <span className="live-indicator-dot" />
            {isLive ? 'Listening Live' : 'Click to Listen'}
          </button>
        </div>
      </header>

      {/* Main Row: Mic & Live Stream (Left) + White Page (Right) */}
      <main className="minimal-stage">
        {/* Left Side: Minimal Mic & Dynamic Live Transcription */}
        <section className="left-stream-panel">
          <div className="mic-interactive-area">
            <button
              type="button"
              className={`minimal-mic-btn ${isLive ? 'listening' : ''}`}
              onClick={toggleListening}
              title={isLive ? 'Click to Pause Listening' : 'Click to Activate Microphone'}
              id="live-mic-button"
              style={{
                boxShadow: isLive
                  ? `0 0 ${Math.min(45, 18 + audioLevel * 0.4)}px rgba(6, 182, 212, 0.5)`
                  : 'none',
              }}
            >
              {isLive ? <Mic size={32} /> : <MicOff size={32} />}
            </button>

            <div className="mic-caption-group">
              <span className="mic-state-title">
                {isLive ? 'Listening... Speak naturally' : 'Click mic to speak'}
              </span>
              <span className="mic-state-hint">
                Say words like <em>"sun"</em>, <em>"solar system"</em>, <em>"book"</em> to dynamically update results
              </span>
            </div>
          </div>

          {micError && (
            <div style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              color: '#fb7185',
              fontSize: '0.8rem',
              background: 'rgba(244,63,94,0.1)',
              padding: '0.5rem 0.85rem',
              borderRadius: '8px',
              border: '1px solid rgba(244,63,94,0.2)'
            }}>
              <AlertCircle size={15} />
              <span>{micError}</span>
            </div>
          )}

          {/* Live Words Stream Display */}
          <div className="live-words-box">
            <div className="words-label">
              <span>LIVE SPEECH STREAM</span>
              {activeKeyword && (
                <span className="active-keyword-badge">
                  <Sparkles size={11} /> {activeKeyword}
                </span>
              )}
            </div>
            <p className="words-content">
              {liveTranscript ? (
                <>
                  <span className="words-streamed">"{liveTranscript}"</span>
                  <span className="words-cursor" />
                </>
              ) : (
                <span className="words-empty">
                  {isLive
                    ? 'Listening... say any keyword to see images change below.'
                    : 'Click the microphone above to start live transcription.'}
                </span>
              )}
            </p>
          </div>

          {/* Minimal Quick Chips for instant testing */}
          <div className="minimal-chips">
            <span className="chips-title">Quick Topics:</span>
            {['sun', 'solar system', 'book', 'galaxy', 'earth', 'ocean', 'mars'].map((kw) => (
              <button
                key={kw}
                type="button"
                className={`minimal-chip ${activeKeyword.toLowerCase() === kw.toLowerCase() ? 'selected' : ''}`}
                onClick={() => {
                  setLiveTranscript(`Show me ${kw}`);
                  triggerDynamicSearch(kw);
                }}
              >
                {kw}
              </button>
            ))}
          </div>
        </section>

        {/* Right Side: The White Page Canvas */}
        <section className="right-canvas-panel">
          <div className="white-canvas" id="white-canvas-page">
            <div className="white-canvas-bar">
              <span className="bar-title">CANVAS &bull; WHITE PAGE</span>
              {selectedImage && (
                <div className="bar-actions">
                  <a
                    href={selectedImage.sourceUrl || selectedImage.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="action-icon-btn"
                    title="Open Full Image"
                  >
                    <ExternalLink size={13} />
                  </a>
                  <button
                    type="button"
                    className="action-icon-btn"
                    onClick={() => setSelectedImage(null)}
                    title="Clear White Page"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              )}
            </div>

            <div className="white-canvas-body">
              {selectedImage ? (
                <div className="canvas-content-active">
                  <img
                    src={selectedImage.url}
                    alt={selectedImage.title}
                    className="canvas-image"
                  />
                  <div className="canvas-caption">
                    <span className="caption-title">{selectedImage.title}</span>
                    <span className="caption-source">{selectedImage.source}</span>
                  </div>
                </div>
              ) : (
                <div className="canvas-content-empty">
                  <div className="empty-icon-ring">
                    <ImageIcon size={26} color="#94a3b8" />
                  </div>
                  <p className="empty-title">White Page</p>
                  <p className="empty-subtext">
                    Click any result below to display it here
                  </p>
                </div>
              )}
            </div>
          </div>
        </section>
      </main>

      {/* Bottom Section: Top 3 Results (Updates Dynamically Below) */}
      <section className="minimal-results-section">
        <div className="results-top-bar">
          <div className="results-title-line">
            <span className="results-heading">Top 3 Results</span>
            <span className="results-topic-pill">
              {isUpdatingImages ? 'Updating...' : `"${activeKeyword}"`}
            </span>
          </div>
          <span className="results-action-hint">
            Click any image to show on the white page
          </span>
        </div>

        {/* 3 Result Cards */}
        <div className={`results-three-grid ${isUpdatingImages ? 'updating' : ''}`}>
          {images.slice(0, 3).map((item, index) => {
            const isSelected = selectedImage?.url === item.url;
            return (
              <div
                key={item.id || `${item.url}-${index}`}
                className={`result-item-card ${isSelected ? 'active-on-canvas' : ''}`}
                onClick={() => handleSelectImage(item)}
              >
                <div className="card-thumb-wrap">
                  <img
                    src={item.url}
                    alt={item.title}
                    className="card-thumb-img"
                    loading="lazy"
                  />
                  {isSelected && (
                    <span className="card-on-page-pill">
                      <Check size={11} /> On Page
                    </span>
                  )}
                  <span className="card-number-tag">#{index + 1}</span>
                </div>

                <div className="card-info-wrap">
                  <h4 className="card-heading">{item.title}</h4>
                  <span className="card-src">{item.source}</span>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
