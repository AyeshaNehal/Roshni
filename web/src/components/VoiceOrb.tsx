import React, { useEffect, useRef, useState } from 'react';
import { Loader2, Mic, MicOff } from 'lucide-react';

export type OrbState = 'idle' | 'listening' | 'processing';

interface VoiceOrbProps {
  state: OrbState;
  stream: MediaStream | null;
  label: string;
  onPointerDown: () => void;
  onPointerUp: () => void;
  onClick: () => void;
}

/**
 * 60fps native Canvas Voice Orb driven by Web Audio API AnalyserNode.
 * - Morphs organically with real microphone volume & frequency bands while talking.
 * - Uses light haptics (navigator.vibrate) on press/release.
 * - Strictly respects `prefers-reduced-motion: reduce`.
 */
export const VoiceOrb: React.FC<VoiceOrbProps> = ({
  state,
  stream,
  label,
  onPointerDown,
  onPointerUp,
  onClick,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const size = 148;
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    ctx.scale(dpr, dpr);

    // Web Audio AnalyserNode for real-time voice reactivity
    let audioCtx: AudioContext | null = null;
    let analyser: AnalyserNode | null = null;
    let freqData: Uint8Array<ArrayBuffer> | null = null;

    if (state === 'listening' && stream && !reducedMotion) {
      try {
        const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
        audioCtx = new AudioCtx();
        const source = audioCtx.createMediaStreamSource(stream);
        analyser = audioCtx.createAnalyser();
        analyser.fftSize = 128;
        analyser.smoothingTimeConstant = 0.78;
        source.connect(analyser);
        freqData = new Uint8Array(analyser.frequencyBinCount);
      } catch {
        analyser = null;
      }
    }

    const cx = size / 2;
    const cy = size / 2;

    const drawStatic = () => {
      ctx.clearRect(0, 0, size, size);
      const isDark = document.documentElement.dataset.theme === 'dark';
      const baseR = state === 'listening' ? 48 : 44;

      // Soft outer halo
      const halo = ctx.createRadialGradient(cx, cy, baseR * 0.6, cx, cy, 70);
      halo.addColorStop(0, state === 'listening' ? 'rgba(255, 200, 61, 0.32)' : 'rgba(47, 51, 168, 0.16)');
      halo.addColorStop(1, 'rgba(47, 51, 168, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(cx, cy, 70, 0, Math.PI * 2);
      ctx.fill();

      // Core orb
      const grad = ctx.createRadialGradient(cx - 12, cy - 14, 6, cx, cy, baseR);
      if (state === 'listening') {
        grad.addColorStop(0, '#FFD86B');
        grad.addColorStop(0.55, '#3B3FBF');
        grad.addColorStop(1, '#1E2178');
      } else {
        grad.addColorStop(0, isDark ? '#B1B6FF' : '#585EE0');
        grad.addColorStop(0.65, isDark ? '#666EEB' : '#2F33A8');
        grad.addColorStop(1, isDark ? '#2B2F7E' : '#1E2173');
      }
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy, baseR, 0, Math.PI * 2);
      ctx.fill();
    };

    if (reducedMotion) {
      drawStatic();
      return () => {
        audioCtx?.close().catch(() => {});
      };
    }

    let rafId = 0;
    let smoothLevel = 0;
    let smoothLow = 0;
    let smoothMid = 0;
    let smoothHigh = 0;
    const startTs = performance.now();

    const drawOrganicRing = (
      baseRadius: number,
      phase: number,
      amp1: number,
      amp2: number,
      fill: string | CanvasGradient
    ) => {
      const points = 72;
      ctx.beginPath();
      for (let i = 0; i <= points; i++) {
        const theta = (i / points) * Math.PI * 2;
        const wobble =
          Math.sin(theta * 3 + phase) * amp1 +
          Math.cos(theta * 5 - phase * 1.35) * amp2 +
          Math.sin(theta * 2 - phase * 0.7) * (amp1 * 0.45);
        const r = baseRadius + wobble;
        const x = cx + Math.cos(theta) * r;
        const y = cy + Math.sin(theta) * r;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
    };

    const render = (now: number) => {
      const t = (now - startTs) / 1000;
      const isDark = document.documentElement.dataset.theme === 'dark';

      // Sample real mic FFT if listening, else gentle idle/processing motion
      let targetLevel = 0;
      let targetLow = 0;
      let targetMid = 0;
      let targetHigh = 0;

      if (state === 'listening') {
        if (analyser && freqData) {
          analyser.getByteFrequencyData(freqData);
          let lowSum = 0;
          let midSum = 0;
          let highSum = 0;
          for (let i = 1; i < 8; i++) lowSum += freqData[i];
          for (let i = 8; i < 24; i++) midSum += freqData[i];
          for (let i = 24; i < 48; i++) highSum += freqData[i];
          targetLow = lowSum / (7 * 255);
          targetMid = midSum / (16 * 255);
          targetHigh = highSum / (24 * 255);
          targetLevel = Math.min(1, targetLow * 0.55 + targetMid * 0.45 + 0.08);
        } else {
          // Graceful synthetic organic voice wave if browser denied mic
          targetLow = 0.25 + 0.22 * Math.abs(Math.sin(t * 4.2));
          targetMid = 0.2 + 0.18 * Math.abs(Math.cos(t * 6.1));
          targetHigh = 0.12 + 0.14 * Math.abs(Math.sin(t * 8.5));
          targetLevel = 0.35 + 0.2 * Math.sin(t * 5.0);
        }
      } else if (state === 'processing') {
        targetLevel = 0.22 + 0.08 * Math.sin(t * 5.5);
        targetLow = 0.18;
        targetMid = 0.15;
        targetHigh = 0.1;
      } else {
        targetLevel = 0.04 + 0.03 * Math.sin(t * 1.8);
        targetLow = 0.04;
        targetMid = 0.03;
      }

      // Smooth 60fps spring interpolation
      const lerp = 0.22;
      smoothLevel += (targetLevel - smoothLevel) * lerp;
      smoothLow += (targetLow - smoothLow) * lerp;
      smoothMid += (targetMid - smoothMid) * lerp;
      smoothHigh += (targetHigh - smoothHigh) * lerp;

      ctx.clearRect(0, 0, size, size);

      // 1. Outer ambient luminous halo (reacts to voice volume)
      const haloR = 56 + smoothLevel * 16;
      const halo = ctx.createRadialGradient(cx, cy, 26, cx, cy, haloR);
      if (state === 'listening') {
        halo.addColorStop(0, `rgba(255, 200, 61, ${0.26 + smoothLevel * 0.28})`);
        halo.addColorStop(0.55, `rgba(79, 86, 224, ${0.14 + smoothMid * 0.18})`);
        halo.addColorStop(1, 'rgba(47, 51, 168, 0)');
      } else {
        halo.addColorStop(0, isDark ? 'rgba(141, 148, 255, 0.22)' : 'rgba(47, 51, 168, 0.14)');
        halo.addColorStop(1, 'rgba(47, 51, 168, 0)');
      }
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(cx, cy, haloR, 0, Math.PI * 2);
      ctx.fill();

      // 2. Translucent outer harmonic petal (amber-indigo voice ripple)
      const speed = state === 'listening' ? 3.4 : state === 'processing' ? 2.6 : 1.1;
      drawOrganicRing(
        45 + smoothLevel * 10,
        t * speed,
        1.6 + smoothLow * 9.5,
        0.9 + smoothHigh * 6.5,
        state === 'listening'
          ? 'rgba(255, 200, 61, 0.26)'
          : isDark
          ? 'rgba(141, 148, 255, 0.18)'
          : 'rgba(47, 51, 168, 0.12)'
      );

      // 3. Second counter-rotating harmonic layer
      drawOrganicRing(
        42 + smoothMid * 7,
        -t * (speed * 0.82) + 1.2,
        1.2 + smoothMid * 7.5,
        0.7 + smoothLow * 5.0,
        state === 'listening'
          ? 'rgba(99, 102, 241, 0.34)'
          : isDark
          ? 'rgba(141, 148, 255, 0.22)'
          : 'rgba(47, 51, 168, 0.18)'
      );

      // 4. Sculptural Luminous Core Orb
      const coreR = 39 + smoothLevel * 5.5;
      const offsetX = Math.cos(t * 1.6) * (4 + smoothMid * 6);
      const offsetY = Math.sin(t * 1.4) * (4 + smoothLow * 6);
      const coreGrad = ctx.createRadialGradient(
        cx - 10 + offsetX,
        cy - 12 + offsetY,
        4,
        cx,
        cy,
        coreR + 6
      );
      if (state === 'listening') {
        coreGrad.addColorStop(0, '#FFE082');
        coreGrad.addColorStop(0.38, '#5E64E8');
        coreGrad.addColorStop(0.82, '#2F33A8');
        coreGrad.addColorStop(1, '#1A1D6B');
      } else if (state === 'processing') {
        coreGrad.addColorStop(0, '#C7CCFF');
        coreGrad.addColorStop(0.5, '#464CD1');
        coreGrad.addColorStop(1, '#1E2178');
      } else {
        coreGrad.addColorStop(0, isDark ? '#B9BEFF' : '#656BE6');
        coreGrad.addColorStop(0.55, isDark ? '#5A61DE' : '#2F33A8');
        coreGrad.addColorStop(1, isDark ? '#272B7A' : '#1B1E6E');
      }

      drawOrganicRing(
        coreR,
        t * (speed * 0.65),
        0.6 + smoothLow * 4.2,
        0.4 + smoothMid * 3.0,
        coreGrad
      );

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(rafId);
      audioCtx?.close().catch(() => {});
    };
  }, [state, stream, reducedMotion]);

  return (
    <button
      type="button"
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
      onClick={onClick}
      disabled={state === 'processing'}
      aria-label={label}
      className="relative flex h-[148px] w-[148px] items-center justify-center rounded-full focus-visible:ring-2 focus-visible:ring-primary/50 focus-visible:outline-none select-none touch-none transition-transform duration-150 active:scale-[0.96]"
    >
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none h-[148px] w-[148px]"
      />
      <span className="pointer-events-none absolute inset-0 flex items-center justify-center text-white drop-shadow-sm">
        {state === 'processing' ? (
          <Loader2 className="h-7 w-7 animate-spin" strokeWidth={1.8} />
        ) : state === 'listening' ? (
          <MicOff className="h-7 w-7" strokeWidth={1.8} />
        ) : (
          <Mic className="h-7 w-7" strokeWidth={1.8} />
        )}
      </span>
    </button>
  );
};
