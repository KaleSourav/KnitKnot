export type GamePhase = 'title' | 'playing' | 'paused' | 'gameover';

export type LaneIndex = -1 | 0 | 1;

export type WorldId = 0 | 1 | 2 | 3;

export interface WorldTheme {
  id: WorldId;
  name: string;
  subtitle: string;
  skyColor: string;
  fogColor: string;
  groundColor: string;
  trackColor: string;
  laneStripeColor: string;
  accentColor: string;
  secondaryAccent: string;
}

export type DifficultyTier = 'Easy' | 'Normal' | 'Fast' | 'Hard' | 'Expert';

export type FlowerVariant =
  | 'pink_rose'
  | 'red_rose'
  | 'sunflower'
  | 'daisy'
  | 'lavender'
  | 'blue_blossom'
  | 'tulip'
  | 'mint_bloom';

export type BouquetVariant =
  | 'mini_bouquet'
  | 'pink_bouquet'
  | 'mixed_bouquet'
  | 'golden_bouquet'
  | 'signature_bouquet';

export type CollectibleKind =
  | 'flower'
  | 'bouquet'
  | 'yarn'
  | 'heart'
  | 'golden_flower'
  | 'powerup';

export type PowerUpType =
  | 'yarn_shield'
  | 'flower_magnet'
  | 'golden_needle'
  | 'double_bloom'
  | 'bouquet_frenzy';

export type ObstacleKind =
  | 'yarn_basket'
  | 'gift_box'
  | 'flower_pot'
  | 'delivery_cart'
  | 'yarn_rolls'
  | 'sewing_table'
  | 'ribbon_barrier'
  | 'falling_gift'
  | 'moving_pot'
  | 'market_stall';

export type ObstacleClearance = 'jump' | 'slide' | 'dodge' | 'jump_or_dodge';

export interface ObstacleSpec {
  kind: ObstacleKind;
  label: string;
  clearance: ObstacleClearance;
  width: number;
  height: number;
  depth: number;
  bottomClearance: number; // height off ground for slide-under obstacles
  dynamic?: 'falling' | 'moving';
}

export interface SpawnedObstacle {
  id: number;
  kind: ObstacleKind;
  lane: LaneIndex;
  x: number;
  y: number;
  z: number;
  baseLane: LaneIndex;
  moveDir: number;
  moveSpeed: number;
  fallStartZ: number;
  nearMissAwarded: boolean;
  hit: boolean;
}

export interface SpawnedCollectible {
  id: number;
  kind: CollectibleKind;
  lane: LaneIndex;
  x: number;
  y: number;
  z: number;
  flowerVariant?: FlowerVariant;
  bouquetVariant?: BouquetVariant;
  powerUpType?: PowerUpType;
  collected: boolean;
}

export interface ActivePowerUp {
  type: PowerUpType;
  remaining: number;
  duration: number;
}

export interface RunStats {
  score: number;
  distance: number;
  flowers: number;
  bouquets: number;
  rareBouquets: number;
  goldenFlowers: number;
  hearts: number;
  yarn: number;
  nearMisses: number;
  durationSec: number;
  maxSpeed: number;
  worldId: WorldId;
  difficulty: DifficultyTier;
  multiplier: number;
  hadCollision: boolean;
  maxCleanDistance: number;
}

export interface HudSnapshot {
  phase: GamePhase;
  score: number;
  distance: number;
  flowers: number;
  bouquets: number;
  yarn: number;
  hearts: number;
  multiplier: number;
  speed: number;
  worldId: WorldId;
  worldName: string;
  difficulty: DifficultyTier;
  activePowerUps: ActivePowerUp[];
  hasShield: boolean;
  isNightMode: boolean;
  bannerText: string | null;
  floatingEvent: { id: number; text: string; tone: 'gold' | 'rose' | 'mint' } | null;
}

export type CosmeticSlot = 'outfit' | 'shoes' | 'backpack' | 'headwear' | 'trail' | 'accessory';

export interface CosmeticItem {
  id: string;
  name: string;
  slot: CosmeticSlot;
  cost: number;
  description: string;
  swatch: string;
  secondarySwatch?: string;
}

export interface EquippedCosmetics {
  outfit: string;
  shoes: string;
  backpack: string;
  headwear: string;
  trail: string;
  accessory: string;
}

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  rewardYarn: number;
  target: number;
  metric:
    | 'totalFlowers'
    | 'totalBouquets'
    | 'totalYarn'
    | 'bestSpeed'
    | 'bestDurationSec'
    | 'bestCleanDistance'
    | 'totalGoldenFlowers'
    | 'firstBloom';
}

export interface DailyMission {
  id: string;
  title: string;
  metric: 'flowers' | 'bouquets' | 'distance' | 'yarn';
  target: number;
  progress: number;
  rewardYarn: number;
  claimed: boolean;
}

export interface PersonalRecords {
  playerId: string;
  nickname: string;
  playerNameConfirmed?: boolean;
  playerBestsByName?: Record<string, number>;
  personalBest: number;
  highestDistance: number;
  highestFlowerCount: number;
  totalGamesPlayed: number;
  totalFlowersCollected: number;
  totalBouquetsCollected: number;
  totalYarnCollected: number;
  totalGoldenFlowers: number;
  bestSpeed: number;
  bestDurationSec: number;
  bestCleanDistance: number;
  yarnBalance: number;
  unlockedCosmetics: string[];
  equippedCosmetics: EquippedCosmetics;
  unlockedAchievements: string[];
  dailyMissionDate: string;
  dailyMissions: DailyMission[];
}

export interface AudioSettings {
  musicEnabled: boolean;
  sfxEnabled: boolean;
  musicVolume: number;
  sfxVolume: number;
}

export type LeaderboardPeriod = 'daily' | 'weekly' | 'alltime';

export interface LeaderboardEntry {
  id: string;
  playerId: string;
  nickname: string;
  score: number;
  distance: number;
  flowers: number;
  bouquets: number;
  createdAt: string;
  isCurrentPlayer?: boolean;
}

export interface ScoreSubmissionPayload {
  playerId: string;
  nickname: string;
  score: number;
  distance: number;
  flowers: number;
  bouquets: number;
  rareBouquets: number;
  goldenFlowers: number;
  hearts: number;
  yarn: number;
  nearMisses: number;
  durationSec: number;
}
