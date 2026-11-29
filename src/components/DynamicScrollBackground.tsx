import React, { useEffect, useRef, useState } from 'react';

interface PetalParticle {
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
  palette: [string, string];
  kind: 'petal' | 'blossom';
}

interface DynamicScrollBackgroundProps {
  triggerKey?: number | string;
}

const TOTAL_DURATION_SEC = 2.8;
const FADE_IN_SEC = 0.2;
const FADE_OUT_START_SEC = 1.85;

const PETAL_PALETTES: Array<[string, string]> = [
  ['#F472B6', '#FDA4AF'], // Rose pink
  ['#FB7185', '#FECDD3'], // Soft blush
  ['#FBBF24', '#FDE68A'], // Marigold honey
  ['#F59E0B', '#FED7AA'], // Warm peach
  ['#F9A8D4', '#FCE7F3'], // Pastel peony
];

/**
 * Welcoming petal shower triggered briefly on page entry, then stops cleanly.
 * Static soft ambient glows remain underneath at zero ongoing animation cost.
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

  // Activate a welcoming burst each time triggerKey increments (page open)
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
    let dpr = width < 768
      ? Math.min(window.devicePixelRatio || 1, 1.5)
      : Math.min(window.devicePixelRatio || 1, 2);

    const sizeCanvas = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = width < 768
        ? Math.min(window.devicePixelRatio || 1, 1.5)
        : Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    sizeCanvas();
    window.addEventListener('resize', sizeCanvas);

    const isMobile = width < 768;
    const petalCount = isMobile ? 24 : 38;
    const petals: PetalParticle[] = [];

    for (let i = 0; i < petalCount; i++) {
      // Three balanced launch groups: left corner toss, right corner toss, and upper crown drift
      const originRoll = i % 3;
      let startX = 0;
      let startY = 0;
      let vx = 0;
      let vy = 0;

      if (originRoll === 0) {
        // Left welcoming handful tossed softly right & up-to-down
        startX = -10 + Math.random() * (width * 0.22);
        startY = height * (0.04 + Math.random() * 0.18);
        vx = (isMobile ? 2.1 : 3.2) + Math.random() * (isMobile ? 2.2 : 3.8);
        vy = -2.2 + Math.random() * 2.0;
      } else if (originRoll === 1) {
        // Right welcoming handful tossed softly left & up-to-down
        startX = width + 10 - Math.random() * (width * 0.22);
        startY = height * (0.04 + Math.random() * 0.18);
        vx = -((isMobile ? 2.1 : 3.2) + Math.random() * (isMobile ? 2.2 : 3.8));
        vy = -2.2 + Math.random() * 2.0;
      } else {
        // Top crown gentle greeting sprinkle
        startX = width * (0.12 + Math.random() * 0.76);
        startY = -12 - Math.random() * 24;
        vx = (Math.random() - 0.5) * 2.2;
        vy = 0.8 + Math.random() * 1.8;
      }

      const depth = 0.72 + Math.random() * 0.52;
      const isBlossom = i % 6 === 0;
      petals.push({
        x: startX,
        y: startY,
        vx,
        vy,
        gravity: 0.048 + Math.random() * 0.032,
        drag: 0.985,
        terminalVy: (1.7 + Math.random() * 1.4) * depth,
        size: (isBlossom ? 9.5 : 10.5) * depth,
        swaySpeed: 1.8 + Math.random() * 1.8,
        swayAmplitude: 0.35 + Math.random() * 0.65,
        swayOffset: Math.random() * Math.PI * 2,
        rotation: Math.random() * Math.PI * 2,
        rotationSpeed: (Math.random() - 0.5) * 0.06,
        flipAngle: Math.random() * Math.PI,
        flipSpeed: 0.03 + Math.random() * 0.04,
        baseOpacity: 0.62 + Math.random() * 0.28,
        opacity: 0,
        palette: PETAL_PALETTES[Math.floor(Math.random() * PETAL_PALETTES.length)],
        kind: isBlossom ? 'blossom' : 'petal',
      });
    }

    const drawPetal = (c: CanvasRenderingContext2D, p: PetalParticle) => {
      c.save();
      c.translate(p.x, p.y);
      c.rotate(p.rotation);
      const scaleY = Math.cos(p.flipAngle);
      c.scale(1, Math.abs(scaleY) < 0.14 ? 0.14 : scaleY);

      c.beginPath();
      c.moveTo(0, -p.size);
      c.bezierCurveTo(p.size * 0.8, -p.size * 0.4, p.size * 0.8, p.size * 0.5, 0, p.size);
      c.bezierCurveTo(-p.size * 0.8, p.size * 0.5, -p.size * 0.8, -p.size * 0.4, 0, -p.size);

      const grad = c.createLinearGradient(0, -p.size, 0, p.size);
      grad.addColorStop(0, p.palette[0]);
      grad.addColorStop(1, p.palette[1]);
      c.fillStyle = grad;
      c.globalAlpha = p.opacity;
      c.fill();

      c.beginPath();
      c.moveTo(0, -p.size * 0.65);
      c.lineTo(0, p.size * 0.55);
      c.strokeStyle = 'rgba(255, 255, 255, 0.45)';
      c.lineWidth = 0.9;
      c.stroke();
      c.restore();
    };

    const drawBlossom = (c: CanvasRenderingContext2D, p: PetalParticle) => {
      c.save();
      c.translate(p.x, p.y);
      c.rotate(p.rotation);
      c.globalAlpha = p.opacity;

      const r = p.size * 0.52;
      const petalR = r * 0.62;
      for (let i = 0; i < 5; i++) {
        const angle = (i * Math.PI * 2) / 5;
        c.beginPath();
        c.arc(Math.cos(angle) * r, Math.sin(angle) * r, petalR, 0, Math.PI * 2);
        c.fillStyle = '#FFFDF8';
        c.fill();
        c.strokeStyle = 'rgba(100, 22, 35, 0.14)';
        c.lineWidth = 0.75;
        c.stroke();
      }

      c.beginPath();
      c.arc(0, 0, r * 0.5, 0, Math.PI * 2);
      c.fillStyle = '#FBBF24';
      c.fill();
      c.restore();
    };

    const startTime = performance.now();
    let prevTime = startTime;

    const render = (now: number) => {
      const elapsedSec = (now - startTime) / 1000;
      // 60fps-normalized step so petal speed matches across 60Hz and 120Hz displays
      const frameScale = Math.min(2.5, Math.max(0.25, ((now - prevTime) / 1000) * 60));
      prevTime = now;

      ctx.clearRect(0, 0, width, height);

      const enterFactor = Math.min(1, 0.12 + elapsedSec / FADE_IN_SEC);
      const exitFactor =
        elapsedSec <= FADE_OUT_START_SEC
          ? 1
          : Math.max(
              0,
              1 - (elapsedSec - FADE_OUT_START_SEC) / (TOTAL_DURATION_SEC - FADE_OUT_START_SEC)
            );
      const lifeFactor = enterFactor * exitFactor;

      let anyInViewport = false;
      for (let i = 0; i < petals.length; i++) {
        const p = petals[i];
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
            if (p.kind === 'blossom') {
              drawBlossom(ctx, p);
            } else {
              drawPetal(ctx, p);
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
      {/* 1. Background Ambient Pastel Glows (static z-0 layer, zero distractors) */}
      <div
        className="fixed inset-0 w-full h-full pointer-events-none select-none overflow-hidden z-0"
        aria-hidden="true"
      >
        <div className="absolute top-[5%] -left-[10%] w-[320px] sm:w-[600px] h-[320px] sm:h-[600px] rounded-full bg-[#FCE8ED]/40 blur-[40px] sm:blur-[90px] transform-gpu" />
        <div className="absolute top-[35%] -right-[12%] w-[300px] sm:w-[580px] h-[300px] sm:h-[580px] rounded-full bg-[#FEF9C3]/35 blur-[40px] sm:blur-[100px] transform-gpu" />
        <div className="absolute top-[65%] -left-[8%] w-[320px] sm:w-[620px] h-[320px] sm:h-[620px] rounded-full bg-[#F3E8FF]/30 blur-[40px] sm:blur-[95px] transform-gpu" />
        <div className="absolute top-[88%] -right-[10%] w-[280px] sm:w-[550px] h-[280px] sm:h-[550px] rounded-full bg-[#FFEDD5]/30 blur-[40px] sm:blur-[90px] transform-gpu" />
      </div>

      {/* 2. One-Shot Welcoming Petal Shower on Page Open (unmounts automatically after stopping) */}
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
