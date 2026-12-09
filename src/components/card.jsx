'use client';

import React, { useEffect, useRef, useState, useMemo, useCallback } from 'react';
import { Camera, Transform, Vec3 } from 'ogl';
import './card.css';

// Exactly 6 curated team members matching the reference aesthetic
const TEAM_6_CARDS = [
  {
    id: 'marcus',
    name: 'Marcus',
    role: 'Lead Architect',
    image: '/cards/marcus.jpg',
    fallbackImage: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?q=80&w=1024&auto=format&fit=crop',
    badge: 'Lead',
    random: [0.95, 0.45, 0.22, 0.78]
  },
  {
    id: 'emma',
    name: 'Emma',
    role: 'Product Designer',
    image: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?q=80&w=1024&auto=format&fit=crop',
    badge: 'Design',
    random: [0.65, 0.82, 0.41, 0.19]
  },
  {
    id: 'oliver',
    name: 'Oliver',
    role: 'Frontend Engineer',
    image: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?q=80&w=1024&auto=format&fit=crop',
    badge: 'Frontend',
    random: [0.55, 0.31, 0.77, 0.62]
  },
  {
    id: 'elena',
    name: 'Elena',
    role: 'Brand Strategist',
    image: 'https://images.unsplash.com/photo-1531746020798-e6953c6e8e04?q=80&w=1024&auto=format&fit=crop',
    badge: 'Brand',
    random: [0.72, 0.58, 0.89, 0.34]
  },
  {
    id: 'sophia',
    name: 'Sophia',
    role: 'Art Director',
    image: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?q=80&w=1024&auto=format&fit=crop',
    badge: 'Creative',
    random: [0.68, 0.25, 0.63, 0.84]
  },
  {
    id: 'lucas',
    name: 'Lucas',
    role: 'Creative Technologist',
    image: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?q=80&w=1024&auto=format&fit=crop',
    badge: 'Tech',
    random: [0.52, 0.67, 0.35, 0.21]
  }
];

// Smooth cubic easing for auto-animation
const easeInOutCubic = (t) => {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
};

const CardParticles = ({
  cards = TEAM_6_CARDS,
  particleSpread = 10,
  speed = 0.1,
  particleBaseSize = 105,
  sizeRandomness = 0.4,
  cameraDistance = 20,
  moveParticlesOnHover = true,
  particleHoverFactor = 1.0,
  disableRotation = false,
  onCardClick,
  className = ''
}) => {
  const containerRef = useRef(null);
  const cardRefs = useRef([]);
  const mouseRef = useRef({ x: 0, y: 0 });
  const smoothMouseRef = useRef({ x: 0, y: 0 });
  const [hoveredCardId, setHoveredCardId] = useState(null);

  // Exact 6 cards
  const items = useMemo(() => {
    const list = cards && cards.length > 0 ? cards : TEAM_6_CARDS;
    return list.slice(0, 6);
  }, [cards]);

  const totalCards = items.length;

  // Continuous Progress state
  const progressRef = useRef(0);
  const targetProgressRef = useRef(0);
  const [activeCardIndex, setActiveCardIndex] = useState(0);

  // Reveal Animation state
  const [isRevealing, setIsRevealing] = useState(false);
  const [revealProgressPct, setRevealProgressPct] = useState(0);
  const revealTimerRef = useRef(null);
  const isRevealingRef = useRef(false);

  // Smooth jump to any specific card
  const goToCard = useCallback((targetIndex) => {
    // If reveal is playing, stop it so user has manual control
    if (isRevealingRef.current) {
      isRevealingRef.current = false;
      setIsRevealing(false);
      if (revealTimerRef.current) cancelAnimationFrame(revealTimerRef.current);
    }

    const N = totalCards;
    if (N === 0) return;
    const current = targetProgressRef.current;
    let diff = ((targetIndex - current) % N + N * 1.5) % N - N * 0.5;
    targetProgressRef.current = current + diff;
  }, [totalCards]);

  // Start / Toggle Reveal Sequence
  const toggleReveal = useCallback(() => {
    if (isRevealingRef.current) {
      // Pause
      isRevealingRef.current = false;
      setIsRevealing(false);
      if (revealTimerRef.current) cancelAnimationFrame(revealTimerRef.current);
      return;
    }

    // Start Reveal
    isRevealingRef.current = true;
    setIsRevealing(true);

    const N = totalCards;
    const currentInt = Math.round(targetProgressRef.current);
    targetProgressRef.current = currentInt;
    progressRef.current = currentInt;

    const baseProgress = currentInt;
    const stepDurationMs = 3000; // 3.0s per member
    const transitionPortion = 1200; // 1.2s smooth swing, 1.8s hold
    const totalDurationMs = stepDurationMs * N;
    let startTime = performance.now();

    const playReveal = (now) => {
      if (!isRevealingRef.current) return;

      const elapsed = now - startTime;
      const progressNormalized = Math.min(1, elapsed / totalDurationMs);
      setRevealProgressPct(Math.round(progressNormalized * 100));

      if (progressNormalized >= 1) {
        // Finished all 6 cards! Land cleanly on start
        targetProgressRef.current = baseProgress + N;
        isRevealingRef.current = false;
        setIsRevealing(false);
        setRevealProgressPct(100);
        return;
      }

      // Calculate which step we are on (0 to N-1)
      const currentStep = Math.floor(elapsed / stepDurationMs);
      const stepElapsed = elapsed - currentStep * stepDurationMs;

      let stepTransition = 0;
      if (stepElapsed < transitionPortion) {
        // Easing transition into card
        stepTransition = easeInOutCubic(stepElapsed / transitionPortion);
      } else {
        // Holding card in hero focus
        stepTransition = 1.0;
      }

      targetProgressRef.current = baseProgress + currentStep + stepTransition;
      revealTimerRef.current = requestAnimationFrame(playReveal);
    };

    revealTimerRef.current = requestAnimationFrame(playReveal);
  }, [totalCards]);

  // Cleanup reveal animation on unmount
  useEffect(() => {
    return () => {
      if (revealTimerRef.current) cancelAnimationFrame(revealTimerRef.current);
    };
  }, []);

  // Main 3D Animation and WebGL / OGL loop
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    // Initialize OGL Camera & Group Transform
    const camera = new Camera(null, { fov: 15 });
    camera.position.set(0, 0, cameraDistance);
    const group = new Transform();

    const handleResize = () => {
      const width = container.clientWidth || 800;
      const height = container.clientHeight || 600;
      camera.perspective({
        fov: 15,
        aspect: width / height,
        near: 0.1,
        far: 100
      });
      camera.updateMatrixWorld();
    };

    window.addEventListener('resize', handleResize);
    handleResize();

    // Mouse movement for subtle parallax
    const handleMouseMove = (e) => {
      const rect = container.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const y = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
      mouseRef.current = { x, y };
    };

    const handleMouseLeave = () => {
      mouseRef.current = { x: 0, y: 0 };
    };

    if (moveParticlesOnHover) {
      container.addEventListener('mousemove', handleMouseMove);
      container.addEventListener('mouseleave', handleMouseLeave);
    }

    let animationFrameId;
    let lastTime = performance.now();
    let elapsed = 0;
    let lastActiveIdx = -1;

    const animate = (currentTime) => {
      animationFrameId = requestAnimationFrame(animate);

      const delta = currentTime - lastTime;
      lastTime = currentTime;
      elapsed += delta * speed;

      const t = elapsed * 0.001;
      const width = container.clientWidth || 800;
      const height = container.clientHeight || 600;

      // Spring interpolation for smooth progress movement
      const progressSpring = isRevealingRef.current ? 0.2 : 0.085;
      progressRef.current += (targetProgressRef.current - progressRef.current) * progressSpring;

      const N = items.length;
      const activeIdx = ((Math.round(progressRef.current) % N) + N) % N;
      if (activeIdx !== lastActiveIdx) {
        lastActiveIdx = activeIdx;
        setActiveCardIndex(activeIdx);
      }

      // Parallax mouse damping
      if (moveParticlesOnHover) {
        smoothMouseRef.current.x += (mouseRef.current.x - smoothMouseRef.current.x) * 0.06;
        smoothMouseRef.current.y += (mouseRef.current.y - smoothMouseRef.current.y) * 0.06;
        group.position.x = -smoothMouseRef.current.x * particleHoverFactor;
        group.position.y = -smoothMouseRef.current.y * particleHoverFactor;
      } else {
        group.position.x = 0;
        group.position.y = 0;
      }

      // Gentle ambient 3D scene sway
      if (!disableRotation) {
        group.rotation.x = Math.sin(elapsed * 0.0002) * 0.05;
        group.rotation.y = Math.cos(elapsed * 0.0005) * 0.08;
        group.rotation.z += 0.0015 * speed;
      }
      group.updateMatrix();

      // Transform ALL 6 CARDS simultaneously along a continuous 3D loop
      items.forEach((card, index) => {
        const el = cardRefs.current[index];
        if (!el) return;

        // Relative continuous circular distance d in [-3, 3]
        let d = ((index - progressRef.current) % 6 + 9) % 6 - 3;

        let posX = 0;
        let posY = 0;
        let posZ = 0;
        let pitchX = 0;
        let rollZ = 0;
        let scaleBonus = 0;

        // --- Analytical Coordinated 3D Path ---
        if (d >= 0 && d <= 1) {
          // BOTTOM SWING: Card ascending into Hero front
          const p = d; // 1 -> 0 as card enters
          const s = Math.sin(p * Math.PI * 0.5);
          posY = -0.15 - 3.4 * s;
          posZ = 2.4 - 3.2 * s;
          posX = 1.35 * s;
          pitchX = 26 * Math.sin(p * Math.PI);
          rollZ = -3.5 * Math.sin(p * Math.PI);
          scaleBonus = (1 - p) * 0.32;
        } else if (d < 0 && d >= -1) {
          // TOP SWING: Card ascending out to top as next card enters
          const p = -d; // 0 -> 1 as card leaves
          const s = Math.sin(p * Math.PI * 0.5);
          posY = -0.15 + 3.4 * s;
          posZ = 2.4 - 3.2 * s;
          posX = -1.35 * s;
          pitchX = -26 * Math.sin(p * Math.PI);
          rollZ = 3.5 * Math.sin(p * Math.PI);
          scaleBonus = (1 - p) * 0.32;
        } else if (d > 1 && d <= 3) {
          // RIGHT/REAR ORBIT: Card gliding smoothly across right background
          const s = (d - 1) / 2; // 0 -> 1 as d goes 1 -> 3
          posX = 1.35 * Math.cos(s * Math.PI) + 3.2 * Math.sin(s * Math.PI);
          posY = -3.55 + 5.2 * Math.sin(s * Math.PI * 0.5);
          posZ = -0.8 - 2.4 * Math.sin(s * Math.PI);
          pitchX = 8 * Math.cos(s * Math.PI);
        } else {
          // LEFT/REAR ORBIT: Card gliding smoothly across left background
          const s = (-d - 1) / 2; // 0 -> 1 as d goes -1 -> -3
          posX = -(1.35 * Math.cos(s * Math.PI) + 3.2 * Math.sin(s * Math.PI));
          posY = 3.25 - 4.8 * Math.sin(s * Math.PI * 0.5);
          posZ = -0.8 - 2.4 * Math.sin(s * Math.PI);
          pitchX = -8 * Math.cos(s * Math.PI);
        }

        // Add Organic Harmonic Flutter
        const rx = card.random[0];
        const ry = card.random[1];
        const rz = card.random[2];
        const rw = card.random[3];

        const mixX = 0.1 + 1.4 * rx;
        const mixY = 0.1 + 1.4 * rw;
        const mixZ = 0.1 + 1.4 * ry;

        const waveX = Math.sin(t * rz + 6.28 * rw) * mixX * 0.18;
        const waveY = Math.sin(t * ry + 6.28 * rx) * mixY * 0.18;
        const waveZ = Math.sin(t * rw + 6.28 * ry) * mixZ * 0.22;

        // Dampen wave slightly at hero focus for crisp typography
        const heroDamp = Math.max(0.35, Math.min(1.0, Math.abs(d) * 1.2));
        posX += waveX * heroDamp;
        posY += waveY * heroDamp;
        posZ += waveZ * heroDamp;

        // Apply group modelMatrix
        const mPos = new Vec3(posX, posY, posZ).applyMatrix4(group.matrix);

        // View Matrix
        const mvPos = mPos.clone().applyMatrix4(camera.viewMatrix);

        // Perspective Distance and Scale
        const distToCam = mvPos.len();
        const sizeRand = sizeRandomness === 0 ? 1 : 1.0 + sizeRandomness * (rx - 0.5);
        let cardScale = Math.max(0.38, Math.min(1.68, (particleBaseSize * 0.2 * sizeRand) / distToCam));
        cardScale += scaleBonus;

        // Projection Matrix
        const proj = mvPos.clone().applyMatrix4(camera.projectionMatrix);

        const screenX = (proj.x * 0.5 + 0.5) * width;
        const screenY = (-proj.y * 0.5 + 0.5) * height;

        // Depth calculations for layering and depth of field
        const depth = -mvPos.z;
        let zIndex = Math.round((50 - depth) * 100);
        if (Math.abs(d) < 0.6) {
          zIndex += 8000;
        }

        // Depth of field: Background cards get soft blur, hero is razor sharp
        const depthDiff = depth - 19;
        const baseBlur = depthDiff > 1.0 ? Math.min(4.2, depthDiff * 0.65) : 0;
        const heroClean = Math.max(0, 1 - Math.abs(d) * 1.4);
        const finalBlur = baseBlur * (1 - heroClean);

        const baseOpacity = depthDiff > 2.2 ? Math.max(0.72, 1 - depthDiff * 0.08) : 1;
        const finalOpacity = Math.min(1, baseOpacity + heroClean * 0.28);

        // Float tilt
        const floatTilt = Math.sin(t * rz + rx * 3.14) * 2.0;
        const totalTilt = floatTilt * (1 - heroClean) + rollZ;

        const isHovered = hoveredCardId === card.id;
        const isCurrentHero = Math.abs(d) < 0.35;

        const renderScale = isHovered ? cardScale * 1.08 : cardScale;
        const renderBlur = isHovered ? 0 : finalBlur;
        const renderOpacity = isHovered ? 1 : finalOpacity;
        const renderZIndex = isHovered ? 999999 : zIndex;

        // Apply 3D matrix transform
        el.style.transform = `translate3d(${screenX}px, ${screenY}px, 0) translate(-50%, -50%) scale(${renderScale}) rotateX(${pitchX.toFixed(2)}deg) rotateZ(${totalTilt.toFixed(2)}deg)`;
        el.style.zIndex = renderZIndex;
        el.style.filter = `blur(${renderBlur.toFixed(2)}px)`;
        el.style.opacity = renderOpacity.toFixed(2);

        if (isCurrentHero && !el.classList.contains('is-hero')) {
          el.classList.add('is-hero');
        } else if (!isCurrentHero && el.classList.contains('is-hero')) {
          el.classList.remove('is-hero');
        }
      });
    };

    animationFrameId = requestAnimationFrame(animate);

    return () => {
      window.removeEventListener('resize', handleResize);
      if (moveParticlesOnHover) {
        container.removeEventListener('mousemove', handleMouseMove);
        container.removeEventListener('mouseleave', handleMouseLeave);
      }
      cancelAnimationFrame(animationFrameId);
    };
  }, [
    items,
    particleSpread,
    speed,
    particleBaseSize,
    sizeRandomness,
    cameraDistance,
    moveParticlesOnHover,
    particleHoverFactor,
    disableRotation,
    hoveredCardId
  ]);

  return (
    <div
      ref={containerRef}
      className={`card-particles-wrapper ${className}`}
      style={{ position: 'relative', width: '100%', height: '100%', minHeight: '600px' }}
    >
      {/* Studio Lighting Vignette */}
      <div className="card-particles-vignette" />

      {/* Top Floating Bar with Reveal Button */}
      <div className="card-particles-topbar">
        <button
          className={`card-reveal-btn ${isRevealing ? 'is-active' : ''}`}
          onClick={toggleReveal}
          title={isRevealing ? 'Pause Reveal' : 'Play full Reveal animation'}
        >
          <span className="card-reveal-icon">
            {isRevealing ? (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
                <rect x="6" y="4" width="4" height="16" rx="1" />
                <rect x="14" y="4" width="4" height="16" rx="1" />
              </svg>
            ) : (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <polygon points="5 3 19 12 5 21 5 3" fill="currentColor" />
              </svg>
            )}
          </span>
          <span>
            {isRevealing
              ? `Revealing (${activeCardIndex + 1}/6)`
              : revealProgressPct === 100
              ? '↺ Replay Reveal'
              : '✨ Reveal Team'}
          </span>
          {isRevealing && <span className="card-status-dot" />}
        </button>
      </div>

      {/* Floating 3D Cards Stage */}
      <div className="card-particles-stage">
        {items.map((card, index) => (
          <div
            key={card.id || index}
            ref={(node) => {
              cardRefs.current[index] = node;
            }}
            className="card-particle-item"
            onMouseEnter={() => setHoveredCardId(card.id)}
            onMouseLeave={() => setHoveredCardId(null)}
            onClick={() => {
              goToCard(index);
              if (onCardClick) onCardClick(card);
            }}
          >
            {/* Portrait Image */}
            <img
              src={card.image}
              alt={card.name}
              className="card-particle-img"
              loading="eager"
              onError={(e) => {
                if (card.fallbackImage && e.currentTarget.src !== card.fallbackImage) {
                  e.currentTarget.src = card.fallbackImage;
                }
              }}
            />

            {/* Role Badge */}
            {card.badge && (
              <span className="card-particle-badge">{card.badge}</span>
            )}

            {/* Bottom Gradient Overlay */}
            <div className="card-particle-overlay">
              <h3 className="card-particle-name">{card.name}</h3>
              <p className="card-particle-role">{card.role}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Bottom Floating Navigation HUD */}
      <div className="card-particles-hud">
        <button
          className="card-hud-nav-btn"
          onClick={() => goToCard((activeCardIndex - 1 + totalCards) % totalCards)}
          title="Previous member"
          aria-label="Previous member"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="15 18 9 12 15 6" />
          </svg>
        </button>

        <div className="card-hud-info">
          <span className="card-hud-title">{items[activeCardIndex]?.name}</span>
          <span className="card-hud-subtitle">{items[activeCardIndex]?.role}</span>
        </div>

        <div className="card-hud-dots">
          {items.map((card, i) => (
            <div
              key={card.id || i}
              className={`card-hud-dot ${i === activeCardIndex ? 'is-active' : ''}`}
              onClick={() => goToCard(i)}
              title={`${card.name} (${card.role})`}
            />
          ))}
        </div>

        <button
          className="card-hud-nav-btn"
          onClick={() => goToCard((activeCardIndex + 1) % totalCards)}
          title="Next member"
          aria-label="Next member"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="9 18 15 12 9 6" />
          </svg>
        </button>
      </div>

      {/* Progress Bar when Reveal is active */}
      {isRevealing && (
        <div className="card-reveal-progressbar">
          <div
            className="card-reveal-progressbar-fill"
            style={{ width: `${revealProgressPct}%` }}
          />
        </div>
      )}
    </div>
  );
};

export default CardParticles;
export { CardParticles, CardParticles as Particles, CardParticles as Card };
