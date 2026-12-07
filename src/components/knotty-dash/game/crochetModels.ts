import * as THREE from 'three';
import type {
  BouquetVariant,
  CollectibleKind,
  EquippedCosmetics,
  FlowerVariant,
  ObstacleKind,
  PowerUpType,
  WorldId,
} from './types';
import type { CrochetTextureSet } from './crochetTextures';

const FLOWER_COLORS: Record<FlowerVariant, { petal: number; center: number }> = {
  pink_rose: { petal: 0xf497a9, center: 0x811b2b },
  red_rose: { petal: 0xc92a42, center: 0x6b1220 },
  sunflower: { petal: 0xf5d76e, center: 0x5c3726 },
  daisy: { petal: 0xfffef8, center: 0xf5c842 },
  lavender: { petal: 0xb99ce6, center: 0x6b4d9e },
  blue_blossom: { petal: 0x8bcbe0, center: 0xfff5cc },
  tulip: { petal: 0xf27d8b, center: 0xf5d76e },
  mint_bloom: { petal: 0x90d6b3, center: 0xfff5cc },
};

const MASCOT_SKIN = 0xffe4cc;
const MASCOT_SKIN_INNER = 0xeab190;
const MASCOT_CREAM = 0xfff8ec;
const MASCOT_MAROON = 0x811b2b;
const MASCOT_MAROON_TRIM = 0x641220;
const MASCOT_BUTTER_YELLOW = 0xf5d460;
const MASCOT_YELLOW_TRIM = 0xdcb63f;
const MASCOT_HAIR_BROWN = 0x6c3d23;
const MASCOT_HAIR_HIGHLIGHT = 0x824c2e;
const MASCOT_HAIR_DEEP = 0x542c17;
const MASCOT_FLOWER_PINK = 0xf592a7;
const MASCOT_FLOWER_GOLD = 0xf6c83b;
const MASCOT_STEM_GREEN = 0x459a5e;
const MASCOT_LEAF_GREEN = 0x56ae6d;
const MASCOT_INK_ESPRESSO = 0x3f2014;
const MASCOT_SMILE_BERRY = 0x62242c;

const OUTFIT_COLORS: Record<string, number> = {
  outfit_cream: MASCOT_MAROON,
  outfit_butter: 0xe6b835,
  outfit_blush: 0xe89ca2,
  outfit_burgundy: 0x6b1120,
  outfit_mint: 0x6cb894,
};

export interface MascotRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  headGroup: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  hairPuff: THREE.Group;
  happyFaceGroup: THREE.Group;
  dizzyFaceGroup: THREE.Group;
  heldFlower: THREE.Group;
  titleHeart: THREE.Group;
  shieldBubble: THREE.Mesh;
  boostAura: THREE.Mesh;
  toteGroup: THREE.Group;
  pinkBackpackGroup: THREE.Group;
  bouquetBackpackGroup: THREE.Group;
  flowerCrownGroup: THREE.Group;
  goldenRibbonGroup: THREE.Group;
  bodyMaterial: THREE.MeshStandardMaterial;
  pantsMaterial: THREE.MeshStandardMaterial;
  shoeMaterial: THREE.MeshStandardMaterial;
  shoeSoleMaterial: THREE.MeshStandardMaterial;
  applyCosmetics: (equipped: EquippedCosmetics) => void;
  setExpression: (mode: 'happy' | 'dizzy') => void;
}

/**
 * Helper to create a smooth, shadow-casting stylized PBR mesh with no harsh dark outline shells.
 */
function addSculptedMesh(
  parent: THREE.Object3D,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  opts?: {
    position?: [number, number, number];
    scale?: [number, number, number];
    rotation?: [number, number, number];
    castShadow?: boolean;
    receiveShadow?: boolean;
  },
): THREE.Mesh {
  const mesh = new THREE.Mesh(geo, mat);
  if (opts?.position) mesh.position.set(...opts.position);
  if (opts?.scale) mesh.scale.set(...opts.scale);
  if (opts?.rotation) mesh.rotation.set(...opts.rotation);
  if (opts?.castShadow) mesh.castShadow = true;
  if (opts?.receiveShadow) mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

/**
 * Builds the official Knotsnco mascot as a finished, Subway Surfers-inspired stylized 3D
 * PBR character with clean smooth contours (zero dark outline shells): warm sculpted skin,
 * peaceful smiling expression, lush multi-tone chestnut curly hair, tailored Knotsnco maroon
 * knit crewneck with ribbed collar/hem/cuffs, butter-yellow joggers with waistband & ankle cuffs,
 * chunky cream-and-maroon stylized sneakers, and a sculpted 3D blush-pink daisy flower in the left hand.
 */
export function createKnotsncoMascot(textures: CrochetTextureSet): MascotRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  // Soft, lifelike stylized skin material (warm peach-cream with gentle subsurface-like sheen)
  const skinMat = new THREE.MeshPhysicalMaterial({
    color: MASCOT_SKIN,
    roughness: 0.56,
    metalness: 0.0,
    sheen: 0.28,
    sheenColor: new THREE.Color(0xffc9a8),
    sheenRoughness: 0.82,
    envMapIntensity: 0.52,
  });

  const innerEarMat = new THREE.MeshStandardMaterial({
    color: MASCOT_SKIN_INNER,
    roughness: 0.68,
    metalness: 0.0,
    envMapIntensity: 0.35,
  });

  // Tailored Knotsnco maroon knit crewneck sweatshirt material (soft cotton-knit fabric sheen)
  const bodyMaterial = new THREE.MeshPhysicalMaterial({
    color: MASCOT_MAROON,
    roughness: 0.78,
    metalness: 0.0,
    sheen: 0.55,
    sheenColor: new THREE.Color(0xc95268),
    sheenRoughness: 0.72,
    bumpMap: textures.crochetBump,
    bumpScale: 0.011,
    envMapIntensity: 0.45,
  });

  // Ribbed knit collar, cuff & hem trim matching the sweatshirt (updates dynamically with outfit)
  const shirtTrimMat = new THREE.MeshPhysicalMaterial({
    color: MASCOT_MAROON_TRIM,
    roughness: 0.84,
    metalness: 0.0,
    sheen: 0.42,
    sheenColor: new THREE.Color(0xa6394e),
    sheenRoughness: 0.78,
    bumpMap: textures.crochetBump,
    bumpScale: 0.014,
  });

  // Butter-yellow soft cotton twill pants material
  const pantsMaterial = new THREE.MeshPhysicalMaterial({
    color: MASCOT_BUTTER_YELLOW,
    roughness: 0.76,
    metalness: 0.0,
    sheen: 0.38,
    sheenColor: new THREE.Color(0xfff4c2),
    sheenRoughness: 0.78,
    bumpMap: textures.crochetBump,
    bumpScale: 0.009,
    envMapIntensity: 0.45,
  });

  const pantsTrimMat = new THREE.MeshStandardMaterial({
    color: MASCOT_YELLOW_TRIM,
    roughness: 0.82,
    metalness: 0.0,
  });

  // Multi-tone sculpted chestnut-brown curly hair with soft satin hair highlight sheen
  const hairMainMat = new THREE.MeshPhysicalMaterial({
    color: MASCOT_HAIR_BROWN,
    roughness: 0.46,
    metalness: 0.0,
    sheen: 0.52,
    sheenColor: new THREE.Color(0xd29768),
    sheenRoughness: 0.5,
    clearcoat: 0.14,
    clearcoatRoughness: 0.52,
    envMapIntensity: 0.65,
  });

  const hairHighlightMat = new THREE.MeshPhysicalMaterial({
    color: MASCOT_HAIR_HIGHLIGHT,
    roughness: 0.42,
    metalness: 0.0,
    sheen: 0.58,
    sheenColor: new THREE.Color(0xe0a97a),
    sheenRoughness: 0.48,
    clearcoat: 0.18,
    clearcoatRoughness: 0.46,
    envMapIntensity: 0.7,
  });

  const hairDeepMat = new THREE.MeshPhysicalMaterial({
    color: MASCOT_HAIR_DEEP,
    roughness: 0.52,
    metalness: 0.0,
    sheen: 0.4,
    sheenColor: new THREE.Color(0xb87e52),
    sheenRoughness: 0.58,
    envMapIntensity: 0.55,
  });

  // Soft sculpted facial feature materials (rich warm espresso & berry, smoothly shaded — no harsh flat black)
  const facialInkMat = new THREE.MeshStandardMaterial({
    color: MASCOT_INK_ESPRESSO,
    roughness: 0.38,
    metalness: 0.0,
  });

  const smileMat = new THREE.MeshStandardMaterial({
    color: MASCOT_SMILE_BERRY,
    roughness: 0.42,
    metalness: 0.0,
  });

  const blushMat = new THREE.MeshStandardMaterial({
    color: 0xf498a1,
    roughness: 0.82,
    metalness: 0.0,
    transparent: true,
    opacity: 0.72,
  });

  // Lush velvety blush-pink petals, warm golden stamen & fresh green stem/leaves
  const flowerPetalMat = new THREE.MeshPhysicalMaterial({
    color: MASCOT_FLOWER_PINK,
    roughness: 0.58,
    metalness: 0.0,
    sheen: 0.62,
    sheenColor: new THREE.Color(0xffd6e0),
    sheenRoughness: 0.58,
    envMapIntensity: 0.5,
  });

  const flowerCenterMat = new THREE.MeshPhysicalMaterial({
    color: MASCOT_FLOWER_GOLD,
    roughness: 0.42,
    metalness: 0.04,
    clearcoat: 0.22,
    clearcoatRoughness: 0.38,
    envMapIntensity: 0.65,
  });

  const flowerCalyxMat = new THREE.MeshStandardMaterial({
    color: 0xdca522,
    roughness: 0.55,
    metalness: 0.0,
  });

  const flowerStemMat = new THREE.MeshStandardMaterial({
    color: MASCOT_STEM_GREEN,
    roughness: 0.66,
    metalness: 0.0,
  });

  const flowerLeafMat = new THREE.MeshPhysicalMaterial({
    color: MASCOT_LEAF_GREEN,
    roughness: 0.58,
    metalness: 0.0,
    sheen: 0.35,
    sheenColor: new THREE.Color(0x9be3a8),
    sheenRoughness: 0.65,
  });

  // Subway Surfers-style chunky cream sneakers with crisp white rubber trim & Knotsnco maroon outsole
  const shoeMaterial = new THREE.MeshPhysicalMaterial({
    color: MASCOT_CREAM,
    roughness: 0.52,
    metalness: 0.0,
    clearcoat: 0.1,
    clearcoatRoughness: 0.48,
    envMapIntensity: 0.58,
  });

  const shoeWhiteRubberMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.32,
    metalness: 0.0,
    clearcoat: 0.25,
    clearcoatRoughness: 0.3,
    envMapIntensity: 0.72,
  });

  const shoeSoleMaterial = new THREE.MeshStandardMaterial({
    color: MASCOT_MAROON,
    roughness: 0.6,
    metalness: 0.0,
    envMapIntensity: 0.5,
  });

  const laceCreamMat = new THREE.MeshStandardMaterial({
    color: 0xf7e9d3,
    roughness: 0.72,
    metalness: 0.0,
  });

  // ---------------------------------------------------------------------------
  // 1. TAILORED MAROON CREWNECK SWEATSHIRT TORSO & BUTTER-YELLOW JOGGER WAIST
  // ---------------------------------------------------------------------------
  const torsoProfile: THREE.Vector2[] = [
    new THREE.Vector2(0.002, 0.58),
    new THREE.Vector2(0.24, 0.59),
    new THREE.Vector2(0.385, 0.62),
    new THREE.Vector2(0.432, 0.70),
    new THREE.Vector2(0.42, 0.85),
    new THREE.Vector2(0.382, 1.01),
    new THREE.Vector2(0.312, 1.14),
    new THREE.Vector2(0.21, 1.215),
    new THREE.Vector2(0.002, 1.24),
  ];
  const torsoGeo = new THREE.LatheGeometry(torsoProfile, 36);
  torsoGeo.computeVertexNormals();
  addSculptedMesh(bodyGroup, torsoGeo, bodyMaterial, {
    scale: [1.04, 1.0, 0.86],
    castShadow: true,
    receiveShadow: true,
  });

  // Smooth sculpted neck bridging torso and head seamlessly (no dark gap)
  const neckGeo = new THREE.CylinderGeometry(0.148, 0.175, 0.22, 24);
  addSculptedMesh(bodyGroup, neckGeo, skinMat, {
    position: [0, 1.22, 0],
    castShadow: true,
  });

  // 3D ribbed crewneck collar band (real fabric trim instead of black outline)
  const collarRibGeo = new THREE.TorusGeometry(0.228, 0.036, 14, 32);
  addSculptedMesh(bodyGroup, collarRibGeo, shirtTrimMat, {
    position: [0, 1.195, 0],
    rotation: [Math.PI / 2, 0, 0],
    scale: [1.05, 0.92, 1.0],
    castShadow: true,
  });

  // 3D ribbed bottom hem band of the maroon sweatshirt
  const hemRibGeo = new THREE.TorusGeometry(0.415, 0.038, 14, 36);
  addSculptedMesh(bodyGroup, hemRibGeo, shirtTrimMat, {
    position: [0, 0.665, 0],
    rotation: [Math.PI / 2, 0, 0],
    scale: [1.04, 0.86, 1.15],
    castShadow: true,
  });

  // Subtle embroidered Knotsnco mini golden bloom crest on the sweatshirt chest
  const crestGroup = new THREE.Group();
  crestGroup.position.set(0.165, 0.96, -0.335);
  crestGroup.rotation.y = 0.22;
  const crestGoldMat = new THREE.MeshStandardMaterial({
    color: 0xf6d870,
    roughness: 0.45,
    metalness: 0.15,
  });
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    addSculptedMesh(crestGroup, new THREE.SphereGeometry(0.017, 10, 8), crestGoldMat, {
      position: [Math.cos(a) * 0.025, Math.sin(a) * 0.025, 0],
      scale: [1, 1, 0.45],
    });
  }
  addSculptedMesh(crestGroup, new THREE.SphereGeometry(0.014, 10, 8), flowerPetalMat, {
    position: [0, 0, -0.005],
    scale: [1, 1, 0.5],
  });
  bodyGroup.add(crestGroup);

  // Butter-yellow jogger hip/pelvis block
  const hipBlockGeo = new THREE.SphereGeometry(0.36, 28, 20);
  addSculptedMesh(bodyGroup, hipBlockGeo, pantsMaterial, {
    position: [0, 0.55, 0],
    scale: [1.14, 0.6, 0.86],
    castShadow: true,
    receiveShadow: true,
  });

  // Subtle butter-yellow stitched waistband + neat cream jogger drawstring tips peeking out front
  const waistBandGeo = new THREE.TorusGeometry(0.39, 0.024, 10, 32);
  addSculptedMesh(bodyGroup, waistBandGeo, pantsTrimMat, {
    position: [0, 0.63, 0],
    rotation: [Math.PI / 2, 0, 0],
    scale: [1.05, 0.86, 1.0],
  });
  const stringGeo = new THREE.CapsuleGeometry(0.011, 0.085, 6, 10);
  addSculptedMesh(bodyGroup, stringGeo, laceCreamMat, {
    position: [-0.032, 0.585, -0.335],
    rotation: [0.16, 0, 0.18],
  });
  addSculptedMesh(bodyGroup, stringGeo, laceCreamMat, {
    position: [0.032, 0.585, -0.335],
    rotation: [0.16, 0, -0.18],
  });

  // ---------------------------------------------------------------------------
  // 2. SCULPTED HEAD, ROUND EARS, WARM SMILING FACE & DIZZY COLLISION FACE
  // ---------------------------------------------------------------------------
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.46, 0);
  bodyGroup.add(headGroup);

  const headGeo = new THREE.SphereGeometry(0.358, 32, 24);
  addSculptedMesh(headGroup, headGeo, skinMat, {
    scale: [1.05, 0.96, 0.96],
    castShadow: true,
    receiveShadow: true,
  });

  // Sculpted rounded ears with warm recessed inner concha (no black wire loops)
  const earOuterGeo = new THREE.SphereGeometry(0.094, 18, 14);
  const earInnerGeo = new THREE.SphereGeometry(0.056, 14, 12);

  const leftEarGroup = new THREE.Group();
  leftEarGroup.position.set(-0.375, -0.02, 0.02);
  addSculptedMesh(leftEarGroup, earOuterGeo, skinMat, {
    scale: [0.58, 1.02, 0.82],
    castShadow: true,
  });
  addSculptedMesh(leftEarGroup, earInnerGeo, innerEarMat, {
    position: [-0.026, -0.005, -0.018],
    scale: [0.55, 0.92, 0.72],
  });

  const rightEarGroup = new THREE.Group();
  rightEarGroup.position.set(0.375, -0.02, 0.02);
  addSculptedMesh(rightEarGroup, earOuterGeo, skinMat, {
    scale: [0.58, 1.02, 0.82],
    castShadow: true,
  });
  addSculptedMesh(rightEarGroup, earInnerGeo, innerEarMat, {
    position: [0.026, -0.005, -0.018],
    scale: [0.55, 0.92, 0.72],
  });
  headGroup.add(leftEarGroup, rightEarGroup);

  // Face container on the front (-Z) of the head
  const faceAnchor = new THREE.Group();
  faceAnchor.position.set(0, -0.015, -0.335);
  headGroup.add(faceAnchor);

  // --- Warm joyful smiling face (Subway Surfers-style clean 3D sculpted features) ---
  const happyFaceGroup = new THREE.Group();
  faceAnchor.add(happyFaceGroup);

  // Soft sculpted warm-chestnut eyebrows
  const browGeo = new THREE.TorusGeometry(0.058, 0.014, 10, 16, Math.PI * 0.72);
  const leftBrow = new THREE.Mesh(browGeo, hairDeepMat);
  leftBrow.position.set(-0.128, 0.088, 0.024);
  leftBrow.rotation.set(-0.18, -0.26, 0.45);
  const rightBrow = new THREE.Mesh(browGeo, hairDeepMat);
  rightBrow.position.set(0.128, 0.088, 0.024);
  rightBrow.rotation.set(-0.18, 0.26, 0.42);
  happyFaceGroup.add(leftBrow, rightBrow);

  // Peaceful closed happy curved eyes with soft rounded caps
  const eyeArcGeo = new THREE.TorusGeometry(0.052, 0.0145, 12, 18, Math.PI * 0.86);
  const eyeCapGeo = new THREE.SphereGeometry(0.0145, 10, 8);
  const buildHappyEye = (side: -1 | 1) => {
    const g = new THREE.Group();
    g.position.set(side * 0.128, 0.044, 0.012);
    g.rotation.set(0.08, side * 0.26, Math.PI + 0.22);
    const arc = new THREE.Mesh(eyeArcGeo, facialInkMat);
    const capA = new THREE.Mesh(eyeCapGeo, facialInkMat);
    capA.position.set(0.052, 0, 0);
    const capB = new THREE.Mesh(eyeCapGeo, facialInkMat);
    capB.position.set(Math.cos(Math.PI * 0.86) * 0.052, Math.sin(Math.PI * 0.86) * 0.052, 0);
    g.add(arc, capA, capB);
    return g;
  };
  happyFaceGroup.add(buildHappyEye(-1), buildHappyEye(1));

  // Soft warm rosy blushed cheeks
  const cheekGeo = new THREE.SphereGeometry(0.052, 16, 12);
  addSculptedMesh(happyFaceGroup, cheekGeo, blushMat, {
    position: [-0.205, -0.048, 0.062],
    scale: [1.18, 0.68, 0.34],
    rotation: [0, -0.48, 0],
  });
  addSculptedMesh(happyFaceGroup, cheekGeo, blushMat, {
    position: [0.205, -0.048, 0.062],
    scale: [1.18, 0.68, 0.34],
    rotation: [0, 0.48, 0],
  });

  // Smooth sculpted 3D rounded button nose (warm slightly rosy-peach tip, no dark wire outline)
  const noseMat = new THREE.MeshPhysicalMaterial({
    color: 0xfad2b8,
    roughness: 0.52,
    metalness: 0.0,
    sheen: 0.25,
    sheenColor: new THREE.Color(0xffbfa0),
  });
  const noseGeo = new THREE.SphereGeometry(0.046, 18, 14);
  const noseMesh = addSculptedMesh(happyFaceGroup, noseGeo, noseMat, {
    position: [0, -0.012, -0.025],
    scale: [1.02, 0.84, 1.18],
    castShadow: true,
  });

  // Joyful smooth smiling mouth with rounded dimples & subtle 3D lower lip curve
  const smileArc = new THREE.Mesh(
    new THREE.TorusGeometry(0.098, 0.0155, 12, 24, Math.PI * 0.82),
    smileMat,
  );
  smileArc.position.set(0, -0.064, -0.012);
  smileArc.rotation.set(-0.08, 0, Math.PI + 0.28);
  happyFaceGroup.add(smileArc);

  const smileTipGeo = new THREE.SphereGeometry(0.0155, 10, 8);
  addSculptedMesh(happyFaceGroup, smileTipGeo, smileMat, { position: [-0.092, -0.088, 0.004] });
  addSculptedMesh(happyFaceGroup, smileTipGeo, smileMat, { position: [0.092, -0.088, 0.004] });

  // Subtle sculpted lower-lip cushion beneath the smile for realistic 3D finish
  addSculptedMesh(happyFaceGroup, new THREE.SphereGeometry(0.036, 12, 10), noseMat, {
    position: [0, -0.172, 0.014],
    scale: [1.45, 0.42, 0.55],
  });

  // --- Expressive dizzy/surprised face for collisions ---
  const dizzyFaceGroup = new THREE.Group();
  dizzyFaceGroup.visible = false;
  faceAnchor.add(dizzyFaceGroup);

  const chevronGeo = new THREE.CapsuleGeometry(0.013, 0.064, 8, 10);
  const lTop = new THREE.Mesh(chevronGeo, facialInkMat);
  lTop.position.set(-0.125, 0.064, 0.006);
  lTop.rotation.z = -0.82;
  const lBot = new THREE.Mesh(chevronGeo, facialInkMat);
  lBot.position.set(-0.125, 0.02, 0.006);
  lBot.rotation.z = 0.82;
  const rTop = new THREE.Mesh(chevronGeo, facialInkMat);
  rTop.position.set(0.125, 0.064, 0.006);
  rTop.rotation.z = 0.82;
  const rBot = new THREE.Mesh(chevronGeo, facialInkMat);
  rBot.position.set(0.125, 0.02, 0.006);
  rBot.rotation.z = -0.82;
  const dizzyNose = noseMesh.clone();
  const dizzyMouth = new THREE.Mesh(
    new THREE.TorusGeometry(0.04, 0.014, 10, 18),
    smileMat,
  );
  dizzyMouth.position.set(0, -0.115, -0.01);
  dizzyFaceGroup.add(lTop, lBot, rTop, rBot, dizzyNose, dizzyMouth);

  // ---------------------------------------------------------------------------
  // 3. LUSH SCULPTED CHESTNUT-BROWN CURLY HAIR (multi-tone, satin sheen, zero dark edges!)
  // ---------------------------------------------------------------------------
  const hairPuff = new THREE.Group();
  headGroup.add(hairPuff);

  // [x, y, z, radius, toneIndex (0 = main, 1 = sunlit highlight, 2 = deep shadow)]
  const curlPuffs: [number, number, number, number, 0 | 1 | 2][] = [
    // Top crown sunlit curls & scalloped bangs
    [0.0, 0.435, 0.03, 0.22, 1],
    [-0.19, 0.37, 0.02, 0.19, 1],
    [0.19, 0.37, 0.03, 0.195, 1],
    [-0.09, 0.305, -0.15, 0.168, 0],
    [0.12, 0.285, -0.145, 0.162, 1],
    [0.01, 0.32, -0.18, 0.142, 0],
    // Lush side billows framing face & ears smoothly
    [-0.285, 0.235, 0.14, 0.185, 0],
    [0.285, 0.235, 0.14, 0.185, 0],
    [-0.255, 0.105, 0.245, 0.17, 2],
    [0.255, 0.105, 0.245, 0.17, 2],
    // Full sculpted curly back cloud (super clean from behind while running!)
    [0.0, 0.32, 0.235, 0.228, 1],
    [-0.185, 0.155, 0.295, 0.205, 0],
    [0.185, 0.155, 0.295, 0.205, 0],
    [0.0, 0.065, 0.33, 0.232, 0],
    [0.0, -0.105, 0.28, 0.19, 2],
    [-0.165, -0.075, 0.25, 0.16, 2],
    [0.165, -0.075, 0.25, 0.16, 2],
  ];

  const hairMats = [hairMainMat, hairHighlightMat, hairDeepMat] as const;
  for (const [cx, cy, cz, r, tone] of curlPuffs) {
    const puffGeo = new THREE.SphereGeometry(r, 24, 18);
    addSculptedMesh(hairPuff, puffGeo, hairMats[tone], {
      position: [cx, cy, cz],
      castShadow: true,
      receiveShadow: true,
    });
  }

  // Subtle sculpted 3D spiral hair ridges (warm cocoa tone — natural volume, NOT flat black wire!)
  const curlRidges: {
    pos: [number, number, number];
    rot: [number, number, number];
    radius: number;
    arc: number;
  }[] = [
    { pos: [-0.14, 0.34, -0.26], rot: [0.22, -0.32, 0.72], radius: 0.064, arc: Math.PI * 1.1 },
    { pos: [0.11, 0.33, -0.26], rot: [0.22, 0.28, -1.52], radius: 0.066, arc: Math.PI * 1.1 },
    { pos: [-0.18, 0.42, 0.27], rot: [-0.38, Math.PI + 0.25, 0.5], radius: 0.068, arc: Math.PI * 1.05 },
    { pos: [0.20, 0.34, 0.34], rot: [-0.24, Math.PI - 0.38, -0.95], radius: 0.064, arc: Math.PI * 1.05 },
  ];
  for (const ridge of curlRidges) {
    addSculptedMesh(
      hairPuff,
      new THREE.TorusGeometry(ridge.radius, 0.014, 10, 18, ridge.arc),
      hairDeepMat,
      {
        position: ridge.pos,
        rotation: ridge.rot,
      },
    );
  }

  // Glossy sculpted 3D heart floating beside mascot on Title Screen (replaces thin dark wire heart)
  const titleHeart = new THREE.Group();
  titleHeart.position.set(0.56, 0.33, -0.05);
  const heartShape = new THREE.Shape();
  heartShape.moveTo(0, -0.055);
  heartShape.bezierCurveTo(0.085, 0.015, 0.115, 0.095, 0.052, 0.125);
  heartShape.bezierCurveTo(0.018, 0.14, 0, 0.105, 0, 0.085);
  heartShape.bezierCurveTo(0, 0.105, -0.018, 0.14, -0.052, 0.125);
  heartShape.bezierCurveTo(-0.115, 0.095, -0.085, 0.015, 0, -0.055);
  const heartGeo = new THREE.ExtrudeGeometry(heartShape, {
    depth: 0.032,
    bevelEnabled: true,
    bevelSegments: 5,
    steps: 1,
    bevelSize: 0.018,
    bevelThickness: 0.018,
  });
  heartGeo.center();
  const heartMat = new THREE.MeshPhysicalMaterial({
    color: 0xe64d6d,
    roughness: 0.24,
    metalness: 0.04,
    clearcoat: 0.72,
    clearcoatRoughness: 0.16,
    envMapIntensity: 0.85,
  });
  addSculptedMesh(titleHeart, heartGeo, heartMat, {
    rotation: [0, 0, -0.2],
    castShadow: true,
  });
  headGroup.add(titleHeart);

  // ---------------------------------------------------------------------------
  // 4. SMOOTH SCULPTED ARMS, HANDS WITH THUMBS & LUSH 3D BLOSSOM IN LEFT HAND
  // ---------------------------------------------------------------------------
  const shoulderCapGeo = new THREE.SphereGeometry(0.132, 20, 16);
  const sleeveGeo = new THREE.CapsuleGeometry(0.114, 0.24, 12, 20);
  const sleeveCuffGeo = new THREE.TorusGeometry(0.108, 0.022, 10, 20);
  const handGeo = new THREE.SphereGeometry(0.098, 18, 14);
  const thumbGeo = new THREE.CapsuleGeometry(0.028, 0.044, 6, 10);

  // Right arm (+X local -> viewer's left in Front view)
  const rightArm = new THREE.Group();
  rightArm.position.set(0.38, 1.03, 0);
  addSculptedMesh(rightArm, shoulderCapGeo, bodyMaterial, {
    position: [-0.02, -0.02, 0],
    castShadow: true,
  });
  addSculptedMesh(rightArm, sleeveGeo, bodyMaterial, {
    position: [0.055, -0.17, 0],
    rotation: [0, 0, 0.26],
    castShadow: true,
    receiveShadow: true,
  });
  addSculptedMesh(rightArm, sleeveCuffGeo, shirtTrimMat, {
    position: [0.095, -0.295, 0],
    rotation: [Math.PI / 2, 0.26, 0],
  });
  addSculptedMesh(rightArm, handGeo, skinMat, {
    position: [0.108, -0.35, -0.015],
    scale: [0.94, 0.92, 0.96],
    castShadow: true,
  });
  addSculptedMesh(rightArm, thumbGeo, skinMat, {
    position: [0.045, -0.335, -0.065],
    rotation: [0.35, 0, 0.55],
  });
  bodyGroup.add(rightArm);

  // Left arm (-X local -> viewer's right in Front view, cradling the crochet daisy!)
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.38, 1.03, 0);
  addSculptedMesh(leftArm, shoulderCapGeo, bodyMaterial, {
    position: [0.02, -0.02, 0],
    castShadow: true,
  });
  addSculptedMesh(leftArm, sleeveGeo, bodyMaterial, {
    position: [-0.055, -0.17, -0.03],
    rotation: [0.22, 0, -0.24],
    castShadow: true,
    receiveShadow: true,
  });
  addSculptedMesh(leftArm, sleeveCuffGeo, shirtTrimMat, {
    position: [-0.088, -0.288, -0.072],
    rotation: [Math.PI / 2 + 0.22, -0.24, 0],
  });
  addSculptedMesh(leftArm, handGeo, skinMat, {
    position: [-0.10, -0.332, -0.115],
    scale: [0.95, 0.92, 0.96],
    castShadow: true,
  });
  addSculptedMesh(leftArm, thumbGeo, skinMat, {
    position: [-0.045, -0.315, -0.165],
    rotation: [0.25, 0, -0.62],
  });

  // Sculpted 3D crochet daisy flower (blush pink cupped petals, golden button center, green stem & 2 leaves)
  const heldFlower = new THREE.Group();
  heldFlower.position.set(-0.095, -0.31, -0.145);
  heldFlower.rotation.set(0.18, 0.28, 0.24);

  const stemCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.03, -0.21, 0.02),
    new THREE.Vector3(0.0, 0.0, 0.0),
    new THREE.Vector3(-0.04, 0.26, -0.03),
  ]);
  const stemGeo = new THREE.TubeGeometry(stemCurve, 18, 0.021, 10, false);
  addSculptedMesh(heldFlower, stemGeo, flowerStemMat, { castShadow: true });

  // Two cute curved 3D leaves sprouting cleanly along the stem
  const leafGeo = new THREE.SphereGeometry(0.055, 14, 10);
  addSculptedMesh(heldFlower, leafGeo, flowerLeafMat, {
    position: [-0.068, 0.14, -0.02],
    scale: [1.35, 0.58, 0.34],
    rotation: [0.15, 0.2, 0.55],
    castShadow: true,
  });
  addSculptedMesh(heldFlower, leafGeo, flowerLeafMat, {
    position: [0.052, 0.095, -0.01],
    scale: [1.18, 0.52, 0.32],
    rotation: [-0.1, -0.2, -0.58],
    castShadow: true,
  });

  const blossomHead = new THREE.Group();
  blossomHead.position.set(-0.055, 0.34, -0.045);
  blossomHead.rotation.set(-0.12, -0.2, 0.12);
  heldFlower.add(blossomHead);

  const petalGeo = new THREE.SphereGeometry(0.066, 18, 14);
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2;
    const petalHolder = new THREE.Group();
    petalHolder.rotation.z = angle;
    addSculptedMesh(petalHolder, petalGeo, flowerPetalMat, {
      position: [0, 0.12, (i % 2 === 0 ? -0.006 : 0.006)],
      scale: [0.72, 1.48, 0.46],
      rotation: [i % 2 === 0 ? 0.08 : -0.06, 0, 0],
      castShadow: true,
    });
    blossomHead.add(petalHolder);
  }

  // Domed golden-yellow center & warm amber-gold inner ring (sculptural from both front & back)
  addSculptedMesh(blossomHead, new THREE.SphereGeometry(0.072, 18, 14), flowerCenterMat, {
    scale: [1.0, 1.0, 0.62],
    castShadow: true,
  });
  const calyxRingGeo = new THREE.TorusGeometry(0.068, 0.012, 10, 20);
  addSculptedMesh(blossomHead, calyxRingGeo, flowerCalyxMat, { position: [0, 0, -0.02] });
  addSculptedMesh(blossomHead, calyxRingGeo, flowerCalyxMat, { position: [0, 0, 0.02] });

  leftArm.add(heldFlower);
  bodyGroup.add(leftArm);

  // ---------------------------------------------------------------------------
  // 5. BUTTER-YELLOW JOGGERS & SUBWAY SURFERS-STYLE CHUNKY CREAM/MAROON SNEAKERS
  // ---------------------------------------------------------------------------
  const legPantGeo = new THREE.CapsuleGeometry(0.146, 0.21, 12, 24);
  const ankleRibGeo = new THREE.TorusGeometry(0.14, 0.025, 10, 24);
  const sockGeo = new THREE.CylinderGeometry(0.112, 0.118, 0.08, 18);
  const shoeUpperGeo = new THREE.SphereGeometry(0.15, 22, 16);
  const toeCapGeo = new THREE.SphereGeometry(0.12, 18, 14);
  const midsoleGeo = new THREE.CylinderGeometry(0.146, 0.15, 0.056, 24);
  const outsoleGeo = new THREE.CylinderGeometry(0.142, 0.136, 0.036, 24);
  const heelTabGeo = new THREE.BoxGeometry(0.125, 0.095, 0.045);
  const laceBarGeo = new THREE.CapsuleGeometry(0.012, 0.085, 6, 8);

  function buildLeg(xOffset: number): THREE.Group {
    const legGroup = new THREE.Group();
    legGroup.position.set(xOffset, 0.56, 0);

    // Smooth sculpted butter-yellow jogger leg
    addSculptedMesh(legGroup, legPantGeo, pantsMaterial, {
      position: [0, -0.20, 0],
      scale: [1.04, 1.0, 0.96],
      castShadow: true,
      receiveShadow: true,
    });

    // 3D ribbed butter-yellow jogger ankle cuff
    addSculptedMesh(legGroup, ankleRibGeo, pantsTrimMat, {
      position: [0, -0.355, 0],
      rotation: [Math.PI / 2, 0, 0],
      scale: [1.02, 0.96, 1.0],
    });

    // Crisp white athletic ankle sock collar
    addSculptedMesh(legGroup, sockGeo, shoeWhiteRubberMat, {
      position: [0, -0.39, 0],
    });

    // Chunky stylized sneaker upper (cream leather/canvas)
    addSculptedMesh(legGroup, shoeUpperGeo, shoeMaterial, {
      position: [0, -0.448, -0.045],
      scale: [0.96, 0.62, 1.38],
      castShadow: true,
      receiveShadow: true,
    });

    // Rounded glossy white rubber toe cap at the sneaker front (-Z)
    addSculptedMesh(legGroup, toeCapGeo, shoeWhiteRubberMat, {
      position: [0, -0.468, -0.155],
      scale: [0.98, 0.58, 0.96],
    });

    // Neat twin sneaker laces across top instep
    addSculptedMesh(legGroup, laceBarGeo, laceCreamMat, {
      position: [0, -0.388, -0.095],
      rotation: [0, 0, Math.PI / 2],
    });
    addSculptedMesh(legGroup, laceBarGeo, laceCreamMat, {
      position: [0, -0.402, -0.145],
      rotation: [0, 0, Math.PI / 2],
    });

    // Signature Knotsnco maroon heel counter accent (reads super sharply while running!)
    addSculptedMesh(legGroup, heelTabGeo, shoeSoleMaterial, {
      position: [0, -0.435, 0.138],
      castShadow: true,
    });

    // Cushioned pure-white sneaker midsole bumper
    addSculptedMesh(legGroup, midsoleGeo, shoeWhiteRubberMat, {
      position: [0, -0.506, -0.048],
      scale: [0.98, 1.0, 1.44],
      castShadow: true,
    });

    // Deep Knotsnco maroon rubber outsole (visible cleanly on backstride & bottom!)
    addSculptedMesh(legGroup, outsoleGeo, shoeSoleMaterial, {
      position: [0, -0.542, -0.048],
      scale: [0.97, 1.0, 1.42],
    });

    return legGroup;
  }

  const leftLeg = buildLeg(-0.175);
  const rightLeg = buildLeg(0.175);
  bodyGroup.add(leftLeg, rightLeg);

  // ---------------------------------------------------------------------------
  // 6. OPTIONAL UNLOCKABLE WARDROBE COSMETICS (hidden on default pure mascot look!)
  // ---------------------------------------------------------------------------
  const toteGroup = new THREE.Group();
  toteGroup.visible = false;
  bodyGroup.add(toteGroup);

  const pinkBackpackGroup = new THREE.Group();
  const pinkPackMat = new THREE.MeshStandardMaterial({
    color: 0xf8d9d8,
    roughness: 0.78,
    bumpMap: textures.crochetBump,
    bumpScale: 0.025,
  });
  const packBody = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.5, 0.24), pinkPackMat);
  packBody.position.set(0, 0.96, 0.42);
  packBody.castShadow = true;
  const packPocket = new THREE.Mesh(
    new THREE.BoxGeometry(0.34, 0.22, 0.1),
    new THREE.MeshStandardMaterial({ color: 0xfff5cc, roughness: 0.76 }),
  );
  packPocket.position.set(0, 0.84, 0.54);
  const packClasp = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 10), shoeSoleMaterial);
  packClasp.position.set(0, 0.98, 0.58);
  pinkBackpackGroup.add(packBody, packPocket, packClasp);
  pinkBackpackGroup.visible = false;
  bodyGroup.add(pinkBackpackGroup);

  const bouquetBackpackGroup = new THREE.Group();
  const basketPack = new THREE.Mesh(
    new THREE.CylinderGeometry(0.26, 0.2, 0.42, 16),
    new THREE.MeshStandardMaterial({ map: textures.wickerMap, roughness: 0.82 }),
  );
  basketPack.position.set(0, 0.94, 0.44);
  basketPack.castShadow = true;
  bouquetBackpackGroup.add(basketPack);
  const bpFlower1 = createFlowerMesh('pink_rose', textures);
  bpFlower1.scale.setScalar(0.5);
  bpFlower1.position.set(-0.11, 1.22, 0.44);
  const bpFlower2 = createFlowerMesh('sunflower', textures);
  bpFlower2.scale.setScalar(0.52);
  bpFlower2.position.set(0.1, 1.25, 0.42);
  const bpFlower3 = createFlowerMesh('lavender', textures);
  bpFlower3.scale.setScalar(0.48);
  bpFlower3.position.set(0, 1.3, 0.48);
  bouquetBackpackGroup.add(bpFlower1, bpFlower2, bpFlower3);
  bouquetBackpackGroup.visible = false;
  bodyGroup.add(bouquetBackpackGroup);

  const flowerCrownGroup = new THREE.Group();
  flowerCrownGroup.position.set(0, 0.52, 0.04);
  const crownBand = new THREE.Mesh(
    new THREE.TorusGeometry(0.28, 0.028, 10, 24),
    new THREE.MeshStandardMaterial({ color: 0x62a87c, roughness: 0.76 }),
  );
  crownBand.rotation.x = Math.PI / 2;
  flowerCrownGroup.add(crownBand);
  const crownPalette = [0xf497a9, 0xf5d76e, 0xfffef8, 0xb99ce6, 0x8bcbe0, 0xc92a42];
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2;
    const miniBloom = createSmallFlowerPatch(crownPalette[i], 0x811b2b);
    miniBloom.scale.setScalar(0.54);
    miniBloom.position.set(Math.cos(angle) * 0.29, 0.04, Math.sin(angle) * 0.29);
    miniBloom.rotation.y = -angle + Math.PI / 2;
    flowerCrownGroup.add(miniBloom);
  }
  flowerCrownGroup.visible = false;
  headGroup.add(flowerCrownGroup);

  const goldenRibbonGroup = new THREE.Group();
  goldenRibbonGroup.position.set(0, 1.16, 0.34);
  const ribbonMat = new THREE.MeshStandardMaterial({
    color: 0xf5d76e,
    roughness: 0.3,
    metalness: 0.35,
  });
  const bowLoopGeo = new THREE.TorusGeometry(0.1, 0.032, 10, 16);
  const bowLeft = new THREE.Mesh(bowLoopGeo, ribbonMat);
  bowLeft.position.x = -0.095;
  bowLeft.scale.set(1.2, 0.8, 0.7);
  const bowRight = bowLeft.clone();
  bowRight.position.x = 0.095;
  const bowKnot = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 10), ribbonMat);
  goldenRibbonGroup.add(bowLeft, bowRight, bowKnot);
  goldenRibbonGroup.visible = false;
  bodyGroup.add(goldenRibbonGroup);

  // ---------------------------------------------------------------------------
  // 7. POWER-UP VISUALS & GROUND CONTACT SHADOW
  // ---------------------------------------------------------------------------
  const shieldBubble = new THREE.Mesh(
    new THREE.SphereGeometry(1.18, 24, 18),
    new THREE.MeshStandardMaterial({
      color: 0xd9eef5,
      emissive: 0x8bcbe0,
      emissiveIntensity: 0.25,
      transparent: true,
      opacity: 0.36,
      roughness: 0.2,
      metalness: 0.1,
      depthWrite: false,
    }),
  );
  shieldBubble.position.y = 1.02;
  shieldBubble.visible = false;
  root.add(shieldBubble);

  const boostAura = new THREE.Mesh(
    new THREE.TorusGeometry(0.95, 0.075, 12, 28),
    new THREE.MeshStandardMaterial({
      color: 0xf5d76e,
      emissive: 0xf5c842,
      emissiveIntensity: 0.75,
      roughness: 0.2,
      metalness: 0.7,
    }),
  );
  boostAura.rotation.x = Math.PI / 2;
  boostAura.position.y = 0.95;
  boostAura.visible = false;
  root.add(boostAura);

  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.75, 24),
    new THREE.MeshBasicMaterial({
      map: textures.shadowMap,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.015;
  root.add(shadow);

  function applyCosmetics(equipped: EquippedCosmetics) {
    // Default look: Maroon sweatshirt + Butter-yellow joggers; optional wardrobe outfits tint the top & matching ribbed trim
    const outfitHex = OUTFIT_COLORS[equipped.outfit] ?? MASCOT_MAROON;
    bodyMaterial.color.setHex(outfitHex);
    shirtTrimMat.color.setHex(outfitHex).multiplyScalar(0.78);
    pantsMaterial.color.setHex(MASCOT_BUTTER_YELLOW);
    if (equipped.shoes === 'shoes_burgundy') {
      shoeMaterial.color.setHex(MASCOT_MAROON);
      shoeSoleMaterial.color.setHex(MASCOT_CREAM);
    } else {
      shoeMaterial.color.setHex(MASCOT_CREAM);
      shoeSoleMaterial.color.setHex(MASCOT_MAROON);
    }
    toteGroup.visible = false;
    pinkBackpackGroup.visible = equipped.backpack === 'backpack_pink';
    bouquetBackpackGroup.visible = equipped.backpack === 'backpack_bouquet';
    flowerCrownGroup.visible = equipped.headwear === 'headwear_crown';
    goldenRibbonGroup.visible = equipped.accessory === 'accessory_ribbon';
  }

  function setExpression(mode: 'happy' | 'dizzy') {
    happyFaceGroup.visible = mode === 'happy';
    dizzyFaceGroup.visible = mode === 'dizzy';
  }

  return {
    root,
    bodyGroup,
    headGroup,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    hairPuff,
    happyFaceGroup,
    dizzyFaceGroup,
    heldFlower,
    titleHeart,
    shieldBubble,
    boostAura,
    toteGroup,
    pinkBackpackGroup,
    bouquetBackpackGroup,
    flowerCrownGroup,
    goldenRibbonGroup,
    bodyMaterial,
    pantsMaterial,
    shoeMaterial,
    shoeSoleMaterial,
    applyCosmetics,
    setExpression,
  };
}

function createSmallFlowerPatch(petalHex: number, centerHex: number): THREE.Group {
  const g = new THREE.Group();
  const petalMat = new THREE.MeshStandardMaterial({ color: petalHex, roughness: 0.75 });
  const centerMat = new THREE.MeshStandardMaterial({ color: centerHex, roughness: 0.65 });
  const petalGeo = new THREE.SphereGeometry(0.055, 8, 8);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const p = new THREE.Mesh(petalGeo, petalMat);
    p.position.set(Math.cos(a) * 0.07, Math.sin(a) * 0.07, 0);
    p.scale.set(1, 1, 0.55);
    g.add(p);
  }
  const c = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 8), centerMat);
  c.position.z = 0.02;
  g.add(c);
  return g;
}

export function createFlowerMesh(variant: FlowerVariant, textures: CrochetTextureSet): THREE.Group {
  const g = new THREE.Group();
  const palette = FLOWER_COLORS[variant];
  const petalMat = new THREE.MeshStandardMaterial({
    color: palette.petal,
    roughness: 0.72,
    bumpMap: textures.crochetBump,
    bumpScale: 0.025,
  });
  const centerMat = new THREE.MeshStandardMaterial({
    color: palette.center,
    roughness: 0.65,
  });
  const stemMat = new THREE.MeshStandardMaterial({ color: 0x5da176, roughness: 0.8 });

  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.42, 8), stemMat);
  stem.position.y = -0.18;
  g.add(stem);

  const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), stemMat);
  leaf.scale.set(1.4, 0.45, 0.7);
  leaf.position.set(0.11, -0.2, 0);
  leaf.rotation.z = 0.45;
  g.add(leaf);

  const petalCount = variant === 'sunflower' ? 8 : variant === 'daisy' ? 7 : 5;
  const petalGeo = new THREE.SphereGeometry(0.145, 10, 8);
  for (let i = 0; i < petalCount; i++) {
    const angle = (i / petalCount) * Math.PI * 2;
    const petal = new THREE.Mesh(petalGeo, petalMat);
    petal.position.set(Math.cos(angle) * 0.18, 0.06 + Math.sin(angle) * 0.18, 0);
    petal.scale.set(1.05, 1.05, 0.55);
    g.add(petal);
  }

  const center = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 10), centerMat);
  center.position.set(0, 0.06, 0.05);
  center.scale.set(1, 1, 0.65);
  g.add(center);

  return g;
}

export function createBouquetMesh(variant: BouquetVariant, textures: CrochetTextureSet): THREE.Group {
  const g = new THREE.Group();
  const isGold = variant === 'golden_bouquet' || variant === 'signature_bouquet';
  const wrapColor =
    variant === 'pink_bouquet'
      ? 0xf8d9d8
      : variant === 'golden_bouquet'
        ? 0xf5d76e
        : variant === 'signature_bouquet'
          ? 0x811b2b
          : 0xead5b4;

  const wrap = new THREE.Mesh(
    new THREE.ConeGeometry(0.32, 0.62, 12, 1, false),
    new THREE.MeshStandardMaterial({
      color: wrapColor,
      roughness: isGold ? 0.4 : 0.78,
      metalness: isGold ? 0.25 : 0,
    }),
  );
  wrap.rotation.x = Math.PI;
  wrap.position.y = -0.05;
  g.add(wrap);

  const ribbon = new THREE.Mesh(
    new THREE.TorusGeometry(0.15, 0.04, 8, 16),
    new THREE.MeshStandardMaterial({
      color: variant === 'signature_bouquet' ? 0xf5d76e : 0x811b2b,
      roughness: 0.35,
      metalness: 0.2,
    }),
  );
  ribbon.rotation.x = Math.PI / 2;
  ribbon.position.y = -0.14;
  g.add(ribbon);

  const variants: FlowerVariant[] =
    variant === 'pink_bouquet'
      ? ['pink_rose', 'tulip', 'pink_rose']
      : variant === 'golden_bouquet'
        ? ['sunflower', 'daisy', 'sunflower']
        : variant === 'signature_bouquet'
          ? ['red_rose', 'pink_rose', 'sunflower', 'lavender']
          : ['pink_rose', 'sunflower', 'blue_blossom'];

  variants.forEach((fv, idx) => {
    const angle = (idx / variants.length) * Math.PI * 2;
    const f = createFlowerMesh(fv, textures);
    f.scale.setScalar(0.64);
    f.position.set(Math.cos(angle) * 0.14, 0.32 + (idx % 2) * 0.06, Math.sin(angle) * 0.14);
    g.add(f);
  });

  if (isGold) {
    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(0.46, 0.032, 8, 20),
      new THREE.MeshStandardMaterial({
        color: 0xf5d76e,
        emissive: 0xf5c842,
        emissiveIntensity: 0.65,
        roughness: 0.25,
        metalness: 0.7,
      }),
    );
    halo.position.y = 0.2;
    g.add(halo);
  }

  return g;
}

export function createCollectibleMesh(
  kind: CollectibleKind,
  textures: CrochetTextureSet,
  opts: {
    flowerVariant?: FlowerVariant;
    bouquetVariant?: BouquetVariant;
    powerUpType?: PowerUpType;
  } = {},
): THREE.Group {
  if (kind === 'flower') {
    return createFlowerMesh(opts.flowerVariant ?? 'pink_rose', textures);
  }
  if (kind === 'bouquet') {
    return createBouquetMesh(opts.bouquetVariant ?? 'mixed_bouquet', textures);
  }

  const g = new THREE.Group();

  if (kind === 'yarn') {
    const woodMat = new THREE.MeshStandardMaterial({ color: 0xd9a76a, roughness: 0.7 });
    const yarnMat = new THREE.MeshStandardMaterial({
      color: 0x811b2b,
      roughness: 0.85,
      bumpMap: textures.crochetBump,
      bumpScale: 0.04,
    });
    const core = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.36, 14), yarnMat);
    const topCap = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.29, 0.06, 14), woodMat);
    topCap.position.y = 0.21;
    const botCap = topCap.clone();
    botCap.position.y = -0.21;
    const wrapBand = new THREE.Mesh(
      new THREE.TorusGeometry(0.23, 0.035, 8, 16),
      new THREE.MeshStandardMaterial({ color: 0xf5d76e, roughness: 0.75 }),
    );
    wrapBand.rotation.x = Math.PI / 2;
    g.add(core, topCap, botCap, wrapBand);
    return g;
  }

  if (kind === 'heart') {
    const shape = new THREE.Shape();
    shape.moveTo(0, -0.26);
    shape.bezierCurveTo(0.28, -0.05, 0.34, 0.26, 0.14, 0.3);
    shape.bezierCurveTo(0.03, 0.32, 0, 0.22, 0, 0.16);
    shape.bezierCurveTo(0, 0.22, -0.03, 0.32, -0.14, 0.3);
    shape.bezierCurveTo(-0.34, 0.26, -0.28, -0.05, 0, -0.26);
    const heartGeo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.14,
      bevelEnabled: true,
      bevelThickness: 0.06,
      bevelSize: 0.05,
      bevelSegments: 3,
    });
    heartGeo.center();
    const heart = new THREE.Mesh(
      heartGeo,
      new THREE.MeshStandardMaterial({
        color: 0xe64d6d,
        emissive: 0x811b2b,
        emissiveIntensity: 0.18,
        roughness: 0.55,
        bumpMap: textures.crochetBump,
        bumpScale: 0.02,
      }),
    );
    g.add(heart);
    return g;
  }

  if (kind === 'golden_flower') {
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xf5d76e,
      emissive: 0xd99b1e,
      emissiveIntensity: 0.4,
      roughness: 0.22,
      metalness: 0.78,
    });
    const petalGeo = new THREE.SphereGeometry(0.18, 10, 8);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const p = new THREE.Mesh(petalGeo, goldMat);
      p.position.set(Math.cos(a) * 0.24, Math.sin(a) * 0.24, 0);
      p.scale.set(1.1, 1.1, 0.5);
      g.add(p);
    }
    const center = new THREE.Mesh(
      new THREE.SphereGeometry(0.15, 10, 10),
      new THREE.MeshStandardMaterial({ color: 0xfff5cc, emissive: 0xf5d76e, emissiveIntensity: 0.5, roughness: 0.2 }),
    );
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.035, 8, 22), goldMat);
    g.add(center, ring);
    return g;
  }

  // Power-Up Orb with distinct interior emblem
  const pType = opts.powerUpType ?? 'yarn_shield';
  const colorMap: Record<PowerUpType, number> = {
    yarn_shield: 0x7bc7e3,
    flower_magnet: 0xf0788c,
    golden_needle: 0xf5c842,
    double_bloom: 0x811b2b,
    bouquet_frenzy: 0x5eb88c,
  };
  const accent = colorMap[pType];
  const outerRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.42, 0.055, 10, 22),
    new THREE.MeshStandardMaterial({
      color: accent,
      emissive: accent,
      emissiveIntensity: 0.45,
      roughness: 0.25,
      metalness: 0.4,
    }),
  );
  const orb = new THREE.Mesh(
    new THREE.SphereGeometry(0.32, 14, 12),
    new THREE.MeshStandardMaterial({
      color: 0xfffef8,
      emissive: accent,
      emissiveIntensity: 0.25,
      transparent: true,
      opacity: 0.65,
      roughness: 0.2,
    }),
  );
  const coreSymbol = new THREE.Mesh(
    pType === 'golden_needle'
      ? new THREE.ConeGeometry(0.11, 0.52, 8)
      : pType === 'flower_magnet'
        ? new THREE.TorusGeometry(0.18, 0.06, 8, 12, Math.PI)
        : new THREE.OctahedronGeometry(0.2, 0),
    new THREE.MeshStandardMaterial({
      color: accent,
      roughness: 0.25,
      metalness: 0.5,
    }),
  );
  g.add(outerRing, orb, coreSymbol);
  return g;
}

/**
 * Builds all 10 original craft-themed obstacles as grounded multi-part THREE.Groups.
 */
export function createObstacleMesh(kind: ObstacleKind, textures: CrochetTextureSet): THREE.Group {
  const g = new THREE.Group();

  // Contact shadow disc grounded on floor
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(kind === 'market_stall' || kind === 'delivery_cart' ? 1.25 : 0.95, 16),
    new THREE.MeshBasicMaterial({
      map: textures.shadowMap,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.018;
  g.add(shadow);

  const woodMat = new THREE.MeshStandardMaterial({ color: 0xc9935b, roughness: 0.78 });
  const creamMat = new THREE.MeshStandardMaterial({ color: 0xfff5cc, roughness: 0.72 });
  const burgundyMat = new THREE.MeshStandardMaterial({ color: 0x811b2b, roughness: 0.68 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xf5d76e, roughness: 0.32, metalness: 0.35 });
  const pinkMat = new THREE.MeshStandardMaterial({ color: 0xf8d9d8, roughness: 0.78 });
  const mintMat = new THREE.MeshStandardMaterial({ color: 0x7ac79c, roughness: 0.8 });

  switch (kind) {
    case 'yarn_basket': {
      // Jumpable low woven basket brimming with colourful yarn balls
      const basket = new THREE.Mesh(
        new THREE.CylinderGeometry(0.84, 0.65, 0.76, 14),
        new THREE.MeshStandardMaterial({ map: textures.wickerMap, roughness: 0.86 }),
      );
      basket.position.y = 0.38;
      basket.castShadow = true;
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.84, 0.075, 8, 18), woodMat);
      rim.rotation.x = Math.PI / 2;
      rim.position.y = 0.75;
      g.add(basket, rim);

      const yarnColors = [0x811b2b, 0xf5d76e, 0xf8d9d8, 0xc5e7d4];
      const yarnOffsets: [number, number, number][] = [
        [-0.28, 0.86, 0.16],
        [0.28, 0.86, 0.12],
        [0, 0.94, -0.18],
        [0.04, 0.84, 0.28],
      ];
      yarnOffsets.forEach(([x, y, z], idx) => {
        const ball = new THREE.Mesh(
          new THREE.SphereGeometry(0.26, 12, 10),
          new THREE.MeshStandardMaterial({
            color: yarnColors[idx],
            roughness: 0.88,
            bumpMap: textures.crochetBump,
            bumpScale: 0.04,
          }),
        );
        ball.position.set(x, y, z);
        g.add(ball);
      });
      break;
    }

    case 'gift_box':
    case 'falling_gift': {
      const tall = kind === 'falling_gift';
      const boxH = tall ? 1.45 : 0.95;
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(1.55, boxH, 1.35),
        tall ? pinkMat : creamMat,
      );
      box.position.y = boxH / 2;
      box.castShadow = true;
      const lid = new THREE.Mesh(
        new THREE.BoxGeometry(1.66, 0.22, 1.46),
        burgundyMat,
      );
      lid.position.y = boxH + 0.05;
      const ribbonX = new THREE.Mesh(new THREE.BoxGeometry(1.68, boxH + 0.18, 0.22), goldMat);
      ribbonX.position.y = boxH / 2 + 0.05;
      const ribbonZ = new THREE.Mesh(new THREE.BoxGeometry(0.22, boxH + 0.18, 1.48), goldMat);
      ribbonZ.position.y = boxH / 2 + 0.05;
      const bow1 = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.07, 8, 14), goldMat);
      bow1.position.set(-0.2, boxH + 0.26, 0);
      const bow2 = bow1.clone();
      bow2.position.x = 0.2;
      g.add(box, lid, ribbonX, ribbonZ, bow1, bow2);

      if (tall) {
        // Ground target ring stays visible for telegraphing falling gifts
        const warningRing = new THREE.Mesh(
          new THREE.RingGeometry(0.75, 1.02, 20),
          new THREE.MeshBasicMaterial({
            color: 0x811b2b,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0.72,
          }),
        );
        warningRing.rotation.x = -Math.PI / 2;
        warningRing.position.y = 0.03;
        warningRing.name = 'warningRing';
        g.add(warningRing);
      }
      break;
    }

    case 'flower_pot':
    case 'moving_pot': {
      const potColor = kind === 'moving_pot' ? 0xd9eef5 : 0xd98068;
      const pot = new THREE.Mesh(
        new THREE.CylinderGeometry(0.78, 0.56, 1.15, 14),
        new THREE.MeshStandardMaterial({ color: potColor, roughness: 0.65 }),
      );
      pot.position.y = 0.58;
      pot.castShadow = true;
      const potRim = new THREE.Mesh(
        new THREE.CylinderGeometry(0.86, 0.84, 0.22, 14),
        new THREE.MeshStandardMaterial({ color: potColor, roughness: 0.55 }),
      );
      potRim.position.y = 1.12;
      const bush = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.85, 1),
        new THREE.MeshStandardMaterial({
          color: 0x62a87c,
          roughness: 0.85,
          bumpMap: textures.crochetBump,
          bumpScale: 0.04,
        }),
      );
      bush.position.y = 1.72;
      bush.castShadow = true;
      g.add(pot, potRim, bush);

      // Decorative blooms on top
      const f1 = createFlowerMesh('pink_rose', textures);
      f1.scale.setScalar(0.8);
      f1.position.set(-0.36, 2.15, 0.35);
      const f2 = createFlowerMesh('sunflower', textures);
      f2.scale.setScalar(0.85);
      f2.position.set(0.32, 2.25, 0.2);
      g.add(f1, f2);

      if (kind === 'moving_pot') {
        // Wheeled dolly platform so players immediately recognize it moves!
        const dolly = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.16, 1.35), woodMat);
        dolly.position.y = 0.14;
        g.add(dolly);
        const wheelGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.12, 10);
        const wheelPositions = [
          [-0.58, 0.12, 0.5],
          [0.58, 0.12, 0.5],
          [-0.58, 0.12, -0.5],
          [0.58, 0.12, -0.5],
        ];
        for (const [wx, wy, wz] of wheelPositions) {
          const w = new THREE.Mesh(wheelGeo, burgundyMat);
          w.rotation.z = Math.PI / 2;
          w.position.set(wx, wy, wz);
          g.add(w);
        }
      }
      break;
    }

    case 'delivery_cart': {
      const cartBody = new THREE.Mesh(new THREE.BoxGeometry(1.75, 1.1, 2.35), creamMat);
      cartBody.position.y = 0.85;
      cartBody.castShadow = true;
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.79, 0.34, 2.38), burgundyMat);
      stripe.position.y = 0.85;
      const postGeo = new THREE.CylinderGeometry(0.06, 0.06, 1.15, 8);
      const corners: [number, number][] = [
        [-0.78, -1.05],
        [0.78, -1.05],
        [-0.78, 1.05],
        [0.78, 1.05],
      ];
      for (const [px, pz] of corners) {
        const p = new THREE.Mesh(postGeo, woodMat);
        p.position.set(px, 1.85, pz);
        g.add(p);
      }
      const roof = new THREE.Mesh(
        new THREE.BoxGeometry(1.98, 0.24, 2.55),
        new THREE.MeshStandardMaterial({ map: textures.awningStripeMap, roughness: 0.72 }),
      );
      roof.position.y = 2.42;
      roof.castShadow = true;

      const wheelGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.14, 14);
      for (const [wx, wz] of corners) {
        const w = new THREE.Mesh(wheelGeo, woodMat);
        w.rotation.z = Math.PI / 2;
        w.position.set(wx * 1.15, 0.32, wz * 0.7);
        g.add(w);
      }
      g.add(cartBody, stripe, roof);
      break;
    }

    case 'yarn_rolls': {
      // Slide-under elevated yarn-roll rack (clear bottom clearance >= 1.15m!)
      const postGeo = new THREE.CylinderGeometry(0.09, 0.11, 2.25, 10);
      const leftPost = new THREE.Mesh(postGeo, woodMat);
      leftPost.position.set(-0.98, 1.12, 0);
      const rightPost = leftPost.clone();
      rightPost.position.x = 0.98;

      const crossBar = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 2.1, 10), woodMat);
      crossBar.rotation.z = Math.PI / 2;
      crossBar.position.y = 1.65;

      const rollColors = [0xf8d9d8, 0xf5d76e, 0x811b2b, 0xc5e7d4];
      rollColors.forEach((hex, idx) => {
        const roll = new THREE.Mesh(
          new THREE.CylinderGeometry(0.34, 0.34, 0.42, 12),
          new THREE.MeshStandardMaterial({
            color: hex,
            roughness: 0.85,
            bumpMap: textures.crochetBump,
            bumpScale: 0.04,
          }),
        );
        roll.rotation.z = Math.PI / 2;
        roll.position.set(-0.68 + idx * 0.45, 1.65, 0);
        roll.castShadow = true;
        g.add(roll);
      });
      g.add(leftPost, rightPost, crossBar);
      break;
    }

    case 'sewing_table': {
      const top = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.16, 1.45), woodMat);
      top.position.y = 0.98;
      top.castShadow = true;
      const runner = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.19, 1.49), burgundyMat);
      runner.position.y = 0.98;
      const legGeo = new THREE.BoxGeometry(0.14, 0.96, 0.14);
      const legPts: [number, number][] = [
        [-0.78, -0.58],
        [0.78, -0.58],
        [-0.78, 0.58],
        [0.78, 0.58],
      ];
      for (const [lx, lz] of legPts) {
        const leg = new THREE.Mesh(legGeo, woodMat);
        leg.position.set(lx, 0.48, lz);
        g.add(leg);
      }
      // Cute pincushion + yarn spool on top
      const pincushion = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 10), pinkMat);
      pincushion.scale.set(1, 0.72, 1);
      pincushion.position.set(-0.42, 1.16, 0.1);
      const spool = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.28, 10), goldMat);
      spool.position.set(0.45, 1.19, -0.1);
      g.add(top, runner, pincushion, spool);
      break;
    }

    case 'ribbon_barrier': {
      // Iconic slide-underneath tall striped ribbon arch!
      const postGeo = new THREE.CylinderGeometry(0.1, 0.12, 2.5, 10);
      const leftPost = new THREE.Mesh(postGeo, creamMat);
      leftPost.position.set(-1.08, 1.25, 0);
      const rightPost = leftPost.clone();
      rightPost.position.x = 1.08;
      const finialGeo = new THREE.SphereGeometry(0.18, 10, 10);
      const leftFinial = new THREE.Mesh(finialGeo, goldMat);
      leftFinial.position.set(-1.08, 2.55, 0);
      const rightFinial = leftFinial.clone();
      rightFinial.position.x = 1.08;

      const banner = new THREE.Mesh(
        new THREE.BoxGeometry(2.22, 0.96, 0.22),
        new THREE.MeshStandardMaterial({ map: textures.awningStripeMap, roughness: 0.55 }),
      );
      banner.position.y = 1.85;
      banner.castShadow = true;

      // Subtle golden underside bar signaling slide-underneath clearance
      const underBar = new THREE.Mesh(new THREE.BoxGeometry(2.22, 0.12, 0.26), goldMat);
      underBar.position.y = 1.34;
      g.add(leftPost, rightPost, leftFinial, rightFinial, banner, underBar);
      break;
    }

    case 'market_stall': {
      const counter = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.08, 2.55), creamMat);
      counter.position.y = 0.54;
      counter.castShadow = true;
      const frontTrim = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.26, 2.58), mintMat);
      frontTrim.position.y = 0.92;
      const poleGeo = new THREE.CylinderGeometry(0.075, 0.075, 1.68, 8);
      const pts: [number, number][] = [
        [-0.86, -1.16],
        [0.86, -1.16],
        [-0.86, 1.16],
        [0.86, 1.16],
      ];
      for (const [px, pz] of pts) {
        const pole = new THREE.Mesh(poleGeo, woodMat);
        pole.position.set(px, 1.84, pz);
        g.add(pole);
      }
      const awning = new THREE.Mesh(
        new THREE.ConeGeometry(1.65, 0.72, 4),
        new THREE.MeshStandardMaterial({ map: textures.awningStripeMap, roughness: 0.72 }),
      );
      awning.rotation.y = Math.PI / 4;
      awning.position.y = 2.86;
      awning.castShadow = true;
      g.add(counter, frontTrim, awning);
      break;
    }
  }

  return g;
}

/**
 * Creates richly themed roadside scenery clusters for Worlds 1-4 so the runner feels
 * like an enchanting continuous handmade crochet universe rather than an empty void.
 */
export function createSceneryProp(
  worldId: WorldId,
  variantIndex: number,
  textures: CrochetTextureSet,
): THREE.Group {
  const g = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({
    map: textures.woodMap,
    color: 0xd9b38a,
    roughness: 0.84,
  });
  const plasterMat = new THREE.MeshStandardMaterial({ color: 0xf4ecdc, roughness: 0.85 });
  const burgundyMat = new THREE.MeshStandardMaterial({ color: 0x811b2b, roughness: 0.7 });
  const terracottaMat = new THREE.MeshStandardMaterial({ color: 0xc26342, roughness: 0.78 });
  const bronzeMat = new THREE.MeshStandardMaterial({ color: 0x2e3338, roughness: 0.42, metalness: 0.55 });
  const foliageMat = new THREE.MeshStandardMaterial({ color: 0x3b7d39, roughness: 0.88 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xd8a83c, roughness: 0.42, metalness: 0.35 });

  const kind = (worldId * 3 + variantIndex) % 8;

  if (kind === 0 || kind === 4) {
    // Realistic leafy garden planter + blooming crochet flower showcase
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 0.68, 1.05, 14), terracottaMat);
    pot.position.y = 0.52;
    const potRim = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 0.96, 0.2, 14), terracottaMat);
    potRim.position.y = 1.02;
    const shrub1 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.95, 1), foliageMat);
    shrub1.position.set(0, 1.65, 0);
    const shrub2 = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.68, 1),
      new THREE.MeshStandardMaterial({ color: 0x4f9446, roughness: 0.86 }),
    );
    shrub2.position.set(0.42, 1.9, 0.25);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 2.2, 8), foliageMat);
    stem.position.y = 2.4;
    const bloom = createFlowerMesh(kind === 0 ? 'sunflower' : 'pink_rose', textures);
    bloom.scale.setScalar(2.4);
    bloom.position.set(0, 3.65, 0);
    g.add(pot, potRim, shrub1, shrub2, stem, bloom);
  } else if (kind === 1 || kind === 5) {
    // Rich Knotsnco Yarn Ball Sculpture resting on a warm wooden garden plinth
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.6, 0.42, 14), woodMat);
    plinth.position.y = 0.21;
    const ballColor = kind === 1 ? 0xd96b7c : 0x811b2b;
    const ball = new THREE.Mesh(
      new THREE.SphereGeometry(1.38, 16, 14),
      new THREE.MeshStandardMaterial({
        color: ballColor,
        roughness: 0.88,
        bumpMap: textures.crochetBump,
        bumpScale: 0.055,
      }),
    );
    ball.position.y = 1.65;
    const needleGeo = new THREE.CylinderGeometry(0.065, 0.045, 4.1, 8);
    const n1 = new THREE.Mesh(needleGeo, goldMat);
    n1.position.set(0, 2.25, 0);
    n1.rotation.z = 0.52;
    const n2 = new THREE.Mesh(needleGeo, woodMat);
    n2.position.set(0, 2.25, 0);
    n2.rotation.z = -0.45;
    const tip1 = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), burgundyMat);
    tip1.position.set(-1.02, 4.02, 0);
    g.add(plinth, ball, n1, n2, tip1);
  } else if (kind === 2 || kind === 6) {
    // Natural timber Knotsnco Garden Market Stall with striped fabric awning
    const base = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.95, 2.3), plasterMat);
    base.position.y = 0.98;
    const counterTop = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.16, 2.55), woodMat);
    counterTop.position.y = 1.98;
    const trim = new THREE.Mesh(new THREE.BoxGeometry(3.24, 0.34, 2.34), woodMat);
    trim.position.y = 0.2;
    const roof = new THREE.Mesh(
      new THREE.BoxGeometry(3.65, 0.45, 2.95),
      new THREE.MeshStandardMaterial({ map: textures.awningStripeMap, roughness: 0.78 }),
    );
    roof.position.y = 3.05;
    roof.rotation.x = 0.14;
    const postGeo = new THREE.CylinderGeometry(0.09, 0.1, 1.55, 8);
    const p1 = new THREE.Mesh(postGeo, woodMat);
    p1.position.set(-1.42, 2.45, 1.05);
    const p2 = p1.clone();
    p2.position.x = 1.42;
    const p3 = p1.clone();
    p3.position.z = -1.05;
    const p4 = p2.clone();
    p4.position.z = -1.05;
    const displayBouquet = createBouquetMesh('signature_bouquet', textures);
    displayBouquet.scale.setScalar(1.55);
    displayBouquet.position.set(0, 2.35, 0.4);
    g.add(base, counterTop, trim, roof, p1, p2, p3, p4, displayBouquet);
  } else {
    // Classic European wrought-iron park streetlamp with warm amber globe & terracotta planter
    const potBase = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.48, 0.7, 12), terracottaMat);
    potBase.position.y = 0.35;
    const shrub = new THREE.Mesh(new THREE.DodecahedronGeometry(0.55, 0), foliageMat);
    shrub.scale.set(1.1, 0.65, 1.1);
    shrub.position.y = 0.78;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.15, 4.4, 10), bronzeMat);
    post.position.y = 2.25;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.1, 0.1), bronzeMat);
    arm.position.set(0.48, 4.2, 0);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.28, 8), bronzeMat);
    cap.position.set(0.92, 4.18, 0);
    const lantern = new THREE.Mesh(
      new THREE.SphereGeometry(0.32, 10, 10),
      new THREE.MeshStandardMaterial({
        color: 0xfff3cc,
        emissive: 0xf4c254,
        emissiveIntensity: 0.7,
        roughness: 0.25,
      }),
    );
    lantern.position.set(0.92, 3.84, 0);
    g.add(potBase, shrub, post, arm, cap, lantern);
  }

  return g;
}

const SHARED_CLOUD_SPHERE = new THREE.SphereGeometry(1, 10, 8);

/**
 * Builds a realistic sunlit cumulus cloud with warm bright upper puffs and sky-shaded underside.
 */
export function createCrochetCloud(scale = 1, tintHex = 0xffffff): THREE.Group {
  const g = new THREE.Group();
  const puffMat = new THREE.MeshStandardMaterial({
    color: tintHex,
    roughness: 0.92,
    metalness: 0.0,
  });
  const baseMat = new THREE.MeshStandardMaterial({
    color: 0xc8dce9,
    roughness: 0.96,
    metalness: 0.0,
  });

  const puffs: [number, number, number, number, boolean][] = [
    [0, 0.32, 0, 1.62, false],
    [-1.42, -0.04, 0.12, 1.24, false],
    [1.42, -0.02, -0.08, 1.28, false],
    [-2.35, -0.34, 0.05, 0.9, true],
    [2.38, -0.32, 0.08, 0.92, true],
    [0.58, 0.65, 0.2, 1.12, false],
    [-0.68, 0.5, -0.15, 1.0, false],
    [0, -0.4, 0, 1.44, true],
  ];

  for (const [px, py, pz, r, isBase] of puffs) {
    const m = new THREE.Mesh(SHARED_CLOUD_SPHERE, isBase ? baseMat : puffMat);
    m.position.set(px, py, pz);
    m.scale.set(r * 1.18, r * 0.8, r * 0.86);
    g.add(m);
  }
  g.scale.setScalar(scale);
  return g;
}

/**
 * Builds a whimsical Knotsnco yarn hot-air balloon drifting over the sunlit countryside hills.
 */
export function createYarnHotAirBalloon(
  textures: CrochetTextureSet,
  primaryHex: number,
  stripeHex: number,
): THREE.Group {
  const g = new THREE.Group();

  const balloon = new THREE.Mesh(
    new THREE.SphereGeometry(2.1, 16, 12),
    new THREE.MeshStandardMaterial({
      color: primaryHex,
      roughness: 0.8,
      bumpMap: textures.crochetBump,
      bumpScale: 0.045,
    }),
  );
  balloon.scale.set(1.0, 1.18, 1.0);
  balloon.position.y = 2.6;

  const band = new THREE.Mesh(
    new THREE.TorusGeometry(2.04, 0.22, 8, 20),
    new THREE.MeshStandardMaterial({ color: stripeHex, roughness: 0.7 }),
  );
  band.rotation.x = Math.PI / 2;
  band.position.y = 2.6;

  const collar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.65, 0.42, 0.6, 10),
    new THREE.MeshStandardMaterial({ color: stripeHex, roughness: 0.72 }),
  );
  collar.position.y = 0.2;

  const basket = new THREE.Mesh(
    new THREE.BoxGeometry(0.95, 0.78, 0.95),
    new THREE.MeshStandardMaterial({ map: textures.wickerMap, roughness: 0.88 }),
  );
  basket.position.y = -1.15;

  const ropeMat = new THREE.MeshStandardMaterial({ color: 0x6b4528, roughness: 0.85 });
  const ropeGeo = new THREE.CylinderGeometry(0.03, 0.03, 1.25, 6);
  const corners: [number, number][] = [
    [-0.36, -0.36],
    [0.36, -0.36],
    [-0.36, 0.36],
    [0.36, 0.36],
  ];
  for (const [rx, rz] of corners) {
    const rope = new THREE.Mesh(ropeGeo, ropeMat);
    rope.position.set(rx, -0.45, rz);
    g.add(rope);
  }

  g.add(balloon, band, collar, basket);
  return g;
}

/**
 * Builds a warm stone-and-timber countryside windmill with burgundy roof & linen sails.
 */
export function createCrochetWindmill(textures: CrochetTextureSet): {
  group: THREE.Group;
  blades: THREE.Group;
} {
  const group = new THREE.Group();

  const tower = new THREE.Mesh(
    new THREE.CylinderGeometry(1.05, 1.8, 6.2, 14),
    new THREE.MeshStandardMaterial({
      color: 0xeee4d0,
      roughness: 0.88,
      bumpMap: textures.grassBump,
      bumpScale: 0.025,
    }),
  );
  tower.position.y = 3.1;

  const stoneBase = new THREE.Mesh(
    new THREE.CylinderGeometry(1.82, 1.98, 1.15, 14),
    new THREE.MeshStandardMaterial({ color: 0x9c9182, roughness: 0.92 }),
  );
  stoneBase.position.y = 0.58;

  const roof = new THREE.Mesh(
    new THREE.ConeGeometry(1.48, 1.85, 14),
    new THREE.MeshStandardMaterial({ color: 0x8a2230, roughness: 0.72 }),
  );
  roof.position.y = 7.05;

  const woodMat = new THREE.MeshStandardMaterial({
    map: textures.woodMap,
    color: 0xb98555,
    roughness: 0.84,
  });

  const door = new THREE.Mesh(new THREE.BoxGeometry(0.88, 1.55, 0.25), woodMat);
  door.position.set(0, 0.8, 1.65);

  const windowRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.36, 0.07, 8, 14),
    woodMat,
  );
  windowRing.position.set(0, 3.6, 1.32);

  const blades = new THREE.Group();
  blades.position.set(0, 5.5, 1.38);

  const hub = new THREE.Mesh(
    new THREE.SphereGeometry(0.36, 10, 10),
    new THREE.MeshStandardMaterial({ color: 0xd9a93d, roughness: 0.42, metalness: 0.3 }),
  );
  blades.add(hub);

  const sailColors = [0xf7eed8, 0xf2dfc0, 0xf7eed8, 0xe8b9b5];
  const sparGeo = new THREE.BoxGeometry(0.14, 3.3, 0.1);
  const sailGeo = new THREE.BoxGeometry(0.88, 2.38, 0.06);
  for (let i = 0; i < 4; i++) {
    const arm = new THREE.Group();
    arm.rotation.z = (i * Math.PI) / 2;
    const spar = new THREE.Mesh(sparGeo, woodMat);
    spar.position.y = 1.65;
    const sail = new THREE.Mesh(
      sailGeo,
      new THREE.MeshStandardMaterial({ color: sailColors[i], roughness: 0.82 }),
    );
    sail.position.set(0.38, 1.98, 0.04);
    arm.add(spar, sail);
    blades.add(arm);
  }

  group.add(stoneBase, tower, roof, door, windowRing, blades);
  return { group, blades };
}

const SHARED_FENCE_PICKET = new THREE.BoxGeometry(0.14, 1.0, 0.2);
const SHARED_FENCE_CAP = new THREE.ConeGeometry(0.11, 0.18, 4);

/**
 * Builds a warm natural timber garden picket fence lining the cobblestone runway.
 */
export function createPicketFenceSegment(textures: CrochetTextureSet, length = 12): THREE.Group {
  const g = new THREE.Group();
  const timberMat = new THREE.MeshStandardMaterial({
    map: textures.woodMap,
    color: 0xd7b387,
    roughness: 0.85,
  });
  const postMat = new THREE.MeshStandardMaterial({
    map: textures.woodMap,
    color: 0xb68656,
    roughness: 0.86,
  });

  const railGeo = new THREE.BoxGeometry(0.1, 0.12, length);
  const topRail = new THREE.Mesh(railGeo, timberMat);
  topRail.position.y = 0.78;
  const botRail = new THREE.Mesh(railGeo, timberMat);
  botRail.position.y = 0.32;
  g.add(topRail, botRail);

  const count = 8;
  for (let i = 0; i < count; i++) {
    const z = -length / 2 + (i + 0.5) * (length / count);
    const picket = new THREE.Mesh(SHARED_FENCE_PICKET, i % 4 === 0 ? postMat : timberMat);
    picket.position.set(0, 0.5, z);
    const cap = new THREE.Mesh(SHARED_FENCE_CAP, postMat);
    cap.rotation.y = Math.PI / 4;
    cap.position.set(0, 1.08, z);
    g.add(picket, cap);
  }

  return g;
}

const SHARED_CANOPY_DODECA = new THREE.DodecahedronGeometry(1, 1);
const SHARED_PINE_CONE = new THREE.ConeGeometry(1, 2.2, 8);

/**
 * Builds realistic multi-canopy deciduous, pine, or cherry-blossom garden trees with bark trunks.
 */
export function createNaturalTree(
  textures: CrochetTextureSet,
  variant: 'oak' | 'pine' | 'blossom',
): THREE.Group {
  const g = new THREE.Group();

  const barkMat = new THREE.MeshStandardMaterial({
    map: textures.woodMap,
    color: 0x7a5132,
    roughness: 0.92,
  });

  if (variant === 'pine') {
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.36, 2.4, 8), barkMat);
    trunk.position.y = 1.2;
    g.add(trunk);

    const tiers: [number, number, number][] = [
      [2.6, 1.85, 0x295f32],
      [4.1, 1.48, 0x34723b],
      [5.4, 1.05, 0x428746],
    ];
    for (const [y, rad, hex] of tiers) {
      const cone = new THREE.Mesh(
        SHARED_PINE_CONE,
        new THREE.MeshStandardMaterial({ color: hex, roughness: 0.88 }),
      );
      cone.scale.set(rad, rad * 0.95, rad);
      cone.position.y = y;
      g.add(cone);
    }
    return g;
  }

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.42, 2.9, 8), barkMat);
  trunk.position.y = 1.45;
  g.add(trunk);

  const palette =
    variant === 'blossom'
      ? [0xdf7b96, 0xee9db2, 0xf7c5d2, 0xd46a86]
      : [0x2e6b31, 0x3e823c, 0x529944, 0x62aa4f];

  const clusters: [number, number, number, number][] = [
    [0, 3.9, 0, 1.65],
    [-1.1, 3.25, 0.45, 1.15],
    [1.15, 3.35, -0.35, 1.2],
    [0.35, 4.65, 0.35, 1.1],
    [-0.55, 4.35, -0.55, 1.05],
  ];

  clusters.forEach(([cx, cy, cz, r], idx) => {
    const leaf = new THREE.Mesh(
      SHARED_CANOPY_DODECA,
      new THREE.MeshStandardMaterial({
        color: palette[idx % palette.length],
        roughness: 0.88,
      }),
    );
    leaf.position.set(cx, cy, cz);
    leaf.scale.set(r * 1.08, r * 0.88, r * 1.04);
    g.add(leaf);
  });

  return g;
}


