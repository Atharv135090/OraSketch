'use client';

import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import './CircularCarousel.css';

const photo = id => `https://images.unsplash.com/${id}?w=900&q=80&auto=format&fit=max&sat=-100`;

const DEFAULT_ITEMS = [
    {
        src: photo('photo-1506744038136-46273834b3fb'),
        alt: 'Mist drifting through a mountain valley',
        title: 'Valley',
        subtitle: 'Landscape'
    },
    {
        src: photo('photo-1524504388940-b1c1722653e1'),
        alt: 'A woman with long hair in soft studio light',
        title: 'Portrait',
        subtitle: 'Studio'
    },
    {
        src: photo('photo-1486406146926-c627a92ad1ab'),
        alt: 'Glass towers seen from street level',
        title: 'Towers',
        subtitle: 'Architecture'
    },
    {
        src: photo('photo-1502680390469-be75c86b636f'),
        alt: 'A surfer carving inside a breaking wave',
        title: 'Swell',
        subtitle: 'Ocean'
    },
    {
        src: photo('photo-1487958449943-2429e8be8625'),
        alt: 'An angular white building against the sky',
        title: 'Facade',
        subtitle: 'Architecture'
    },
    {
        src: photo('photo-1509631179647-0177331693ae'),
        alt: 'A model in striped trousers leaning on a wall',
        title: 'Pose',
        subtitle: 'Editorial'
    },
    {
        src: photo('photo-1519681393784-d120267933ba'),
        alt: 'The Milky Way above snowy peaks',
        title: 'Night',
        subtitle: 'Sky'
    },
    {
        src: photo('photo-1485968579580-b6d095142e6e'),
        alt: 'A woman in a long coat on a city street',
        title: 'Street',
        subtitle: 'Editorial'
    },
    {
        src: photo('photo-1493246507139-91e8fad9978e'),
        alt: 'Mountains mirrored in a still lake',
        title: 'Mirror',
        subtitle: 'Landscape'
    },
    {
        src: photo('photo-1511818966892-d7d671e672a2'),
        alt: 'A glass skyscraper under a cloudy sky',
        title: 'Glass',
        subtitle: 'Architecture'
    }
];

const PRESETS = {
    cylinder: {
        axis: 'y',
        tilt: -5,
        perspective: 2500,
        curve: 1,
        spread: 1,
        inward: false,
        billboard: false,
        backfaces: true,
        window: 0
    },
    orbit: {
        axis: 'y',
        tilt: -16,
        perspective: 1500,
        curve: 0,
        spread: 1.45,
        inward: false,
        billboard: true,
        backfaces: false,
        window: 0
    },
    wheel: {
        axis: 'x',
        tilt: 0,
        perspective: 1800,
        curve: 0,
        spread: 1,
        inward: false,
        billboard: false,
        backfaces: true,
        window: 1.7
    },
    panorama: {
        axis: 'y',
        tilt: 0,
        perspective: 0,
        curve: 1,
        spread: 1,
        inward: true,
        billboard: false,
        backfaces: false,
        window: 0
    }
};

const INTRO_LENGTH = { assemble: 1500, rise: 1400, spin: 1800, none: 0 };
const TILES = 8;
const OVERLAP = 2.5;
const DRAG_THRESHOLD = 5;
const SPRING = 118;
const SETTLE_SPEED = 9;
const CAPTION_SPACE = 76;
const TO_RAD = Math.PI / 180;

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const wrap = degrees => ((((degrees + 180) % 360) + 360) % 360) - 180;
const easeOut = t => 1 - Math.pow(1 - t, 4);
const easeOutQuint = t => 1 - Math.pow(1 - t, 5);

const rotateX = (p, degrees) => {
    const r = degrees * TO_RAD;
    const c = Math.cos(r);
    const s = Math.sin(r);
    return [p[0], p[1] * c - p[2] * s, p[1] * s + p[2] * c];
};

const rotateY = (p, degrees) => {
    const r = degrees * TO_RAD;
    const c = Math.cos(r);
    const s = Math.sin(r);
    return [p[0] * c + p[2] * s, p[1], -p[0] * s + p[2] * c];
};

const Digits = ({ value }) => (
    <span className="circular-carousel__digits">
        {String(value)
            .padStart(2, '0')
            .split('')
            .map((digit, index) => (
                <span key={index} className="circular-carousel__digit">
                    <span className="circular-carousel__reel" style={{ transform: `translateY(${-Number(digit) * 10}%)` }}>
                        {'0123456789'.split('').map(n => (
                            <span key={n}>{n}</span>
                        ))}
                    </span>
                </span>
            ))}
    </span>
);

const usePrefersReducedMotion = () => {
    const [reduced, setReduced] = useState(false);
    useEffect(() => {
        const query = window.matchMedia?.('(prefers-reduced-motion: reduce)');
        if (!query) return undefined;
        const update = () => setReduced(query.matches);
        update();
        query.addEventListener?.('change', update);
        return () => query.removeEventListener?.('change', update);
    }, []);
    return reduced;
};

const CircularCarousel = ({
    items = DEFAULT_ITEMS,
    preset = 'cylinder',
    intro = 'rise',
    cardWidth = 220,
    aspectRatio = 1,
    gap = 25,
    curve,
    tilt,
    perspective,
    autoplay = 'drift',
    speed = 14,
    interval = 3,
    direction = 'left',
    draggable = true,
    momentum = 0.6,
    snap = true,
    pauseOnHover = true,
    focusOnClick = true,
    parallax = 0.3,
    stretch = 0.5,
    depthFade = 0.55,
    fadeColor = '#000000',
    innerShade = 0.6,
    cornerRadius = 12,
    captions = false,
    targetAngle = null,
    onChange,
    onItemClick,
    className = '',
    style
}) => {
    const list = items && items.length ? items : DEFAULT_ITEMS;
    const count = list.length;
    const shape = PRESETS[preset] ? preset : 'cylinder';
    const layout = PRESETS[shape];
    const axis = layout.axis;
    const tiltValue = tilt ?? layout.tilt;
    const curveValue = layout.billboard ? 0 : clamp(curve ?? layout.curve, 0, 1);
    const reduced = usePrefersReducedMotion();

    const cardW = Math.max(40, cardWidth);
    const cardH = cardW / clamp(aspectRatio, 0.2, 5);
    const along = axis === 'x' ? cardH : cardW;
    const step = 360 / count;

    const radius = useMemo(() => {
        const n = Math.max(count, 3);
        const pitch = (along + gap) * layout.spread;
        const chord = pitch / (2 * Math.sin(Math.PI / n));
        const arc = (n * pitch) / (2 * Math.PI);
        return Math.max(chord + (arc - chord) * curveValue, along * 0.6);
    }, [count, along, gap, curveValue, layout.spread]);

    const tiles = useMemo(() => {
        const total = curveValue > 0.001 ? TILES : 1;
        const length = along / total;
        const bend = curveValue > 0.001 ? radius / curveValue : 0;
        return Array.from({ length: total }, (_, index) => {
            const start = index * length - (index > 0 ? OVERLAP / 2 : 0);
            const end = (index + 1) * length + (index < total - 1 ? OVERLAP / 2 : 0);
            const center = (start + end) / 2 - along / 2;
            const alpha = bend ? center / bend : 0;
            const shift = bend ? bend * Math.sin(alpha) : center;
            const sink = bend ? bend * (1 - Math.cos(alpha)) : 0;
            const depth = layout.inward ? sink : -sink;
            const turn = ((layout.inward ? -alpha : alpha) * 180) / Math.PI;
            const move =
                axis === 'x'
                    ? `translate3d(0px, ${shift}px, ${depth}px) rotateX(${-turn}deg)`
                    : `translate3d(${shift}px, 0px, ${depth}px) rotateY(${turn}deg)`;
            return { index, total, start, end, size: end - start, move };
        });
    }, [along, axis, curveValue, layout.inward, radius]);

    const rootRef = useRef(null);
    const stageRef = useRef(null);
    const cameraRef = useRef(null);
    const ringRef = useRef(null);
    const cardRefs = useRef([]);
    const wakeRef = useRef(() => { });
    const measureRef = useRef(() => { });
    const activeRef = useRef(0);
    const [active, setActive] = useState(0);
    const [ready, setReady] = useState(false);
    const [dragging, setDragging] = useState(false);
    const readyRef = useRef(false);
    readyRef.current = ready;

    const stateRef = useRef({
        angle: 0,
        velocity: 0,
        target: null,
        dir: 0,
        press: null,
        drag: false,
        hover: false,
        pointer: { inside: false, x: 0, y: 0 },
        yaw: 0,
        pitch: 0,
        intro: null,
        introDone: false,
        holdUntil: 0,
        stepAt: 0,
        suppressClick: false,
        wheelTimer: 0,
        fit: 1,
        shift: 0,
        drop: 0,
        last: 0
    });

    const settings = {
        count,
        step,
        radius,
        layout,
        axis,
        tilt: tiltValue,
        perspective: layout.inward ? radius : (perspective ?? layout.perspective),
        cardW,
        cardH,
        intro: reduced ? 'none' : intro in INTRO_LENGTH ? intro : 'rise',
        autoplay: reduced ? 'off' : autoplay,
        speed,
        interval: Math.max(0.5, interval),
        draggable,
        momentum: clamp(momentum, 0, 1),
        snap,
        pauseOnHover,
        parallax: reduced ? 0 : clamp(parallax, 0, 1),
        stretch: reduced ? 0 : clamp(stretch, 0, 1),
        depthFade: clamp(depthFade, 0, 1),
        captions,
        reduced
    };
    const settingsRef = useRef(settings);
    settingsRef.current = settings;

    const onChangeRef = useRef(onChange);
    onChangeRef.current = onChange;

    const dragSign = layout.inward ? -1 : 1;
    const directionSign = (direction === 'right' ? 1 : -1) * dragSign;

    useEffect(() => {
        stateRef.current.dir = directionSign;
        wakeRef.current();
    }, [directionSign]);

    // Sync external targetAngle if driven by scroll sequence
    useEffect(() => {
        if (targetAngle !== null && targetAngle !== undefined) {
            stateRef.current.target = targetAngle;
            wakeRef.current();
        }
    }, [targetAngle]);

    const sourcesKey = list.map(item => item.src).join('|');

    useEffect(() => {
        let cancelled = false;
        setReady(false);
        const sources = sourcesKey.split('|').slice(0, 12);
        const load = src =>
            new Promise(resolve => {
                const image = new Image();
                image.decoding = 'async';
                image.onload = () => (image.decode ? image.decode().then(resolve, resolve) : resolve());
                image.onerror = resolve;
                image.src = src;
            });
        const timeout = new Promise(resolve => setTimeout(resolve, 2400));
        Promise.race([Promise.all(sources.map(load)), timeout]).then(() => {
            if (cancelled) return;
            const state = stateRef.current;
            state.introDone = false;
            state.intro = null;
            setReady(true);
            wakeRef.current();
        });
        return () => {
            cancelled = true;
        };
    }, [sourcesKey]);

    useLayoutEffect(() => {
        const root = rootRef.current;
        const stage = stageRef.current;
        const camera = cameraRef.current;
        const ring = ringRef.current;
        if (!root || !stage || !camera || !ring) return undefined;
        const state = stateRef.current;
        let raf = 0;
        let visible = true;

        const nearest = angle => Math.round(angle / settingsRef.current.step) * settingsRef.current.step;

        const measure = () => {
            const s = settingsRef.current;
            const rect = root.getBoundingClientRect();
            if (!rect.width || !rect.height) return;
            const room = s.captions ? CAPTION_SPACE : 0;
            const width = rect.width * 0.94;
            const height = (rect.height - room) * 0.92;
            const P = s.perspective;
            let minX = Infinity;
            let maxX = -Infinity;
            let minY = Infinity;
            let maxY = -Infinity;
            if (s.layout.inward) {
                minX = -width / 2;
                maxX = width / 2;
                minY = -s.cardH / 2;
                maxY = s.cardH / 2;
            } else {
                const corners = [
                    [-s.cardW / 2, -s.cardH / 2],
                    [s.cardW / 2, -s.cardH / 2],
                    [-s.cardW / 2, s.cardH / 2],
                    [s.cardW / 2, s.cardH / 2]
                ];
                const limit = s.layout.window ? s.layout.window * s.step : 180;
                for (let a = -limit; a <= limit; a += limit / 24) {
                    for (const [cx, cy] of corners) {
                        let p;
                        if (s.axis === 'x') {
                            p = rotateX([cx, cy, s.radius], -a);
                            p = [p[0], p[1], p[2] - s.radius];
                            p = rotateY(p, s.tilt);
                        } else if (s.layout.billboard) {
                            const c = rotateY([0, 0, s.radius], a);
                            p = [c[0] + cx, cy, c[2] - s.radius];
                            p = rotateX(p, s.tilt);
                        } else {
                            p = rotateY([cx, cy, s.radius], a);
                            p = [p[0], p[1], p[2] - s.radius];
                            p = rotateX(p, s.tilt);
                        }
                        if (p[2] >= P * 0.95) continue;
                        const k = P / (P - p[2]);
                        minX = Math.min(minX, p[0] * k);
                        maxX = Math.max(maxX, p[0] * k);
                        minY = Math.min(minY, p[1] * k);
                        maxY = Math.max(maxY, p[1] * k);
                    }
                }
            }
            const spanX = Math.max(maxX - minX, 1);
            const spanY = Math.max(maxY - minY, 1);
            const fit = Math.min(1, width / spanX, height / spanY);
            state.fit = fit;
            state.shift = -((minY + maxY) / 2) * fit - room / 2;
            state.drop = s.axis === 'x' ? (rect.width / fit) * 0.55 + s.cardW : (rect.height / fit) * 0.55 + s.cardH;
            stage.style.perspective = `${P}px`;
            stage.style.transform = `translate3d(0, ${state.shift}px, 0) scale(${fit})`;
        };
        measureRef.current = measure;

        const introCard = (elapsed, landing) => {
            if (!state.intro) return { radius: 1, lift: 0 };
            const type = state.intro.type;
            const reach = Math.abs(wrap(landing + state.angle));
            if (type === 'assemble') {
                const delay = (reach / 180) * 420;
                const p = easeOut(clamp((elapsed - delay) / 1080, 0, 1));
                return { radius: 1 + 0.6 * (1 - p), lift: 0 };
            }
            if (type === 'rise') {
                const delay = (reach / 180) * 480;
                const p = easeOutQuint(clamp((elapsed - delay) / 900, 0, 1));
                return { radius: 1, lift: (1 - p) * state.drop };
            }
            if (type === 'spin') {
                const p = easeOut(clamp(elapsed / INTRO_LENGTH.spin, 0, 1));
                return { radius: 1 + 0.28 * (1 - p), lift: 0 };
            }
            return { radius: 1, lift: 0 };
        };

        const advance = (s, dt, now) => {
            if (!state.introDone && readyRef.current) {
                if (!state.intro) {
                    if (s.intro === 'none') state.introDone = true;
                    else state.intro = { type: s.intro, start: now };
                }
                if (state.intro && now - state.intro.start >= INTRO_LENGTH[state.intro.type]) {
                    state.intro = null;
                    state.introDone = true;
                }
            }

            const paused = (s.pauseOnHover && state.hover) || state.drag || now < state.holdUntil;
            const cruise = s.autoplay === 'drift' && !paused && !state.intro ? s.speed * state.dir : 0;
            let busy = Boolean(state.intro) || state.drag;

            if (state.drag || state.intro) {
                state.velocity = state.drag ? state.velocity : 0;
            } else if (state.target !== null) {
                let remaining = dt;
                const damping = 2 * Math.sqrt(SPRING);
                while (remaining > 0) {
                    const h = Math.min(remaining, 1 / 240);
                    const accel = SPRING * (state.target - state.angle) - damping * state.velocity;
                    state.velocity += accel * h;
                    state.angle += state.velocity * h;
                    remaining -= h;
                }
                if (Math.abs(state.target - state.angle) < 0.004 && Math.abs(state.velocity) < 0.03) {
                    state.angle = state.target;
                    state.velocity = 0;
                    state.target = null;
                }
                busy = true;
            } else {
                const tau = 0.18 + s.momentum * 1.5;
                state.velocity += (cruise - state.velocity) * (1 - Math.exp(-dt / tau));
                state.angle += state.velocity * dt;
                if (cruise === 0 && s.snap && Math.abs(state.velocity) < SETTLE_SPEED) {
                    state.target = nearest(state.angle);
                }
                busy = busy || cruise !== 0 || Math.abs(state.velocity) > 0.01 || state.target !== null;
            }

            if (s.autoplay === 'step' && !paused && !state.intro && state.introDone) {
                if (!state.stepAt) state.stepAt = now + s.interval * 1000;
                if (now >= state.stepAt) {
                    state.target = (state.target ?? nearest(state.angle)) + s.step * state.dir;
                    state.stepAt = now + s.interval * 1000;
                }
                busy = true;
            } else {
                state.stepAt = 0;
            }

            if (now < state.holdUntil) busy = true;

            const ease = 1 - Math.exp(-dt / 0.35);
            const aimYaw = state.pointer.inside ? state.pointer.x * s.parallax * 9 : 0;
            const aimPitch = state.pointer.inside ? -state.pointer.y * s.parallax * 6 : 0;
            state.yaw += (aimYaw - state.yaw) * ease;
            state.pitch += (aimPitch - state.pitch) * ease;
            if (Math.abs(aimYaw - state.yaw) > 0.01 || Math.abs(aimPitch - state.pitch) > 0.01) busy = true;

            return busy;
        };

        const render = (s, now) => {
            const elapsed = state.intro ? now - state.intro.start : 0;
            const swell = 1 + s.stretch * 0.12 * Math.min(1, Math.abs(state.velocity) / 420);
            let spinOffset = 0;
            if (state.intro?.type === 'spin') {
                const p = easeOut(clamp(elapsed / INTRO_LENGTH.spin, 0, 1));
                spinOffset = -300 * state.dir * (1 - p);
            } else if (state.intro?.type === 'assemble') {
                const p = easeOut(clamp(elapsed / INTRO_LENGTH.assemble, 0, 1));
                spinOffset = -32 * state.dir * (1 - p);
            }
            const angle = state.angle + spinOffset;
            const R = s.radius * swell;

            if (s.axis === 'x') {
                camera.style.transform = `translate3d(0, 0, ${-R}px) rotateY(${s.tilt + state.yaw}deg) rotateX(${state.pitch}deg)`;
                ring.style.transform = `rotateX(${-angle}deg)`;
            } else if (s.layout.inward) {
                camera.style.transform = `translate3d(0, 0, ${s.perspective - 1}px) rotateX(${s.tilt + state.pitch}deg) rotateY(${state.yaw}deg)`;
                ring.style.transform = `rotateY(${angle}deg)`;
            } else {
                camera.style.transform = `translate3d(0, 0, ${-R}px) rotateX(${s.tilt + state.pitch}deg) rotateY(${state.yaw}deg)`;
                ring.style.transform = `rotateY(${angle}deg)`;
            }

            for (let index = 0; index < s.count; index++) {
                const card = cardRefs.current[index];
                if (!card) continue;
                const base = index * s.step;
                const mod = introCard(elapsed, base);
                const r = R * mod.radius;
                let transform;
                if (s.axis === 'x') {
                    transform = `rotateX(${-base}deg) translateZ(${r}px)`;
                } else if (s.layout.inward) {
                    transform = `rotateY(${base}deg) translateZ(${-r}px)`;
                } else {
                    transform = `rotateY(${base}deg) translateZ(${r}px)`;
                    if (s.layout.billboard) transform += ` rotateY(${-(base + angle)}deg)`;
                }
                if (mod.lift) transform += s.axis === 'x' ? ` translateX(${mod.lift}px)` : ` translateY(${mod.lift}px)`;
                card.style.transform = transform;

                const world = wrap(base + angle);
                const facing = Math.cos(world * TO_RAD);
                if (s.layout.inward) card.style.visibility = Math.abs(world) > 86 ? 'hidden' : '';
                const fade = s.depthFade * Math.pow((1 - facing) / 2, 1.25);
                card.style.setProperty('--cc-depth', fade.toFixed(3));
            }

            const index = ((Math.round(-state.angle / s.step) % s.count) + s.count) % s.count || 0;
            if (index !== activeRef.current) {
                activeRef.current = index;
                setActive(index);
                onChangeRef.current?.(index);
            }
        };

        const frame = now => {
            raf = 0;
            const s = settingsRef.current;
            const dt = state.last ? Math.min((now - state.last) / 1000, 0.05) : 1 / 60;
            state.last = now;
            const busy = advance(s, dt, now);
            render(s, now);
            if (busy && visible && !document.hidden) raf = requestAnimationFrame(frame);
            else state.last = 0;
        };

        const wake = () => {
            if (!raf && visible && !document.hidden) raf = requestAnimationFrame(frame);
        };
        wakeRef.current = wake;

        const onVisibility = () => {
            if (document.hidden) {
                cancelAnimationFrame(raf);
                raf = 0;
                state.last = 0;
            } else wake();
        };

        const resize = new ResizeObserver(() => {
            measure();
            wake();
        });
        resize.observe(root);

        const io = new IntersectionObserver(([entry]) => {
            visible = entry.isIntersecting;
            if (visible) wake();
            else {
                cancelAnimationFrame(raf);
                raf = 0;
                state.last = 0;
            }
        });
        io.observe(root);

        const onWheel = event => {
            const s = settingsRef.current;
            if (!s.draggable) return;
            const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : 0;
            if (!delta) return;
            event.preventDefault();
            const perPixel = 180 / (Math.PI * s.radius * state.fit);
            state.target = null;
            state.angle -= delta * perPixel * (s.layout.inward ? -1 : 1);
            state.velocity = -delta * perPixel * (s.layout.inward ? -1 : 1) * 30;
            state.holdUntil = performance.now() + 1600;
            clearTimeout(state.wheelTimer);
            state.wheelTimer = setTimeout(() => {
                if (settingsRef.current.snap) state.target = nearest(state.angle + state.velocity * 0.12);
                wake();
            }, 140);
            wake();
        };
        root.addEventListener('wheel', onWheel, { passive: false });
        document.addEventListener('visibilitychange', onVisibility);

        measure();
        render(settingsRef.current, performance.now());
        wake();

        return () => {
            cancelAnimationFrame(raf);
            resize.disconnect();
            io.disconnect();
            clearTimeout(state.wheelTimer);
            root.removeEventListener('wheel', onWheel);
            document.removeEventListener('visibilitychange', onVisibility);
        };
    }, []);

    useLayoutEffect(() => {
        measureRef.current();
        wakeRef.current();
    }, [radius, cardW, cardH, tiltValue, perspective, preset, captions, count]);

    useEffect(() => {
        wakeRef.current();
    });

    const focusIndex = useCallback(index => {
        const state = stateRef.current;
        const s = settingsRef.current;
        let target = -index * s.step;
        target += 360 * Math.round((state.angle - target) / 360);
        state.target = target;
        state.holdUntil = performance.now() + 2800;
        wakeRef.current();
    }, []);

    const stepBy = useCallback(delta => {
        const state = stateRef.current;
        const s = settingsRef.current;
        const base = state.target ?? Math.round(state.angle / s.step) * s.step;
        state.target = base - delta * s.step * (s.layout.inward ? -1 : 1);
        state.holdUntil = performance.now() + 2800;
        wakeRef.current();
    }, []);

    const updatePointer = event => {
        const rect = rootRef.current.getBoundingClientRect();
        const pointer = stateRef.current.pointer;
        pointer.x = clamp(((event.clientX - rect.left) / rect.width) * 2 - 1, -1, 1);
        pointer.y = clamp(((event.clientY - rect.top) / rect.height) * 2 - 1, -1, 1);
    };

    const handlePointerDown = event => {
        const state = stateRef.current;
        state.suppressClick = false;
        if (!draggable || event.button !== 0) return;
        state.press = {
            id: event.pointerId,
            x: event.clientX,
            y: event.clientY,
            angle: state.angle,
            moved: false,
            origin: 0,
            samples: [{ time: performance.now(), angle: state.angle }]
        };
    };

    const handlePointerMove = event => {
        const state = stateRef.current;
        if (event.pointerType === 'mouse') {
            state.pointer.inside = true;
            updatePointer(event);
        }
        const press = state.press;
        if (!press || press.id !== event.pointerId) {
            wakeRef.current();
            return;
        }
        const s = settingsRef.current;
        const delta = s.axis === 'x' ? event.clientY - press.y : event.clientX - press.x;
        const cross = s.axis === 'x' ? event.clientX - press.x : event.clientY - press.y;
        if (!press.moved) {
            if (Math.abs(delta) < DRAG_THRESHOLD) return;
            if (Math.abs(cross) > Math.abs(delta) * 1.2 && event.pointerType !== 'mouse') {
                state.press = null;
                return;
            }
            press.moved = true;
            press.origin = delta;
            state.drag = true;
            state.target = null;
            state.velocity = 0;
            setDragging(true);
            try {
                rootRef.current.setPointerCapture(event.pointerId);
            } catch { }
        }
        const perPixel = 180 / (Math.PI * s.radius * state.fit);
        state.angle = press.angle + (delta - press.origin) * perPixel * (s.layout.inward ? -1 : 1);
        const now = performance.now();
        press.samples.push({ time: now, angle: state.angle });
        while (press.samples.length > 2 && now - press.samples[0].time > 110) press.samples.shift();
        wakeRef.current();
    };

    const releasePointer = event => {
        const state = stateRef.current;
        const press = state.press;
        if (!press || press.id !== event.pointerId) return;
        state.press = null;
        if (!press.moved) return;
        state.drag = false;
        setDragging(false);
        state.suppressClick = true;
        const s = settingsRef.current;
        const first = press.samples[0];
        const last = press.samples[press.samples.length - 1];
        const span = (last.time - first.time) / 1000;
        const velocity = span > 0.008 ? clamp((last.angle - first.angle) / span, -1400, 1400) : 0;
        state.velocity = velocity;
        if (Math.abs(velocity) > 60) state.dir = Math.sign(velocity);
        const coasting = s.autoplay === 'drift' && !(s.pauseOnHover && state.hover && event.pointerType === 'mouse');
        if (s.snap && !coasting) {
            const tau = 0.18 + s.momentum * 1.5;
            state.target = Math.round((state.angle + velocity * tau * 0.55) / s.step) * s.step;
        }
        wakeRef.current();
    };

    const handlePointerEnter = event => {
        if (event.pointerType !== 'mouse') return;
        stateRef.current.hover = true;
        wakeRef.current();
    };

    const handlePointerLeave = event => {
        const state = stateRef.current;
        if (event.pointerType === 'mouse') {
            state.hover = false;
            state.pointer.inside = false;
        }
        wakeRef.current();
    };

    const handleClick = event => {
        const state = stateRef.current;
        if (state.suppressClick) {
            state.suppressClick = false;
            return;
        }
        const card = event.target.closest?.('[data-cc-index]');
        if (!card) return;
        const index = Number(card.getAttribute('data-cc-index'));
        if (focusOnClick) focusIndex(index);
        onItemClick?.(list[index], index);
    };

    const handleKeyDown = event => {
        const forward = axis === 'x' ? 'ArrowDown' : 'ArrowRight';
        const backward = axis === 'x' ? 'ArrowUp' : 'ArrowLeft';
        if (event.key === forward) stepBy(1);
        else if (event.key === backward) stepBy(-1);
        else if (event.key === 'Home') focusIndex(0);
        else if (event.key === 'End') focusIndex(count - 1);
        else if (event.key === 'Enter' || event.key === ' ') onItemClick?.(list[activeRef.current], activeRef.current);
        else return;
        event.preventDefault();
    };

    const current = list[active] || list[0];
    const label = current ? current.title || current.alt || `Image ${active + 1}` : '';

    const renderTile = (item, tile, back) => {
        const strip = back ? tile.total - 1 - tile.index : tile.index;
        const first = strip === 0;
        const last = strip === tile.total - 1;
        const r = 'var(--cc-radius)';
        const frameRadius =
            axis === 'x'
                ? `${first ? r : 0} ${first ? r : 0} ${last ? r : 0} ${last ? r : 0}`
                : `${first ? r : 0} ${last ? r : 0} ${last ? r : 0} ${first ? r : 0}`;
        const offset = back ? along - tile.end : tile.start;
        const size = tile.size;
        const box =
            axis === 'x'
                ? { left: -cardW / 2, top: -size / 2, width: cardW, height: size }
                : { left: -size / 2, top: -cardH / 2, width: size, height: cardH };
        const photoStyle =
            axis === 'x'
                ? { left: 0, top: -offset, width: cardW, height: cardH }
                : { left: -offset, top: 0, width: cardW, height: cardH };
        const flip = axis === 'x' ? ' rotateX(180deg)' : ' rotateY(180deg)';
        return (
            <div
                key={`${back ? 'b' : 'f'}${tile.index}`}
                className="circular-carousel__tile"
                style={{ ...box, transform: tile.move + (back ? flip : '') }}
                aria-hidden="true"
            >
                <div
                    className="circular-carousel__frame"
                    style={{ height: axis === 'x' ? size : cardH, borderRadius: frameRadius }}
                >
                    <img
                        className="circular-carousel__photo"
                        src={item.src}
                        alt=""
                        draggable={false}
                        decoding="async"
                        style={photoStyle}
                    />
                    {item.overlayText && (
                        <div
                            className="circular-carousel__overlay-content"
                            style={{
                                position: 'absolute',
                                ...photoStyle,
                                display: 'flex',
                                flexDirection: 'column',
                                alignItems: 'center',
                                justifyContent: 'center',
                                padding: '16px',
                                textAlign: 'center',
                                pointerEvents: 'none',
                                zIndex: 2,
                                background: 'linear-gradient(180deg, rgba(0,0,0,0.2) 0%, rgba(0,0,0,0.65) 60%, rgba(0,0,0,0.85) 100%)'
                            }}
                        >
                            <div
                                style={{
                                    display: 'flex',
                                    flexDirection: 'column',
                                    alignItems: 'center',
                                    gap: '6px',
                                    width: '90%'
                                }}
                            >
                                <span
                                    style={{
                                        fontFamily: '"Montserrat", "Inter", -apple-system, sans-serif',
                                        fontWeight: 900,
                                        fontSize: '18px',
                                        lineHeight: 1.2,
                                        letterSpacing: '0.06em',
                                        textTransform: 'uppercase',
                                        color: '#ffffff',
                                        textShadow: '0 0 16px rgba(255, 215, 0, 0.5), 0 2px 10px rgba(0,0,0,0.9)'
                                    }}
                                >
                                    {item.overlayText}
                                </span>
                                <span
                                    style={{
                                        width: '32px',
                                        height: '2px',
                                        background: 'linear-gradient(90deg, transparent, #ffd700, transparent)',
                                        marginTop: '4px'
                                    }}
                                />
                            </div>
                        </div>
                    )}
                    {back && <div className="circular-carousel__inner" />}
                    <div className="circular-carousel__shade" />
                </div>
            </div>
        );
    };

    return (
        <div
            ref={rootRef}
            className={`circular-carousel ${className}`.trim()}
            style={{
                ...style,
                '--cc-fade': fadeColor,
                '--cc-radius': `${Math.max(0, cornerRadius)}px`,
                '--cc-inner': (1 - clamp(innerShade, 0, 1)).toFixed(3)
            }}
            role="region"
            aria-roledescription="carousel"
            aria-label="Image carousel"
            tabIndex={0}
            data-axis={axis}
            data-shape={shape}
            data-ready={ready ? '' : undefined}
            data-draggable={draggable ? '' : undefined}
            data-dragging={dragging ? '' : undefined}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={releasePointer}
            onPointerCancel={releasePointer}
            onPointerEnter={handlePointerEnter}
            onPointerLeave={handlePointerLeave}
            onClick={handleClick}
            onKeyDown={handleKeyDown}
        >
            <div className="circular-carousel__view">
                <div ref={stageRef} className="circular-carousel__stage">
                    <div ref={cameraRef} className="circular-carousel__camera">
                        <div ref={ringRef} className="circular-carousel__ring">
                            {list.map((item, index) => (
                                <div
                                    key={index}
                                    ref={element => {
                                        cardRefs.current[index] = element;
                                    }}
                                    className="circular-carousel__card"
                                    data-cc-index={index}
                                    role="group"
                                    aria-roledescription="slide"
                                    aria-label={`${item.title || item.alt || `Image ${index + 1}`}, ${index + 1} of ${count}`}
                                >
                                    {tiles.map(tile => renderTile(item, tile, false))}
                                    {layout.backfaces && tiles.map(tile => renderTile(item, tile, true))}
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            </div>
            {captions && current && (
                <div className="circular-carousel__caption" aria-hidden="true">
                    <span key={active} className="circular-carousel__title">
                        {current.title || current.alt}
                        {current.subtitle && <span className="circular-carousel__subtitle">{current.subtitle}</span>}
                    </span>
                    <span className="circular-carousel__count">
                        <Digits value={active + 1} />
                        <span className="circular-carousel__slash">/</span>
                        <span>{String(count).padStart(2, '0')}</span>
                    </span>
                </div>
            )}
            <div className="circular-carousel__live" aria-live="polite" aria-atomic="true">
                {`${label}, ${active + 1} of ${count}`}
            </div>
        </div>
    );
};

// Sample vibrant images matching the cinematic 3D cylinder aesthetic in the screenshots
// Card index 4 features "WHO IS THE NEXT PRESIDENT"
const SAMPLE_ITEMS = [
    {
        src: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=900&q=80&auto=format&fit=crop',
        alt: 'Fluid purple waves',
        title: 'Fluidity',
        subtitle: 'Abstract'
    },
    {
        src: 'https://images.unsplash.com/photo-1618005198919-d3d4b5a92ead?w=900&q=80&auto=format&fit=crop',
        alt: 'Lilac and cyan smooth waves',
        title: 'Flow',
        subtitle: 'Gradient'
    },
    {
        src: 'https://images.unsplash.com/photo-1550684848-fac1c5b4e853?w=900&q=80&auto=format&fit=crop',
        alt: 'Deep blue and violet neon gradient',
        title: 'Spectrum',
        subtitle: 'Neon Glow'
    },
    {
        src: 'https://images.unsplash.com/photo-1579546929518-9e396f3cc809?w=900&q=80&auto=format&fit=crop',
        alt: 'Crimson and violet aura glow',
        title: 'Radiance',
        subtitle: 'Aura'
    },
    {
        src: 'https://images.unsplash.com/photo-1507413245164-6160d8298b31?w=900&q=80&auto=format&fit=crop',
        alt: 'Golden glowing DNA helix particles',
        title: 'Who Is The Next President',
        subtitle: 'Presidential Spotlight',
        overlayText: 'WHO IS THE NEXT PRESIDENT'
    },
    {
        src: 'https://images.unsplash.com/photo-1634017839464-5c339ebe3cb4?w=900&q=80&auto=format&fit=crop',
        alt: 'Segmented purple 3D spiral structure',
        title: 'Spiral',
        subtitle: 'Dimension'
    },
    {
        src: 'https://images.unsplash.com/photo-1502680390469-be75c86b636f?w=900&q=80&auto=format&fit=crop',
        alt: 'A surfer carving inside a wave',
        title: 'Swell',
        subtitle: 'Ocean'
    },
    {
        src: 'https://images.unsplash.com/photo-1633167606207-d840b5070fc2?w=900&q=80&auto=format&fit=crop',
        alt: '3D abstract geometric render',
        title: 'Geometry',
        subtitle: '3D Form'
    },
    {
        src: 'https://images.unsplash.com/photo-1541701494587-cb58502866ab?w=900&q=80&auto=format&fit=crop',
        alt: 'Colorful dynamic fluid abstraction',
        title: 'Vortex',
        subtitle: 'Art'
    },
    {
        src: 'https://images.unsplash.com/photo-1620641788421-7a1c342ea42e?w=900&q=80&auto=format&fit=crop',
        alt: 'Cosmic holographic gradient waves',
        title: 'Holo',
        subtitle: 'Cosmos'
    },
    {
        src: 'https://images.unsplash.com/photo-1518770660439-4636190af475?w=900&q=80&auto=format&fit=crop',
        alt: 'Technological circuit pathways',
        title: 'Synapse',
        subtitle: 'Cyber'
    },
    {
        src: 'https://images.unsplash.com/photo-1509228468518-180dd4864904?w=900&q=80&auto=format&fit=crop',
        alt: 'Luminous particle network',
        title: 'Constellation',
        subtitle: 'Space'
    }
];

export default function Carousel({
    items = SAMPLE_ITEMS,
    preset = 'cylinder',
    cardWidth = 220,
    aspectRatio = 0.7,
    speed = 14,
    captions = false,
    gap = 0,
    curve = 1,
    perspective = 2500,
    autoplay = 'drift',
    direction = 'left',
    momentum = 0.6,
    snap = true,
    pauseOnHover = true,
    focusOnClick = true,
    draggable = true,
    parallax = 0.3,
    stretch = 0.5,
    fadeColor = '#000000',
    depthFade = 0.55,
    innerShade = 0.6,
    cornerRadius = 0,
    title = 'Cinematic 3D Cylinder Carousel',
    subtitle = 'Scroll and See the Magic',
    showText = true,
    enableScrollEffect = true,
    scrollDistance = '360vh',
    ...rest
}) {
    const trackRef = useRef(null);
    const [scrollProgress, setScrollProgress] = useState(0);

    // Find the target card index containing "WHO IS THE NEXT PRESIDENT"
    const targetIndex = useMemo(() => {
        const idx = items.findIndex(
            item => item.overlayText && item.overlayText.includes('WHO IS THE NEXT PRESIDENT')
        );
        return idx !== -1 ? idx : 4;
    }, [items]);

    const targetCard = items[targetIndex] || items[0];
    const count = items.length || 12;
    const step = 360 / count;

    // Initial front view angle (card 0 facing front)
    const initialAngle = 0;
    // Angle that positions targetCard at the exact BACK-CENTER (180deg) of the cylinder
    const centerBackAngle = 180 - targetIndex * step;

    // Smooth scroll progress tracker using identical exponential physics damping
    useEffect(() => {
        if (!enableScrollEffect) return;

        let targetP = 0;
        let currentP = 0;
        let rafId = 0;
        let lastTime = performance.now();

        const onScroll = () => {
            if (!trackRef.current) return;
            const rect = trackRef.current.getBoundingClientRect();
            const totalScrollable = trackRef.current.offsetHeight - window.innerHeight;
            if (totalScrollable <= 0) return;
            const scrolled = -rect.top;
            targetP = clamp(scrolled / totalScrollable, 0, 1);
        };

        window.addEventListener('scroll', onScroll, { passive: true });
        onScroll();

        const tick = now => {
            const dt = Math.min((now - lastTime) / 1000, 0.05);
            lastTime = now;

            // Exponential damping matching tau physics
            const tau = 0.16;
            const diff = targetP - currentP;
            if (Math.abs(diff) > 0.0004) {
                currentP += diff * (1 - Math.exp(-dt / tau));
                setScrollProgress(currentP);
            } else if (currentP !== targetP) {
                currentP = targetP;
                setScrollProgress(currentP);
            }

            rafId = requestAnimationFrame(tick);
        };

        rafId = requestAnimationFrame(tick);

        return () => {
            window.removeEventListener('scroll', onScroll);
            cancelAnimationFrame(rafId);
        };
    }, [enableScrollEffect]);

    const p = enableScrollEffect ? scrollProgress : 0;

    // 3-PHASE CINEMATIC SCROLL SEQUENCE:
    // Phase 1 (p: 0 -> 0.32): Front view visible first, then tilts up to Top View while smoothly rotating
    // Phase 2 (p: 0.32 -> 0.68): From front view, zoom inside looking at the BACK SIDE of carousel
    // Phase 3 (p: 0.68 -> 1.00): Zoom deeper until the WHO IS THE NEXT PRESIDENT card takes entire screen

    let currentTilt = -5;
    let currentTargetAngle = initialAngle;
    let currentZoom = 1.0;
    let zoomShiftY = 0;
    let dynamicDepthFade = 0.55;
    let dynamicInnerShade = 0.6;

    if (p <= 0.32) {
        // Phase 1: Upright front view (-5deg) tilts forward to Top View (-30deg)
        // while rotating smoothly to position the target card on the back-center
        const t1 = p / 0.32;
        const ease1 = Math.sin((t1 * Math.PI) / 2);
        currentTilt = -5 + (-30 - (-5)) * ease1; // -5 -> -30
        currentTargetAngle = initialAngle + (centerBackAngle - initialAngle) * ease1;
        currentZoom = 1.0;
        zoomShiftY = 0;
        dynamicDepthFade = 0.55;
        dynamicInnerShade = 0.6;
    } else if (p <= 0.68) {
        // Phase 2: Zoom inside on the BACK SIDE of the carousel from the front view
        const t2 = (p - 0.32) / 0.36;
        const ease2 = Math.sin((t2 * Math.PI) / 2);
        currentTilt = -30 + (-12 - (-30)) * ease2; // -30 -> -12
        currentTargetAngle = centerBackAngle;
        currentZoom = 1.0 + Math.pow(t2, 1.35) * 1.45; // 1.0 -> 2.45
        // Shifts cylinder down so front rim moves off-screen and back card centers in view
        zoomShiftY = Math.pow(t2, 1.35) * 165;
        // Brighten the back card by eliminating inner shade and depth fade as we zoom in
        dynamicDepthFade = 0.55 * (1 - ease2);
        dynamicInnerShade = 0.6 + ease2 * 0.4;
    } else {
        // Phase 3: Zoom deeper until the WHO IS THE NEXT PRESIDENT card takes entire screen
        const t3 = (p - 0.68) / 0.32;
        currentTilt = -12 + (0 - (-12)) * t3; // -12 -> 0
        currentTargetAngle = centerBackAngle;
        currentZoom = 2.45 + Math.pow(t3, 1.8) * 5.2; // 2.45 -> 7.65
        zoomShiftY = 165 + t3 * 90;
        dynamicDepthFade = 0;
        dynamicInnerShade = 1.0;
    }

    // Center Title Opacity: visible during front view, top view, and inside look; fades as card takes screen
    const titleOpacity = p < 0.64 ? 1 : Math.max(0, 1 - (p - 0.64) / 0.12);

    // Full Screen Takeover Layer Opacity at the apex of the zoom
    const fullScreenOpacity = p < 0.74 ? 0 : Math.min(1, (p - 0.74) / 0.24);

    return (
        <div
            ref={trackRef}
            style={{
                position: 'relative',
                width: '100%',
                height: enableScrollEffect ? scrollDistance : '100vh',
                backgroundColor: '#000000'
            }}
        >
            <div
                style={{
                    position: enableScrollEffect ? 'sticky' : 'relative',
                    top: 0,
                    left: 0,
                    width: '100%',
                    height: '100vh',
                    backgroundColor: '#000000',
                    color: '#ffffff',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    overflow: 'hidden'
                }}
            >
                {/* Title and Subtitle Overlay matching Screenshot 1 & 2 */}
                {showText && titleOpacity > 0.01 && (
                    <div
                        style={{
                            position: 'absolute',
                            top: '50%',
                            left: '50%',
                            transform: 'translate(-50%, -50%)',
                            zIndex: 10,
                            pointerEvents: 'none',
                            textAlign: 'center',
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            gap: '8px',
                            width: '90%',
                            maxWidth: '850px',
                            userSelect: 'none',
                            opacity: titleOpacity,
                            transition: 'opacity 0.1s linear'
                        }}
                    >
                        <h1
                            style={{
                                fontFamily: '"Playfair Display", Georgia, "Times New Roman", serif',
                                fontSize: 'clamp(28px, 4.5vw, 48px)',
                                fontWeight: 400,
                                color: '#ffffff',
                                letterSpacing: '-0.01em',
                                margin: 0,
                                lineHeight: 1.2,
                                textShadow: '0 2px 24px rgba(0,0,0,0.85)'
                            }}
                        >
                            {title}
                        </h1>
                        <p
                            style={{
                                fontFamily: 'Inter, system-ui, -apple-system, sans-serif',
                                fontSize: 'clamp(13px, 1.4vw, 16px)',
                                fontWeight: 400,
                                color: 'rgba(255, 255, 255, 0.85)',
                                letterSpacing: '0.01em',
                                margin: 0,
                                textShadow: '0 1px 10px rgba(0,0,0,0.8)'
                            }}
                        >
                            {subtitle}
                        </p>
                    </div>
                )}

                {/* 3D Cylinder Carousel Container with dynamic scale & tilt driven by scroll */}
                <div
                    style={{
                        width: '100%',
                        height: '100%',
                        position: 'relative',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        transform: `scale(${currentZoom}) translateY(${zoomShiftY}px)`,
                        transformOrigin: 'center center',
                        willChange: 'transform'
                    }}
                >
                    <CircularCarousel
                        items={items}
                        preset={preset}
                        cardWidth={cardWidth}
                        aspectRatio={aspectRatio}
                        speed={speed}
                        captions={captions}
                        gap={gap}
                        tilt={currentTilt}
                        curve={curve}
                        perspective={perspective}
                        autoplay={autoplay}
                        targetAngle={currentTargetAngle}
                        direction={direction}
                        momentum={momentum}
                        snap={snap}
                        pauseOnHover={pauseOnHover}
                        focusOnClick={focusOnClick}
                        draggable={draggable}
                        parallax={parallax}
                        stretch={stretch}
                        fadeColor={fadeColor}
                        depthFade={dynamicDepthFade}
                        innerShade={dynamicInnerShade}
                        cornerRadius={cornerRadius}
                        {...rest}
                    />
                </div>

                {/* Full Screen Takeover Card: Takes entire screen when zoomed in completely */}
                {fullScreenOpacity > 0.01 && (
                    <div
                        style={{
                            position: 'absolute',
                            inset: 0,
                            width: '100%',
                            height: '100%',
                            zIndex: 30,
                            opacity: fullScreenOpacity,
                            pointerEvents: fullScreenOpacity > 0.85 ? 'auto' : 'none',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            backgroundColor: '#000000',
                            overflow: 'hidden',
                            transition: 'opacity 0.12s linear'
                        }}
                    >
                        <img
                            src={targetCard.src}
                            alt={targetCard.alt}
                            style={{
                                position: 'absolute',
                                inset: 0,
                                width: '100%',
                                height: '100%',
                                objectFit: 'cover',
                                transform: `scale(${1 + (1 - fullScreenOpacity) * 0.08})`,
                                transition: 'transform 0.1s linear'
                            }}
                        />
                        <div
                            style={{
                                position: 'absolute',
                                inset: 0,
                                background:
                                    'radial-gradient(ellipse at center, rgba(0,0,0,0.35) 0%, rgba(0,0,0,0.7) 70%, #000000 100%)'
                            }}
                        />
                        <div
                            style={{
                                position: 'relative',
                                zIndex: 2,
                                textAlign: 'center',
                                padding: '24px',
                                maxWidth: '920px',
                                display: 'flex',
                                flexDirection: 'column',
                                alignItems: 'center',
                                gap: '18px'
                            }}
                        >
                            <div
                                style={{
                                    padding: '6px 18px',
                                    borderRadius: '24px',
                                    border: '1px solid rgba(255, 215, 0, 0.45)',
                                    background: 'rgba(255, 215, 0, 0.12)',
                                    backdropFilter: 'blur(12px)',
                                    WebkitBackdropFilter: 'blur(12px)',
                                    fontSize: '12px',
                                    letterSpacing: '0.22em',
                                    textTransform: 'uppercase',
                                    color: '#ffd700',
                                    fontWeight: 700
                                }}
                            >
                                Exclusive Spotlight
                            </div>
                            <h2
                                style={{
                                    fontFamily: '"Montserrat", "Inter", -apple-system, sans-serif',
                                    fontWeight: 900,
                                    fontSize: 'clamp(38px, 6.8vw, 80px)',
                                    lineHeight: 1.1,
                                    letterSpacing: '0.04em',
                                    textTransform: 'uppercase',
                                    color: '#ffffff',
                                    margin: 0,
                                    textShadow: '0 0 32px rgba(255, 215, 0, 0.55), 0 4px 20px rgba(0,0,0,0.95)'
                                }}
                            >
                                {targetCard.overlayText || 'WHO IS THE NEXT PRESIDENT'}
                            </h2>
                            <div
                                style={{
                                    width: '90px',
                                    height: '3px',
                                    background: 'linear-gradient(90deg, transparent, #ffd700, transparent)',
                                    margin: '6px 0'
                                }}
                            />
                            <p
                                style={{
                                    fontFamily: 'Inter, system-ui, sans-serif',
                                    fontSize: 'clamp(14px, 1.6vw, 18px)',
                                    color: 'rgba(255, 255, 255, 0.85)',
                                    margin: 0,
                                    letterSpacing: '0.02em',
                                    textShadow: '0 2px 10px rgba(0,0,0,0.8)'
                                }}
                            >
                                Scroll up to return to the 3D cylinder view
                            </p>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}

export { CircularCarousel };
