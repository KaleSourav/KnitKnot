import React, { useEffect, useRef, useState } from 'react';

type MotifKind = 'petal' | 'floret' | 'sparkle';

interface BotanicalParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  gravity: number;
  drag: number;
  terminalVy: number;
  size: number;
  swaySpeed: number;
  swayAmplitude: number;
  swayOffset: number;
  rotation: number;
  rotationSpeed: number;
  flipAngle: number;
  flipSpeed: number;
  baseOpacity: number;
  opacity: number;
  palette: [string, string, string];
  kind: MotifKind;
  curve: number;
}

interface DynamicScrollBackgroundProps {
  triggerKey?: number | string;
}

const TOTAL_DURATION_SEC = 3.1;
const FADE_IN_SEC = 0.35;
const FADE_OUT_START_SEC = 1.95;

// Warm Knotsnco heirloom palette: [primary, highlight/tip, stitch accent]
const ARTISAN_PALETTES: Array<[string, string, string]> = [
  ['#EE9DB3', '#FBE0E7', '#811B2B'], // Dusty rose
  ['#F6C453', '#FFF0BA', '#9A5B13'], // Butter marigold
  ['#F4B6C2', '#FFF5F7', '#9F3248'], // Soft peony
  ['#FAD4C0', '#FFF7F2', '#B45309'], // Warm apricot
  ['#DF7A8E', '#F9CED8', '#641623'], // Burgundy blush
];

/**
 * Refined boutique botanical welcome flutter triggered briefly on page entry.
 * Uses stitched crochet petals, scalloped daisy florets, and delicate gold sparkles
 * along graceful side/crown arcs so text remains legible and effortless.
 */
export const DynamicScrollBackground: React.FC<DynamicScrollBackgroundProps> = ({
  triggerKey = 1,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isBurstActive, setIsBurstActive] = useState<boolean>(() => {
    if (typeof window !== 'undefined' && window.matchMedia) {
      return !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    }
    return true;
  });

  useEffect(() => {
    if (typeof window !== 'undefined' && window.matchMedia) {
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        setIsBurstActive(false);
        return;
      }
    }
    setIsBurstActive(true);
  }, [triggerKey]);

  useEffect(() => {
    if (!isBurstActive) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationFrameId = 0;
    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr =
      width < 768
        ? Math.min(window.devicePixelRatio || 1, 1.5)
        : Math.min(window.devicePixelRatio || 1, 2);

    const sizeCanvas = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr =
        width < 768
          ? Math.min(window.devicePixelRatio || 1, 1.5)
          : Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    sizeCanvas();
    window.addEventListener('resize', sizeCanvas);

    const isMobile = width < 768;
    const count = isMobile ? 18 : 28;
    const particles: BotanicalParticle[] = [];

    for (let i = 0; i < count; i++) {
      // Favor graceful left/right framing arcs plus a light high mist across top
      const lane = i % 5;
      let startX = 0;
      let startY = 0;
      let vx = 0;
      let vy = 0;

      if (lane === 0 || lane === 1) {
        // Left soft breeze drifting diagonally across top-left frame
        startX = width * (0.01 + Math.random() * 0.24);
        startY = height * (0.04 + Math.random() * 0.16);
        vx = (isMobile ? 1.4 : 2.2) + Math.random() * 1.8;
        vy = -1.2 + Math.random() * 1.4;
      } else if (lane === 2 || lane === 3) {
        // Right soft breeze drifting diagonally across top-right frame
        startX = width * (0.75 + Math.random() * 0.24);
        startY = height * (0.04 + Math.random() * 0.16);
        vx = -((isMobile ? 1.4 : 2.2) + Math.random() * 1.8);
        vy = -1.2 + Math.random() * 1.4;
      } else {
        // Sparse upper crown cascade
        startX = width * (0.18 + Math.random() * 0.64);
        startY = -10 - Math.random() * 18;
        vx = (Math.random() - 0.5) * 1.4;
        vy = 0.6 + Math.random() * 1.1;
      }

      const depth = 0.72 + Math.random() * 0.58;
      let kind: MotifKind = 'petal';
      if (i % 7 === 0) kind = 'floret';
      else if (i % 5 === 0) kind = 'sparkle';

      const baseSize =
        kind === 'floret' ? 9.5 : kind === 'sparkle' ? 6.5 : 10.2;

      particles.push({
        x: startX,
        y: startY,
        vx,
        vy,
        gravity: 0.032 + Math.random() * 0.022,
        drag: 0.986,
        terminalVy: (1.25 + Math.random() * 0.95) * depth,
        size: baseSize * depth,
        swaySpeed: 1.5 + Math.random() * 1.4,
        swayAmplitude: 0.35 + Math.random() * 0.55,
        swayOffset: Math.random() * Math.PI * 2,
        rotation: Math.random() * Math.PI * 2,
        rotationSpeed: (Math.random() - 0.5) * 0.045,
        flipAngle: Math.random() * Math.PI,
        flipSpeed: 0.026 + Math.random() * 0.032,
        baseOpacity: kind === 'sparkle' ? 0.52 + Math.random() * 0.25 : 0.48 + Math.random() * 0.28,
        opacity: 0,
        palette: ARTISAN_PALETTES[Math.floor(Math.random() * ARTISAN_PALETTES.length)],
        kind,
        curve: (Math.random() - 0.5) * 0.5,
      });
    }

    // Soft cupped rose/peony petal with delicate scalloped edge & yarn stitch rib
    const drawStitchedPetal = (c: CanvasRenderingContext2D, p: BotanicalParticle) => {
      c.save();
      c.translate(p.x, p.y);
      c.rotate(p.rotation);
      const tilt = Math.cos(p.flipAngle);
      c.scale(1, Math.abs(tilt) < 0.22 ? 0.22 : tilt);

      const s = p.size;
      const swayShift = p.curve * s;

      c.beginPath();
      c.moveTo(0, s * 0.85);
      c.bezierCurveTo(
        -s * 0.95,
        s * 0.45,
        -s * 0.95,
        -s * 0.55,
        -s * 0.22 + swayShift,
        -s * 0.92
      );
      c.quadraticCurveTo(swayShift, -s * 0.72, s * 0.22 + swayShift, -s * 0.92);
      c.bezierCurveTo(
        s * 0.95,
        -s * 0.55,
        s * 0.95,
        s * 0.45,
        0,
        s * 0.85
      );
      c.closePath();

      const grad = c.createLinearGradient(0, -s, 0, s * 0.85);
      grad.addColorStop(0, p.palette[1]);
      grad.addColorStop(1, p.palette[0]);

      c.globalAlpha = p.opacity;
      c.fillStyle = grad;
      c.fill();

      // Delicate crochet stitch rib along center
      c.beginPath();
      c.setLineDash([1.8, 2]);
      c.moveTo(0, s * 0.55);
      c.quadraticCurveTo(swayShift * 0.45, -s * 0.1, swayShift * 0.65, -s * 0.58);
      c.strokeStyle = p.palette[2];
      c.globalAlpha = p.opacity * 0.26;
      c.lineWidth = 0.85;
      c.stroke();
      c.setLineDash([]);
      c.restore();
    };

    // Knotted 6-petal cream crochet floret with warm golden center
    const drawCrochetFloret = (c: CanvasRenderingContext2D, p: BotanicalParticle) => {
      c.save();
      c.translate(p.x, p.y);
      c.rotate(p.rotation);
      c.globalAlpha = p.opacity * 0.9;

      const r = p.size * 0.56;
      const petalW = r * 0.52;
      const petalH = r * 0.85;

      for (let i = 0; i < 6; i++) {
        c.save();
        c.rotate((i * Math.PI * 2) / 6);
        c.beginPath();
        c.ellipse(0, -r * 0.88, petalW, petalH, 0, 0, Math.PI * 2);
        c.fillStyle = '#FFFDF6';
        c.fill();
        c.strokeStyle = 'rgba(100, 22, 35, 0.16)';
        c.lineWidth = 0.75;
        c.stroke();
        c.restore();
      }

      // Warm golden yarn knot center
      c.beginPath();
      c.arc(0, 0, r * 0.52, 0, Math.PI * 2);
      c.fillStyle = '#F7BE44';
      c.fill();
      c.strokeStyle = 'rgba(129, 27, 43, 0.25)';
      c.lineWidth = 0.7;
      c.stroke();
      c.restore();
    };

    // Tiny 4-point handmade butter-gold star glint
    const drawSparkle = (c: CanvasRenderingContext2D, p: BotanicalParticle) => {
      c.save();
      c.translate(p.x, p.y);
      c.rotate(p.rotation);
      const pulse = 0.82 + 0.18 * Math.sin(p.flipAngle * 2);
      c.scale(pulse, pulse);
      c.globalAlpha = p.opacity * 0.8;

      const s = p.size * 0.9;
      c.beginPath();
      c.moveTo(0, -s);
      c.quadraticCurveTo(s * 0.15, -s * 0.15, s, 0);
      c.quadraticCurveTo(s * 0.15, s * 0.15, 0, s);
      c.quadraticCurveTo(-s * 0.15, s * 0.15, -s, 0);
      c.quadraticCurveTo(-s * 0.15, -s * 0.15, 0, -s);
      c.closePath();

      c.fillStyle = '#F7BE44';
      c.fill();
      c.restore();
    };

    const startTime = performance.now();
    let prevTime = startTime;

    const render = (now: number) => {
      const elapsedSec = (now - startTime) / 1000;
      const frameScale = Math.min(2.5, Math.max(0.25, ((now - prevTime) / 1000) * 60));
      prevTime = now;

      ctx.clearRect(0, 0, width, height);

      const enterFactor = Math.min(1, elapsedSec / FADE_IN_SEC);
      const exitFactor =
        elapsedSec <= FADE_OUT_START_SEC
          ? 1
          : Math.max(
              0,
              1 - (elapsedSec - FADE_OUT_START_SEC) / (TOTAL_DURATION_SEC - FADE_OUT_START_SEC)
            );
      const lifeFactor = enterFactor * exitFactor;

      let anyInViewport = false;
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.vx *= Math.pow(p.drag, frameScale);
        p.vy = Math.min(p.terminalVy, p.vy + p.gravity * frameScale);

        const sway = Math.sin(elapsedSec * p.swaySpeed + p.swayOffset) * p.swayAmplitude;
        p.x += (p.vx + sway) * frameScale;
        p.y += p.vy * frameScale;
        p.rotation += p.rotationSpeed * frameScale;
        p.flipAngle += p.flipSpeed * frameScale;
        p.opacity = p.baseOpacity * lifeFactor;

        if (p.y < height + 40 && p.x > -60 && p.x < width + 60) {
          anyInViewport = true;
          if (p.opacity > 0.01) {
            if (p.kind === 'floret') {
              drawCrochetFloret(ctx, p);
            } else if (p.kind === 'sparkle') {
              drawSparkle(ctx, p);
            } else {
              drawStitchedPetal(ctx, p);
            }
          }
        }
      }

      if (elapsedSec >= TOTAL_DURATION_SEC || (elapsedSec > FADE_IN_SEC && !anyInViewport)) {
        ctx.clearRect(0, 0, width, height);
        setIsBurstActive(false);
        return;
      }

      animationFrameId = requestAnimationFrame(render);
    };

    animationFrameId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(animationFrameId);
      window.removeEventListener('resize', sizeCanvas);
    };
  }, [isBurstActive, triggerKey]);

  return (
    <>
      {/* 1. Background Ambient Pastel Glows (static z-0 layer beneath main content) */}
      <div
        className="fixed inset-0 w-full h-full pointer-events-none select-none overflow-hidden z-0"
        aria-hidden="true"
      >
        <div className="absolute top-[5%] -left-[10%] w-[320px] sm:w-[600px] h-[320px] sm:h-[600px] rounded-full bg-[#FCE8ED]/40 blur-[40px] sm:blur-[90px] transform-gpu" />
        <div className="absolute top-[35%] -right-[12%] w-[300px] sm:w-[580px] h-[300px] sm:h-[580px] rounded-full bg-[#FEF9C3]/35 blur-[40px] sm:blur-[100px] transform-gpu" />
        <div className="absolute top-[65%] -left-[8%] w-[320px] sm:w-[620px] h-[320px] sm:h-[620px] rounded-full bg-[#F3E8FF]/30 blur-[40px] sm:blur-[95px] transform-gpu" />
        <div className="absolute top-[88%] -right-[10%] w-[280px] sm:w-[550px] h-[280px] sm:h-[550px] rounded-full bg-[#FFEDD5]/30 blur-[40px] sm:blur-[90px] transform-gpu" />
      </div>

      {/* 2. One-Shot Welcoming Crochet Botanical Flutter on Page Open */}
      {isBurstActive && (
        <canvas
          ref={canvasRef}
          data-testid="welcome-petals-canvas"
          className="fixed inset-0 w-full h-full pointer-events-none select-none z-20"
          style={{ width: '100%', height: '100%' }}
          aria-hidden="true"
        />
      )}
    </>
  );
};
