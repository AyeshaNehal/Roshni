import React, { useEffect, useRef, useState } from 'react';

interface PullCordSwitchProps {
  theme: 'light' | 'dark';
  onToggle: () => void;
}

function haptic(pattern: number | number[]): void {
  try {
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate(pattern);
    }
  } catch {
    // ignore unsupported browsers
  }
}

/**
 * 60fps Spring-Physics Pull-Cord Light Switch for Roshni ("Light").
 * - Pull down (drag) or tap/keyboard-activate to toggle Light ↔ Dark mode.
 * - Real damped harmonic spring rebound at 60fps.
 * - Light haptics on grab, threshold click, and release.
 * - Respects `prefers-reduced-motion: reduce`.
 */
export const PullCordSwitch: React.FC<PullCordSwitchProps> = ({ theme, onToggle }) => {
  const [pullY, setPullY] = useState(0);
  const [swingX, setSwingX] = useState(0);
  const [reducedMotion, setReducedMotion] = useState(false);

  const draggingRef = useRef(false);
  const startYRef = useRef(0);
  const startXRef = useRef(0);
  const triggeredRef = useRef(false);
  const pulledDistanceRef = useRef(0);

  // Spring physics state
  const yRef = useRef(0);
  const vyRef = useRef(0);
  const xRef = useRef(0);
  const vxRef = useRef(0);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);

  const stopSpring = () => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  };

  const startSpringRebound = () => {
    stopSpring();
    if (reducedMotion) {
      yRef.current = 0;
      xRef.current = 0;
      setPullY(0);
      setSwingX(0);
      return;
    }

    const stiffness = 260;
    const damping = 16;
    let lastTs = performance.now();

    const step = (now: number) => {
      const dt = Math.min(0.032, (now - lastTs) / 1000);
      lastTs = now;

      // Vertical spring
      const fy = -stiffness * yRef.current - damping * vyRef.current;
      vyRef.current += fy * dt;
      yRef.current += vyRef.current * dt;

      // Gentle horizontal pendulum sway
      const fx = -140 * xRef.current - 9 * vxRef.current;
      vxRef.current += fx * dt;
      xRef.current += vxRef.current * dt;

      setPullY(yRef.current);
      setSwingX(xRef.current);

      if (
        Math.abs(yRef.current) < 0.15 &&
        Math.abs(vyRef.current) < 0.4 &&
        Math.abs(xRef.current) < 0.15 &&
        Math.abs(vxRef.current) < 0.4
      ) {
        yRef.current = 0;
        vyRef.current = 0;
        xRef.current = 0;
        vxRef.current = 0;
        setPullY(0);
        setSwingX(0);
        rafRef.current = null;
        return;
      }

      rafRef.current = requestAnimationFrame(step);
    };

    rafRef.current = requestAnimationFrame(step);
  };

  useEffect(() => () => stopSpring(), []);

  const animateTapPull = () => {
    haptic([12, 22, 16]);
    onToggle();
    if (reducedMotion) return;
    stopSpring();
    yRef.current = 24;
    vyRef.current = 120;
    xRef.current = 3;
    vxRef.current = 18;
    setPullY(24);
    setSwingX(3);
    startSpringRebound();
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    stopSpring();
    draggingRef.current = true;
    triggeredRef.current = false;
    pulledDistanceRef.current = 0;
    startYRef.current = e.clientY;
    startXRef.current = e.clientX;
    haptic(8);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!draggingRef.current) return;
    const rawDy = Math.max(0, e.clientY - startYRef.current);
    // Soft rubber-band resistance up to 44px
    const dy = rawDy < 34 ? rawDy : 34 + (rawDy - 34) * 0.35;
    const clampedDy = Math.min(46, dy);
    const dx = Math.max(-14, Math.min(14, (e.clientX - startXRef.current) * 0.4));

    pulledDistanceRef.current = Math.max(pulledDistanceRef.current, clampedDy);
    yRef.current = clampedDy;
    xRef.current = dx;
    setPullY(clampedDy);
    setSwingX(dx);

    if (clampedDy >= 24 && !triggeredRef.current) {
      triggeredRef.current = true;
      haptic([14, 24, 18]);
      onToggle();
    }
  };

  const handlePointerUp = () => {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    // If user simply clicked/tapped without dragging past threshold, run tap-pull
    if (!triggeredRef.current && pulledDistanceRef.current < 8) {
      animateTapPull();
      return;
    }
    startSpringRebound();
  };

  const isLight = theme === 'light';
  const cordHeight = 20 + Math.max(0, pullY);

  return (
    <div className="relative flex h-10 w-10 items-start justify-center overflow-visible">
      <button
        type="button"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            animateTapPull();
          }
        }}
        aria-label={isLight ? 'Pull cord to switch to dark mode' : 'Pull cord to switch to light mode'}
        title={isLight ? 'Pull cord · Dark mode' : 'Pull cord · Light mode'}
        className="group relative flex flex-col items-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 rounded-full px-2 pt-0 pb-2 touch-none select-none cursor-grab active:cursor-grabbing"
      >
        {/* Top brass ceiling socket */}
        <span
          aria-hidden="true"
          className="h-1.5 w-4 rounded-b-full bg-ink/25 dark:bg-ink/35"
        />

        {/* Dynamic SVG cord + glowing pendant bead */}
        <svg
          width="28"
          height={Math.max(44, cordHeight + 24)}
          viewBox={`0 0 28 ${Math.max(44, cordHeight + 24)}`}
          className="overflow-visible pointer-events-none"
          aria-hidden="true"
        >
          {/* Cord line with gentle curve when swung */}
          <path
            d={`M 14 0 Q ${14 + swingX * 0.45} ${cordHeight * 0.55} ${14 + swingX} ${cordHeight}`}
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            fill="none"
            className="text-muted group-hover:text-ink transition-colors"
          />

          {/* Soft glow halo when light is ON */}
          {isLight && (
            <circle
              cx={14 + swingX}
              cy={cordHeight + 7}
              r="11"
              fill="rgba(255, 200, 61, 0.28)"
            />
          )}

          {/* Sculptural pendant pull-bead */}
          <ellipse
            cx={14 + swingX}
            cy={cordHeight + 7}
            rx="5.2"
            ry="6.8"
            fill={isLight ? '#F5B02E' : '#585F94'}
            stroke={isLight ? '#C98A1A' : '#8D94FF'}
            strokeWidth="1.3"
          />

          {/* Specular highlight dot on bead */}
          <circle
            cx={12.3 + swingX}
            cy={cordHeight + 4.8}
            r="1.4"
            fill={isLight ? '#FFF7D6' : 'rgba(255,255,255,0.45)'}
          />
        </svg>
      </button>
    </div>
  );
};
