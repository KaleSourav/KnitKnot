import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { KnottyAudioEngine } from './audio';
import {
  createCollectibleMesh,
  createCrochetCloud,
  createCrochetWindmill,
  createKnotsncoMascot,
  createNaturalTree,
  createObstacleMesh,
  createPicketFenceSegment,
  createSceneryProp,
  createYarnHotAirBalloon,
  type MascotRig,
} from './crochetModels';
import { createCrochetTextures, type CrochetTextureSet } from './crochetTextures';
import {
  calculatePickupPoints,
  checkNearMiss,
  checkObstacleCollision,
  classifySwipeGesture,
  generateTrackWave,
  getDayNightCycle,
  getDifficultyProfile,
  getWorldForDistance,
  isRareBouquet,
  LANE_WIDTH,
  OBSTACLE_SPECS,
  POWERUP_SPECS,
  SCORE_VALUES,
  WORLD_THEMES,
  type SwipeDirection,
} from './rules';
import type {
  ActivePowerUp,
  EquippedCosmetics,
  GamePhase,
  HudSnapshot,
  LaneIndex,
  ObstacleKind,
  PowerUpType,
  RunStats,
  SpawnedCollectible,
  SpawnedObstacle,
  WorldId,
} from './types';

interface ObstacleEntity extends SpawnedObstacle {
  mesh: THREE.Group;
}

interface CollectibleEntity extends SpawnedCollectible {
  mesh: THREE.Group;
  bobOffset: number;
}

interface SceneryEntity {
  mesh: THREE.Group;
  side: -1 | 1;
  worldId: WorldId;
}

interface ParticleSlot {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  scale: number;
  rotY: number;
}

export interface RunnerEngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onGameOver: (stats: RunStats) => void;
  onPhaseChange: (phase: GamePhase) => void;
  onToggleMuteShortcut: () => void;
}

const GRAVITY = 38;
const JUMP_VELOCITY = 14.8;
const SLIDE_DURATION = 0.68;
const MAX_PARTICLES = 140;

const _dummyObj = new THREE.Object3D();
const _targetSky = new THREE.Color();
const _targetFog = new THREE.Color();
const _targetGround = new THREE.Color();
const _targetTrack = new THREE.Color();
const _targetSkyTint = new THREE.Color();
const _scratchColor = new THREE.Color();
const _partColor = new THREE.Color();
const _nightSkyColor = new THREE.Color('#0E1630');
const _nightFogColor = new THREE.Color('#1B2647');
const _nightGroundTint = new THREE.Color('#475A78');
const _nightTrackTint = new THREE.Color('#7B89A8');
const _dayHemiSky = new THREE.Color(0xa3d4ff);
const _nightHemiSky = new THREE.Color(0x5c7ec9);
const _dayHemiGround = new THREE.Color(0x8b9b76);
const _nightHemiGround = new THREE.Color(0x1f2842);
const _dayKeyColor = new THREE.Color(0xfff5de);
const _nightKeyColor = new THREE.Color(0xb8d4ff);
const _dayRimColor = new THREE.Color(0xd4ecff);
const _nightRimColor = new THREE.Color(0x9ec4ff);
const _cloudDayColor = new THREE.Color(0xffffff);
const _cloudNightColor = new THREE.Color(0x4b5c86);

function detectSoftwareGl(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class KnottyRunnerEngine {
  private readonly container: HTMLElement;
  private readonly audio: KnottyAudioEngine;
  private readonly callbacks: RunnerEngineCallbacks;
  private readonly isSoftwareGl: boolean;

  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private textures!: CrochetTextureSet;
  private mascot!: MascotRig;
  private trackMaterial!: THREE.MeshStandardMaterial;
  private groundMaterial!: THREE.MeshStandardMaterial;
  private skyDomeMaterial!: THREE.MeshBasicMaterial;
  private nightSkyDomeMaterial!: THREE.MeshBasicMaterial;
  private hemiLight!: THREE.HemisphereLight;
  private keyLight!: THREE.DirectionalLight;
  private rimLight!: THREE.DirectionalLight;
  private particleMesh!: THREE.InstancedMesh;
  private flowerBedMesh!: THREE.InstancedMesh;
  private flowerBedData: { x: number; z: number; scale: number; phase: number }[] = [];
  private bushBedMesh!: THREE.InstancedMesh;
  private bushBedData: { x: number; z: number; scale: number; phase: number }[] = [];
  private particles: ParticleSlot[] = [];
  private particleCursor = 0;

  private obstacles: ObstacleEntity[] = [];
  private collectibles: CollectibleEntity[] = [];
  private scenery: SceneryEntity[] = [];
  private archRings: THREE.Group[] = [];
  private clouds: { group: THREE.Group; speedX: number; baseY: number; phase: number }[] = [];
  private cloudMaterials: THREE.MeshStandardMaterial[] = [];
  private balloons: { group: THREE.Group; baseY: number; phase: number }[] = [];
  private fences: THREE.Group[] = [];
  private trees: THREE.Group[] = [];
  private windmillBlades: THREE.Group[] = [];
  private sunGroup!: THREE.Group;
  private moonGroup!: THREE.Group;
  private starFieldMaterial!: THREE.PointsMaterial;
  private starField!: THREE.Points;

  private nextEntityId = 1;
  private frameId = 0;
  private disposed = false;
  private lastTimestamp = 0;
  private hudEmitTimer = 0;

  // Game phase & run state
  private phase: GamePhase = 'title';
  private elapsedSec = 0;
  private distance = 0;
  private score = 0;
  private flowers = 0;
  private bouquets = 0;
  private rareBouquets = 0;
  private goldenFlowers = 0;
  private hearts = 0;
  private yarn = 0;
  private nearMisses = 0;
  private maxSpeed = 0;
  private hadCollision = false;
  private currentCleanDistance = 0;
  private maxCleanDistance = 0;
  private currentWorldId: WorldId = 0;
  private nightFactor = 0;
  private isNightMode = false;
  private nightOverride: boolean | null = null;
  private equippedCosmetics: EquippedCosmetics;

  // Player kinematics
  private targetLane: LaneIndex = 0;
  private playerX = 0;
  private playerY = 0;
  private playerVy = 0;
  private isGrounded = true;
  private slideTimer = 0;
  private jumpBufferTimer = 0;
  private invulnTimer = 0;
  private runCycle = 0;
  private footstepAccum = 0;
  private squashX = 1;
  private squashY = 1;
  private slideBlend = 0;
  private trailTimer = 0;

  // Juice, camera & transitions
  private hitstopTimer = 0;
  private defeatBeatTimer = 0;
  private trauma = 0;
  private titleClock = 0;
  private cameraPos = new THREE.Vector3(0, 4.4, 8.6);
  private cameraLook = new THREE.Vector3(0, 1.35, -8);

  // Spawning & power-ups
  private nextSpawnZ = -40;
  private activePowerUps = new Map<PowerUpType, { remaining: number; duration: number }>();
  private bannerText: string | null = null;
  private bannerTimer = 0;
  private floatingEvent: HudSnapshot['floatingEvent'] = null;
  private floatingEventId = 1;
  private floatingEventTimer = 0;

  // Touch swipe tracking (multi-touch safe, instant touchmove trigger)
  private touchStartX = 0;
  private touchStartY = 0;
  private touchActive = false;
  private touchSwiped = false;
  private activeTouchId: number | null = null;
  private isMobileGpu = false;

  private resizeObserver: ResizeObserver | null = null;
  private reducedMotion = false;
  private readonly embeddedShowcase: boolean;
  private renderPaused = false;

  constructor(
    container: HTMLElement,
    audio: KnottyAudioEngine,
    initialCosmetics: EquippedCosmetics,
    callbacks: RunnerEngineCallbacks,
    options?: { embeddedShowcase?: boolean },
  ) {
    this.container = container;
    this.audio = audio;
    this.equippedCosmetics = { ...initialCosmetics };
    this.callbacks = callbacks;
    this.embeddedShowcase = Boolean(options?.embeddedShowcase);
    this.isSoftwareGl = detectSoftwareGl();
    this.isMobileGpu =
      typeof window !== 'undefined' &&
      (window.matchMedia?.('(pointer: coarse)').matches ||
        Math.min(window.innerWidth, window.innerHeight) < 640);
    this.reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    this.initThree();
    this.initWorldGeometry();
    this.initParticles();
    this.attachEvents();
    this.syncBodyState('title');
    this.emitHud(true);

    // Position camera cleanly on frame 0 for both widescreen desktop and portrait mobile
    const isPortrait = this.camera.aspect < 0.95;
    this.cameraPos.set(isPortrait ? 0 : 1.55, isPortrait ? 2.55 : 2.25, isPortrait ? 7.6 : 4.95);
    this.cameraLook.set(isPortrait ? 0 : -0.55, isPortrait ? -0.45 : 1.32, -1.2);
    this.camera.position.copy(this.cameraPos);
    this.camera.lookAt(this.cameraLook);
    this.mascot.root.rotation.y = Math.PI;
    this.renderer.render(this.scene, this.camera);

    this.lastTimestamp = performance.now();
    this.scheduleNextFrame();
  }

  private initThree(): void {
    const width = Math.max(320, this.container.clientWidth || window.innerWidth);
    const height = Math.max(320, this.container.clientHeight || window.innerHeight);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, this.isMobileGpu ? 1.5 : 2),
    );
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.96;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;

    const canvas = this.renderer.domElement;
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    canvas.setAttribute('data-testid', 'knotty-dash-canvas');
    canvas.dataset.lane = '0';
    canvas.dataset.jumping = '0';
    canvas.dataset.sliding = '0';
    this.container.appendChild(canvas);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#5CA8EC');
    this.scene.fog = new THREE.Fog('#C6E2F5', 46, 138);

    // Studio PBR environment reflection on all devices
    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    pmremGenerator.dispose();

    this.camera = new THREE.PerspectiveCamera(56, width / height, 0.1, 165);
    this.camera.position.set(2.4, 2.35, 5.2);
    this.camera.lookAt(0, 1.3, 0);

    // Natural sunlit sky-to-meadow hemisphere + crisp warm afternoon sun + bright sky rim light
    this.hemiLight = new THREE.HemisphereLight(0xa3d4ff, 0x8b9b76, 0.88);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xfff5de, 1.48);
    this.keyLight.position.set(14, 24, 15);
    this.keyLight.castShadow = !this.isSoftwareGl;
    if (!this.isSoftwareGl) {
      const shadowSize = this.isMobileGpu ? 512 : 1024;
      this.keyLight.shadow.mapSize.set(shadowSize, shadowSize);
      this.keyLight.shadow.camera.near = 2;
      this.keyLight.shadow.camera.far = 75;
      this.keyLight.shadow.camera.left = -18;
      this.keyLight.shadow.camera.right = 18;
      this.keyLight.shadow.camera.top = 24;
      this.keyLight.shadow.camera.bottom = -18;
      this.keyLight.shadow.bias = -0.0005;
      this.keyLight.shadow.normalBias = 0.02;
    }
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight(0xd4ecff, 0.54);
    this.rimLight.position.set(-12, 10, -18);
    this.scene.add(this.rimLight);

    this.textures = createCrochetTextures(this.renderer.capabilities.getMaxAnisotropy());
  }

  private initWorldGeometry(): void {
    // Realistic sunlit natural grass meadow extending toward atmospheric horizon
    this.groundMaterial = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#FFFFFF'),
      map: this.textures.meadowMap,
      bumpMap: this.textures.grassBump,
      bumpScale: 0.035,
      roughness: 0.94,
      metalness: 0.0,
    });
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(190, 230), this.groundMaterial);
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(0, -0.04, -75);
    ground.receiveShadow = true;
    this.scene.add(ground);

    // 3-Lane Sunlit Garden Cobblestone & Yarn-Curbed Runway raised by 0.04 on Y
    this.trackMaterial = new THREE.MeshStandardMaterial({
      color: new THREE.Color(0xffffff),
      map: this.textures.trackMap,
      bumpMap: this.textures.grassBump,
      bumpScale: 0.02,
      roughness: 0.88,
      metalness: 0.0,
    });
    const trackWidth = LANE_WIDTH * 3 + 0.9;
    const track = new THREE.Mesh(new THREE.PlaneGeometry(trackWidth, 230), this.trackMaterial);
    track.rotation.x = -Math.PI / 2;
    track.position.set(0, 0, -75);
    track.receiveShadow = true;
    this.scene.add(track);

    // Vibrant Sunlit Sky Dome + Warm Crochet Sun in the upper sky
    this.skyDomeMaterial = new THREE.MeshBasicMaterial({
      map: this.textures.skyGradientMap,
      side: THREE.BackSide,
      fog: false,
      depthWrite: false,
    });
    const skyDome = new THREE.Mesh(new THREE.SphereGeometry(135, 24, 16), this.skyDomeMaterial);
    skyDome.position.set(0, -10, -40);
    this.scene.add(skyDome);

    // Starry Night Sky Overlay Dome (smoothly fades in during Chrome Dino-style Night Mode)
    this.nightSkyDomeMaterial = new THREE.MeshBasicMaterial({
      map: this.textures.nightSkyGradientMap,
      side: THREE.BackSide,
      transparent: true,
      opacity: 0,
      fog: false,
      depthWrite: false,
    });
    const nightSkyDome = new THREE.Mesh(
      new THREE.SphereGeometry(133, 24, 16),
      this.nightSkyDomeMaterial,
    );
    nightSkyDome.position.set(0, -10, -40);
    this.scene.add(nightSkyDome);

    // Twinkling Starfield across the upper night sky dome
    const starCount = 180;
    const starPositions = new Float32Array(starCount * 3);
    const starColors = new Float32Array(starCount * 3);
    let starSeed = 777;
    const starRng = () => {
      starSeed = (1664525 * starSeed + 1013904223) >>> 0;
      return starSeed / 0xffffffff;
    };
    for (let i = 0; i < starCount; i++) {
      const theta = (starRng() - 0.5) * Math.PI * 1.35; // arc across forward sky
      const phi = 0.14 + starRng() * 0.72; // above horizon up to zenith
      const r = 114;
      starPositions[i * 3] = Math.sin(theta) * Math.cos(phi) * r;
      starPositions[i * 3 + 1] = Math.sin(phi) * r - 4;
      starPositions[i * 3 + 2] = -Math.cos(theta) * Math.cos(phi) * r - 18;
      const tintRoll = starRng();
      if (tintRoll < 0.25) {
        starColors[i * 3] = 1.0;
        starColors[i * 3 + 1] = 0.94;
        starColors[i * 3 + 2] = 0.72;
      } else if (tintRoll < 0.45) {
        starColors[i * 3] = 0.78;
        starColors[i * 3 + 1] = 0.89;
        starColors[i * 3 + 2] = 1.0;
      } else {
        starColors[i * 3] = 1.0;
        starColors[i * 3 + 1] = 1.0;
        starColors[i * 3 + 2] = 1.0;
      }
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    starGeo.setAttribute('color', new THREE.BufferAttribute(starColors, 3));
    this.starFieldMaterial = new THREE.PointsMaterial({
      size: 1.35,
      sizeAttenuation: true,
      vertexColors: true,
      transparent: true,
      opacity: 0,
      fog: false,
      depthWrite: false,
    });
    this.starField = new THREE.Points(starGeo, this.starFieldMaterial);
    this.scene.add(this.starField);

    this.sunGroup = new THREE.Group();
    const sunCore = new THREE.Mesh(
      new THREE.SphereGeometry(4.4, 16, 14),
      new THREE.MeshBasicMaterial({ color: 0xfff6cc, fog: false }),
    );
    const sunHalo = new THREE.Mesh(
      new THREE.RingGeometry(5.2, 8.6, 24),
      new THREE.MeshBasicMaterial({
        color: 0xffdf7a,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.34,
        fog: false,
      }),
    );
    this.sunGroup.add(sunCore, sunHalo);
    this.sunGroup.position.set(14, 19.5, -86);
    this.scene.add(this.sunGroup);

    // Glowing Crescent Moon (rises gracefully in upper-left sky during Night Mode)
    this.moonGroup = new THREE.Group();
    const moonDisc = new THREE.Mesh(
      new THREE.CircleGeometry(3.8, 28),
      new THREE.MeshBasicMaterial({ color: 0xfff6d6, fog: false }),
    );
    const moonShadowCut = new THREE.Mesh(
      new THREE.CircleGeometry(3.35, 28),
      new THREE.MeshBasicMaterial({ color: 0x101a3b, fog: false }),
    );
    moonShadowCut.position.set(1.45, 0.72, 0.08);
    const moonHalo = new THREE.Mesh(
      new THREE.RingGeometry(4.2, 7.6, 28),
      new THREE.MeshBasicMaterial({
        color: 0xa6c8ff,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.24,
        fog: false,
      }),
    );
    moonHalo.position.z = -0.05;
    this.moonGroup.add(moonDisc, moonShadowCut, moonHalo);
    this.moonGroup.position.set(-16, -18, -86);
    this.moonGroup.visible = false;
    this.scene.add(this.moonGroup);

    // Layered natural green countryside rolling hills & distant atmospheric ridges outside the runway corridor
    const hillConfigs: { x: number; y: number; z: number; sx: number; sy: number; sz: number; hex: number }[] = [
      { x: -31, y: -2.0, z: -28, sx: 20, sy: 6.2, sz: 18, hex: 0x4f9142 },
      { x: 32, y: -2.0, z: -34, sx: 20, sy: 6.6, sz: 19, hex: 0x579b47 },
      { x: -40, y: -2.2, z: -64, sx: 26, sy: 10.8, sz: 24, hex: 0x3b7a3c },
      { x: 42, y: -2.0, z: -68, sx: 27, sy: 11.4, sz: 25, hex: 0x438240 },
      { x: -34, y: -2.4, z: -98, sx: 26, sy: 14.5, sz: 22, hex: 0x538478 },
      { x: 36, y: -2.4, z: -100, sx: 27, sy: 15.2, sz: 22, hex: 0x5d8d88 },
      { x: -17, y: -3.2, z: -118, sx: 22, sy: 11.5, sz: 14, hex: 0x6f99a3 },
      { x: 19, y: -3.2, z: -118, sx: 22, sy: 12.0, sz: 14, hex: 0x77a0ad },
    ];
    const sharedHillGeo = new THREE.SphereGeometry(1, 16, 12);
    for (const h of hillConfigs) {
      const hill = new THREE.Mesh(
        sharedHillGeo,
        new THREE.MeshStandardMaterial({
          color: h.hex,
          roughness: 0.94,
          bumpMap: this.textures.grassBump,
          bumpScale: 0.04,
        }),
      );
      hill.scale.set(h.sx, h.sy, h.sz);
      hill.position.set(h.x, h.y, h.z);
      this.scene.add(hill);
    }

    // Lush Multi-Layer Sunlit Cumulus Cloudscape across the blue sky
    const cloudLayout: [number, number, number, number, number][] = [
      [-14, 9.4, -32, 1.25, 0.55],
      [13, 10.4, -36, 1.35, -0.45],
      [-4, 12.0, -48, 1.65, 0.35],
      [21, 12.8, -54, 1.65, -0.4],
      [-24, 12.2, -58, 1.85, 0.5],
      [7, 14.4, -68, 2.05, -0.3],
      [-13, 15.8, -78, 2.2, 0.38],
      [25, 15.0, -82, 2.05, -0.35],
      [-32, 13.6, -46, 1.6, 0.48],
      [30, 12.2, -44, 1.5, -0.52],
      [0, 11.6, -86, 2.4, 0.25],
      [-20, 10.0, -70, 1.7, 0.42],
      [16, 10.6, -72, 1.75, -0.44],
      [-7, 9.8, -38, 1.15, 0.5],
    ];
    for (let i = 0; i < cloudLayout.length; i++) {
      const [cx, cy, cz, sc, speedX] = cloudLayout[i];
      const cloud = createCrochetCloud(sc, i % 3 === 0 ? 0xfbfdff : 0xffffff);
      cloud.traverse((obj) => {
        if (obj instanceof THREE.Mesh && obj.material instanceof THREE.MeshStandardMaterial) {
          this.cloudMaterials.push(obj.material);
        }
      });
      cloud.position.set(cx, cy, cz);
      this.scene.add(cloud);
      this.clouds.push({ group: cloud, speedX, baseY: cy, phase: i * 0.8 });
    }

    // Vibrant Knotsnco Yarn Hot Air Balloons floating over the sunlit green hills
    const balloonSpecs: [number, number, number, number, number, number][] = [
      [-16, 10.8, -62, 0x991c30, 0xf2c249, 0.95],
      [19, 12.4, -72, 0x2f76b8, 0xfaf0d7, 1.05],
      [8, 11.6, -84, 0xd96b52, 0xf2c249, 0.85],
    ];
    balloonSpecs.forEach(([bx, by, bz, c1, c2, sc], idx) => {
      const b = createYarnHotAirBalloon(this.textures, c1, c2);
      b.scale.setScalar(sc);
      b.position.set(bx, by, bz);
      this.scene.add(b);
      this.balloons.push({ group: b, baseY: by, phase: idx * 2.1 });
    });

    // Warm stone-and-timber countryside windmills perched in the green hills
    const wmLeft = createCrochetWindmill(this.textures);
    wmLeft.group.position.set(-19, 0.2, -52);
    wmLeft.group.rotation.y = 0.45;
    wmLeft.group.scale.setScalar(1.25);
    this.scene.add(wmLeft.group);
    this.windmillBlades.push(wmLeft.blades);

    const wmRight = createCrochetWindmill(this.textures);
    wmRight.group.position.set(22, 0.4, -76);
    wmRight.group.rotation.y = -0.5;
    wmRight.group.scale.setScalar(1.45);
    this.scene.add(wmRight.group);
    this.windmillBlades.push(wmRight.blades);

    // Natural oak, pine, and cherry-blossom trees lining both outer meadows
    const treeVariants: ('oak' | 'pine' | 'blossom')[] = ['oak', 'pine', 'oak', 'blossom', 'pine', 'oak'];
    for (let i = 0; i < 14; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const tree = createNaturalTree(this.textures, treeVariants[i % treeVariants.length]);
      const x = side * (11.2 + (i % 4) * 2.4);
      const z = 4 - i * 8.6;
      const sc = 0.88 + (i % 3) * 0.22;
      tree.scale.setScalar(sc);
      tree.position.set(x, 0, z);
      tree.rotation.y = i * 1.15;
      this.scene.add(tree);
      this.trees.push(tree);
    }

    // Continuous natural timber picket fences lining both edges of the runway
    for (let i = 0; i < 10; i++) {
      const z = 8 - i * 12;
      const leftFence = createPicketFenceSegment(this.textures, 12);
      leftFence.position.set(-5.35, 0, z);
      const rightFence = createPicketFenceSegment(this.textures, 12);
      rightFence.position.set(5.35, 0, z);
      this.scene.add(leftFence, rightFence);
      this.fences.push(leftFence, rightFence);
    }

    // Performance-optimized InstancedMesh of 64 lush leafy garden shrubs along the fence lines
    const bushCount = 64;
    const bushGeo = new THREE.DodecahedronGeometry(0.58, 1);
    const bushMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 });
    this.bushBedMesh = new THREE.InstancedMesh(bushGeo, bushMat, bushCount);
    this.bushBedMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.bushBedMesh.frustumCulled = false;
    const bushPalette = [0x2e6b31, 0x3b7d39, 0x4b8f42, 0x275d2b];
    for (let i = 0; i < bushCount; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const x = side * (5.95 + (i % 5) * 1.55);
      const z = 10 - (i / bushCount) * 116;
      const scale = 0.72 + (i % 4) * 0.24;
      this.bushBedData.push({ x, z, scale, phase: i * 0.42 });
      _dummyObj.position.set(x, 0.34 * scale, z);
      _dummyObj.scale.set(scale * 1.25, scale * 0.85, scale * 1.18);
      _dummyObj.rotation.set(0, i * 0.9, 0);
      _dummyObj.updateMatrix();
      this.bushBedMesh.setMatrixAt(i, _dummyObj.matrix);
      this.bushBedMesh.setColorAt(i, _partColor.setHex(bushPalette[i % bushPalette.length]));
    }
    this.bushBedMesh.instanceMatrix.needsUpdate = true;
    if (this.bushBedMesh.instanceColor) this.bushBedMesh.instanceColor.needsUpdate = true;
    this.scene.add(this.bushBedMesh);

    // Performance-optimized InstancedMesh of 96 vibrant natural botanical wildflowers along both meadows
    const bedCount = 96;
    const bedGeo = new THREE.DodecahedronGeometry(0.28, 0);
    const bedMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.76 });
    this.flowerBedMesh = new THREE.InstancedMesh(bedGeo, bedMat, bedCount);
    this.flowerBedMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.flowerBedMesh.frustumCulled = false;
    const bedPalette = [0xf2b705, 0xc92a3e, 0xfffdf5, 0x8e6bbf, 0x4a90d9, 0xf28c38];
    for (let i = 0; i < bedCount; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const x = side * (6.1 + (i % 7) * 1.45);
      const z = 10 - (i / bedCount) * 116;
      const scale = 0.72 + (i % 4) * 0.2;
      this.flowerBedData.push({ x, z, scale, phase: i * 0.55 });
      _dummyObj.position.set(x, 0.24 * scale, z);
      _dummyObj.scale.set(scale * 1.1, scale * 0.72, scale * 1.1);
      _dummyObj.rotation.set(0, i * 0.7, 0);
      _dummyObj.updateMatrix();
      this.flowerBedMesh.setMatrixAt(i, _dummyObj.matrix);
      this.flowerBedMesh.setColorAt(i, _partColor.setHex(bedPalette[i % bedPalette.length]));
    }
    this.flowerBedMesh.instanceMatrix.needsUpdate = true;
    if (this.flowerBedMesh.instanceColor) this.flowerBedMesh.instanceColor.needsUpdate = true;
    this.scene.add(this.flowerBedMesh);

    // Decorative Knotsnco yarn arches spanning the runway at intervals (tall silhouette landmark in vista!)
    const archMat = new THREE.MeshStandardMaterial({
      color: 0x811b2b,
      roughness: 0.72,
      bumpMap: this.textures.crochetBump,
      bumpScale: 0.03,
    });
    const archTrimMat = new THREE.MeshStandardMaterial({ color: 0xf5d76e, roughness: 0.35, metalness: 0.3 });
    for (let i = 0; i < 3; i++) {
      const archGroup = new THREE.Group();
      const arch = new THREE.Mesh(new THREE.TorusGeometry(5.6, 0.34, 10, 28, Math.PI), archMat);
      arch.position.y = 0.2;
      const trim = new THREE.Mesh(new THREE.TorusGeometry(5.22, 0.12, 8, 28, Math.PI), archTrimMat);
      trim.position.y = 0.2;
      const topBloom = createCollectibleMesh('flower', this.textures, { flowerVariant: 'sunflower' });
      topBloom.scale.setScalar(2.4);
      topBloom.position.set(0, 5.9, 0.2);
      archGroup.add(arch, trim, topBloom);
      archGroup.position.set(0, 0, -24 - i * 44);
      this.scene.add(archGroup);
      this.archRings.push(archGroup);
    }

    // Populate roadside scenery on left & right of runway
    for (let i = 0; i < 16; i++) {
      const side: -1 | 1 = i % 2 === 0 ? -1 : 1;
      const prop = createSceneryProp(0, i, this.textures);
      const z = 8 - Math.floor(i / 2) * 14.5;
      prop.position.set(side * (6.8 + (i % 3) * 1.4), 0, z);
      prop.rotation.y = side === -1 ? Math.PI * 0.2 : -Math.PI * 0.2;
      this.scene.add(prop);
      this.scenery.push({ mesh: prop, side, worldId: 0 });
    }

    // Create official Knotsnco 3D Mascot
    this.mascot = createKnotsncoMascot(this.textures);
    this.mascot.applyCosmetics(this.equippedCosmetics);
    this.scene.add(this.mascot.root);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
  }

  private initParticles(): void {
    const geo = new THREE.OctahedronGeometry(0.16, 0);
    const mat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.45,
      metalness: 0.1,
    });
    this.particleMesh = new THREE.InstancedMesh(geo, mat, MAX_PARTICLES);
    this.particleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.particleMesh.frustumCulled = false;

    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: -50,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 1,
        scale: 0,
        rotY: 0,
      });
      _dummyObj.position.set(0, -50, 0);
      _dummyObj.scale.setScalar(0);
      _dummyObj.updateMatrix();
      this.particleMesh.setMatrixAt(i, _dummyObj.matrix);
      this.particleMesh.setColorAt(i, _partColor.setHex(0xf8d9d8));
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;
    if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;
    this.scene.add(this.particleMesh);
  }

  private spawnParticles(
    x: number,
    y: number,
    z: number,
    count: number,
    palette: number[],
    spread = 3.2,
  ): void {
    for (let i = 0; i < count; i++) {
      const slot = this.particles[this.particleCursor];
      const idx = this.particleCursor;
      this.particleCursor = (this.particleCursor + 1) % MAX_PARTICLES;

      slot.active = true;
      slot.x = x + (Math.random() - 0.5) * 0.4;
      slot.y = y + (Math.random() - 0.5) * 0.3;
      slot.z = z + (Math.random() - 0.5) * 0.4;
      slot.vx = (Math.random() - 0.5) * spread;
      slot.vy = 2.0 + Math.random() * (spread * 0.9);
      slot.vz = (Math.random() - 0.5) * spread;
      slot.life = 0;
      slot.maxLife = 0.42 + Math.random() * 0.38;
      slot.scale = 0.65 + Math.random() * 0.75;
      slot.rotY = Math.random() * Math.PI * 2;

      const hex = palette[i % palette.length];
      this.particleMesh.setColorAt(idx, _partColor.setHex(hex));
    }
    if (this.particleMesh.instanceColor) {
      this.particleMesh.instanceColor.needsUpdate = true;
    }
  }

  private updateParticles(dt: number, worldSpeed: number): void {
    let anyChanged = false;
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      anyChanged = true;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        _dummyObj.position.set(0, -50, 0);
        _dummyObj.scale.setScalar(0);
        _dummyObj.updateMatrix();
        this.particleMesh.setMatrixAt(i, _dummyObj.matrix);
        continue;
      }
      p.vy -= 11.5 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += (p.vz + worldSpeed * 0.45) * dt;
      p.rotY += dt * 6;
      const ratio = 1 - p.life / p.maxLife;
      _dummyObj.position.set(p.x, Math.max(0.05, p.y), p.z);
      _dummyObj.rotation.set(p.rotY, p.rotY * 0.7, 0);
      _dummyObj.scale.setScalar(p.scale * ratio);
      _dummyObj.updateMatrix();
      this.particleMesh.setMatrixAt(i, _dummyObj.matrix);
    }
    if (anyChanged) {
      this.particleMesh.instanceMatrix.needsUpdate = true;
    }
  }

  private clearRunEntities(): void {
    for (const o of this.obstacles) {
      this.scene.remove(o.mesh);
    }
    this.obstacles = [];
    for (const c of this.collectibles) {
      this.scene.remove(c.mesh);
    }
    this.collectibles = [];
  }

  public applyCosmetics(equipped: EquippedCosmetics): void {
    this.equippedCosmetics = { ...equipped };
    this.mascot.applyCosmetics(equipped);
  }

  public getPhase(): GamePhase {
    return this.phase;
  }

  public setNightOverride(forced: boolean | null): void {
    this.nightOverride = forced;
    this.nightFactor = forced ? 1 : 0;
    this.isNightMode = Boolean(forced);
    this.applyDayNightVisuals(1);
    this.emitHud(true);
  }

  public startRun(): void {
    this.audio.unlock();
    this.clearRunEntities();

    this.elapsedSec = 0;
    this.distance = 0;
    this.score = 0;
    this.flowers = 0;
    this.bouquets = 0;
    this.rareBouquets = 0;
    this.goldenFlowers = 0;
    this.hearts = 0;
    this.yarn = 0;
    this.nearMisses = 0;
    this.maxSpeed = 13.5;
    this.hadCollision = false;
    this.currentCleanDistance = 0;
    this.maxCleanDistance = 0;
    this.currentWorldId = 0;
    this.nightFactor = this.nightOverride ? 1 : 0;
    this.isNightMode = Boolean(this.nightOverride);
    this.applyDayNightVisuals(1);

    this.targetLane = 0;
    this.playerX = 0;
    this.playerY = 0;
    this.playerVy = 0;
    this.isGrounded = true;
    this.slideTimer = 0;
    this.jumpBufferTimer = 0;
    this.invulnTimer = 0;
    this.hitstopTimer = 0;
    this.defeatBeatTimer = 0;
    this.trauma = 0;
    this.squashX = 1;
    this.squashY = 1;
    this.slideBlend = 0;
    this.activePowerUps.clear();
    this.bannerText = 'World 1 · The Crochet Garden';
    this.bannerTimer = 2.4;
    this.floatingEvent = null;

    // Orient mascot facing forward down the runway (-Z)
    this.mascot.root.rotation.set(0, 0, 0);
    this.mascot.root.position.set(0, 0, 0);
    this.mascot.bodyGroup.position.set(0, 0, 0);
    this.mascot.bodyGroup.rotation.set(0, 0, 0);
    this.mascot.bodyGroup.scale.set(1, 1, 1);
    this.mascot.headGroup.rotation.set(0, 0, 0);
    this.mascot.hairPuff.position.set(0, 0, 0);
    this.mascot.hairPuff.rotation.set(0, 0, 0);
    this.mascot.setExpression('happy');
    this.mascot.titleHeart.visible = false;

    // Spawn an inviting opening ribbon of flowers in the center lane first,
    // and start obstacles safely ahead so the opening seconds are welcoming!
    for (let i = 0; i < 5; i++) {
      this.spawnSingleCollectible({
        lane: 0,
        z: -12 - i * 3.2,
        y: 0.85,
        kind: i === 4 ? 'bouquet' : 'flower',
        flowerVariant: i % 2 === 0 ? 'pink_rose' : 'sunflower',
        bouquetVariant: 'mini_bouquet',
      });
    }
    this.nextSpawnZ = -42;
    this.spawnAheadTo(-115);

    this.phase = 'playing';
    this.syncBodyState('playing');
    this.callbacks.onPhaseChange('playing');
    this.audio.startMusic();
    this.emitHud(true);

    // Blur any focused button so Space/Enter stay strictly bound to gameplay
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  }

  public pause(): void {
    if (this.phase !== 'playing') return;
    this.phase = 'paused';
    this.syncBodyState('paused');
    this.callbacks.onPhaseChange('paused');
    this.audio.stopMusic();
    this.emitHud(true);
  }

  public resume(): void {
    if (this.phase !== 'paused') return;
    this.phase = 'playing';
    this.lastTimestamp = performance.now();
    this.syncBodyState('playing');
    this.callbacks.onPhaseChange('playing');
    this.audio.startMusic();
    this.emitHud(true);
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  }

  public returnToTitle(): void {
    this.clearRunEntities();
    this.activePowerUps.clear();
    this.phase = 'title';
    this.playerX = 0;
    this.playerY = 0;
    this.targetLane = 0;
    this.slideTimer = 0;
    this.slideBlend = 0;
    this.defeatBeatTimer = 0;
    this.mascot.root.position.set(0, 0, 0);
    this.mascot.bodyGroup.position.set(0, 0, 0);
    this.mascot.bodyGroup.rotation.set(0, 0, 0);
    this.mascot.bodyGroup.scale.set(1, 1, 1);
    this.mascot.headGroup.rotation.set(0, 0, 0);
    this.mascot.setExpression('happy');
    this.mascot.titleHeart.visible = true;
    this.mascot.shieldBubble.visible = false;
    this.mascot.boostAura.visible = false;
    this.distance = 0;
    this.currentWorldId = 0;
    this.nightFactor = this.nightOverride ? 1 : 0;
    this.isNightMode = Boolean(this.nightOverride);
    this.applyDayNightVisuals(1);
    this.syncBodyState('title');
    this.callbacks.onPhaseChange('title');
    this.audio.stopMusic();
    this.emitHud(true);
  }

  private syncCanvasActionState(): void {
    const canvas = this.renderer?.domElement;
    if (!canvas) return;
    canvas.dataset.lane = String(this.targetLane);
    canvas.dataset.jumping = !this.isGrounded || this.jumpBufferTimer > 0 ? '1' : '0';
    canvas.dataset.sliding = this.slideTimer > 0 ? '1' : '0';
  }

  public moveLeft(): void {
    if (this.phase !== 'playing' || this.defeatBeatTimer > 0) return;
    if (this.targetLane > -1) {
      this.targetLane = (this.targetLane - 1) as LaneIndex;
      this.audio.playLaneShift();
      this.syncCanvasActionState();
    }
  }

  public moveRight(): void {
    if (this.phase !== 'playing' || this.defeatBeatTimer > 0) return;
    if (this.targetLane < 1) {
      this.targetLane = (this.targetLane + 1) as LaneIndex;
      this.audio.playLaneShift();
      this.syncCanvasActionState();
    }
  }

  public jump(): void {
    if (this.phase !== 'playing' || this.defeatBeatTimer > 0) return;
    this.jumpBufferTimer = 0.13;
    this.syncCanvasActionState();
  }

  public slide(): void {
    if (this.phase !== 'playing' || this.defeatBeatTimer > 0) return;
    if (!this.isGrounded) {
      // Fast-fall cancel into instant slide on landing
      this.playerVy = Math.min(this.playerVy, -24);
    }
    this.slideTimer = SLIDE_DURATION;
    this.audio.playSlide();
    this.syncCanvasActionState();
  }

  private executeJump(): void {
    this.isGrounded = false;
    this.slideTimer = 0;
    this.playerVy = JUMP_VELOCITY;
    this.audio.playJump();
    this.syncCanvasActionState();
    this.spawnParticles(this.playerX, 0.15, 0, 6, [0xfff5cc, 0xf8d9d8, 0xf5d76e], 2.2);
  }

  private spawnSingleCollectible(opts: {
    lane: LaneIndex;
    z: number;
    y: number;
    kind: SpawnedCollectible['kind'];
    flowerVariant?: SpawnedCollectible['flowerVariant'];
    bouquetVariant?: SpawnedCollectible['bouquetVariant'];
    powerUpType?: PowerUpType;
  }): void {
    const mesh = createCollectibleMesh(opts.kind, this.textures, {
      flowerVariant: opts.flowerVariant,
      bouquetVariant: opts.bouquetVariant,
      powerUpType: opts.powerUpType,
    });
    const x = opts.lane * LANE_WIDTH;
    mesh.position.set(x, opts.y, opts.z);
    this.scene.add(mesh);

    this.collectibles.push({
      id: this.nextEntityId++,
      kind: opts.kind,
      lane: opts.lane,
      x,
      y: opts.y,
      z: opts.z,
      flowerVariant: opts.flowerVariant,
      bouquetVariant: opts.bouquetVariant,
      powerUpType: opts.powerUpType,
      collected: false,
      mesh,
      bobOffset: Math.random() * Math.PI * 2,
    });
  }

  private spawnAheadTo(minZ: number): void {
    const diff = getDifficultyProfile(this.elapsedSec);
    const frenzyActive = this.activePowerUps.has('bouquet_frenzy');

    while (this.nextSpawnZ > minZ) {
      const wave = generateTrackWave(this.elapsedSec, frenzyActive);
      for (const o of wave.obstacles) {
        const mesh = createObstacleMesh(o.kind, this.textures);
        const x = o.lane * LANE_WIDTH;
        const startY = o.kind === 'falling_gift' ? 12 : 0;
        mesh.position.set(x, startY, this.nextSpawnZ);
        this.scene.add(mesh);

        this.obstacles.push({
          id: this.nextEntityId++,
          kind: o.kind,
          lane: o.lane,
          baseLane: o.lane,
          x,
          y: startY,
          z: this.nextSpawnZ,
          moveDir: o.moveDir ?? 0,
          moveSpeed: o.kind === 'moving_pot' ? 2.4 + Math.min(2.2, this.elapsedSec * 0.015) : 0,
          fallStartZ: -38,
          nearMissAwarded: false,
          hit: false,
          mesh,
        });
      }

      for (const c of wave.collectibles) {
        this.spawnSingleCollectible({
          lane: c.lane,
          z: this.nextSpawnZ + c.zOffset,
          y: c.y,
          kind: c.kind,
          flowerVariant: c.flowerVariant,
          bouquetVariant: c.bouquetVariant,
          powerUpType: c.powerUpType,
        });
      }

      this.nextSpawnZ -= diff.spawnSpacing + Math.random() * 4.5;
    }
  }

  private triggerFloatingEvent(text: string, tone: 'gold' | 'rose' | 'mint'): void {
    this.floatingEvent = { id: this.floatingEventId++, text, tone };
    this.floatingEventTimer = 1.1;
  }

  private activatePowerUp(type: PowerUpType): void {
    const spec = POWERUP_SPECS[type];
    this.activePowerUps.set(type, { remaining: spec.duration, duration: spec.duration });
    this.audio.playPowerUp();
    this.triggerFloatingEvent(`${spec.name}!`, type === 'golden_needle' ? 'gold' : 'mint');
    this.spawnParticles(this.playerX, this.playerY + 1.1, 0, 18, [0xf5d76e, 0xd9eef5, 0xf8d9d8], 4.6);
    this.emitHud(true);
  }

  private handleCollision(obs: ObstacleEntity): void {
    obs.hit = true;
    const isBoosted = this.activePowerUps.has('golden_needle');
    if (isBoosted) {
      // Golden Needle Boost smashes right through obstacles with golden yarn sparks!
      this.spawnParticles(obs.x, 1.0, obs.z, 20, [0xf5d76e, 0xfff5cc, 0x811b2b], 5.5);
      this.scene.remove(obs.mesh);
      obs.z = 50; // recycle immediately
      this.score += 35;
      this.trauma = Math.min(1, this.trauma + 0.28);
      this.audio.playNearMiss();
      this.triggerFloatingEvent('Golden Smash +35', 'gold');
      return;
    }

    if (this.activePowerUps.has('yarn_shield')) {
      // Yarn Shield absorbs one collision!
      this.activePowerUps.delete('yarn_shield');
      this.invulnTimer = 1.4;
      this.hitstopTimer = 0.045;
      this.trauma = Math.min(1, this.trauma + 0.55);
      this.audio.playShieldBreak();
      this.spawnParticles(this.playerX, this.playerY + 1.0, 0, 22, [0xd9eef5, 0xfffef8, 0x8bcbe0], 5.2);
      this.triggerFloatingEvent('Yarn Shield Saved You!', 'mint');
      this.emitHud(true);
      return;
    }

    // Fatal obstacle collision -> brief dramatic beat then Game Over
    this.hadCollision = true;
    this.currentCleanDistance = 0;
    this.hitstopTimer = 0.06;
    this.defeatBeatTimer = 0.45;
    this.trauma = 0.95;
    this.mascot.setExpression('dizzy');
    this.mascot.titleHeart.visible = false;
    this.audio.stopMusic();
    this.audio.playCollision();
    this.spawnParticles(this.playerX, this.playerY + 1.0, 0, 26, [0x811b2b, 0xf8d9d8, 0xf5d76e], 5.4);
  }

  private finishGameOver(): void {
    this.phase = 'gameover';
    this.syncBodyState('gameover');
    this.audio.playGameOver();

    const diff = getDifficultyProfile(this.elapsedSec);
    const snapshot: RunStats = {
      score: Math.round(this.score),
      distance: Math.round(this.distance),
      flowers: this.flowers,
      bouquets: this.bouquets,
      rareBouquets: this.rareBouquets,
      goldenFlowers: this.goldenFlowers,
      hearts: this.hearts,
      yarn: this.yarn,
      nearMisses: this.nearMisses,
      durationSec: Number(this.elapsedSec.toFixed(1)),
      maxSpeed: Number(this.maxSpeed.toFixed(1)),
      worldId: this.currentWorldId,
      difficulty: diff.tier,
      multiplier: this.activePowerUps.has('double_bloom') ? 2 : 1,
      hadCollision: this.hadCollision,
      maxCleanDistance: Math.round(this.maxCleanDistance),
    };

    this.callbacks.onPhaseChange('gameover');
    this.callbacks.onGameOver(snapshot);
    this.emitHud(true);
  }

  private updateWorldTheme(dt: number): void {
    const targetWorld = getWorldForDistance(this.distance);
    if (targetWorld.id !== this.currentWorldId) {
      this.currentWorldId = targetWorld.id;
      this.bannerText = `World ${targetWorld.id + 1} · ${targetWorld.name}`;
      this.bannerTimer = 2.8;
      this.audio.playAchievement();
      this.emitHud(true);
    }

    const cycle = getDayNightCycle(this.distance);
    const targetNight =
      this.nightOverride !== null ? (this.nightOverride ? 1 : 0) : cycle.nightFactor;
    this.nightFactor = THREE.MathUtils.damp(this.nightFactor, targetNight, 2.4, dt);

    const nextIsNight =
      this.nightOverride !== null ? this.nightOverride : this.nightFactor >= 0.5;
    if (nextIsNight !== this.isNightMode) {
      this.isNightMode = nextIsNight;
      if (this.phase === 'playing' && this.bannerTimer <= 0.1) {
        this.bannerText = nextIsNight
          ? 'Night Mode · Moonlit Blooms'
          : 'Day Mode · Morning Sunshine';
        this.bannerTimer = 2.2;
      }
      this.emitHud(true);
    }

    const blend = 1 - Math.exp(-2.2 * dt);
    this.applyDayNightVisuals(blend);
  }

  private applyDayNightVisuals(blend: number): void {
    const targetWorld = getWorldForDistance(this.distance);
    const n = Math.max(0, Math.min(1, this.nightFactor));

    _targetSky.set(targetWorld.skyColor).lerp(_nightSkyColor, n);
    _targetFog.set(targetWorld.fogColor).lerp(_nightFogColor, n);
    _targetGround.set(targetWorld.groundColor).lerp(_nightGroundTint, n * 0.72);
    _targetTrack.set(targetWorld.trackColor);

    if (this.scene.background instanceof THREE.Color) {
      this.scene.background.lerp(_targetSky, blend);
    }
    if (this.scene.fog instanceof THREE.Fog) {
      this.scene.fog.color.lerp(_targetFog, blend);
    }
    this.groundMaterial.color.lerp(_targetGround, blend);

    _scratchColor.setHex(0xffffff).lerp(_targetTrack, 0.16).lerp(_nightTrackTint, n * 0.58);
    this.trackMaterial.color.lerp(_scratchColor, blend);

    _targetSkyTint.setHex(0xffffff).lerp(_targetSky, this.currentWorldId === 0 ? 0.0 : 0.36);
    this.skyDomeMaterial.color.lerp(_targetSkyTint, blend);
    this.nightSkyDomeMaterial.opacity = n;

    // Smoothly transition sunlit lighting into crisp, high-readability silver-blue moonlight
    this.hemiLight.color.copy(_dayHemiSky).lerp(_nightHemiSky, n);
    this.hemiLight.groundColor.copy(_dayHemiGround).lerp(_nightHemiGround, n);
    this.hemiLight.intensity = THREE.MathUtils.lerp(0.88, 0.64, n);

    this.keyLight.color.copy(_dayKeyColor).lerp(_nightKeyColor, n);
    this.keyLight.intensity = THREE.MathUtils.lerp(1.48, 0.95, n);

    this.rimLight.color.copy(_dayRimColor).lerp(_nightRimColor, n);
    this.rimLight.intensity = THREE.MathUtils.lerp(0.54, 0.82, n);

    this.renderer.toneMappingExposure = THREE.MathUtils.lerp(0.96, 0.9, n);

    // Dim clouds softly under moonlight so they blend naturally with the starry sky
    _scratchColor.copy(_cloudDayColor).lerp(_cloudNightColor, n * 0.85);
    for (let i = 0; i < this.cloudMaterials.length; i++) {
      this.cloudMaterials[i].color.copy(_scratchColor);
    }

    // Set Sun below horizon and raise Crescent Moon + twinkling stars
    if (this.sunGroup) {
      this.sunGroup.position.y = THREE.MathUtils.lerp(19.5, -18, n);
      this.sunGroup.visible = n < 0.95;
    }
    if (this.moonGroup) {
      this.moonGroup.position.y = THREE.MathUtils.lerp(-18, 19.5, n);
      this.moonGroup.visible = n > 0.05;
    }
    if (this.starFieldMaterial) {
      this.starFieldMaterial.opacity = Math.max(0, (n - 0.18) / 0.82) * 0.92;
    }
  }

  private updateAmbientLandscape(dt: number, scrollDelta: number): void {
    const clock = this.phase === 'title' ? this.titleClock : this.elapsedSec;
    const motionScale = this.reducedMotion ? 0.15 : 1;

    // Drift sunlit cumulus clouds across the sky
    for (let i = 0; i < this.clouds.length; i++) {
      const c = this.clouds[i];
      c.group.position.x += c.speedX * dt * motionScale;
      if (c.group.position.x > 46) c.group.position.x = -46;
      else if (c.group.position.x < -46) c.group.position.x = 46;
      c.group.position.y = c.baseY + Math.sin(clock * 0.65 + c.phase) * 0.32 * motionScale;
    }

    // Float yarn hot-air balloons gently above the horizon hills
    for (let i = 0; i < this.balloons.length; i++) {
      const b = this.balloons[i];
      b.group.position.y = b.baseY + Math.sin(clock * 0.85 + b.phase) * 0.8 * motionScale;
      b.group.rotation.z = Math.sin(clock * 0.5 + b.phase) * 0.055 * motionScale;
      b.group.rotation.y += dt * 0.14 * motionScale;
    }

    // Spin countryside windmill blades
    for (let i = 0; i < this.windmillBlades.length; i++) {
      this.windmillBlades[i].rotation.z -= dt * 0.95 * motionScale;
    }

    // Subtle warm sun pulse & gentle moon/star shimmer
    if (this.sunGroup && this.sunGroup.visible) {
      const sunPulse = 1 + Math.sin(clock * 0.9) * 0.04 * motionScale;
      this.sunGroup.scale.setScalar(sunPulse);
    }
    if (this.moonGroup && this.moonGroup.visible) {
      const moonPulse = 1 + Math.sin(clock * 0.75) * 0.03 * motionScale;
      this.moonGroup.scale.setScalar(moonPulse);
    }
    if (this.starField && this.nightFactor > 0.2) {
      this.starField.rotation.z = Math.sin(clock * 0.05) * 0.03 * motionScale;
    }

    // Scroll natural oak, pine & blossom trees along outer meadows
    for (let i = 0; i < this.trees.length; i++) {
      const tree = this.trees[i];
      tree.position.z += scrollDelta;
      if (tree.position.z > 16) {
        tree.position.z -= 120.4;
      }
    }

    // Seamlessly loop timber picket fences
    for (let i = 0; i < this.fences.length; i++) {
      const f = this.fences[i];
      f.position.z += scrollDelta;
      if (f.position.z > 14) {
        f.position.z -= 120;
      }
    }

    // Scroll instanced leafy roadside shrubs with zero GC allocations
    for (let i = 0; i < this.bushBedData.length; i++) {
      const b = this.bushBedData[i];
      b.z += scrollDelta;
      if (b.z > 12) {
        b.z -= 116;
      }
      _dummyObj.position.set(b.x, 0.34 * b.scale, b.z);
      _dummyObj.scale.set(b.scale * 1.25, b.scale * 0.85, b.scale * 1.18);
      _dummyObj.rotation.set(0, b.phase, 0);
      _dummyObj.updateMatrix();
      this.bushBedMesh.setMatrixAt(i, _dummyObj.matrix);
    }
    this.bushBedMesh.instanceMatrix.needsUpdate = true;

    // Scroll instanced roadside botanical wildflowers with zero GC allocations
    for (let i = 0; i < this.flowerBedData.length; i++) {
      const f = this.flowerBedData[i];
      f.z += scrollDelta;
      if (f.z > 12) {
        f.z -= 116;
      }
      const sway = Math.sin(clock * 2.2 + f.phase) * 0.08 * motionScale;
      _dummyObj.position.set(f.x, 0.24 * f.scale, f.z);
      _dummyObj.scale.set(f.scale * 1.1, f.scale * 0.72, f.scale * 1.1);
      _dummyObj.rotation.set(0, f.phase + sway, sway);
      _dummyObj.updateMatrix();
      this.flowerBedMesh.setMatrixAt(i, _dummyObj.matrix);
    }
    this.flowerBedMesh.instanceMatrix.needsUpdate = true;
  }

  private updateSimulation(dt: number): void {
    // Hitstop ticks in real dt while simulation pauses
    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      this.trauma = Math.max(0, this.trauma - dt * 1.4);
      this.updateCamera(dt, 0);
      return;
    }

    if (this.defeatBeatTimer > 0) {
      this.defeatBeatTimer -= dt;
      this.trauma = Math.max(0, this.trauma - dt * 1.8);
      const tNorm = Math.min(1, Math.max(0, 1 - this.defeatBeatTimer / 0.45));
      // Expressive cute tumble-back pose preserving official mascot proportions
      const hopArc = Math.sin(tNorm * Math.PI) * 0.34;
      this.mascot.bodyGroup.position.y = Math.max(0, hopArc - tNorm * 0.12);
      this.mascot.bodyGroup.rotation.x = THREE.MathUtils.damp(
        this.mascot.bodyGroup.rotation.x,
        -0.78,
        10,
        dt,
      );
      this.mascot.bodyGroup.rotation.z = THREE.MathUtils.damp(
        this.mascot.bodyGroup.rotation.z,
        0.18,
        10,
        dt,
      );
      this.mascot.bodyGroup.scale.set(1, 1, 1);
      this.mascot.leftLeg.rotation.x = THREE.MathUtils.damp(this.mascot.leftLeg.rotation.x, -0.75, 10, dt);
      this.mascot.rightLeg.rotation.x = THREE.MathUtils.damp(this.mascot.rightLeg.rotation.x, -0.55, 10, dt);
      this.mascot.leftArm.rotation.x = THREE.MathUtils.damp(this.mascot.leftArm.rotation.x, -1.05, 10, dt);
      this.mascot.rightArm.rotation.x = THREE.MathUtils.damp(this.mascot.rightArm.rotation.x, -1.15, 10, dt);
      this.mascot.headGroup.rotation.z = Math.sin(tNorm * Math.PI * 3) * 0.14;
      this.updateParticles(dt, 0);
      this.updateCamera(dt, 0);
      if (this.defeatBeatTimer <= 0) {
        this.finishGameOver();
      }
      return;
    }

    this.elapsedSec += dt;
    const diff = getDifficultyProfile(this.elapsedSec);
    const boostMult = this.activePowerUps.has('golden_needle') ? 1.55 : 1.0;
    const speed = diff.baseSpeed * boostMult;
    this.maxSpeed = Math.max(this.maxSpeed, speed);
    this.audio.setSpeedFactor(speed / 14);

    // Distance & score progression
    const distDelta = speed * dt;
    this.distance += distDelta;
    this.score += distDelta * SCORE_VALUES.distancePerMeter;
    if (!this.hadCollision) {
      this.currentCleanDistance += distDelta;
      this.maxCleanDistance = Math.max(this.maxCleanDistance, this.currentCleanDistance);
    }

    // Update power-up timers
    for (const [type, data] of Array.from(this.activePowerUps.entries())) {
      data.remaining -= dt;
      if (data.remaining <= 0) {
        this.activePowerUps.delete(type);
      }
    }

    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) this.bannerText = null;
    }
    if (this.floatingEventTimer > 0) {
      this.floatingEventTimer -= dt;
      if (this.floatingEventTimer <= 0) this.floatingEvent = null;
    }

    // Update world colors & transitions
    this.updateWorldTheme(dt);

    // Lane lateral damping
    const desiredX = this.targetLane * LANE_WIDTH;
    const prevX = this.playerX;
    this.playerX = THREE.MathUtils.damp(this.playerX, desiredX, 15, dt);
    const lateralVel = (this.playerX - prevX) / Math.max(dt, 0.001);

    // Jump buffer & vertical physics
    if (this.jumpBufferTimer > 0) {
      this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);
      if (this.isGrounded) {
        this.jumpBufferTimer = 0;
        this.executeJump();
      }
    }

    if (!this.isGrounded) {
      this.playerVy -= GRAVITY * dt;
      this.playerY += this.playerVy * dt;
      if (this.playerY <= 0) {
        this.playerY = 0;
        this.playerVy = 0;
        this.isGrounded = true;
        this.audio.playFootstep();
        this.spawnParticles(this.playerX, 0.1, 0, 5, [0xfff5cc, 0xf8d9d8], 2.0);
      }
    }

    // Slide timer & smooth damped transition into/out of slide
    if (this.slideTimer > 0) {
      this.slideTimer = Math.max(0, this.slideTimer - dt);
    }
    const isSliding = this.slideTimer > 0 && this.isGrounded;
    this.slideBlend = THREE.MathUtils.damp(this.slideBlend, isSliding ? 1 : 0, 16, dt);

    // Keep mascot proportions strictly constant (zero stretching or warping!)
    this.squashX = 1;
    this.squashY = 1;

    // Animate Official Knotsnco Mascot: steady constant running, lane switching, jumping & sliding
    this.runCycle += distDelta * 1.12;
    this.footstepAccum += distDelta;
    if (this.isGrounded && this.slideTimer <= 0 && this.footstepAccum >= 3.2) {
      this.footstepAccum = 0;
      this.audio.playFootstep();
    }

    const stride = Math.sin(this.runCycle);
    const bob =
      this.isGrounded && this.slideBlend < 0.15
        ? Math.abs(Math.cos(this.runCycle)) * 0.085 * (1 - this.slideBlend)
        : 0;

    this.mascot.root.position.set(this.playerX, this.playerY, 0);
    // Smooth yaw orientation following lane-switching movement direction (reveals clean 3/4 profile)
    const targetYaw = THREE.MathUtils.clamp(-lateralVel * 0.038, -0.34, 0.34);
    this.mascot.root.rotation.y = THREE.MathUtils.damp(this.mascot.root.rotation.y, targetYaw, 14, dt);

    // Constant uniform scale (1, 1, 1) with clean crouch-drop on slide
    this.mascot.bodyGroup.position.y = bob - this.slideBlend * 0.38;
    this.mascot.bodyGroup.scale.set(1, 1, 1);
    this.mascot.bodyGroup.rotation.z = THREE.MathUtils.damp(
      this.mascot.bodyGroup.rotation.z,
      THREE.MathUtils.clamp(-lateralVel * 0.02, -0.18, 0.18),
      14,
      dt,
    );

    const airPitch = THREE.MathUtils.clamp(-this.playerVy * 0.015, -0.18, 0.2);
    const targetBodyPitch = this.isGrounded
      ? 0.06 + this.slideBlend * 0.68
      : airPitch;
    this.mascot.bodyGroup.rotation.x = THREE.MathUtils.damp(
      this.mascot.bodyGroup.rotation.x,
      targetBodyPitch,
      16,
      dt,
    );

    // Keep head steady and readable during running, turning & sliding
    this.mascot.headGroup.rotation.x = THREE.MathUtils.damp(
      this.mascot.headGroup.rotation.x,
      -this.slideBlend * 0.36,
      14,
      dt,
    );
    this.mascot.headGroup.rotation.z = THREE.MathUtils.damp(
      this.mascot.headGroup.rotation.z,
      THREE.MathUtils.clamp(lateralVel * 0.01, -0.08, 0.08),
      12,
      dt,
    );

    // Steady rhythmic leg stride, natural right arm swing, and steady daisy-holding left arm
    let targetLeftLeg = stride * 0.78;
    let targetRightLeg = -stride * 0.78;
    let targetLeftArm = -0.32 - stride * 0.24;
    let targetRightArm = stride * 0.6;

    if (!this.isGrounded) {
      // Clean airborne tuck revealing the butter-yellow pants & maroon oval soles
      targetLeftLeg = 0.6;
      targetRightLeg = -0.44;
      targetLeftArm = -0.58;
      targetRightArm = -0.74;
    } else if (this.slideBlend > 0.02) {
      targetLeftLeg = THREE.MathUtils.lerp(targetLeftLeg, -0.95, this.slideBlend);
      targetRightLeg = THREE.MathUtils.lerp(targetRightLeg, -0.54, this.slideBlend);
      targetLeftArm = THREE.MathUtils.lerp(targetLeftArm, 0.2, this.slideBlend);
      targetRightArm = THREE.MathUtils.lerp(targetRightArm, 0.52, this.slideBlend);
    }

    this.mascot.leftLeg.rotation.x = THREE.MathUtils.damp(this.mascot.leftLeg.rotation.x, targetLeftLeg, 18, dt);
    this.mascot.rightLeg.rotation.x = THREE.MathUtils.damp(this.mascot.rightLeg.rotation.x, targetRightLeg, 18, dt);
    this.mascot.leftArm.rotation.x = THREE.MathUtils.damp(this.mascot.leftArm.rotation.x, targetLeftArm, 16, dt);
    this.mascot.rightArm.rotation.x = THREE.MathUtils.damp(this.mascot.rightArm.rotation.x, targetRightArm, 16, dt);

    // Subtle daisy sway & gentle hair bounce
    this.mascot.heldFlower.rotation.z = 0.24 + Math.sin(this.runCycle) * 0.05;
    this.mascot.hairPuff.rotation.x = -Math.abs(stride) * 0.045 * (1 - this.slideBlend);
    this.mascot.hairPuff.position.y = Math.abs(stride) * 0.012 * (1 - this.slideBlend);

    // Power-up visuals on mascot
    const hasShield = this.activePowerUps.has('yarn_shield');
    this.mascot.shieldBubble.visible = hasShield;
    if (hasShield) {
      this.mascot.shieldBubble.rotation.y += dt * 1.4;
      const pulse = 1 + Math.sin(this.elapsedSec * 5) * 0.035;
      this.mascot.shieldBubble.scale.setScalar(pulse);
    }

    const hasBoost = this.activePowerUps.has('golden_needle');
    this.mascot.boostAura.visible = hasBoost;
    if (hasBoost) {
      this.mascot.boostAura.rotation.z += dt * 6;
    }

    // Invulnerability blink after shield break
    if (this.invulnTimer > 0) {
      this.mascot.bodyGroup.visible = Math.floor(this.invulnTimer * 16) % 2 === 0;
    } else {
      this.mascot.bodyGroup.visible = true;
    }

    // Crochet Flower Trail cosmetic or Golden Needle trail
    this.trailTimer += dt;
    const hasFlowerTrail = this.equippedCosmetics.trail === 'trail_flowers';
    if ((hasFlowerTrail || hasBoost) && this.trailTimer >= 0.07) {
      this.trailTimer = 0;
      const palette = hasBoost
        ? [0xf5d76e, 0xfff5cc]
        : [0xf497a9, 0xf5d76e, 0xb99ce6, 0xc5e7d4, 0x8bcbe0];
      this.spawnParticles(this.playerX, this.playerY + 0.35, 0.45, 2, palette, 1.4);
    }

    // Scroll runway textures, picket fences, instanced flower beds, clouds & roadside scenery
    // Positive offset scroll moves the ground toward the camera (-Y local = +Z world),
    // matching the obstacles/scenery and the mascot's forward run — no backwards illusion.
    this.textures.trackMap.offset.y += distDelta * 0.064;
    this.textures.meadowMap.offset.y += distDelta * 0.064;
    this.updateAmbientLandscape(dt, distDelta);

    for (const arch of this.archRings) {
      arch.position.z += distDelta;
      if (arch.position.z > 14) {
        arch.position.z -= 132;
      }
    }

    for (let i = 0; i < this.scenery.length; i++) {
      const s = this.scenery[i];
      s.mesh.position.z += distDelta;
      if (s.mesh.position.z > 16) {
        s.mesh.position.z -= 116;
        // Refresh prop aesthetics as worlds change!
        if (s.worldId !== this.currentWorldId) {
          const oldPos = s.mesh.position.clone();
          const oldRot = s.mesh.rotation.y;
          this.scene.remove(s.mesh);
          const nextMesh = createSceneryProp(this.currentWorldId, i, this.textures);
          nextMesh.position.copy(oldPos);
          nextMesh.rotation.y = oldRot;
          this.scene.add(nextMesh);
          s.mesh = nextMesh;
          s.worldId = this.currentWorldId;
        }
      }
    }

    // Advance & spawn waves
    this.nextSpawnZ += distDelta;
    this.spawnAheadTo(-115);

    const playerHitbox = {
      x: this.playerX,
      y: this.playerY,
      z: 0,
      isSliding,
    };

    // Update obstacles
    for (let i = this.obstacles.length - 1; i >= 0; i--) {
      const obs = this.obstacles[i];
      obs.z += distDelta;

      // Dynamic obstacle behaviors
      if (obs.kind === 'falling_gift') {
        if (obs.z > obs.fallStartZ && obs.y > 0) {
          obs.y = Math.max(0, obs.y - 16 * dt);
        }
        const ring = obs.mesh.getObjectByName('warningRing');
        if (ring) {
          ring.position.y = -obs.y + 0.03;
        }
      } else if (obs.kind === 'moving_pot' && obs.z > -45 && obs.z < 5) {
        obs.x += obs.moveDir * obs.moveSpeed * dt;
        const limit = LANE_WIDTH;
        if (obs.x > limit) {
          obs.x = limit;
          obs.moveDir = -1;
        } else if (obs.x < -limit) {
          obs.x = -limit;
          obs.moveDir = 1;
        }
      }

      obs.mesh.position.set(obs.x, obs.y, obs.z);

      // Collision check
      if (!obs.hit && this.invulnTimer <= 0 && checkObstacleCollision(playerHitbox, obs)) {
        this.handleCollision(obs);
      } else if (checkNearMiss(playerHitbox, obs)) {
        obs.nearMissAwarded = true;
        this.nearMisses += 1;
        const pts = calculatePickupPoints('near_miss', 1);
        this.score += pts;
        this.audio.playNearMiss();
        this.triggerFloatingEvent(`Close Dodge +${pts}`, 'rose');
      }

      if (obs.z > 14) {
        this.scene.remove(obs.mesh);
        this.obstacles.splice(i, 1);
      }
    }

    // Update collectibles + Flower Magnet pull
    const magnetActive = this.activePowerUps.has('flower_magnet');
    const multiplier = this.activePowerUps.has('double_bloom') ? 2 : 1;

    for (let i = this.collectibles.length - 1; i >= 0; i--) {
      const col = this.collectibles[i];
      col.z += distDelta;

      if (magnetActive && col.kind !== 'powerup' && col.z > -16 && col.z < 2.5) {
        col.x = THREE.MathUtils.damp(col.x, this.playerX, 11, dt);
        col.y = THREE.MathUtils.damp(col.y, this.playerY + 0.9, 11, dt);
        col.z = THREE.MathUtils.damp(col.z, 0, 7, dt);
      }

      const bobY = col.y + Math.sin(this.elapsedSec * 4.5 + col.bobOffset) * 0.14;
      col.mesh.position.set(col.x, bobY, col.z);
      col.mesh.rotation.y += dt * 2.4;

      // Pickup distance check
      const dx = Math.abs(col.x - this.playerX);
      const dy = Math.abs(col.y - (this.playerY + (isSliding ? 0.55 : 0.95)));
      const dz = Math.abs(col.z);

      if (!col.collected && dx < 1.08 && dy < 1.15 && dz < 1.08) {
        col.collected = true;
        this.handleCollectiblePickup(col, multiplier);
        this.scene.remove(col.mesh);
        this.collectibles.splice(i, 1);
        continue;
      }

      if (col.z > 12) {
        this.scene.remove(col.mesh);
        this.collectibles.splice(i, 1);
      }
    }

    this.trauma = Math.max(0, this.trauma - dt * 1.9);
    this.updateParticles(dt, speed);
    this.updateCamera(dt, speed);
  }

  private handleCollectiblePickup(col: CollectibleEntity, multiplier: number): void {
    switch (col.kind) {
      case 'flower': {
        this.flowers += 1;
        const pts = calculatePickupPoints('flower', multiplier);
        this.score += pts;
        this.audio.playFlowerPickup();
        this.spawnParticles(col.x, col.y, 0, 7, [0xf497a9, 0xf5d76e, 0xfffef8], 2.8);
        break;
      }
      case 'bouquet': {
        this.bouquets += 1;
        const variant = col.bouquetVariant ?? 'mixed_bouquet';
        if (isRareBouquet(variant)) this.rareBouquets += 1;
        const pts = calculatePickupPoints('bouquet', multiplier, variant);
        this.score += pts;
        this.audio.playBouquetPickup();
        this.spawnParticles(col.x, col.y, 0, 16, [0x811b2b, 0xf8d9d8, 0xf5d76e, 0xc5e7d4], 4.2);
        this.triggerFloatingEvent(
          isRareBouquet(variant) ? `Rare Bouquet +${pts}` : `Bouquet +${pts}`,
          'gold',
        );
        break;
      }
      case 'yarn': {
        this.yarn += 1;
        const pts = calculatePickupPoints('yarn', multiplier);
        this.score += pts;
        this.audio.playYarnPickup();
        this.spawnParticles(col.x, col.y, 0, 8, [0x811b2b, 0xf5d76e], 2.6);
        break;
      }
      case 'heart': {
        this.hearts += 1;
        const pts = calculatePickupPoints('heart', multiplier);
        this.score += pts;
        this.audio.playHeartPickup();
        this.spawnParticles(col.x, col.y, 0, 10, [0xe64d6d, 0xf8d9d8], 3.0);
        this.triggerFloatingEvent(`Heart +${pts}`, 'rose');
        break;
      }
      case 'golden_flower': {
        this.goldenFlowers += 1;
        this.flowers += 1;
        const pts = calculatePickupPoints('golden_flower', multiplier);
        this.score += pts;
        this.audio.playGoldenFlower();
        this.spawnParticles(col.x, col.y, 0, 22, [0xf5d76e, 0xfff5cc, 0xd99b1e], 4.8);
        this.triggerFloatingEvent(`Golden Bloom +${pts}!`, 'gold');
        break;
      }
      case 'powerup': {
        if (col.powerUpType) {
          this.activatePowerUp(col.powerUpType);
        }
        break;
      }
    }
  }

  private updateTitleShowcase(dt: number): void {
    this.titleClock += dt;
    const t = this.titleClock;

    // Gentle sunlit runway scroll & ambient drifting clouds/balloons/windmills
    // Same direction as in-game so the ground never reads as running backwards.
    this.textures.trackMap.offset.y += dt * 0.28;
    this.textures.meadowMap.offset.y += dt * 0.28;
    this.updateAmbientLandscape(dt, dt * 4.2);
    this.mascot.root.position.set(0, 0, 0);
    // Cheerful idle pose matching Front & subtle 3/4 turnaround angles, holding the daisy flower
    this.mascot.setExpression('happy');
    this.mascot.titleHeart.visible = true;
    this.mascot.titleHeart.position.y = 0.32 + Math.sin(t * 2.6) * 0.04;
    this.mascot.root.rotation.y = Math.PI + Math.sin(t * 0.65) * 0.28;
    const idleBob = Math.abs(Math.sin(t * 2.8)) * 0.055;
    this.mascot.bodyGroup.position.y = idleBob;
    this.mascot.bodyGroup.rotation.set(0, 0, Math.sin(t * 1.4) * 0.035);
    this.mascot.bodyGroup.scale.set(1, 1, 1);
    this.mascot.headGroup.rotation.set(0, Math.sin(t * 1.1) * 0.06, Math.sin(t * 1.4) * 0.025);
    this.mascot.leftLeg.rotation.x = Math.sin(t * 2.8) * 0.08;
    this.mascot.rightLeg.rotation.x = -Math.sin(t * 2.8) * 0.08;
    // Left arm gently cradles the daisy flower up front; right arm relaxes with a soft wave sway
    this.mascot.leftArm.rotation.x = -0.22 + Math.sin(t * 2.2) * 0.08;
    this.mascot.rightArm.rotation.x = 0.08 + Math.sin(t * 2.2 + 1.2) * 0.14;
    this.mascot.heldFlower.rotation.z = 0.24 + Math.sin(t * 2.4) * 0.06;
    this.mascot.hairPuff.position.y = idleBob * 0.22;
    this.mascot.hairPuff.rotation.x = -idleBob * 0.35;

    // Responsive title camera: widescreen showcases mascot center-right; portrait frames full mascot cleanly above dashboard!
    const isPortrait = this.camera.aspect < 0.95;
    const camX = isPortrait ? Math.sin(t * 0.4) * 0.35 : 1.55 + Math.sin(t * 0.45) * 0.5;
    const camY = isPortrait ? 2.55 : 2.25 + Math.sin(t * 0.6) * 0.14;
    const camZ = isPortrait ? 7.6 : 4.95 + Math.cos(t * 0.35) * 0.3;
    const lookX = isPortrait ? 0 : -0.55;
    const lookY = isPortrait ? -0.45 : 1.32;
    this.cameraPos.set(
      THREE.MathUtils.damp(this.cameraPos.x, camX, 4, dt),
      THREE.MathUtils.damp(this.cameraPos.y, camY, 4, dt),
      THREE.MathUtils.damp(this.cameraPos.z, camZ, 4, dt),
    );
    this.cameraLook.set(
      THREE.MathUtils.damp(this.cameraLook.x, lookX, 4, dt),
      THREE.MathUtils.damp(this.cameraLook.y, lookY, 4, dt),
      THREE.MathUtils.damp(this.cameraLook.z, -1.2, 4, dt),
    );
    this.camera.position.copy(this.cameraPos);
    this.camera.lookAt(this.cameraLook);

    this.updateParticles(dt, 4);
  }

  private updateCamera(dt: number, speed: number): void {
    const boostActive = this.activePowerUps.has('golden_needle');
    // Portrait phones have narrow horizontal FOV; widen vertical FOV and pull camera back slightly
    // so all 3 lanes and upcoming obstacles stay clearly visible with generous reaction time.
    const isPortrait = this.camera.aspect < 0.85;
    const baseFov = isPortrait ? 66 : 56;
    const boostFov = isPortrait ? 74 : 65;
    const desiredFov = boostActive
      ? boostFov
      : baseFov + Math.min(5, Math.max(0, (speed - 14) * 0.32));
    if (Math.abs(this.camera.fov - desiredFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, desiredFov, 6, dt);
      this.camera.updateProjectionMatrix();
    }

    const desiredX = this.playerX * (isPortrait ? 0.68 : 0.58);
    const desiredY = (isPortrait ? 4.85 : 4.25) + this.playerY * 0.35;
    const desiredZ = isPortrait ? 9.4 : 7.8;

    this.cameraPos.x = THREE.MathUtils.damp(this.cameraPos.x, desiredX, 8, dt);
    this.cameraPos.y = THREE.MathUtils.damp(this.cameraPos.y, desiredY, 7, dt);
    this.cameraPos.z = THREE.MathUtils.damp(this.cameraPos.z, desiredZ, 7, dt);

    this.cameraLook.x = THREE.MathUtils.damp(this.cameraLook.x, this.playerX * 0.42, 10, dt);
    this.cameraLook.y = THREE.MathUtils.damp(this.cameraLook.y, 1.35 + this.playerY * 0.25, 10, dt);
    this.cameraLook.z = THREE.MathUtils.damp(this.cameraLook.z, -9.5, 8, dt);

    const shake = this.reducedMotion ? 0 : this.trauma * this.trauma * 0.42;
    const sx = shake > 0 ? (Math.random() * 2 - 1) * shake : 0;
    const sy = shake > 0 ? (Math.random() * 2 - 1) * shake : 0;

    this.camera.position.set(this.cameraPos.x + sx, this.cameraPos.y + sy, this.cameraPos.z);
    this.camera.lookAt(this.cameraLook);
  }

  private emitHud(force = false): void {
    if (!force && this.hudEmitTimer < 0.1) return;
    this.hudEmitTimer = 0;

    const diff = getDifficultyProfile(this.elapsedSec);
    const activePowerUps: ActivePowerUp[] = Array.from(this.activePowerUps.entries()).map(
      ([type, data]) => ({
        type,
        remaining: Math.max(0, Number(data.remaining.toFixed(1))),
        duration: data.duration,
      }),
    );

    const boostMult = this.activePowerUps.has('golden_needle') ? 1.55 : 1.0;

    this.callbacks.onHudUpdate({
      phase: this.phase,
      score: Math.round(this.score),
      distance: Math.round(this.distance),
      flowers: this.flowers,
      bouquets: this.bouquets,
      yarn: this.yarn,
      hearts: this.hearts,
      multiplier: this.activePowerUps.has('double_bloom') ? 2 : 1,
      speed: Math.round(diff.baseSpeed * boostMult),
      worldId: this.currentWorldId,
      worldName: WORLD_THEMES[this.currentWorldId].name,
      difficulty: diff.tier,
      activePowerUps,
      hasShield: this.activePowerUps.has('yarn_shield'),
      isNightMode: this.isNightMode,
      bannerText: this.bannerText,
      floatingEvent: this.floatingEvent,
    });
  }

  private syncBodyState(phase: GamePhase): void {
    if (this.embeddedShowcase) return;
    if (typeof document !== 'undefined') {
      document.body.dataset.state = phase;
    }
  }

  public setRenderPaused(paused: boolean): void {
    if (this.disposed || this.renderPaused === paused) return;
    this.renderPaused = paused;
    if (paused) {
      window.cancelAnimationFrame(this.frameId);
      window.clearTimeout(this.frameId);
    } else {
      this.lastTimestamp = performance.now();
      this.scheduleNextFrame();
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private scheduleNextFrame(): void {
    if (this.disposed || this.renderPaused) return;
    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = window.requestAnimationFrame(this.tick);
    }
  }

  private readonly tick = (): void => {
    if (this.disposed) return;
    const now = performance.now();
    const rawDt = (now - this.lastTimestamp) / 1000;
    this.lastTimestamp = now;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

    if (this.phase === 'title') {
      this.updateTitleShowcase(dt);
    } else if (this.phase === 'playing') {
      this.updateSimulation(dt);
      this.syncCanvasActionState();
      this.hudEmitTimer += dt;
      this.emitHud(false);
    }

    this.renderer.render(this.scene, this.camera);
    this.scheduleNextFrame();
  };

  private readonly handleUnlockGesture = (): void => {
    if (this.embeddedShowcase) return;
    this.audio.unlock();
  };

  private readonly handleKeyDown = (e: KeyboardEvent): void => {
    if (this.embeddedShowcase) return;
    this.audio.unlock();
    // Do not hijack typing inside nickname inputs
    const target = e.target as HTMLElement | null;
    if (
      target &&
      (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
    ) {
      return;
    }

    const code = e.code;

    if (code === 'KeyM') {
      e.preventDefault();
      this.callbacks.onToggleMuteShortcut();
      return;
    }

    if (this.phase === 'title') {
      if (code === 'Enter' || code === 'Space') {
        // Only auto-start on Space/Enter when no dialog modal is open
        if (!document.querySelector('[role="dialog"]')) {
          e.preventDefault();
          this.startRun();
        }
      }
      return;
    }

    if (code === 'Escape' || code === 'KeyP') {
      e.preventDefault();
      if (this.phase === 'playing') this.pause();
      else if (this.phase === 'paused') this.resume();
      return;
    }

    if (this.phase !== 'playing') return;

    if (code === 'ArrowLeft' || code === 'KeyA') {
      e.preventDefault();
      if (!e.repeat) this.moveLeft();
    } else if (code === 'ArrowRight' || code === 'KeyD') {
      e.preventDefault();
      if (!e.repeat) this.moveRight();
    } else if (code === 'ArrowUp' || code === 'KeyW' || code === 'Space') {
      e.preventDefault();
      if (!e.repeat) this.jump();
    } else if (code === 'ArrowDown' || code === 'KeyS') {
      e.preventDefault();
      if (!e.repeat) this.slide();
    }
  };

  private executeSwipeDirection(dir: SwipeDirection): void {
    if (dir === 'left') this.moveLeft();
    else if (dir === 'right') this.moveRight();
    else if (dir === 'up') this.jump();
    else if (dir === 'down') this.slide();
  }

  private findTrackedTouch(list: TouchList): Touch | null {
    if (this.activeTouchId === null) return null;
    for (let i = 0; i < list.length; i++) {
      const t = list[i];
      if (t.identifier === this.activeTouchId) return t;
    }
    return null;
  }

  private readonly handleTouchStart = (e: TouchEvent): void => {
    if (this.embeddedShowcase) return;
    this.audio.unlock();
    if (this.phase !== 'playing' || e.changedTouches.length === 0) return;
    const target = e.target as HTMLElement | null;
    if (target?.closest('button, a, input, textarea, [role="dialog"]')) return;
    const touch = e.changedTouches[0];
    this.activeTouchId = touch.identifier;
    this.touchStartX = touch.clientX;
    this.touchStartY = touch.clientY;
    this.touchActive = true;
    this.touchSwiped = false;
  };

  private readonly handleTouchMove = (e: TouchEvent): void => {
    if (this.phase !== 'playing') return;
    // Block native mobile pull-to-refresh / page bounce while swiping during gameplay
    if (e.cancelable) e.preventDefault();
    if (!this.touchActive || this.touchSwiped) return;
    const touch = this.findTrackedTouch(e.touches) ?? this.findTrackedTouch(e.changedTouches);
    if (!touch) return;
    const dx = touch.clientX - this.touchStartX;
    const dy = touch.clientY - this.touchStartY;
    const dir = classifySwipeGesture(dx, dy, 24);
    if (dir) {
      this.touchSwiped = true;
      this.executeSwipeDirection(dir);
    }
  };

  private readonly handleTouchEnd = (e: TouchEvent): void => {
    if (!this.touchActive) return;
    const touch = this.findTrackedTouch(e.changedTouches);
    if (!touch) return;
    if (this.phase === 'playing' && !this.touchSwiped) {
      const dx = touch.clientX - this.touchStartX;
      const dy = touch.clientY - this.touchStartY;
      const dir = classifySwipeGesture(dx, dy, 20);
      if (dir) {
        this.executeSwipeDirection(dir);
      }
    }
    this.touchActive = false;
    this.touchSwiped = false;
    this.activeTouchId = null;
  };

  private readonly handleTouchCancel = (): void => {
    this.touchActive = false;
    this.touchSwiped = false;
    this.activeTouchId = null;
  };

  private readonly handleVisibilityChange = (): void => {
    if (document.visibilityState === 'hidden' && this.phase === 'playing') {
      this.pause();
    }
  };

  private readonly handleResize = (): void => {
    if (this.disposed) return;
    const width = Math.max(320, this.container.clientWidth || window.innerWidth);
    const height = Math.max(320, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    if (this.phase === 'title') {
      const isPortrait = this.camera.aspect < 0.95;
      this.cameraPos.set(isPortrait ? 0 : 1.55, isPortrait ? 2.55 : 2.25, isPortrait ? 7.6 : 4.95);
      this.cameraLook.set(isPortrait ? 0 : -0.55, isPortrait ? -0.45 : 1.32, -1.2);
      this.camera.position.copy(this.cameraPos);
      this.camera.lookAt(this.cameraLook);
    }
    this.renderer.render(this.scene, this.camera);
  };

  private attachEvents(): void {
    window.addEventListener('keydown', this.handleKeyDown, { passive: false });
    window.addEventListener('pointerdown', this.handleUnlockGesture, { passive: true, capture: true });
    window.addEventListener('touchstart', this.handleUnlockGesture, { passive: true, capture: true });
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('orientationchange', this.handleResize);
    window.visualViewport?.addEventListener('resize', this.handleResize);
    document.addEventListener('visibilitychange', this.handleVisibilityChange);
    this.container.addEventListener('touchstart', this.handleTouchStart, { passive: true });
    this.container.addEventListener('touchmove', this.handleTouchMove, { passive: false });
    this.container.addEventListener('touchend', this.handleTouchEnd, { passive: true });
    this.container.addEventListener('touchcancel', this.handleTouchCancel, { passive: true });

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.handleResize());
      this.resizeObserver.observe(this.container);
    }
  }

  public dispose(): void {
    this.disposed = true;
    window.cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    if (!this.embeddedShowcase && typeof document !== 'undefined') {
      delete document.body.dataset.state;
    }
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('pointerdown', this.handleUnlockGesture, true);
    window.removeEventListener('touchstart', this.handleUnlockGesture, true);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('orientationchange', this.handleResize);
    window.visualViewport?.removeEventListener('resize', this.handleResize);
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    this.container.removeEventListener('touchstart', this.handleTouchStart);
    this.container.removeEventListener('touchmove', this.handleTouchMove);
    this.container.removeEventListener('touchend', this.handleTouchEnd);
    this.container.removeEventListener('touchcancel', this.handleTouchCancel);
    this.resizeObserver?.disconnect();
    this.textures.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}

export { OBSTACLE_SPECS };
