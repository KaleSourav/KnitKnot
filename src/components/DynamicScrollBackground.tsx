import React, { useEffect, useRef, useState } from 'react';

type WinterMotifKind = 'snowflake' | 'crystal' | 'star' | 'flurry';

interface SnowflakeParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  swayDirX: number;
  swayDirY: number;
  drag: number;
  size: number;
  swaySpeed: number;
  swayAmplitude: number;
  swayOffset: number;
  rotation: number;
  rotationSpeed: number;
  twinklePhase: number;
  twinkleSpeed: number;
  baseOpacity: number;
  opacity: number;
  kind: WinterMotifKind;
  variant: 0 | 1;
}

const TOTAL_DURATION_SEC = 3.2;
const FADE_IN_SEC = 0.28;
const FADE_OUT_START_SEC = 2.1;

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
  );
}

/**
 * Festive Christmas snowflake flurry triggered strictly on:
 * 1. Initial website entry (mount)
 * 2. Adding an item to the cart (`knotsnco:cart-added` window event)
 * Snowflakes swoop inward from all edges and corners of the viewport before fading out cleanly.
 */
export const DynamicScrollBackground: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [burstSequence, setBurstSequence] = useState<number>(() =>
    prefersReducedMotion() ? 0 : 1
  );

  // Trigger a fresh snowflake burst whenever any item is added to cart
  useEffect(() => {
    const handleCartAdded = () => {
      if (prefersReducedMotion()) return;
      setBurstSequence((prev) => prev + 1);
    };

    window.addEventListener('knotsnco:cart-added', handleCartAdded);
    return () => {
      window.removeEventListener('knotsnco:cart-added', handleCartAdded);
    };
  }, []);

  useEffect(() => {
    if (burstSequence <= 0) return;
    if (prefersReducedMotion()) {
      setBurstSequence(0);
      return;
    }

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
    const count = isMobile ? 36 : 56;
    const speedScale = isMobile ? 1 : Math.min(1.45, Math.max(1.1, width / 960));
    const particles: SnowflakeParticle[] = [];

    for (let i = 0; i < count; i++) {
      // Distribute evenly across all 4 edges + all 4 corners (8 sectors around the device)
      const sector = i % 8;
      let startX = 0;
      let startY = 0;
      let vx = 0;
      let vy = 0;
      const margin = 16;
      const baseSpd = (1.9 + Math.random() * 2.1) * speedScale;

      if (sector === 0) {
        // Top edge -> downward
        startX = width * (0.08 + Math.random() * 0.84);
        startY = -margin - Math.random() * 16;
        vx = (Math.random() - 0.5) * 1.8 * speedScale;
        vy = baseSpd;
      } else if (sector === 1) {
        // Bottom edge -> rising updraft (snow-globe swirl)
        startX = width * (0.08 + Math.random() * 0.84);
        startY = height + margin + Math.random() * 16;
        vx = (Math.random() - 0.5) * 1.8 * speedScale;
        vy = -baseSpd;
      } else if (sector === 2) {
        // Left edge -> rightward breeze
        startX = -margin - Math.random() * 16;
        startY = height * (0.1 + Math.random() * 0.8);
        vx = baseSpd;
        vy = (Math.random() - 0.5) * 1.6 * speedScale;
      } else if (sector === 3) {
        // Right edge -> leftward breeze
        startX = width + margin + Math.random() * 16;
        startY = height * (0.1 + Math.random() * 0.8);
        vx = -baseSpd;
        vy = (Math.random() - 0.5) * 1.6 * speedScale;
      } else if (sector === 4) {
        // Top-Left corner -> inward down-right
        startX = -margin + Math.random() * (width * 0.14);
        startY = -margin + Math.random() * (height * 0.14);
        vx = baseSpd * (0.72 + Math.random() * 0.35);
        vy = baseSpd * (0.65 + Math.random() * 0.35);
      } else if (sector === 5) {
        // Top-Right corner -> inward down-left
        startX = width + margin - Math.random() * (width * 0.14);
        startY = -margin + Math.random() * (height * 0.14);
        vx = -baseSpd * (0.72 + Math.random() * 0.35);
        vy = baseSpd * (0.65 + Math.random() * 0.35);
      } else if (sector === 6) {
        // Bottom-Left corner -> inward up-right
        startX = -margin + Math.random() * (width * 0.14);
        startY = height + margin - Math.random() * (height * 0.14);
        vx = baseSpd * (0.72 + Math.random() * 0.35);
        vy = -baseSpd * (0.65 + Math.random() * 0.35);
      } else {
        // Bottom-Right corner -> inward up-left
        startX = width + margin - Math.random() * (width * 0.14);
        startY = height + margin - Math.random() * (height * 0.14);
        vx = -baseSpd * (0.72 + Math.random() * 0.35);
        vy = -baseSpd * (0.65 + Math.random() * 0.35);
      }

      // Normalized perpendicular vector so sway oscillates laterally to travel direction
      const mag = Math.hypot(vx, vy) || 1;
      const swayDirX = -vy / mag;
      const swayDirY = vx / mag;

      let kind: WinterMotifKind = 'snowflake';
      const roll = i % 10;
      if (roll === 2 || roll === 7) kind = 'crystal';
      else if (roll === 4 || roll === 9) kind = 'star';
      else if (roll === 6) kind = 'flurry';

      const depth = 0.78 + Math.random() * 0.52;
      const baseSize =
        kind === 'snowflake'
          ? isMobile
            ? 11
            : 13.5
          : kind === 'crystal'
            ? isMobile
              ? 9.5
              : 11.5
            : kind === 'star'
              ? isMobile
                ? 8.5
                : 10
              : isMobile
                ? 4.5
                : 5.5;

      particles.push({
        x: startX,
        y: startY,
        vx,
        vy,
        swayDirX,
        swayDirY,
        drag: 0.992,
        size: baseSize * depth,
        swaySpeed: 1.8 + Math.random() * 1.6,
        swayAmplitude: 0.45 + Math.random() * 0.75,
        swayOffset: Math.random() * Math.PI * 2,
        rotation: Math.random() * Math.PI * 2,
        rotationSpeed: (Math.random() - 0.5) * 0.032,
        twinklePhase: Math.random() * Math.PI * 2,
        twinkleSpeed: 0.05 + Math.random() * 0.06,
        baseOpacity:
          kind === 'flurry' ? 0.72 + Math.random() * 0.22 : 0.85 + Math.random() * 0.15,
        opacity: 0,
        kind,
        variant: (i % 2) as 0 | 1,
      });
    }

    // Intricate 6-arm Christmas snowflake with icy halo + crisp snow-white core so it pops over cream & photos
    const drawSnowflake = (c: CanvasRenderingContext2D, p: SnowflakeParticle) => {
      c.save();
      c.translate(p.x, p.y);
      c.rotate(p.rotation);
      c.lineCap = 'round';
      c.lineJoin = 'round';

      const r = p.size;
      const traceArms = () => {
        c.beginPath();
        for (let arm = 0; arm < 6; arm++) {
          const angle = (arm * Math.PI) / 3;
          const cos = Math.cos(angle);
          const sin = Math.sin(angle);
          const px = -sin;
          const py = cos;

          // Main spine
          c.moveTo(0, 0);
          c.lineTo(cos * r, sin * r);

          // Outer & inner chevron branches
          const b1 = r * 0.44;
          const len1 = r * (p.variant === 0 ? 0.28 : 0.24);
          c.moveTo(cos * b1, sin * b1);
          c.lineTo(cos * (b1 + len1 * 0.72) + px * len1 * 0.72, sin * (b1 + len1 * 0.72) + py * len1 * 0.72);
          c.moveTo(cos * b1, sin * b1);
          c.lineTo(cos * (b1 + len1 * 0.72) - px * len1 * 0.72, sin * (b1 + len1 * 0.72) - py * len1 * 0.72);

          const b2 = r * 0.74;
          const len2 = r * 0.18;
          c.moveTo(cos * b2, sin * b2);
          c.lineTo(cos * (b2 + len2 * 0.7) + px * len2 * 0.7, sin * (b2 + len2 * 0.7) + py * len2 * 0.7);
          c.moveTo(cos * b2, sin * b2);
          c.lineTo(cos * (b2 + len2 * 0.7) - px * len2 * 0.7, sin * (b2 + len2 * 0.7) - py * len2 * 0.7);
        }
      };

      // Pass 1: Cool sky-frost outer aura for high legibility on pale #FBF8CF cream
      c.globalAlpha = p.opacity * 0.65;
      c.strokeStyle = p.variant === 0 ? '#60A5FA' : '#38BDF8';
      c.lineWidth = Math.max(2.2, r * 0.22);
      traceArms();
      c.stroke();

      // Pass 2: Crisp snow-white crystal core
      c.globalAlpha = p.opacity;
      c.strokeStyle = '#FFFFFF';
      c.lineWidth = Math.max(1.2, r * 0.12);
      traceArms();
      c.stroke();

      // Tiny frosted hexagon core
      c.beginPath();
      c.arc(0, 0, r * 0.14, 0, Math.PI * 2);
      c.fillStyle = '#E0F2FE';
      c.fill();
      c.restore();
    };

    // Delicate 6-point ice crystal star with frosted lattice center
    const drawCrystal = (c: CanvasRenderingContext2D, p: SnowflakeParticle) => {
      c.save();
      c.translate(p.x, p.y);
      c.rotate(p.rotation);
      const r = p.size;

      c.beginPath();
      for (let i = 0; i < 6; i++) {
        const angle = (i * Math.PI) / 3;
        const innerAngle = angle + Math.PI / 6;
        const ox = Math.cos(angle) * r;
        const oy = Math.sin(angle) * r;
        const ix = Math.cos(innerAngle) * r * 0.36;
        const iy = Math.sin(innerAngle) * r * 0.36;
        if (i === 0) c.moveTo(ox, oy);
        else c.lineTo(ox, oy);
        c.lineTo(ix, iy);
      }
      c.closePath();

      c.globalAlpha = p.opacity * 0.9;
      c.fillStyle = '#FFFFFF';
      c.fill();
      c.lineWidth = 1.25;
      c.strokeStyle = '#7DD3FC';
      c.stroke();
      c.restore();
    };

    // Warm festive Christmas gold & crimson twinkle star
    const drawChristmasStar = (c: CanvasRenderingContext2D, p: SnowflakeParticle) => {
      c.save();
      c.translate(p.x, p.y);
      c.rotate(p.rotation);
      const pulse = 0.85 + 0.15 * Math.sin(p.twinklePhase);
      c.scale(pulse, pulse);

      const s = p.size;
      c.beginPath();
      c.moveTo(0, -s);
      c.quadraticCurveTo(s * 0.18, -s * 0.18, s, 0);
      c.quadraticCurveTo(s * 0.18, s * 0.18, 0, s);
      c.quadraticCurveTo(-s * 0.18, s * 0.18, -s, 0);
      c.quadraticCurveTo(-s * 0.18, -s * 0.18, 0, -s);
      c.closePath();

      c.globalAlpha = p.opacity * 0.92;
      c.fillStyle = p.variant === 0 ? '#F59E0B' : '#FEF08A';
      c.fill();
      c.lineWidth = 0.85;
      c.strokeStyle = p.variant === 0 ? '#B45309' : '#D97706';
      c.stroke();
      c.restore();
    };

    // Soft frosted winter snow puff
    const drawSnowFlurry = (c: CanvasRenderingContext2D, p: SnowflakeParticle) => {
      c.save();
      c.translate(p.x, p.y);
      c.globalAlpha = p.opacity * 0.88;
      c.beginPath();
      c.arc(0, 0, p.size, 0, Math.PI * 2);
      c.fillStyle = '#FFFFFF';
      c.fill();
      c.lineWidth = 1;
      c.strokeStyle = 'rgba(125, 211, 252, 0.75)';
      c.stroke();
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

      let anyInBounds = false;
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.vx *= Math.pow(p.drag, frameScale);
        p.vy *= Math.pow(p.drag, frameScale);

        const sway = Math.sin(elapsedSec * p.swaySpeed + p.swayOffset) * p.swayAmplitude;
        p.x += (p.vx + p.swayDirX * sway) * frameScale;
        p.y += (p.vy + p.swayDirY * sway) * frameScale;
        p.rotation += p.rotationSpeed * frameScale;
        p.twinklePhase += p.twinkleSpeed * frameScale;
        p.opacity = p.baseOpacity * lifeFactor;

        if (p.y > -80 && p.y < height + 80 && p.x > -80 && p.x < width + 80) {
          anyInBounds = true;
          if (p.opacity > 0.01) {
            if (p.kind === 'crystal') {
              drawCrystal(ctx, p);
            } else if (p.kind === 'star') {
              drawChristmasStar(ctx, p);
            } else if (p.kind === 'flurry') {
              drawSnowFlurry(ctx, p);
            } else {
              drawSnowflake(ctx, p);
            }
          }
        }
      }

      if (elapsedSec >= TOTAL_DURATION_SEC || (elapsedSec > FADE_IN_SEC + 0.6 && !anyInBounds)) {
        ctx.clearRect(0, 0, width, height);
        setBurstSequence(0);
        return;
      }

      animationFrameId = requestAnimationFrame(render);
    };

    animationFrameId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(animationFrameId);
      window.removeEventListener('resize', sizeCanvas);
    };
  }, [burstSequence]);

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

      {/* 2. Christmas Snowflake Flurry (plays only on site entry & cart addition) */}
      {burstSequence > 0 && (
        <canvas
          ref={canvasRef}
          data-testid="christmas-snowflakes-canvas"
          className="fixed inset-0 w-full h-full pointer-events-none select-none z-[60]"
          style={{ width: '100%', height: '100%' }}
          aria-hidden="true"
        />
      )}
    </>
  );
};
