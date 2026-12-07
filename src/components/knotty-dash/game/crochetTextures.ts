import * as THREE from 'three';

export interface CrochetTextureSet {
  trackMap: THREE.CanvasTexture;
  crochetBump: THREE.CanvasTexture;
  meadowMap: THREE.CanvasTexture;
  grassBump: THREE.CanvasTexture;
  woodMap: THREE.CanvasTexture;
  awningStripeMap: THREE.CanvasTexture;
  wickerMap: THREE.CanvasTexture;
  shadowMap: THREE.CanvasTexture;
  skyGradientMap: THREE.CanvasTexture;
  nightSkyGradientMap: THREE.CanvasTexture;
  dispose: () => void;
}

function configureTexture(
  tex: THREE.CanvasTexture,
  maxAniso: number,
  isColor: boolean,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = Math.min(8, Math.max(1, maxAniso));
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.needsUpdate = true;
  return tex;
}

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (1664525 * s + 1013904223) >>> 0;
    return s / 0xffffffff;
  };
}

export function createCrochetTextures(maxAnisotropy: number): CrochetTextureSet {
  // 1. Realistic sunlit garden cobblestone / sandstone pathway with Knotsnco burgundy & gold curbs
  const trackCanvas = document.createElement('canvas');
  trackCanvas.width = 512;
  trackCanvas.height = 512;
  const tctx = trackCanvas.getContext('2d')!;
  const trng = seededRand(101);

  // Warm natural sandstone mortar base
  tctx.fillStyle = '#B79A74';
  tctx.fillRect(0, 0, 512, 512);

  // Staggered sunlit sandstone / warm limestone pavers across the 3 lanes
  const stonePalette = ['#E3C99F', '#D9BC8E', '#E8D2AE', '#D2B384', '#DFC498'];
  const rowH = 32;
  for (let row = 0; row < 512 / rowH; row++) {
    const y = row * rowH;
    const offset = (row % 2) * 28;
    for (let x = -32; x < 512; x += 56) {
      const px = x + offset;
      const w = 52;
      const h = rowH - 3;
      const baseTone = stonePalette[Math.floor(trng() * stonePalette.length)];
      tctx.fillStyle = baseTone;
      tctx.fillRect(px + 2, y + 2, w, h);

      // Subtle sunlit top bevel & shaded lower edge for realistic depth
      tctx.fillStyle = 'rgba(255, 250, 238, 0.34)';
      tctx.fillRect(px + 2, y + 2, w, 4);
      tctx.fillStyle = 'rgba(92, 65, 38, 0.14)';
      tctx.fillRect(px + 2, y + h - 2, w, 3);
    }
  }

  // Subtle organic stone mineral speckles
  for (let i = 0; i < 950; i++) {
    const sx = trng() * 512;
    const sy = trng() * 512;
    tctx.fillStyle = trng() > 0.5 ? 'rgba(90, 62, 36, 0.08)' : 'rgba(255, 248, 232, 0.14)';
    tctx.fillRect(sx, sy, 2 + trng() * 2, 2 + trng() * 2);
  }

  // Warm sunlit center lane subtle highlight so 3 lanes read effortlessly
  tctx.fillStyle = 'rgba(255, 249, 232, 0.22)';
  tctx.fillRect(172, 0, 168, 512);

  // Crisp inlaid Knotsnco burgundy brick/yarn lane dividers
  tctx.fillStyle = '#811B2B';
  for (let y = 10; y < 512; y += 56) {
    tctx.fillRect(167, y, 10, 32);
    tctx.fillRect(335, y, 10, 32);
    tctx.fillStyle = '#E8C563';
    tctx.fillRect(170, y + 5, 4, 22);
    tctx.fillRect(338, y + 5, 4, 22);
    tctx.fillStyle = '#811B2B';
  }

  // Grounded natural stone & burgundy woven curbs along both runway edges
  tctx.fillStyle = '#6E1624';
  tctx.fillRect(0, 0, 24, 512);
  tctx.fillRect(488, 0, 24, 512);
  tctx.fillStyle = '#8A1F31';
  tctx.fillRect(4, 0, 16, 512);
  tctx.fillRect(492, 0, 16, 512);
  tctx.fillStyle = '#E6C25A';
  for (let y = 8; y < 512; y += 32) {
    tctx.fillRect(8, y, 7, 16);
    tctx.fillRect(497, y, 7, 16);
  }

  const trackMap = configureTexture(new THREE.CanvasTexture(trackCanvas), maxAnisoOrDefault(maxAnisotropy), true, 1, 14);

  // 2. Grayscale knitted crochet stitch bump map
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = 256;
  bumpCanvas.height = 256;
  const bctx = bumpCanvas.getContext('2d')!;
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 16) {
    for (let x = 0; x < 256; x += 16) {
      bctx.strokeStyle = '#d4d4d4';
      bctx.lineWidth = 3;
      bctx.beginPath();
      bctx.moveTo(x + 2, y + 3);
      bctx.lineTo(x + 8, y + 13);
      bctx.lineTo(x + 14, y + 3);
      bctx.stroke();

      bctx.strokeStyle = '#4f4f4f';
      bctx.lineWidth = 1.5;
      bctx.beginPath();
      bctx.moveTo(x + 8, y + 1);
      bctx.lineTo(x + 8, y + 15);
      bctx.stroke();
    }
  }
  const crochetBump = configureTexture(new THREE.CanvasTexture(bumpCanvas), maxAnisotropy, false, 3, 3);

  // 3. Realistic lush natural sunlit countryside grass meadow texture
  const meadowCanvas = document.createElement('canvas');
  meadowCanvas.width = 512;
  meadowCanvas.height = 512;
  const mctx = meadowCanvas.getContext('2d')!;
  const mrng = seededRand(202);
  mctx.fillStyle = '#4F8F40';
  mctx.fillRect(0, 0, 512, 512);

  // Soft natural sunlit & shaded grass patches
  for (let i = 0; i < 65; i++) {
    const px = mrng() * 512;
    const py = mrng() * 512;
    const rad = 28 + mrng() * 58;
    const g = mctx.createRadialGradient(px, py, 2, px, py, rad);
    const bright = mrng() > 0.48;
    g.addColorStop(0, bright ? 'rgba(116, 179, 76, 0.34)' : 'rgba(42, 92, 40, 0.28)');
    g.addColorStop(1, 'rgba(79, 143, 64, 0)');
    mctx.fillStyle = g;
    mctx.fillRect(px - rad, py - rad, rad * 2, rad * 2);
  }

  // Fine organic grass blades & natural clover speckles
  const bladeTones = ['#3A7534', '#4A893B', '#5CA148', '#6EB353', '#356B31', '#7BBF5E'];
  mctx.lineWidth = 1.6;
  for (let i = 0; i < 2400; i++) {
    const gx = mrng() * 512;
    const gy = mrng() * 512;
    const len = 5 + mrng() * 9;
    const lean = (mrng() - 0.5) * 4;
    mctx.strokeStyle = bladeTones[Math.floor(mrng() * bladeTones.length)];
    mctx.beginPath();
    mctx.moveTo(gx, gy);
    mctx.lineTo(gx + lean, gy - len);
    mctx.stroke();
  }
  // Tiny sunlit wild clover flecks
  for (let i = 0; i < 90; i++) {
    mctx.fillStyle = mrng() > 0.65 ? 'rgba(255, 245, 190, 0.52)' : 'rgba(245, 248, 240, 0.4)';
    mctx.beginPath();
    mctx.arc(mrng() * 512, mrng() * 512, 1.4 + mrng() * 1.2, 0, Math.PI * 2);
    mctx.fill();
  }
  const meadowMap = configureTexture(new THREE.CanvasTexture(meadowCanvas), maxAnisotropy, true, 14, 20);

  // 3b. Organic grass & terrain micro-bump map
  const grassBumpCanvas = document.createElement('canvas');
  grassBumpCanvas.width = 256;
  grassBumpCanvas.height = 256;
  const gbctx = grassBumpCanvas.getContext('2d')!;
  const gbrng = seededRand(303);
  gbctx.fillStyle = '#808080';
  gbctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1400; i++) {
    const x = gbrng() * 256;
    const y = gbrng() * 256;
    const v = 90 + Math.floor(gbrng() * 95);
    gbctx.fillStyle = `rgb(${v},${v},${v})`;
    gbctx.fillRect(x, y, 2, 4);
  }
  const grassBump = configureTexture(new THREE.CanvasTexture(grassBumpCanvas), maxAnisotropy, false, 14, 20);

  // 3c. Warm natural cedar/oak timber wood grain texture
  const woodCanvas = document.createElement('canvas');
  woodCanvas.width = 256;
  woodCanvas.height = 256;
  const wdctx = woodCanvas.getContext('2d')!;
  const wrng = seededRand(404);
  wdctx.fillStyle = '#A67243';
  wdctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 3) {
    const shade = wrng();
    wdctx.fillStyle =
      shade > 0.62
        ? 'rgba(196, 142, 88, 0.38)'
        : shade < 0.3
          ? 'rgba(98, 58, 28, 0.32)'
          : 'rgba(145, 96, 52, 0.22)';
    wdctx.fillRect(0, y, 256, 2 + wrng() * 2);
  }
  // Plank seam lines
  wdctx.fillStyle = 'rgba(72, 42, 18, 0.35)';
  wdctx.fillRect(0, 64, 256, 2);
  wdctx.fillRect(0, 128, 256, 2);
  wdctx.fillRect(0, 192, 256, 2);
  const woodMap = configureTexture(new THREE.CanvasTexture(woodCanvas), maxAnisotropy, true, 1, 2);

  // 4. Striped burgundy & butter-cream market awning / ribbon texture
  const awningCanvas = document.createElement('canvas');
  awningCanvas.width = 256;
  awningCanvas.height = 256;
  const actx = awningCanvas.getContext('2d')!;
  for (let x = 0; x < 256; x += 32) {
    actx.fillStyle = (x / 32) % 2 === 0 ? '#811B2B' : '#FBF2DC';
    actx.fillRect(x, 0, 32, 256);
  }
  // Subtle fabric weave shading
  actx.fillStyle = 'rgba(42, 22, 26, 0.08)';
  for (let y = 0; y < 256; y += 8) {
    actx.fillRect(0, y, 256, 2);
  }
  actx.fillStyle = '#E6C25A';
  actx.fillRect(0, 232, 256, 24);
  const awningStripeMap = configureTexture(new THREE.CanvasTexture(awningCanvas), maxAnisotropy, true, 2, 1);

  // 5. Woven yarn basket wicker texture
  const wickerCanvas = document.createElement('canvas');
  wickerCanvas.width = 256;
  wickerCanvas.height = 256;
  const wctx = wickerCanvas.getContext('2d')!;
  wctx.fillStyle = '#C78E51';
  wctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 16) {
    for (let x = 0; x < 256; x += 32) {
      const offset = (y / 16) % 2 === 0 ? 0 : 16;
      wctx.fillStyle = '#A9723A';
      wctx.fillRect((x + offset) % 256, y + 2, 24, 12);
      wctx.fillStyle = '#DFA96B';
      wctx.fillRect((x + offset + 3) % 256, y + 4, 18, 5);
    }
  }
  const wickerMap = configureTexture(new THREE.CanvasTexture(wickerCanvas), maxAnisotropy, true, 2, 2);

  // 6. Soft radial contact shadow disc
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = 128;
  shadowCanvas.height = 128;
  const sctx = shadowCanvas.getContext('2d')!;
  const grad = sctx.createRadialGradient(64, 64, 6, 64, 64, 60);
  grad.addColorStop(0, 'rgba(30, 24, 20, 0.48)');
  grad.addColorStop(0.55, 'rgba(30, 24, 20, 0.22)');
  grad.addColorStop(1, 'rgba(30, 24, 20, 0)');
  sctx.fillStyle = grad;
  sctx.fillRect(0, 0, 128, 128);
  const shadowMap = new THREE.CanvasTexture(shadowCanvas);
  shadowMap.colorSpace = THREE.SRGBColorSpace;
  shadowMap.needsUpdate = true;

  // 7. Natural sunlit clear-day sky dome gradient (deep azure zenith -> warm sunlit horizon)
  const skyCanvas = document.createElement('canvas');
  skyCanvas.width = 64;
  skyCanvas.height = 512;
  const skctx = skyCanvas.getContext('2d')!;
  const skyGrad = skctx.createLinearGradient(0, 0, 0, 512);
  skyGrad.addColorStop(0.0, '#2B7CD3');
  skyGrad.addColorStop(0.28, '#53A0E6');
  skyGrad.addColorStop(0.47, '#8CC8F4');
  skyGrad.addColorStop(0.57, '#CFE8FA');
  skyGrad.addColorStop(0.66, '#F7EFE0');
  skyGrad.addColorStop(0.82, '#FCE5C8');
  skyGrad.addColorStop(1.0, '#E8DFC8');
  skctx.fillStyle = skyGrad;
  skctx.fillRect(0, 0, 64, 512);
  const skyGradientMap = new THREE.CanvasTexture(skyCanvas);
  skyGradientMap.colorSpace = THREE.SRGBColorSpace;
  skyGradientMap.needsUpdate = true;

  // 8. Starry moonlit midnight sky gradient for Chrome Dino-style Night Mode
  const nightSkyCanvas = document.createElement('canvas');
  nightSkyCanvas.width = 64;
  nightSkyCanvas.height = 512;
  const nctx = nightSkyCanvas.getContext('2d')!;
  const nightGrad = nctx.createLinearGradient(0, 0, 0, 512);
  nightGrad.addColorStop(0.0, '#070C20');
  nightGrad.addColorStop(0.3, '#0D1736');
  nightGrad.addColorStop(0.52, '#16244C');
  nightGrad.addColorStop(0.66, '#23325C');
  nightGrad.addColorStop(0.84, '#1B2748');
  nightGrad.addColorStop(1.0, '#121A33');
  nctx.fillStyle = nightGrad;
  nctx.fillRect(0, 0, 64, 512);
  const nightSkyGradientMap = new THREE.CanvasTexture(nightSkyCanvas);
  nightSkyGradientMap.colorSpace = THREE.SRGBColorSpace;
  nightSkyGradientMap.needsUpdate = true;

  return {
    trackMap,
    crochetBump,
    meadowMap,
    grassBump,
    woodMap,
    awningStripeMap,
    wickerMap,
    shadowMap,
    skyGradientMap,
    nightSkyGradientMap,
    dispose: () => {
      trackMap.dispose();
      crochetBump.dispose();
      meadowMap.dispose();
      grassBump.dispose();
      woodMap.dispose();
      awningStripeMap.dispose();
      wickerMap.dispose();
      shadowMap.dispose();
      skyGradientMap.dispose();
      nightSkyGradientMap.dispose();
    },
  };
}

function maxAnisoOrDefault(n: number): number {
  return Number.isFinite(n) && n > 0 ? n : 4;
}
