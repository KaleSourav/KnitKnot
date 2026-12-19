import { useEffect, useRef, useState } from 'react';
import { RotateCcw, Sparkles } from 'lucide-react';
import * as THREE from 'three';
import { createKnotsncoMascot, type MascotRig } from '../game/crochetModels';
import { createCrochetTextures } from '../game/crochetTextures';
import { COSMETIC_CATALOG } from '../game/rules';
import type { EquippedCosmetics } from '../game/types';
import { MascotPortrait } from './MascotPortrait';

interface MascotWardrobePreviewProps {
  equipped: EquippedCosmetics;
  className?: string;
}

/**
 * Live interactive Three.js preview of the actual Knotty Dash 3D mascot.
 * Updates equipped cosmetics immediately on click/tap and supports pointer/touch
 * horizontal rotation on both desktop and mobile.
 */
export function MascotWardrobePreview({
  equipped,
  className = '',
}: MascotWardrobePreviewProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const rigRef = useRef<MascotRig | null>(null);
  const targetYawRef = useRef<number>(0.22);
  const currentYawRef = useRef<number>(0.22);
  const draggingRef = useRef<{ active: boolean; lastX: number }>({
    active: false,
    lastX: 0,
  });
  const [webglError, setWebglError] = useState<string | null>(null);
  const [cosmeticWarning, setCosmeticWarning] = useState<string | null>(null);

  const activeTrail = COSMETIC_CATALOG.find((c) => c.id === equipped.trail);

  // Initialize Three.js scene with the actual mascot rig once
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let disposed = false;
    let frameId = 0;
    let renderer: THREE.WebGLRenderer | null = null;
    let resizeObserver: ResizeObserver | null = null;
    let textures: ReturnType<typeof createCrochetTextures> | null = null;

    try {
      const width = Math.max(180, container.clientWidth || 300);
      const height = Math.max(170, container.clientHeight || 260);

      const scene = new THREE.Scene();

      const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 40);
      camera.position.set(0, 1.38, 4.15);
      camera.lookAt(0, 1.05, 0);

      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'default',
      });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(width, height, false);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.08;
      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '100%';
      renderer.domElement.style.display = 'block';
      container.innerHTML = '';
      container.appendChild(renderer.domElement);

      // Warm boutique studio lighting
      const hemiLight = new THREE.HemisphereLight(0xfffaf0, 0xf2d9c9, 1.05);
      scene.add(hemiLight);

      const keyLight = new THREE.DirectionalLight(0xfff6e5, 1.55);
      keyLight.position.set(3.2, 5.4, 4.2);
      scene.add(keyLight);

      const fillLight = new THREE.DirectionalLight(0xd9eef5, 0.65);
      fillLight.position.set(-3.4, 2.2, 2.5);
      scene.add(fillLight);

      const rimLight = new THREE.DirectionalLight(0xffe8a3, 0.72);
      rimLight.position.set(0, 3.6, -3.8);
      scene.add(rimLight);

      // Cute cream & burgundy knitted pedestal disc
      const pedestalGeo = new THREE.CylinderGeometry(0.95, 1.04, 0.14, 36);
      const pedestalMat = new THREE.MeshStandardMaterial({
        color: 0xfff5cc,
        roughness: 0.72,
        metalness: 0.02,
      });
      const pedestal = new THREE.Mesh(pedestalGeo, pedestalMat);
      pedestal.position.y = -0.07;
      scene.add(pedestal);

      const rimRingGeo = new THREE.TorusGeometry(0.96, 0.025, 12, 48);
      const rimRingMat = new THREE.MeshStandardMaterial({
        color: 0x811b2b,
        roughness: 0.5,
      });
      const rimRing = new THREE.Mesh(rimRingGeo, rimRingMat);
      rimRing.rotation.x = Math.PI / 2;
      rimRing.position.y = 0;
      scene.add(rimRing);

      // Actual Knotty Dash mascot rig + crochet textures
      textures = createCrochetTextures(renderer.capabilities.getMaxAnisotropy());
      const rig = createKnotsncoMascot(textures);
      rig.root.position.y = 0;
      rig.applyCosmetics(equipped);
      rig.setExpression('happy');
      scene.add(rig.root);
      rigRef.current = rig;

      const handleResize = () => {
        if (disposed || !renderer || !container) return;
        const w = Math.max(160, container.clientWidth || 280);
        const h = Math.max(150, container.clientHeight || 220);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h, false);
      };

      if (typeof ResizeObserver !== 'undefined') {
        resizeObserver = new ResizeObserver(handleResize);
        resizeObserver.observe(container);
      } else {
        window.addEventListener('resize', handleResize);
      }

      const clock = new THREE.Clock();
      const animate = () => {
        if (disposed) return;
        frameId = window.requestAnimationFrame(animate);
        const t = clock.getElapsedTime();

        // Smooth pointer drag rotation + gentle idle breathing
        if (!draggingRef.current.active) {
          targetYawRef.current += Math.sin(t * 0.55) * 0.0005;
        }
        currentYawRef.current += (targetYawRef.current - currentYawRef.current) * 0.14;
        rig.root.rotation.y = currentYawRef.current;

        // Soft happy idle bob
        rig.bodyGroup.position.y = Math.sin(t * 2.4) * 0.025;
        rig.headGroup.rotation.z = Math.sin(t * 1.4) * 0.03;
        rig.leftArm.rotation.x = Math.sin(t * 2.4) * 0.06 - 0.12;
        rig.rightArm.rotation.x = -Math.sin(t * 2.4) * 0.05;

        renderer?.render(scene, camera);
      };
      animate();

      setWebglError(null);
    } catch (err) {
      console.warn('[MascotWardrobePreview] Live 3D preview unavailable:', err);
      setWebglError('3D preview is unavailable on this device.');
    }

    return () => {
      disposed = true;
      if (frameId) window.cancelAnimationFrame(frameId);
      resizeObserver?.disconnect();
      rigRef.current = null;
      textures?.dispose();
      renderer?.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Instantly apply newly selected cosmetics without recreating the 3D scene
  useEffect(() => {
    const rig = rigRef.current;
    if (!rig) return;
    try {
      rig.applyCosmetics(equipped);
      setCosmeticWarning(null);
    } catch (err) {
      console.warn('[MascotWardrobePreview] Could not apply cosmetic preview:', err);
      setCosmeticWarning('Could not preview this item. Previous outfit preserved.');
    }
  }, [equipped]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    draggingRef.current = { active: true, lastX: e.clientX };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current.active) return;
    const dx = e.clientX - draggingRef.current.lastX;
    draggingRef.current.lastX = e.clientX;
    targetYawRef.current += dx * 0.014;
  };

  const handlePointerUp = () => {
    draggingRef.current.active = false;
  };

  const handleResetView = () => {
    targetYawRef.current = 0.22;
  };

  return (
    <div
      className={`relative rounded-2xl overflow-hidden border-2 border-[#811B2B]/20 bg-gradient-to-b from-[#D9EEF5] via-[#FFF8E8] to-[#FFF5CC] select-none ${className}`}
    >
      {/* Subtle Live Indicator & Reset View Button */}
      <div className="pointer-events-none absolute top-2.5 left-2.5 right-2.5 z-10 flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FFFEF8]/90 border border-[#811B2B]/20 text-[10px] font-rounded font-bold text-[#811B2B] shadow-2xs">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
          Live 3D Preview
        </span>

        {!webglError && (
          <button
            type="button"
            onClick={handleResetView}
            title="Reset mascot angle"
            aria-label="Reset mascot angle"
            className="pointer-events-auto inline-flex items-center gap-1 px-2 py-1 rounded-full bg-[#FFFEF8]/90 hover:bg-[#FFF5CC] border border-[#811B2B]/20 text-[10px] font-rounded font-bold text-[#641623] cursor-pointer shadow-2xs"
          >
            <RotateCcw className="w-3 h-3" />
            <span className="hidden sm:inline">Reset</span>
          </button>
        )}
      </div>

      {webglError ? (
        <div className="w-full h-full flex flex-col items-center justify-center p-4 gap-2 text-center">
          <div className="w-28 h-28 sm:w-36 sm:h-36">
            <MascotPortrait view="front" alt="Knotsnco mascot preview" className="w-full h-full" />
          </div>
          <p className="text-[11px] font-medium text-[#6C4D53]">{webglError}</p>
        </div>
      ) : (
        <div
          ref={containerRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onPointerLeave={handlePointerUp}
          role="img"
          aria-label="Interactive 3D Knotty Dash mascot preview — drag horizontally to rotate"
          className="w-full h-full cursor-grab active:cursor-grabbing touch-none"
        />
      )}

      {/* Bottom Trail Badge + Drag Hint */}
      <div className="pointer-events-none absolute bottom-2 left-2.5 right-2.5 z-10 flex items-center justify-between gap-2">
        <span className="text-[10px] font-rounded font-bold text-[#5C111E]/85 bg-[#FFFEF8]/85 px-2.5 py-0.5 rounded-full border border-[#811B2B]/12">
          Drag to rotate
        </span>

        {activeTrail && activeTrail.id !== 'trail_default' && (
          <span className="inline-flex items-center gap-1 text-[10px] font-rounded font-bold text-[#2A161A] bg-[#FFFEF8]/90 px-2 py-0.5 rounded-full border border-[#811B2B]/15">
            <Sparkles className="w-3 h-3" style={{ color: activeTrail.swatch }} />
            <span className="truncate max-w-[110px]">{activeTrail.name}</span>
          </span>
        )}
      </div>

      {cosmeticWarning && (
        <div className="absolute inset-x-2.5 top-10 z-20 rounded-xl bg-rose-50/95 border border-rose-200 px-2.5 py-1.5 text-[10px] font-semibold text-rose-800 text-center">
          {cosmeticWarning}
        </div>
      )}
    </div>
  );
}
