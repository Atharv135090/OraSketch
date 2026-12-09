'use client';

import React, { useRef, useState, useEffect, useCallback, useMemo } from 'react';
import { Renderer, Camera, Transform, Texture, Program, Mesh, Geometry } from 'ogl';
import gsap from 'gsap';
import { CustomEase } from 'gsap/CustomEase';

// Register GSAP CustomEase plugins exactly as in SushCinematicCarousel
let gsapRegistered = false;
function ensureGsapRegistered() {
  if (gsapRegistered) return;
  gsap.registerPlugin(CustomEase);
  CustomEase.create("cinematicSilk", "0.45, 0.05, 0.55, 0.95");
  CustomEase.create("cinematicSmooth", "0.25, 0.1, 0.25, 1");
  CustomEase.create("cinematicFlow", "0.33, 0, 0.2, 1");
  CustomEase.create("cinematicLinear", "0.4, 0, 0.6, 1");
  gsapRegistered = true;
}

// Exact cylinder & particle configs from SushCinematicCarousel
export const cylinderConfig = {
  radius: 2.5,
  height: 2,
  radialSegments: 64,
  heightSegments: 1
};

export const particleConfig = {
  numParticles: 12,
  particleRadius: 3.3,
  segments: 20,
  angleSpan: 0.3
};

export const imageConfig = {
  width: 1024,
  height: 1024
};

// Exact 6 reference images from SushCinematicCarousel
export const DEFAULT_IMAGES = [
  "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?q=80&w=1024&auto=format&fit=crop",
  "https://images.unsplash.com/photo-1620641788421-7a1c342ea42e?q=80&w=1024&auto=format&fit=crop",
  "https://images.unsplash.com/photo-1634017839464-5c339ebe3cb4?q=80&w=1024&auto=format&fit=crop",
  "https://images.unsplash.com/photo-1618172193763-c511deb635ca?q=80&w=1024&auto=format&fit=crop",
  "https://images.unsplash.com/photo-1633167606207-d840b5070fc2?q=80&w=1024&auto=format&fit=crop",
  "https://images.unsplash.com/photo-1614850523459-c2f4c699c52e?q=80&w=1024&auto=format&fit=crop"
];

// Shaders from SushCinematicCarousel
export const cylinderVertex = /* glsl */ `
  attribute vec2 uv;
  attribute vec3 position;
  
  uniform mat4 modelViewMatrix;
  uniform mat4 projectionMatrix;
  
  varying vec2 vUv;
  
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const cylinderFragment = /* glsl */ `
  precision highp float;

  uniform sampler2D tMap;
  uniform float uDarkness;

  varying vec2 vUv;

  void main() {
    vec4 tex = texture2D(tMap, vUv);
    tex.rgb *= (1.0 - uDarkness);
    gl_FragColor = tex;
  }
`;

export const particleVertex = /* glsl */ `
  attribute vec3 position;
  uniform mat4 modelViewMatrix;
  uniform mat4 projectionMatrix;
  
  void main() {
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const particleFragment = /* glsl */ `
  precision highp float;
  uniform vec3 uColor;
  uniform float uOpacity;
  
  void main() {
    gl_FragColor = vec4(uColor, uOpacity);
  }
`;

// drawImageCover from SushCinematicCarousel
export function drawImageCover(ctx, img, x, y, w, h) {
  const imgRatio = img.naturalWidth / img.naturalHeight;
  const canvasRatio = w / h;
  let sourceX = 0;
  let sourceY = 0;
  let sourceWidth = img.naturalWidth;
  let sourceHeight = img.naturalHeight;
  if (imgRatio > canvasRatio) {
    sourceWidth = img.naturalHeight * canvasRatio;
    sourceX = (img.naturalWidth - sourceWidth) / 2;
  } else {
    sourceHeight = img.naturalWidth / canvasRatio;
    sourceY = (img.naturalHeight - sourceHeight) / 2;
  }
  ctx.save();
  ctx.translate(x, y + h);
  ctx.scale(1, -1);
  ctx.drawImage(img, sourceX, sourceY, sourceWidth, sourceHeight, 0, 0, w, h);
  ctx.restore();
}

// createCylinderGeometry from SushCinematicCarousel
export function createCylinderGeometry(gl, config) {
  const { radius, height, radialSegments, heightSegments } = config;
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let y = 0; y <= heightSegments; y++) {
    const v = y / heightSegments;
    const yPos = (v - 0.5) * height;
    for (let x = 0; x <= radialSegments; x++) {
      const u = x / radialSegments;
      const theta = u * Math.PI * 2;
      const xPos = Math.cos(theta) * radius;
      const zPos = Math.sin(theta) * radius;
      positions.push(xPos, yPos, zPos);
      uvs.push(u, 1 - v);
    }
  }

  for (let y = 0; y < heightSegments; y++) {
    for (let x = 0; x < radialSegments; x++) {
      const a = y * (radialSegments + 1) + x;
      const b = a + radialSegments + 1;
      const c = a + 1;
      const d = b + 1;
      indices.push(a, b, c);
      indices.push(b, d, c);
    }
  }

  return new Geometry(gl, {
    position: { size: 3, data: new Float32Array(positions) },
    uv: { size: 2, data: new Float32Array(uvs) },
    index: { data: new Uint16Array(indices) }
  });
}

// createParticleGeometry from SushCinematicCarousel
export function createParticleGeometry(gl, config, index, height) {
  const { numParticles, particleRadius, segments, angleSpan } = config;
  const linePositions = [];
  const startAngle = (index / numParticles) * Math.PI * 2;
  const isTopHalf = index < numParticles / 2;
  const yPosition = isTopHalf
    ? height * 0.7 + Math.random() * height * 0.3
    : -height * 1 + Math.random() * height * 0.3;

  for (let j = 0; j <= segments; j++) {
    const t = j / segments;
    const angle = startAngle + angleSpan * t;
    const x = Math.cos(angle) * particleRadius;
    const z = Math.sin(angle) * particleRadius;
    linePositions.push(x, yPosition, z);
  }

  return {
    geometry: new Geometry(gl, {
      position: { size: 3, data: new Float32Array(linePositions) }
    }),
    userData: {
      baseAngle: startAngle,
      angleSpan: angleSpan,
      baseY: yPosition,
      speed: 0.5 + Math.random() * 1,
      radius: particleRadius
    }
  };
}

const Card1 = ({
  images = DEFAULT_IMAGES,
  darkness = 0.25,
  backgroundColor = "#000000",
  rotationSpeed = 28.27,
  className = ''
}) => {
  const containerRef = useRef(null);
  const canvasRef = useRef(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRevealing, setIsRevealing] = useState(false);
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [revealProgressPct, setRevealProgressPct] = useState(0);

  const timelineRef = useRef(null);
  const cylinderMeshRef = useRef(null);
  const cameraAnimRef = useRef({ x: 0, y: 0, z: 8 });

  const isDraggingRef = useRef(false);
  const dragStartXRef = useRef(0);
  const dragStartRotYRef = useRef(0);

  // Exact 6 images
  const imageList = useMemo(() => images.slice(0, 6), [images]);
  const numImages = imageList.length;

  // Toggle Reveal Animation
  const handleToggleReveal = useCallback(() => {
    if (!timelineRef.current) return;

    if (isRevealing) {
      timelineRef.current.pause();
      setIsRevealing(false);
    } else {
      setIsRevealing(true);
      if (timelineRef.current.progress() >= 1) {
        timelineRef.current.restart();
      } else {
        timelineRef.current.play();
      }
    }
  }, [isRevealing]);

  // Jump to specific image index
  const goToImage = useCallback((index) => {
    if (!cylinderMeshRef.current) return;
    if (timelineRef.current && isRevealing) {
      timelineRef.current.pause();
      setIsRevealing(false);
    }

    const segmentAngle = (Math.PI * 2) / numImages;
    const targetY = -index * segmentAngle + 0.5;

    gsap.to(cylinderMeshRef.current.rotation, {
      y: targetY,
      duration: 1.2,
      ease: "power2.out"
    });
    setActiveImageIndex(index);
  }, [numImages, isRevealing]);

  useEffect(() => {
    const container = containerRef.current;
    const canvasEl = canvasRef.current;
    if (!container || !canvasEl) return;

    ensureGsapRegistered();

    let isActive = true;
    let animationFrameId;

    // Renderer setup with exact black theme
    const renderer = new Renderer({
      canvas: canvasEl,
      width: container.clientWidth || window.innerWidth,
      height: container.clientHeight || window.innerHeight,
      dpr: Math.min(window.devicePixelRatio || 1, 2),
      alpha: true,
      antialias: true
    });
    const gl = renderer.gl;
    gl.clearColor(0, 0, 0, 1);
    gl.disable(gl.CULL_FACE);

    const getResponsiveDimensions = () => {
      const width = container.clientWidth || window.innerWidth;
      const height = container.clientHeight || window.innerHeight;
      const isMobile = width < 768;
      const isTablet = width >= 768 && width < 1024;
      const baseScaleFactor = Math.min(width, height) / 1000;
      const targetRadius = isMobile ? Math.max(1.5, baseScaleFactor * 3.5) : Math.max(2, baseScaleFactor * 2.8);
      const targetHeight = isMobile ? targetRadius * 0.75 : targetRadius * 0.9;
      const cameraZ = isMobile ? 6 : isTablet ? 7 : 8;
      const fov = isMobile ? 50 : 45;
      return {
        cylinderScale: targetRadius / cylinderConfig.radius,
        targetHeight,
        cameraZ,
        fov,
        isMobile
      };
    };

    const dimensions = getResponsiveDimensions();
    cameraAnimRef.current.z = dimensions.cameraZ;

    const camera = new Camera(gl, {
      fov: dimensions.fov,
      aspect: (container.clientWidth || window.innerWidth) / (container.clientHeight || window.innerHeight)
    });
    camera.position.set(0, 0, dimensions.cameraZ);

    const scene = new Transform();
    const activeCylinderConfig = { ...cylinderConfig, height: dimensions.targetHeight };
    const geometry = createCylinderGeometry(gl, activeCylinderConfig);

    const hardwareLimit = gl.getParameter(gl.MAX_TEXTURE_SIZE);
    const isMobileDevice = window.innerWidth < 768;
    const safeLimit = isMobileDevice ? 2048 : Math.min(hardwareLimit, 8192);

    const canvasTexture = document.createElement("canvas");
    const ctx = canvasTexture.getContext("2d", { willReadFrequently: false, alpha: false });
    const totalWidthOriginal = imageConfig.width * numImages;
    const heightOriginal = imageConfig.height;
    const scale = Math.min(1, safeLimit / totalWidthOriginal);
    canvasTexture.width = Math.floor(totalWidthOriginal * scale);
    canvasTexture.height = Math.floor(heightOriginal * scale);

    let loadedImages = 0;
    const imageElements = [];
    const imageTags = [];
    let cylinderMesh = null;
    let textureObj = null;
    const particles = [];
    const lastRotation = { current: 0.5 };
    const velocity = { current: 0 };

    const circumference = 2 * Math.PI * cylinderConfig.radius;
    const textureAspectRatio = imageConfig.height / (imageConfig.width * numImages);
    const idealHeight = circumference * textureAspectRatio;
    const heightCorrection = idealHeight / activeCylinderConfig.height;

    let lastWidth = window.innerWidth;
    const handleResize = () => {
      const currentWidth = container.clientWidth || window.innerWidth;
      const currentHeight = container.clientHeight || window.innerHeight;
      const newDimensions = getResponsiveDimensions();
      if (newDimensions.isMobile && currentWidth === lastWidth) return;
      lastWidth = currentWidth;
      renderer.setSize(currentWidth, currentHeight);
      camera.perspective({ fov: newDimensions.fov, aspect: currentWidth / currentHeight });
      if (cylinderMesh) {
        if (newDimensions.isMobile) {
          cylinderMesh.scale.set(
            newDimensions.cylinderScale,
            newDimensions.cylinderScale * heightCorrection,
            newDimensions.cylinderScale
          );
        } else {
          cylinderMesh.scale.set(
            newDimensions.cylinderScale,
            newDimensions.cylinderScale,
            newDimensions.cylinderScale
          );
        }
      }
      cameraAnimRef.current.z = newDimensions.cameraZ;
    };
    window.addEventListener("resize", handleResize);

    const animate = () => {
      if (!isActive) return;
      animationFrameId = requestAnimationFrame(animate);

      camera.position.set(cameraAnimRef.current.x, cameraAnimRef.current.y, cameraAnimRef.current.z);
      camera.lookAt([0, 0, 0]);

      if (cylinderMesh) {
        const currentRotation = cylinderMesh.rotation.y;
        velocity.current = currentRotation - lastRotation.current;
        lastRotation.current = currentRotation;

        const speed = Math.abs(velocity.current) * 100;
        const isRotating = Math.abs(velocity.current) > 1e-4;

        // Compute current active image based on rotation
        const segmentAngle = (Math.PI * 2) / numImages;
        const normalizedAngle = (-currentRotation + 0.5) % (Math.PI * 2);
        const positiveAngle = (normalizedAngle + Math.PI * 2) % (Math.PI * 2);
        const activeIdx = Math.round(positiveAngle / segmentAngle) % numImages;
        setActiveImageIndex(activeIdx);

        // Particle lines lighting up with motion
        particles.forEach((particle) => {
          const particleData = particle.userData;
          const targetOpacity = isRotating ? Math.min(speed * 3, 0.95) : 0;
          const currentOpacity = particle.program.uniforms.uOpacity.value;
          particle.program.uniforms.uOpacity.value =
            currentOpacity + (targetOpacity - currentOpacity) * 0.15;

          if (isRotating) {
            const rotationOffset = velocity.current * particleData.speed * 1.5;
            const newBaseAngle = particleData.baseAngle + rotationOffset;
            particleData.baseAngle = newBaseAngle;
            const segments = particleConfig.segments;
            const positions = particle.geometry.attributes.position.data;
            for (let j = 0; j <= segments; j++) {
              const t = j / segments;
              const angle = newBaseAngle + particleData.angleSpan * t;
              const radiusWithSpeed = particleData.radius;
              positions[j * 3] = Math.cos(angle) * radiusWithSpeed;
              positions[j * 3 + 1] = particleData.baseY;
              positions[j * 3 + 2] = Math.sin(angle) * radiusWithSpeed;
            }
            particle.geometry.attributes.position.needsUpdate = true;
          }
        });
      }

      renderer.render({ scene, camera });
    };

    // Load images and draw panoramic texture
    imageList.forEach((imageSrc, index) => {
      const img = new Image();
      imageTags[index] = img;
      img.crossOrigin = "anonymous";
      img.onload = () => {
        if (!isActive) return;
        imageElements[index] = img;
        loadedImages++;

        const totalCanvasWidth = canvasTexture.width;
        const canvasHeight = canvasTexture.height;

        if (loadedImages === numImages) {
          imageElements.forEach((imgEl, i) => {
            const xStartExact = (i / numImages) * totalCanvasWidth;
            const xEndExact = ((i + 1) / numImages) * totalCanvasWidth;
            const xPos = Math.floor(xStartExact);
            const xEnd = Math.floor(xEndExact);
            const drawWidthActual = xEnd - xPos;
            drawImageCover(ctx, imgEl, xPos, 0, drawWidthActual, canvasHeight);
          });

          textureObj = new Texture(gl, {
            wrapS: gl.CLAMP_TO_EDGE,
            wrapT: gl.CLAMP_TO_EDGE,
            minFilter: gl.LINEAR,
            magFilter: gl.LINEAR,
            generateMipmaps: false
          });
          textureObj.image = canvasTexture;
          textureObj.needsUpdate = true;

          const program = new Program(gl, {
            vertex: cylinderVertex,
            fragment: cylinderFragment,
            uniforms: {
              tMap: { value: textureObj },
              uDarkness: { value: darkness }
            },
            cullFace: null
          });

          cylinderMesh = new Mesh(gl, { geometry, program });
          cylinderMesh.setParent(scene);
          cylinderMesh.rotation.y = 0.5;
          cylinderMesh.scale.set(
            dimensions.cylinderScale,
            dimensions.cylinderScale,
            dimensions.cylinderScale
          );
          cylinderMeshRef.current = cylinderMesh;

          // Orbiting Streak Particles (pure white glowing streaks on black)
          for (let i = 0; i < particleConfig.numParticles; i++) {
            const { geometry: lineGeometry, userData } = createParticleGeometry(
              gl,
              particleConfig,
              i,
              activeCylinderConfig.height
            );
            const lineProgram = new Program(gl, {
              vertex: particleVertex,
              fragment: particleFragment,
              uniforms: {
                uColor: { value: [1, 1, 1] },
                uOpacity: { value: 0 }
              },
              transparent: true,
              depthTest: true
            });
            const particle = new Mesh(gl, {
              geometry: lineGeometry,
              program: lineProgram,
              mode: gl.LINE_STRIP
            });
            particle.userData = userData;
            particle.setParent(scene);
            particles.push(particle);
          }

          setIsLoading(false);

          // Exact GSAP Timeline Camera Flight from SushCinematicCarousel
          const tl = gsap.timeline({
            paused: true,
            onUpdate: () => {
              setRevealProgressPct(Math.round(tl.progress() * 100));
            },
            onComplete: () => {
              setIsRevealing(false);
              setRevealProgressPct(100);
            }
          });

          const cam = cameraAnimRef.current;
          const initialZ = dimensions.cameraZ;

          tl.to(cam, { x: 0, y: 0, z: initialZ, duration: 1.0, ease: "cinematicSilk" })
            // TOP SWING: Camera rises to (0, 5, 5), looking down at cylinder
            .to(cam, { x: 0, y: 5, z: 5, duration: 2.2, ease: "cinematicFlow" })
            // BANKING DIVE: Dives in closer with dynamic angle
            .to(cam, { x: 1.5, y: 2, z: 2, duration: 2.0, ease: "cinematicLinear" })
            // BOTTOM SWING: Intimate close-up sweep along curved photo wall
            .to(cam, { x: 0.5, y: 0, z: 0.8, duration: 3.5, ease: "power1.inOut" })
            // PULL-OUT: Sweeps outward
            .to(cam, { x: -6, y: -1, z: initialZ, duration: 2.5, ease: "cinematicSmooth" })
            // HOME: Smoothly returns to front
            .to(cam, { x: 0, y: 0, z: initialZ, duration: 1.5, ease: "cinematicSilk" });

          // Synchronized full cylinder rotation showing all 6 photos
          tl.to(
            cylinderMesh.rotation,
            {
              y: `+=${rotationSpeed ? (rotationSpeed / 28.27) * Math.PI * 2 : Math.PI * 2}`,
              duration: 12.7,
              ease: "none"
            },
            0
          );

          timelineRef.current = tl;
          animate();
        }
      };

      img.onerror = () => {
        if (!isActive) return;
        console.error("Failed to load image:", imageSrc);
        setIsLoading(false);
      };
      img.src = imageSrc;
    });

    // Mouse / Touch Drag to spin the cylinder manually
    const onMouseDown = (e) => {
      if (!cylinderMesh) return;
      isDraggingRef.current = true;
      dragStartXRef.current = e.clientX;
      dragStartRotYRef.current = cylinderMesh.rotation.y;
    };

    const onMouseMove = (e) => {
      if (!isDraggingRef.current || !cylinderMesh) return;
      const deltaX = e.clientX - dragStartXRef.current;
      cylinderMesh.rotation.y = dragStartRotYRef.current + deltaX * 0.005;
    };

    const onMouseUp = () => {
      isDraggingRef.current = false;
    };

    const onTouchStart = (e) => {
      if (!cylinderMesh || e.touches.length === 0) return;
      isDraggingRef.current = true;
      dragStartXRef.current = e.touches[0].clientX;
      dragStartRotYRef.current = cylinderMesh.rotation.y;
    };

    const onTouchMove = (e) => {
      if (!isDraggingRef.current || !cylinderMesh || e.touches.length === 0) return;
      const deltaX = e.touches[0].clientX - dragStartXRef.current;
      cylinderMesh.rotation.y = dragStartRotYRef.current + deltaX * 0.007;
    };

    const onTouchEnd = () => {
      isDraggingRef.current = false;
    };

    // Wheel scroll to rotate cylinder
    const onWheel = (e) => {
      if (!cylinderMesh) return;
      cylinderMesh.rotation.y += e.deltaY * 0.0015;
    };

    container.addEventListener("mousedown", onMouseDown);
    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", onMouseUp);
    container.addEventListener("touchstart", onTouchStart, { passive: true });
    container.addEventListener("touchmove", onTouchMove, { passive: true });
    container.addEventListener("touchend", onTouchEnd);
    container.addEventListener("wheel", onWheel, { passive: true });

    return () => {
      isActive = false;
      if (animationFrameId !== undefined) cancelAnimationFrame(animationFrameId);
      window.removeEventListener("resize", handleResize);
      container.removeEventListener("mousedown", onMouseDown);
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseUp);
      container.removeEventListener("touchstart", onTouchStart);
      container.removeEventListener("touchmove", onTouchMove);
      container.removeEventListener("touchend", onTouchEnd);
      container.removeEventListener("wheel", onWheel);
      imageTags.forEach((img) => {
        img.onload = null;
        img.onerror = null;
        img.src = "";
      });
      if (timelineRef.current) timelineRef.current.kill();
      geometry.remove();
      particles.forEach((p) => p.geometry.remove());
    };
  }, [imageList, numImages, darkness, rotationSpeed]);

  return (
    <div
      ref={containerRef}
      style={{
        position: "relative",
        width: "100%",
        height: "100%",
        minHeight: "100vh",
        backgroundColor: "#000000",
        overflow: "hidden",
        userSelect: "none",
        fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, sans-serif"
      }}
      className={className}
    >
      {/* Loading Spinner */}
      {isLoading && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            zIndex: 50,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            gap: "16px",
            backgroundColor: "#000000"
          }}
        >
          <div
            style={{
              width: "42px",
              height: "42px",
              borderRadius: "50%",
              border: "3px solid rgba(255, 255, 255, 0.15)",
              borderTopColor: "#ffffff",
              animation: "card1Spinner 0.8s linear infinite"
            }}
          />
          <span style={{ color: "#888888", fontSize: "0.88rem", letterSpacing: "0.03em" }}>
            Loading Cinematic Carousel...
          </span>
          <style>{`
            @keyframes card1Spinner {
              100% { transform: rotate(360deg); }
            }
          `}</style>
        </div>
      )}

      {/* WebGL Canvas */}
      <canvas
        ref={canvasRef}
        style={{
          position: "absolute",
          inset: 0,
          width: "100%",
          height: "100%",
          display: "block"
        }}
      />

      {/* Top Bar with Reveal Button (Dark Glassmorphism) */}
      <div
        style={{
          position: "absolute",
          top: "28px",
          left: "50%",
          transform: "translateX(-50%)",
          zIndex: 100,
          display: "flex",
          alignItems: "center",
          gap: "12px",
          pointerEvents: "auto"
        }}
      >
        <button
          onClick={handleToggleReveal}
          disabled={isLoading}
          style={{
            display: "flex",
            alignItems: "center",
            gap: "10px",
            padding: "12px 28px",
            borderRadius: "9999px",
            background: isRevealing
              ? "rgba(255, 255, 255, 0.95)"
              : "rgba(255, 255, 255, 0.1)",
            color: isRevealing ? "#000000" : "#ffffff",
            fontSize: "0.92rem",
            fontWeight: 600,
            letterSpacing: "0.02em",
            border: "1px solid rgba(255, 255, 255, 0.22)",
            backdropFilter: "blur(20px)",
            WebkitBackdropFilter: "blur(20px)",
            cursor: "pointer",
            boxShadow: isRevealing
              ? "0 0 30px rgba(255, 255, 255, 0.4), 0 10px 24px rgba(0,0,0,0.5)"
              : "0 10px 30px rgba(0, 0, 0, 0.6), inset 0 1px 1px rgba(255,255,255,0.2)",
            transition: "all 0.25s ease"
          }}
        >
          <span style={{ display: "flex", alignItems: "center" }}>
            {isRevealing ? (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
                <rect x="6" y="4" width="4" height="16" rx="1" />
                <rect x="14" y="4" width="4" height="16" rx="1" />
              </svg>
            ) : (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
                <polygon points="5 3 19 12 5 21 5 3" />
              </svg>
            )}
          </span>
          <span>
            {isRevealing
              ? `Playing Reveal (${activeImageIndex + 1}/6)`
              : revealProgressPct === 100
              ? "↺ Replay Reveal"
              : "▶ Play Reveal Animation"}
          </span>
          {isRevealing && (
            <span
              style={{
                width: "8px",
                height: "8px",
                borderRadius: "50%",
                background: "#38bdf8",
                boxShadow: "0 0 10px #38bdf8"
              }}
            />
          )}
        </button>
      </div>

      {/* Bottom Floating Navigation HUD (Dark Theme) */}
      {!isLoading && (
        <div
          style={{
            position: "absolute",
            bottom: "28px",
            left: "50%",
            transform: "translateX(-50%)",
            zIndex: 100,
            display: "flex",
            alignItems: "center",
            gap: "18px",
            background: "rgba(20, 20, 20, 0.75)",
            backdropFilter: "blur(20px)",
            WebkitBackdropFilter: "blur(20px)",
            padding: "10px 22px",
            borderRadius: "9999px",
            border: "1px solid rgba(255, 255, 255, 0.15)",
            boxShadow: "0 16px 40px rgba(0, 0, 0, 0.7)",
            pointerEvents: "auto"
          }}
        >
          <button
            onClick={() => goToImage((activeImageIndex - 1 + numImages) % numImages)}
            style={{
              background: "none",
              border: "none",
              color: "#ffffff",
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              padding: "4px",
              opacity: 0.8
            }}
            title="Previous Photo"
            aria-label="Previous Photo"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="15 18 9 12 15 6" />
            </svg>
          </button>

          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            {imageList.map((_, i) => (
              <div
                key={i}
                onClick={() => goToImage(i)}
                style={{
                  width: i === activeImageIndex ? "22px" : "8px",
                  height: "8px",
                  borderRadius: "10px",
                  background: i === activeImageIndex ? "#ffffff" : "rgba(255, 255, 255, 0.25)",
                  boxShadow: i === activeImageIndex ? "0 0 8px rgba(255, 255, 255, 0.8)" : "none",
                  cursor: "pointer",
                  transition: "all 0.35s cubic-bezier(0.16, 1, 0.3, 1)"
                }}
                title={`Photo ${i + 1}`}
              />
            ))}
          </div>

          <button
            onClick={() => goToImage((activeImageIndex + 1) % numImages)}
            style={{
              background: "none",
              border: "none",
              color: "#ffffff",
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              padding: "4px",
              opacity: 0.8
            }}
            title="Next Photo"
            aria-label="Next Photo"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="9 18 15 12 9 6" />
            </svg>
          </button>

          <span style={{ color: "rgba(255, 255, 255, 0.4)", fontSize: "0.8rem", marginLeft: "4px" }}>
            {activeImageIndex + 1} / {numImages}
          </span>
        </div>
      )}

      {/* Progress Bar during Reveal */}
      {isRevealing && (
        <div
          style={{
            position: "absolute",
            bottom: 0,
            left: 0,
            right: 0,
            height: "3px",
            background: "rgba(255, 255, 255, 0.1)",
            zIndex: 101
          }}
        >
          <div
            style={{
              height: "100%",
              width: `${revealProgressPct}%`,
              background: "linear-gradient(90deg, #38bdf8, #818cf8, #c084fc)",
              boxShadow: "0 0 12px #38bdf8",
              transition: "width 0.1s linear"
            }}
          />
        </div>
      )}
    </div>
  );
};

export default Card1;
export { Card1, Card1 as SushCinematicCarousel };
