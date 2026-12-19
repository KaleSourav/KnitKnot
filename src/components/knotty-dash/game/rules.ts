import type {
  AchievementDef,
  BouquetVariant,
  CosmeticItem,
  DailyMission,
  DifficultyTier,
  EquippedCosmetics,
  FlowerVariant,
  LaneIndex,
  ObstacleKind,
  ObstacleSpec,
  PersonalRecords,
  PowerUpType,
  RunStats,
  WorldId,
  WorldTheme,
} from './types';

export const LANE_WIDTH = 2.75;
export const LANES: readonly LaneIndex[] = [-1, 0, 1];

export const SCORE_VALUES = {
  distancePerMeter: 1,
  flower: 10,
  heart: 20,
  yarn: 5,
  miniBouquet: 50,
  pinkBouquet: 65,
  mixedBouquet: 75,
  goldenBouquet: 100,
  signatureBouquet: 100,
  goldenFlower: 150,
  nearMiss: 25,
} as const;

export const POWERUP_SPECS: Record<
  PowerUpType,
  { name: string; shortLabel: string; duration: number; color: string; description: string }
> = {
  yarn_shield: {
    name: 'Yarn Shield',
    shortLabel: 'Shield',
    duration: 18,
    color: '#D9EEF5',
    description: 'Absorbs one obstacle collision inside a soft yarn bubble.',
  },
  flower_magnet: {
    name: 'Flower Magnet',
    shortLabel: 'Magnet',
    duration: 8,
    color: '#F8D9D8',
    description: 'Automatically pulls nearby flowers, yarn, and bouquets to you.',
  },
  golden_needle: {
    name: 'Golden Needle Boost',
    shortLabel: 'Boost',
    duration: 5,
    color: '#F5D76E',
    description: 'Surges forward at golden speed with temporary invincibility.',
  },
  double_bloom: {
    name: 'Double Bloom',
    shortLabel: '2x Bloom',
    duration: 10,
    color: '#811B2B',
    description: 'Doubles the score value of every flower and bouquet collected.',
  },
  bouquet_frenzy: {
    name: 'Bouquet Frenzy',
    shortLabel: 'Frenzy',
    duration: 8,
    color: '#C5E7D4',
    description: 'Floods the runway with bonus handmade bouquets.',
  },
};

export const WORLD_THEMES: readonly WorldTheme[] = [
  {
    id: 0,
    name: 'The Crochet Garden',
    subtitle: 'Sunlit green meadows, oak trees & wild blooms',
    skyColor: '#5CA8EC',
    fogColor: '#C6E2F5',
    groundColor: '#FFFFFF',
    trackColor: '#F3DFC0',
    laneStripeColor: '#E6C25A',
    accentColor: '#C92A3E',
    secondaryAccent: '#811B2B',
  },
  {
    id: 1,
    name: 'The Handmade Market',
    subtitle: 'Golden afternoon craft stalls & warm timber',
    skyColor: '#F0CFA0',
    fogColor: '#F4E2C6',
    groundColor: '#E6F0C8',
    trackColor: '#EFE0C6',
    laneStripeColor: '#D69A3F',
    accentColor: '#811B2B',
    secondaryAccent: '#F5D76E',
  },
  {
    id: 2,
    name: 'The Bouquet Boulevard',
    subtitle: 'Golden-hour rose gardens & floral arches',
    skyColor: '#F2B8A6',
    fogColor: '#F6D6C8',
    groundColor: '#DDECD4',
    trackColor: '#F7E7D5',
    laneStripeColor: '#811B2B',
    accentColor: '#F5D76E',
    secondaryAccent: '#5AA469',
  },
  {
    id: 3,
    name: 'The Yarn Wonderland',
    subtitle: 'Alpine blue skies, evergreens & yarn monuments',
    skyColor: '#69A4DB',
    fogColor: '#C2DFF0',
    groundColor: '#D8F2DE',
    trackColor: '#F3DFC0',
    laneStripeColor: '#5AA469',
    accentColor: '#811B2B',
    secondaryAccent: '#F497A9',
  },
];

export const FLOWER_VARIANTS: readonly FlowerVariant[] = [
  'pink_rose',
  'red_rose',
  'sunflower',
  'daisy',
  'lavender',
  'blue_blossom',
  'tulip',
  'mint_bloom',
];

export const BOUQUET_VARIANTS: readonly BouquetVariant[] = [
  'mini_bouquet',
  'pink_bouquet',
  'mixed_bouquet',
  'golden_bouquet',
  'signature_bouquet',
];

export const OBSTACLE_SPECS: Record<ObstacleKind, ObstacleSpec> = {
  yarn_basket: {
    kind: 'yarn_basket',
    label: 'Yarn Basket',
    clearance: 'jump',
    width: 1.7,
    height: 1.05,
    depth: 1.4,
    bottomClearance: 0,
  },
  gift_box: {
    kind: 'gift_box',
    label: 'Large Gift Box',
    clearance: 'jump',
    width: 1.75,
    height: 1.15,
    depth: 1.5,
    bottomClearance: 0,
  },
  flower_pot: {
    kind: 'flower_pot',
    label: 'Oversized Flower Pot',
    clearance: 'dodge',
    width: 1.8,
    height: 2.45,
    depth: 1.6,
    bottomClearance: 0,
  },
  delivery_cart: {
    kind: 'delivery_cart',
    label: 'Crochet Delivery Cart',
    clearance: 'dodge',
    width: 1.95,
    height: 2.5,
    depth: 2.6,
    bottomClearance: 0,
  },
  yarn_rolls: {
    kind: 'yarn_rolls',
    label: 'Scattered Yarn Rolls',
    clearance: 'slide',
    width: 1.9,
    height: 2.35,
    depth: 1.35,
    bottomClearance: 1.12,
  },
  sewing_table: {
    kind: 'sewing_table',
    label: 'Sewing Table',
    clearance: 'jump_or_dodge',
    width: 1.9,
    height: 1.18,
    depth: 1.6,
    bottomClearance: 0,
  },
  ribbon_barrier: {
    kind: 'ribbon_barrier',
    label: 'Large Ribbon Barrier',
    clearance: 'slide',
    width: 2.2,
    height: 2.55,
    depth: 0.9,
    bottomClearance: 1.15,
  },
  falling_gift: {
    kind: 'falling_gift',
    label: 'Falling Gift Box',
    clearance: 'dodge',
    width: 1.7,
    height: 1.8,
    depth: 1.6,
    bottomClearance: 0,
    dynamic: 'falling',
  },
  moving_pot: {
    kind: 'moving_pot',
    label: 'Moving Flower Pot',
    clearance: 'dodge',
    width: 1.65,
    height: 2.25,
    depth: 1.5,
    bottomClearance: 0,
    dynamic: 'moving',
  },
  market_stall: {
    kind: 'market_stall',
    label: 'Craft Market Stall',
    clearance: 'dodge',
    width: 2.05,
    height: 2.85,
    depth: 2.9,
    bottomClearance: 0,
  },
};

export const COSMETIC_CATALOG: readonly CosmeticItem[] = [
  {
    id: 'outfit_cream',
    name: 'Signature Cream Stitch',
    slot: 'outfit',
    cost: 0,
    description: 'The iconic off-white Knotsnco mascot look.',
    swatch: '#FFFEF8',
    secondarySwatch: '#811B2B',
  },
  {
    id: 'outfit_butter',
    name: 'Buttercup Knit',
    slot: 'outfit',
    cost: 30,
    description: 'Warm butter-yellow crochet overalls.',
    swatch: '#F5D76E',
    secondarySwatch: '#811B2B',
  },
  {
    id: 'outfit_blush',
    name: 'Petal Pink Cardigan',
    slot: 'outfit',
    cost: 45,
    description: 'Soft rose-tinted pastel crochet stitch.',
    swatch: '#F8D9D8',
    secondarySwatch: '#811B2B',
  },
  {
    id: 'outfit_burgundy',
    name: 'Velvet Burgundy Knit',
    slot: 'outfit',
    cost: 70,
    description: 'Knotsnco signature burgundy couture stitch.',
    swatch: '#811B2B',
    secondarySwatch: '#FFF5CC',
  },
  {
    id: 'outfit_mint',
    name: 'Mint Meadow Knit',
    slot: 'outfit',
    cost: 55,
    description: 'Fresh mint garden yarn blend.',
    swatch: '#C5E7D4',
    secondarySwatch: '#811B2B',
  },
  {
    id: 'shoes_default',
    name: 'Soft Knit Slip-Ons',
    slot: 'shoes',
    cost: 0,
    description: 'Comfy cream crochet footwear.',
    swatch: '#FFF5CC',
  },
  {
    id: 'shoes_burgundy',
    name: 'Burgundy Running Shoes',
    slot: 'shoes',
    cost: 25,
    description: 'Chunky Knotsnco burgundy sneakers with cream laces.',
    swatch: '#811B2B',
    secondarySwatch: '#FFF5CC',
  },
  {
    id: 'backpack_tote',
    name: 'Flower Patch Tote',
    slot: 'backpack',
    cost: 0,
    description: 'Classic crossbody flower-patch bag.',
    swatch: '#FFF5CC',
    secondarySwatch: '#F5D76E',
  },
  {
    id: 'backpack_pink',
    name: 'Pastel Pink Backpack',
    slot: 'backpack',
    cost: 35,
    description: 'Quilted pastel pink yarn pack with gold clasp.',
    swatch: '#F8D9D8',
    secondarySwatch: '#F5D76E',
  },
  {
    id: 'backpack_bouquet',
    name: 'Special Bouquet Backpack',
    slot: 'backpack',
    cost: 80,
    description: 'Overflowing handmade rose & sunflower basket pack.',
    swatch: '#811B2B',
    secondarySwatch: '#F8D9D8',
  },
  {
    id: 'headwear_none',
    name: 'Natural Curly Puff',
    slot: 'headwear',
    cost: 0,
    description: 'Classic looped yarn curls.',
    swatch: '#2A161A',
  },
  {
    id: 'headwear_crown',
    name: 'Crochet Flower Crown',
    slot: 'headwear',
    cost: 40,
    description: 'Hand-stitched floral halo perched on the curls.',
    swatch: '#F5D76E',
    secondarySwatch: '#F8D9D8',
  },
  {
    id: 'accessory_none',
    name: 'Clean Look',
    slot: 'accessory',
    cost: 0,
    description: 'No extra neck or wrist ribbon.',
    swatch: '#FFFEF8',
  },
  {
    id: 'accessory_ribbon',
    name: 'Golden Ribbon Accessory',
    slot: 'accessory',
    cost: 35,
    description: 'Shimmering golden satin bow tied neatly at the collar.',
    swatch: '#F5D76E',
    secondarySwatch: '#811B2B',
  },
  {
    id: 'trail_none',
    name: 'Soft Yarn Dust',
    slot: 'trail',
    cost: 0,
    description: 'Subtle pastel footstep puffs.',
    swatch: '#FFF5CC',
  },
  {
    id: 'trail_flowers',
    name: 'Crochet Flower Trail',
    slot: 'trail',
    cost: 60,
    description: 'Scatters colourful mini crochet petals with every stride.',
    swatch: '#F8D9D8',
    secondarySwatch: '#F5D76E',
  },
];

export const DEFAULT_EQUIPPED: EquippedCosmetics = {
  outfit: 'outfit_cream',
  shoes: 'shoes_default',
  backpack: 'backpack_tote',
  headwear: 'headwear_none',
  trail: 'trail_none',
  accessory: 'accessory_none',
};

export const ACHIEVEMENTS: readonly AchievementDef[] = [
  {
    id: 'first_bloom',
    title: 'First Bloom',
    description: 'Collect your very first crochet flower.',
    rewardYarn: 10,
    target: 1,
    metric: 'firstBloom',
  },
  {
    id: 'flower_lover',
    title: 'Flower Lover',
    description: 'Collect 100 crochet flowers across your runs.',
    rewardYarn: 30,
    target: 100,
    metric: 'totalFlowers',
  },
  {
    id: 'bouquet_builder',
    title: 'Bouquet Builder',
    description: 'Gather 10 handmade bouquets in total.',
    rewardYarn: 35,
    target: 10,
    metric: 'totalBouquets',
  },
  {
    id: 'yarn_collector',
    title: 'Yarn Collector',
    description: 'Collect 50 yarn spools.',
    rewardYarn: 25,
    target: 50,
    metric: 'totalYarn',
  },
  {
    id: 'speed_stitcher',
    title: 'Speed Stitcher',
    description: 'Reach a blazing run speed of 24 m/s.',
    rewardYarn: 35,
    target: 24,
    metric: 'bestSpeed',
  },
  {
    id: 'endless_bloomer',
    title: 'Endless Bloomer',
    description: 'Survive a single run for 3 minutes (180s).',
    rewardYarn: 60,
    target: 180,
    metric: 'bestDurationSec',
  },
  {
    id: 'untouchable',
    title: 'Untouchable',
    description: 'Run 400 metres in one go without a single collision.',
    rewardYarn: 40,
    target: 400,
    metric: 'bestCleanDistance',
  },
  {
    id: 'golden_touch',
    title: 'Golden Touch',
    description: 'Collect a rare Golden Crochet Flower.',
    rewardYarn: 50,
    target: 1,
    metric: 'totalGoldenFlowers',
  },
];

export interface DifficultyProfile {
  tier: DifficultyTier;
  baseSpeed: number; // world units / meters per second
  spawnSpacing: number; // Z distance between obstacle waves
  doubleLaneChance: number; // chance of 2 lanes having obstacles (never 3 unsolvable)
  dynamicObstacleChance: number; // falling gifts / moving pots
  powerUpChance: number;
}

export function getDifficultyProfile(elapsedSec: number): DifficultyProfile {
  const t = Math.max(0, elapsedSec);

  if (t < 30) {
    const p = t / 30;
    return {
      tier: 'Easy',
      baseSpeed: 13.5 + p * 3.0,
      spawnSpacing: 22 - p * 2.5,
      doubleLaneChance: 0.22 + p * 0.12,
      dynamicObstacleChance: 0.05 + p * 0.07,
      powerUpChance: 0.16,
    };
  }
  if (t < 60) {
    const p = (t - 30) / 30;
    return {
      tier: 'Normal',
      baseSpeed: 16.5 + p * 3.0,
      spawnSpacing: 19.5 - p * 2.0,
      doubleLaneChance: 0.36 + p * 0.14,
      dynamicObstacleChance: 0.14 + p * 0.1,
      powerUpChance: 0.17,
    };
  }
  if (t < 120) {
    const p = (t - 60) / 60;
    return {
      tier: 'Fast',
      baseSpeed: 19.5 + p * 3.5,
      spawnSpacing: 17.5 - p * 1.5,
      doubleLaneChance: 0.5 + p * 0.12,
      dynamicObstacleChance: 0.24 + p * 0.08,
      powerUpChance: 0.18,
    };
  }
  if (t < 180) {
    const p = (t - 120) / 60;
    return {
      tier: 'Hard',
      baseSpeed: 23.0 + p * 3.2,
      spawnSpacing: 16.0 - p * 1.2,
      doubleLaneChance: 0.62 + p * 0.08,
      dynamicObstacleChance: 0.32 + p * 0.06,
      powerUpChance: 0.19,
    };
  }
  const extra = Math.min(4.5, (t - 180) * 0.03);
  return {
    tier: 'Expert',
    baseSpeed: 26.2 + extra,
    spawnSpacing: 14.5,
    doubleLaneChance: 0.72,
    dynamicObstacleChance: 0.38,
    powerUpChance: 0.2,
  };
}

export const WORLD_SEGMENT_DISTANCE = 320; // metres per world before smooth transition

export function getWorldForDistance(distance: number): WorldTheme {
  const idx = Math.floor(Math.max(0, distance) / WORLD_SEGMENT_DISTANCE) % WORLD_THEMES.length;
  return WORLD_THEMES[idx as WorldId];
}

// Chrome Dino-style alternating Day (Light) -> Night (Dark) -> Day cycle
export const DAY_PHASE_DISTANCE = 200; // metres in daylight before dusk begins
export const NIGHT_PHASE_DISTANCE = 130; // metres in moonlight night before dawn returns
export const DAY_NIGHT_TRANSITION_DISTANCE = 24; // metres for smooth dusk/dawn blend
export const DAY_NIGHT_CYCLE_DISTANCE = DAY_PHASE_DISTANCE + NIGHT_PHASE_DISTANCE; // 330m full cycle

export interface DayNightState {
  /** 0 = full sunlit day, 1 = full moonlit night */
  nightFactor: number;
  /** true when dark/night mode is active (nightFactor >= 0.5) */
  isNightMode: boolean;
  /** 0-based count of completed full day->night cycles */
  cycleIndex: number;
}

function smoothstep01(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

/**
 * Computes the Dino-style day/night progression for a given run distance:
 * Starts in bright Day Mode, smoothly shifts into Night Mode for a sustained stretch,
 * then smoothly returns to Day Mode and repeats as the player keeps running.
 */
export function getDayNightCycle(distance: number): DayNightState {
  const safeDist = Math.max(0, distance);
  const cycleIndex = Math.floor(safeDist / DAY_NIGHT_CYCLE_DISTANCE);
  const pos = safeDist % DAY_NIGHT_CYCLE_DISTANCE;

  const duskStart = DAY_PHASE_DISTANCE - DAY_NIGHT_TRANSITION_DISTANCE; // 176m
  const duskEnd = DAY_PHASE_DISTANCE; // 200m
  const dawnStart = DAY_NIGHT_CYCLE_DISTANCE - DAY_NIGHT_TRANSITION_DISTANCE; // 306m
  const dawnEnd = DAY_NIGHT_CYCLE_DISTANCE; // 330m

  let nightFactor = 0;
  if (pos < duskStart) {
    nightFactor = 0;
  } else if (pos < duskEnd) {
    nightFactor = smoothstep01((pos - duskStart) / (duskEnd - duskStart));
  } else if (pos < dawnStart) {
    nightFactor = 1;
  } else {
    nightFactor = 1 - smoothstep01((pos - dawnStart) / (dawnEnd - dawnStart));
  }

  return {
    nightFactor,
    isNightMode: nightFactor >= 0.5,
    cycleIndex,
  };
}

export function getBouquetScore(variant: BouquetVariant): number {
  switch (variant) {
    case 'mini_bouquet':
      return SCORE_VALUES.miniBouquet;
    case 'pink_bouquet':
      return SCORE_VALUES.pinkBouquet;
    case 'mixed_bouquet':
      return SCORE_VALUES.mixedBouquet;
    case 'golden_bouquet':
      return SCORE_VALUES.goldenBouquet;
    case 'signature_bouquet':
      return SCORE_VALUES.signatureBouquet;
  }
}

export function isRareBouquet(variant: BouquetVariant): boolean {
  return variant === 'golden_bouquet' || variant === 'signature_bouquet';
}

export function calculatePickupPoints(
  kind: 'flower' | 'bouquet' | 'yarn' | 'heart' | 'golden_flower' | 'near_miss',
  multiplier: number,
  bouquetVariant?: BouquetVariant,
): number {
  const safeMult = Math.max(1, multiplier);
  switch (kind) {
    case 'flower':
      return SCORE_VALUES.flower * safeMult;
    case 'bouquet':
      return getBouquetScore(bouquetVariant ?? 'mini_bouquet') * safeMult;
    case 'yarn':
      return SCORE_VALUES.yarn;
    case 'heart':
      return SCORE_VALUES.heart;
    case 'golden_flower':
      return SCORE_VALUES.goldenFlower * safeMult;
    case 'near_miss':
      return SCORE_VALUES.nearMiss;
  }
}

export interface GeneratedWaveObstacle {
  lane: LaneIndex;
  kind: ObstacleKind;
  moveDir?: number;
}

export interface GeneratedWaveCollectible {
  lane: LaneIndex;
  zOffset: number;
  y: number;
  kind: 'flower' | 'bouquet' | 'yarn' | 'heart' | 'golden_flower' | 'powerup';
  flowerVariant?: FlowerVariant;
  bouquetVariant?: BouquetVariant;
  powerUpType?: PowerUpType;
}

export interface GeneratedWave {
  obstacles: GeneratedWaveObstacle[];
  collectibles: GeneratedWaveCollectible[];
}

const STATIC_DODGE_OBSTACLES: readonly ObstacleKind[] = [
  'flower_pot',
  'delivery_cart',
  'market_stall',
];
const JUMP_OBSTACLES: readonly ObstacleKind[] = ['yarn_basket', 'gift_box', 'sewing_table'];
const SLIDE_OBSTACLES: readonly ObstacleKind[] = ['ribbon_barrier', 'yarn_rolls'];
const POWERUP_LIST: readonly PowerUpType[] = [
  'yarn_shield',
  'flower_magnet',
  'golden_needle',
  'double_bloom',
  'bouquet_frenzy',
];

function pick<T>(items: readonly T[], rng: () => number): T {
  return items[Math.floor(rng() * items.length) % items.length];
}

/**
 * Generates a guaranteed-solvable 3-lane obstacle & collectible wave.
 * Invariant: At least 1 lane is ALWAYS completely open OR passable via jump/slide,
 * and never places 3 dodge-only blockers across all 3 lanes.
 */
export function generateTrackWave(
  elapsedSec: number,
  bouquetFrenzyActive: boolean,
  rng: () => number = Math.random,
): GeneratedWave {
  const diff = getDifficultyProfile(elapsedSec);
  const obstacles: GeneratedWaveObstacle[] = [];
  const collectibles: GeneratedWaveCollectible[] = [];

  // Choose guaranteed open safe lane first
  const safeLane = pick(LANES, rng);
  const otherLanes = LANES.filter((l) => l !== safeLane);

  // Determine how many obstacles (1 or 2, or rarely a 3rd jump/slide-only hurdle on Normal+)
  const useTwo = rng() < diff.doubleLaneChance;
  const obstacleLanes = useTwo ? otherLanes : [pick(otherLanes, rng)];

  for (const lane of obstacleLanes) {
    let kind: ObstacleKind;
    const roll = rng();
    if (roll < diff.dynamicObstacleChance && elapsedSec >= 12) {
      kind = rng() < 0.5 ? 'falling_gift' : 'moving_pot';
    } else if (roll < 0.42) {
      kind = pick(JUMP_OBSTACLES, rng);
    } else if (roll < 0.68) {
      kind = pick(SLIDE_OBSTACLES, rng);
    } else {
      kind = pick(STATIC_DODGE_OBSTACLES, rng);
    }
    obstacles.push({
      lane,
      kind,
      moveDir: kind === 'moving_pot' ? (lane === -1 ? 1 : lane === 1 ? -1 : rng() < 0.5 ? 1 : -1) : 0,
    });
  }

  // Occasionally place a jumpable or slideable obstacle in the safe lane ONLY if
  // at least one other lane is not a moving_pot, ensuring clear escape routes.
  const hasMoving = obstacles.some((o) => o.kind === 'moving_pot');
  if (!hasMoving && elapsedSec > 35 && rng() < 0.25) {
    const passableKind = rng() < 0.55 ? pick(JUMP_OBSTACLES, rng) : pick(SLIDE_OBSTACLES, rng);
    obstacles.push({ lane: safeLane, kind: passableKind, moveDir: 0 });
  }

  // Place collectibles along the safe lane or arching over jump obstacles
  const rewardLane = safeLane;
  const safeLaneObstacle = obstacles.find((o) => o.lane === rewardLane);
  const patternCount = bouquetFrenzyActive ? 4 : 3 + Math.floor(rng() * 3);

  for (let i = 0; i < patternCount; i++) {
    const zOffset = -4.2 + i * 2.1;
    let y = 0.85;
    if (safeLaneObstacle) {
      const spec = OBSTACLE_SPECS[safeLaneObstacle.kind];
      if (spec.clearance === 'jump' || spec.clearance === 'jump_or_dodge') {
        // Arc flowers cleanly over jumpable obstacles
        const arc = Math.max(0, 1 - Math.abs(zOffset) / 4.5);
        y = 0.9 + arc * 1.45;
      } else if (spec.clearance === 'slide') {
        y = 0.55;
      }
    }

    const specialRoll = rng();
    if (i === Math.floor(patternCount / 2) && specialRoll < diff.powerUpChance) {
      collectibles.push({
        lane: rewardLane,
        zOffset,
        y: Math.max(y, 1.0),
        kind: 'powerup',
        powerUpType: pick(POWERUP_LIST, rng),
      });
    } else if (bouquetFrenzyActive && specialRoll < 0.65) {
      collectibles.push({
        lane: rewardLane,
        zOffset,
        y,
        kind: 'bouquet',
        bouquetVariant: pick(BOUQUET_VARIANTS, rng),
      });
    } else if (specialRoll < 0.04) {
      collectibles.push({
        lane: rewardLane,
        zOffset,
        y: Math.max(y, 1.05),
        kind: 'golden_flower',
      });
    } else if (specialRoll < 0.14) {
      collectibles.push({
        lane: rewardLane,
        zOffset,
        y,
        kind: 'bouquet',
        bouquetVariant:
          rng() < 0.2 ? (rng() < 0.5 ? 'golden_bouquet' : 'signature_bouquet') : pick(BOUQUET_VARIANTS.slice(0, 3), rng),
      });
    } else if (specialRoll < 0.24) {
      collectibles.push({
        lane: rewardLane,
        zOffset,
        y,
        kind: 'heart',
      });
    } else if (specialRoll < 0.42) {
      collectibles.push({
        lane: rewardLane,
        zOffset,
        y,
        kind: 'yarn',
      });
    } else {
      collectibles.push({
        lane: rewardLane,
        zOffset,
        y,
        kind: 'flower',
        flowerVariant: pick(FLOWER_VARIANTS, rng),
      });
    }
  }

  return { obstacles, collectibles };
}

export function isWaveSolvable(wave: GeneratedWave): boolean {
  // Check every lane: a lane is passable if it has no obstacle OR its obstacle is jumpable/slideable
  for (const lane of LANES) {
    const laneObs = wave.obstacles.filter((o) => o.lane === lane);
    if (laneObs.length === 0) return true;
    const allPassable = laneObs.every((o) => {
      const c = OBSTACLE_SPECS[o.kind].clearance;
      return c === 'jump' || c === 'slide' || c === 'jump_or_dodge';
    });
    if (allPassable) return true;
  }
  return false;
}

export interface PlayerHitbox {
  x: number;
  y: number; // feet height off ground
  z: number;
  isSliding: boolean;
}

export function checkObstacleCollision(
  player: PlayerHitbox,
  obstacle: { kind: ObstacleKind; x: number; y: number; z: number },
): boolean {
  const spec = OBSTACLE_SPECS[obstacle.kind];
  const playerHalfW = 0.42;
  const playerHalfD = 0.36;
  const playerHeight = player.isSliding ? 0.88 : 1.78;
  const playerBottom = player.y;
  const playerTop = player.y + playerHeight;

  const obsHalfW = spec.width * 0.44; // slightly forgiving fair hitbox
  const obsHalfD = spec.depth * 0.44;
  const obsBottom = obstacle.y + spec.bottomClearance;
  const obsTop = obstacle.y + spec.height;

  const overlapX = Math.abs(player.x - obstacle.x) < playerHalfW + obsHalfW;
  const overlapZ = Math.abs(player.z - obstacle.z) < playerHalfD + obsHalfD;
  const overlapY = playerTop > obsBottom + 0.08 && playerBottom < obsTop - 0.1;

  return overlapX && overlapZ && overlapY;
}

export function checkNearMiss(
  player: PlayerHitbox,
  obstacle: { kind: ObstacleKind; x: number; y: number; z: number; hit: boolean; nearMissAwarded: boolean },
): boolean {
  if (obstacle.hit || obstacle.nearMissAwarded) return false;
  // Trigger right as obstacle passes behind the player
  if (obstacle.z < player.z + 0.45 || obstacle.z > player.z + 2.2) return false;

  const spec = OBSTACLE_SPECS[obstacle.kind];
  const lateralDist = Math.abs(player.x - obstacle.x);
  const adjacentNearMiss = lateralDist > spec.width * 0.44 && lateralDist < LANE_WIDTH * 1.15;
  const jumpOrSlideOver =
    lateralDist <= spec.width * 0.55 &&
    ((spec.clearance === 'jump' && player.y > 0.45) ||
      (spec.clearance === 'slide' && player.isSliding));

  return adjacentNearMiss || jumpOrSlideOver;
}

export function getTodayDateKey(date: Date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

export function createDailyMissions(): DailyMission[] {
  return [
    {
      id: 'daily_flowers',
      title: 'Collect 25 crochet flowers',
      metric: 'flowers',
      target: 25,
      progress: 0,
      rewardYarn: 15,
      claimed: false,
    },
    {
      id: 'daily_bouquets',
      title: 'Gather 3 handmade bouquets',
      metric: 'bouquets',
      target: 3,
      progress: 0,
      rewardYarn: 20,
      claimed: false,
    },
    {
      id: 'daily_distance',
      title: 'Run 1,000 metres',
      metric: 'distance',
      target: 1000,
      progress: 0,
      rewardYarn: 25,
      claimed: false,
    },
    {
      id: 'daily_yarn',
      title: 'Collect 10 yarn spools',
      metric: 'yarn',
      target: 10,
      progress: 0,
      rewardYarn: 15,
      claimed: false,
    },
  ];
}

export function applyRunToRecords(
  records: PersonalRecords,
  run: RunStats,
  todayKey: string = getTodayDateKey(),
): {
  updated: PersonalRecords;
  isNewRecord: boolean;
  newlyUnlockedAchievements: AchievementDef[];
} {
  const isNewRecord = run.score > records.personalBest && run.score > 0;
  const baseMissions =
    records.dailyMissionDate === todayKey && records.dailyMissions.length > 0
      ? records.dailyMissions
      : createDailyMissions();

  const updatedMissions = baseMissions.map((m) => {
    let delta = 0;
    if (m.metric === 'flowers') delta = run.flowers;
    else if (m.metric === 'bouquets') delta = run.bouquets;
    else if (m.metric === 'distance') delta = Math.round(run.distance);
    else if (m.metric === 'yarn') delta = run.yarn;
    return {
      ...m,
      progress: Math.min(m.target, m.progress + delta),
    };
  });

  const nextScore = Math.round(run.score);
  const nameKey = (records.nickname || 'player').trim().toLowerCase();
  const prevMap = records.playerBestsByName ?? {};
  const nextBestForName = Math.max(prevMap[nameKey] ?? 0, nextScore);

  const next: PersonalRecords = {
    ...records,
    playerBestsByName: {
      ...prevMap,
      [nameKey]: nextBestForName,
    },
    personalBest: Math.max(records.personalBest, nextScore),
    highestDistance: Math.max(records.highestDistance, Math.round(run.distance)),
    highestFlowerCount: Math.max(records.highestFlowerCount, run.flowers),
    totalGamesPlayed: records.totalGamesPlayed + 1,
    totalFlowersCollected: records.totalFlowersCollected + run.flowers,
    totalBouquetsCollected: records.totalBouquetsCollected + run.bouquets,
    totalYarnCollected: records.totalYarnCollected + run.yarn,
    totalGoldenFlowers: records.totalGoldenFlowers + run.goldenFlowers,
    bestSpeed: Math.max(records.bestSpeed, Number(run.maxSpeed.toFixed(1))),
    bestDurationSec: Math.max(records.bestDurationSec, Math.round(run.durationSec)),
    bestCleanDistance: Math.max(records.bestCleanDistance, Math.round(run.maxCleanDistance)),
    yarnBalance: records.yarnBalance + run.yarn,
    dailyMissionDate: todayKey,
    dailyMissions: updatedMissions,
  };

  const newlyUnlockedAchievements: AchievementDef[] = [];
  const unlockedSet = new Set(next.unlockedAchievements);

  for (const ach of ACHIEVEMENTS) {
    if (unlockedSet.has(ach.id)) continue;
    let value = 0;
    switch (ach.metric) {
      case 'firstBloom':
      case 'totalFlowers':
        value = next.totalFlowersCollected;
        break;
      case 'totalBouquets':
        value = next.totalBouquetsCollected;
        break;
      case 'totalYarn':
        value = next.totalYarnCollected;
        break;
      case 'bestSpeed':
        value = next.bestSpeed;
        break;
      case 'bestDurationSec':
        value = next.bestDurationSec;
        break;
      case 'bestCleanDistance':
        value = next.bestCleanDistance;
        break;
      case 'totalGoldenFlowers':
        value = next.totalGoldenFlowers;
        break;
    }
    if (value >= ach.target) {
      unlockedSet.add(ach.id);
      newlyUnlockedAchievements.push(ach);
      next.yarnBalance += ach.rewardYarn;
    }
  }

  next.unlockedAchievements = Array.from(unlockedSet);
  return { updated: next, isNewRecord, newlyUnlockedAchievements };
}

export type SwipeDirection = 'left' | 'right' | 'up' | 'down';

/**
 * Classifies a touch drag delta (dx, dy in CSS pixels) into a cardinal swipe
 * direction as soon as travel reaches the responsiveness threshold.
 */
export function classifySwipeGesture(
  dx: number,
  dy: number,
  threshold = 24,
): SwipeDirection | null {
  const absX = Math.abs(dx);
  const absY = Math.abs(dy);
  if (Math.max(absX, absY) < threshold) return null;
  if (absX >= absY) {
    return dx < 0 ? 'left' : 'right';
  }
  return dy < 0 ? 'up' : 'down';
}

