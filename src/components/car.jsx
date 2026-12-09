'use client';

import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import './car.css';

// 10 Team Members directly from the 2FFrame Carousel template (C5QWBQD)
export const CAROUSEL_MEMBERS = [
  {
    id: 'marcus',
    name: 'Marcus',
    role: 'Lead Architect',
    badge: 'ARCHITECT',
    image: '/cards/marcus.jpg',
    fallback: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?q=80&w=900&auto=format&fit=crop',
    // 3D Floating Field position
    field: { x: 0, y: 20, z: 160, tiltX: 2, tiltY: -3 }
  },
  {
    id: 'vivienne',
    name: 'Vivienne',
    role: 'Brand Director',
    badge: 'DIRECTOR',
    image: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?q=80&w=900&auto=format&fit=crop',
    field: { x: 80, y: -230, z: -40, tiltX: 6, tiltY: -10 }
  },
  {
    id: 'willow',
    name: 'Willow',
    role: 'Product Manager',
    badge: 'PRODUCT',
    image: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?q=80&w=900&auto=format&fit=crop',
    field: { x: -250, y: -270, z: -100, tiltX: 10, tiltY: 14 }
  },
  {
    id: 'emma',
    name: 'Emma',
    role: 'Project Lead',
    badge: 'LEAD',
    image: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?q=80&w=900&auto=format&fit=crop',
    field: { x: -360, y: 140, z: -70, tiltX: -6, tiltY: 18 }
  },
  {
    id: 'oliver',
    name: 'Oliver',
    role: 'Backend Developer',
    badge: 'BACKEND',
    image: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?q=80&w=900&auto=format&fit=crop',
    field: { x: 340, y: -30, z: -80, tiltX: 2, tiltY: -16 }
  },
  {
    id: 'grace',
    name: 'Grace',
    role: 'Frontend Engineer',
    badge: 'FRONTEND',
    image: 'https://images.unsplash.com/photo-1531746020798-e6953c6e8e04?q=80&w=900&auto=format&fit=crop',
    field: { x: 380, y: 250, z: -140, tiltX: -8, tiltY: -18 }
  },
  {
    id: 'rose',
    name: 'Rose',
    role: 'Senior UI Designer',
    badge: 'DESIGN',
    image: 'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?q=80&w=900&auto=format&fit=crop',
    field: { x: 190, y: 280, z: -110, tiltX: -10, tiltY: -8 }
  },
  {
    id: 'kimiko',
    name: 'Kimiko',
    role: 'QA Specialist',
    badge: 'QA',
    image: 'https://images.unsplash.com/photo-1509631179647-0177331693ae?q=80&w=900&auto=format&fit=crop',
    field: { x: 390, y: -270, z: -150, tiltX: 12, tiltY: -22 }
  },
  {
    id: 'mason',
    name: 'Mason',
    role: 'Art Director',
    badge: 'CREATIVE',
    image: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?q=80&w=900&auto=format&fit=crop',
    field: { x: -140, y: 310, z: -120, tiltX: -12, tiltY: 8 }
  },
  {
    id: 'elizabeth',
    name: 'Elizabeth',
    role: 'SEO Manager',
    badge: 'MARKETING',
    image: 'https://images.unsplash.com/photo-1580489944761-15a19d654956?q=80&w=900&auto=format&fit=crop',
    field: { x: 470, y: 90, z: -180, tiltX: -4, tiltY: -25 }
  }
];

// Display modes matching the video scenes
const MODES = {
  FIELD: 'field',       // Scene 1: 3D Floating Field fly-through
  FAN_ARC: 'fan_arc',   // Scene 2: 3D Horizontal Fanned Arc Carousel
  CASCADE: 'cascade'    // Scene 3: Vertical Cascade Deck
};

const Car = ({
  members = CAROUSEL_MEMBERS,
  initialMode = MODES.FIELD,
  className = ''
}) => {
  const [mode, setMode] = useState(initialMode);
  const [theme, setTheme] = useState('light'); // 'light' or 'dark'
  const [activeIndex, setActiveIndex] = useState(0);
  const [isTourPlaying, setIsTourPlaying] = useState(false);
  const [tourProgressPct, setTourProgressPct] = useState(0);

  const containerRef = useRef(null);
  const cardRefs = useRef([]);
  const mouseRef = useRef({ x: 0, y: 0 });
  const smoothMouseRef = useRef({ x: 0, y: 0 });

  // Continuous progress for smooth interpolation
  const progressRef = useRef(0);
  const targetProgressRef = useRef(0);

  // Dragging support
  const isDraggingRef = useRef(false);
  const dragStartPosRef = useRef({ x: 0, y: 0 });
  const dragStartProgressRef = useRef(0);

  const total = members.length;

  // Toggle Theme
  const toggleTheme = () => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  };

  // Jump smoothly to a specific member
  const goToMember = useCallback((index) => {
    if (isTourPlaying) setIsTourPlaying(false);
    const N = total;
    const current = targetProgressRef.current;
    let diff = ((index - current) % N + N * 1.5) % N - N * 0.5;
    targetProgressRef.current = current + diff;
    setActiveIndex(index);
  }, [total, isTourPlaying]);

  // Tour Controller (automates walkthrough like the Envato preview video)
  useEffect(() => {
    if (!isTourPlaying) return;

    let startTime = performance.now();
    let animId;
    const tourDuration = 22000; // 22s full showcase

    const runTour = (now) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / tourDuration);
      setTourProgressPct(Math.round(progress * 100));

      // Automated Mode & Theme transitions matching video
      if (progress < 0.35) {
        // Scene 1: Floating field in light theme
        if (mode !== MODES.FIELD) setMode(MODES.FIELD);
        if (theme !== 'light') setTheme('light');
        targetProgressRef.current = progress * (total * 0.4);
      } else if (progress < 0.70) {
        // Scene 2: Fanned arc in dark theme
        if (mode !== MODES.FAN_ARC) setMode(MODES.FAN_ARC);
        if (theme !== 'dark') setTheme('dark');
        targetProgressRef.current = 3 + (progress - 0.35) * (total * 0.8);
      } else {
        // Scene 3: Vertical cascade
        if (mode !== MODES.CASCADE) setMode(MODES.CASCADE);
        targetProgressRef.current = 6 + (progress - 0.70) * (total * 0.9);
      }

      if (progress < 1) {
        animId = requestAnimationFrame(runTour);
      } else {
        setIsTourPlaying(false);
        setTourProgressPct(100);
      }
    };

    animId = requestAnimationFrame(runTour);
    return () => cancelAnimationFrame(animId);
  }, [isTourPlaying, mode, theme, total]);

  // Mouse & Touch Events
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const handleMouseMove = (e) => {
      const rect = container.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const y = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
      mouseRef.current = { x, y };

      if (isDraggingRef.current) {
        if (mode === MODES.CASCADE) {
          const deltaY = e.clientY - dragStartPosRef.current.y;
          targetProgressRef.current = dragStartProgressRef.current - deltaY * 0.005;
        } else {
          const deltaX = e.clientX - dragStartPosRef.current.x;
          targetProgressRef.current = dragStartProgressRef.current - deltaX * 0.005;
        }
      }
    };

    const handleMouseDown = (e) => {
      isDraggingRef.current = true;
      dragStartPosRef.current = { x: e.clientX, y: e.clientY };
      dragStartProgressRef.current = targetProgressRef.current;
    };

    const handleMouseUp = () => {
      if (isDraggingRef.current) {
        isDraggingRef.current = false;
        targetProgressRef.current = Math.round(targetProgressRef.current);
      }
    };

    const handleWheel = (e) => {
      e.preventDefault();
      const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      targetProgressRef.current += delta * 0.003;
      if (isTourPlaying) setIsTourPlaying(false);
    };

    const handleTouchStart = (e) => {
      if (e.touches.length > 0) {
        isDraggingRef.current = true;
        dragStartPosRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
        dragStartProgressRef.current = targetProgressRef.current;
      }
    };

    const handleTouchMove = (e) => {
      if (!isDraggingRef.current || e.touches.length === 0) return;
      if (mode === MODES.CASCADE) {
        const deltaY = e.touches[0].clientY - dragStartPosRef.current.y;
        targetProgressRef.current = dragStartProgressRef.current - deltaY * 0.007;
      } else {
        const deltaX = e.touches[0].clientX - dragStartPosRef.current.x;
        targetProgressRef.current = dragStartProgressRef.current - deltaX * 0.007;
      }
    };

    const handleTouchEnd = () => {
      isDraggingRef.current = false;
      targetProgressRef.current = Math.round(targetProgressRef.current);
    };

    container.addEventListener('mousemove', handleMouseMove);
    container.addEventListener('mousedown', handleMouseDown);
    window.addEventListener('mouseup', handleMouseUp);
    container.addEventListener('wheel', handleWheel, { passive: false });
    container.addEventListener('touchstart', handleTouchStart, { passive: true });
    container.addEventListener('touchmove', handleTouchMove, { passive: true });
    container.addEventListener('touchend', handleTouchEnd);

    return () => {
      container.removeEventListener('mousemove', handleMouseMove);
      container.removeEventListener('mousedown', handleMouseDown);
      window.removeEventListener('mouseup', handleMouseUp);
      container.removeEventListener('wheel', handleWheel);
      container.removeEventListener('touchstart', handleTouchStart);
      container.removeEventListener('touchmove', handleTouchMove);
      container.removeEventListener('touchend', handleTouchEnd);
    };
  }, [mode, isTourPlaying]);

  // Main 3D Rendering & Animation Loop
  useEffect(() => {
    let animId;
    let lastTime = performance.now();
    let elapsed = 0;

    const render = (time) => {
      animId = requestAnimationFrame(render);
      const delta = time - lastTime;
      lastTime = time;
      elapsed += delta;

      // Smooth progress spring
      const spring = isTourPlaying ? 0.15 : 0.08;
      progressRef.current += (targetProgressRef.current - progressRef.current) * spring;

      // Mouse damping
      smoothMouseRef.current.x += (mouseRef.current.x - smoothMouseRef.current.x) * 0.06;
      smoothMouseRef.current.y += (mouseRef.current.y - smoothMouseRef.current.y) * 0.06;

      const N = members.length;
      const curActive = ((Math.round(progressRef.current) % N) + N) % N;
      setActiveIndex(curActive);

      // Parallax offsets
      const mouseParallaxX = smoothMouseRef.current.x * 25;
      const mouseParallaxY = -smoothMouseRef.current.y * 20;

      // Position each card according to the selected Mode
      members.forEach((member, i) => {
        const el = cardRefs.current[i];
        if (!el) return;

        // Relative offset from continuous progress in circular range [-N/2, N/2]
        let k = ((i - progressRef.current) % N + N * 1.5) % N - N * 0.5;

        let posX = 0;
        let posY = 0;
        let posZ = 0;
        let rotX = 0;
        let rotY = 0;
        let rotZ = 0;
        let scale = 1;
        let blur = 0;
        let opacity = 1;
        let zIndex = 10;

        // ==========================================
        // MODE 1: 🪐 3D Floating Field (Scene 1)
        // ==========================================
        if (mode === MODES.FIELD) {
          const base = member.field;
          // Organic harmonic floating motion
          const waveX = Math.sin(elapsed * 0.0012 + i * 1.2) * 8;
          const waveY = Math.cos(elapsed * 0.0014 + i * 1.5) * 10;
          const waveZ = Math.sin(elapsed * 0.0009 + i * 2.1) * 15;

          // Camera focal shift: active card moves towards hero front
          const distFromActive = Math.abs(k);
          const heroPull = Math.max(0, 1 - distFromActive);

          posX = base.x + waveX + mouseParallaxX + heroPull * -base.x * 0.85;
          posY = base.y + waveY + mouseParallaxY + heroPull * -base.y * 0.85;
          posZ = base.z + waveZ + heroPull * (180 - base.z);

          rotX = base.tiltX + Math.sin(elapsed * 0.001 + i) * 2;
          rotY = base.tiltY + Math.cos(elapsed * 0.001 + i) * 2.5;
          rotZ = Math.sin(elapsed * 0.0008 + i) * 1.5;

          scale = 0.82 + (posZ + 200) / 450 * 0.38 + heroPull * 0.15;
          zIndex = Math.round(posZ + 500);

          // Realistic depth-of-field blur
          const depthBehindHero = Math.max(0, 150 - posZ);
          blur = (depthBehindHero / 350) * 4.2;
          opacity = Math.max(0.65, 1 - (depthBehindHero / 400) * 0.35);

          if (heroPull > 0.6) {
            blur = 0;
            opacity = 1;
          }
        }

        // ==========================================
        // MODE 2: 🎡 3D Fanned Arc Carousel (Scene 2)
        // ==========================================
        else if (mode === MODES.FAN_ARC) {
          const absK = Math.abs(k);
          const sign = Math.sign(k);

          // Cylindrical arc placement
          posX = k * 185 + mouseParallaxX * 0.5;
          posY = Math.sin(absK * 0.35) * 14 + mouseParallaxY * 0.5;
          posZ = 160 - absK * 95;

          rotY = -k * 22;
          rotX = mouseParallaxY * 0.2;
          rotZ = -sign * Math.sin(absK * 0.25) * 2.5;

          scale = Math.max(0.55, 1.15 - absK * 0.09);
          zIndex = Math.round(1000 - absK * 100);

          blur = Math.max(0, (absK - 0.7) * 1.5);
          opacity = Math.max(0.35, 1 - absK * 0.14);
        }

        // ==========================================
        // MODE 3: 🎞️ Vertical Cascade Reel (Scene 3)
        // ==========================================
        else if (mode === MODES.CASCADE) {
          const absK = Math.abs(k);
          const sign = Math.sign(k);

          posX = mouseParallaxX * 0.6;
          posY = k * 270 + mouseParallaxY * 0.8;
          posZ = 140 - absK * 110;

          rotX = sign * Math.min(32, absK * 18);
          rotY = mouseParallaxX * 0.3;
          rotZ = Math.sin(k * 0.5) * 1.5;

          scale = Math.max(0.55, 1.14 - absK * 0.1);
          zIndex = Math.round(1000 - absK * 100);

          blur = Math.max(0, (absK - 0.6) * 1.8);
          opacity = Math.max(0.35, 1 - absK * 0.16);
        }

        const isHero = Math.abs(k) < 0.4;

        // Apply 3D CSS transform
        el.style.transform = `translate3d(${posX.toFixed(1)}px, ${posY.toFixed(1)}px, ${posZ.toFixed(1)}px) rotateX(${rotX.toFixed(1)}deg) rotateY(${rotY.toFixed(1)}deg) rotateZ(${rotZ.toFixed(1)}deg) scale(${scale.toFixed(3)})`;
        el.style.zIndex = zIndex;
        el.style.filter = `blur(${blur.toFixed(1)}px)`;
        el.style.opacity = opacity.toFixed(2);

        if (isHero && !el.classList.contains('is-active-hero')) {
          el.classList.add('is-active-hero');
        } else if (!isHero && el.classList.contains('is-active-hero')) {
          el.classList.remove('is-active-hero');
        }
      });
    };

    animId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(animId);
  }, [mode, members, isTourPlaying]);

  return (
    <div
      ref={containerRef}
      className={`car-container theme-${theme} ${className}`}
    >
      {/* Studio Lighting Vignette */}
      <div className="car-vignette" />

      {/* Top Floating Controls */}
      <div className="car-topbar">
        {/* Mode Selector */}
        <div className="car-pill-group">
          <button
            className={`car-pill-btn ${mode === MODES.FIELD ? 'is-active' : ''}`}
            onClick={() => setMode(MODES.FIELD)}
            title="3D Floating Field fly-through (Scene 1)"
          >
            🪐 3D Field
          </button>
          <button
            className={`car-pill-btn ${mode === MODES.FAN_ARC ? 'is-active' : ''}`}
            onClick={() => setMode(MODES.FAN_ARC)}
            title="3D Fanned Arc Carousel (Scene 2)"
          >
            🎡 Fanned Arc
          </button>
          <button
            className={`car-pill-btn ${mode === MODES.CASCADE ? 'is-active' : ''}`}
            onClick={() => setMode(MODES.CASCADE)}
            title="Vertical Cascade Reel (Scene 3)"
          >
            🎞️ Vertical Reel
          </button>
        </div>

        {/* Tour / Auto-Play Button */}
        <button
          className={`car-tour-btn ${isTourPlaying ? 'is-playing' : ''}`}
          onClick={() => setIsTourPlaying(!isTourPlaying)}
          title="Play automated video walkthrough"
        >
          {isTourPlaying ? (
            <>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                <rect x="6" y="4" width="4" height="16" rx="1" />
                <rect x="14" y="4" width="4" height="16" rx="1" />
              </svg>
              <span>Playing Tour ({tourProgressPct}%)</span>
              <span className="car-pulse-dot" />
            </>
          ) : (
            <>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                <polygon points="5 3 19 12 5 21 5 3" />
              </svg>
              <span>▶ Auto Tour</span>
            </>
          )}
        </button>

        {/* Theme Toggle */}
        <button
          className="car-theme-toggle"
          onClick={toggleTheme}
          title={`Switch to ${theme === 'light' ? 'Dark' : 'Light'} theme`}
          aria-label="Toggle theme"
        >
          {theme === 'light' ? (
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
            </svg>
          ) : (
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="5" />
              <line x1="12" y1="1" x2="12" y2="3" />
              <line x1="12" y1="21" x2="12" y2="23" />
              <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" />
              <line x1="18.36" y1="18.36" x2="19.78" y2="19.78" />
              <line x1="1" y1="12" x2="3" y2="12" />
              <line x1="21" y1="12" x2="23" y2="12" />
              <line x1="4.22" y1="19.78" x2="5.64" y2="18.36" />
              <line x1="18.36" y1="5.64" x2="19.78" y2="4.22" />
            </svg>
          )}
        </button>
      </div>

      {/* 3D Stage holding all profile cards */}
      <div className="car-stage">
        {members.map((member, i) => (
          <div
            key={member.id || i}
            ref={(node) => {
              cardRefs.current[i] = node;
            }}
            className="car-card"
            onClick={() => goToMember(i)}
          >
            {/* Portrait Image */}
            <img
              src={member.image}
              alt={member.name}
              className="car-card-img"
              loading="eager"
              onError={(e) => {
                if (member.fallback && e.currentTarget.src !== member.fallback) {
                  e.currentTarget.src = member.fallback;
                }
              }}
            />

            {/* Role Badge */}
            {member.badge && (
              <span className="car-card-badge">{member.badge}</span>
            )}

            {/* Typography Overlay */}
            <div className="car-card-overlay">
              <h3 className="car-card-name">{member.name}</h3>
              <p className="car-card-role">{member.role}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Bottom Floating Navigation HUD */}
      <div className="car-hud">
        <button
          className="car-hud-btn"
          onClick={() => goToMember((activeIndex - 1 + total) % total)}
          title="Previous member"
          aria-label="Previous member"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="15 18 9 12 15 6" />
          </svg>
        </button>

        <div className="car-hud-info">
          <span className="car-hud-title">{members[activeIndex]?.name}</span>
          <span className="car-hud-subtitle">{members[activeIndex]?.role}</span>
        </div>

        <div className="car-hud-dots">
          {members.map((member, i) => (
            <div
              key={member.id || i}
              className={`car-hud-dot ${i === activeIndex ? 'is-active' : ''}`}
              onClick={() => goToMember(i)}
              title={`${member.name} — ${member.role}`}
            />
          ))}
        </div>

        <button
          className="car-hud-btn"
          onClick={() => goToMember((activeIndex + 1) % total)}
          title="Next member"
          aria-label="Next member"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="9 18 15 12 9 6" />
          </svg>
        </button>
      </div>

      {/* Tour Progress Line */}
      {isTourPlaying && (
        <div className="car-tour-progress">
          <div
            className="car-tour-progress-bar"
            style={{ width: `${tourProgressPct}%` }}
          />
        </div>
      )}
    </div>
  );
};

export default Car;
export { Car, Car as EnvatoCarousel };
