export const GAME_WIDTH = 960;
export const GAME_HEIGHT = 540;

export const GROUND_Y = 430; // baseline y for the ground surface
export const WORLD_DEATH_Y = GAME_HEIGHT + 200; // falling past this = game over

export const GRAVITY_Y = 1400;

export const PLAYER = {
  START_X: 160,
  START_Y: GROUND_Y - 80,
  WIDTH: 44,
  HEIGHT: 58,
  START_SPEED: 220,
  MAX_SPEED: 560,
  SPEED_PER_DISTANCE: 0.045, // speed gained per meter traveled
  JUMP_VELOCITY: -620,
  DOUBLE_JUMP_VELOCITY: -520,
  MAX_JUMPS: 2,
  DRAG_X: 900,
  MAX_HEALTH: 100,
  HIT_DAMAGE: 20,
  FALL_DAMAGE_OBSTACLE: 25,
  INVULNERABLE_MS: 1200,
  ATTACK_DURATION_MS: 320,
  ATTACK_COOLDOWN_MS: 380,
  ATTACK_RANGE_W: 46,
  ATTACK_RANGE_H: 50,
  KNOCKBACK_X: -220,
  KNOCKBACK_Y: -260,
  MOVE_SPEED: 260, // base max horizontal move speed (mood heroSpeedMult applied on top, live)
  ATTACK_DAMAGE: 34,
  ATTACK_DAMAGE_BOOSTED: 60, // while the Damage Boost power-up is active
  SPEED_BOOST_MULT: 1.5      // while the Speed Boost power-up is active
};

export const ENEMY = {
  WALKER: { width: 40, height: 40, speed: 60, health: 30, damage: 15, scoreValue: 50 },
  BIRD: { width: 38, height: 30, speed: 140, amplitude: 55, frequency: 0.0028, health: 20, damage: 15, scoreValue: 60 },
  CROCODILE: { width: 64, height: 32, speed: 40, health: 50, damage: 25, scoreValue: 80 },
  TURTLE: { width: 40, height: 32, speed: 30, health: 60, damage: 10, scoreValue: 70 },
  // 5th enemy type: a flittering bat. Its flight path gets noticeably
  // more erratic under "Fearful" mood (see Bat.js / MOOD_PROFILES.fearful).
  BAT: { width: 34, height: 28, speed: 95, amplitude: 36, frequency: 0.0042, health: 22, damage: 15, scoreValue: 65, jitter: 70 }
};

// ------------------------------------------------------- LEVEL GOAL
// The run is still endlessly *generated* chunk-by-chunk like before, but
// once the player has covered this much world distance, LevelManager
// stops laying down new hazards and instead builds a finishing plaza
// with a goal flag - so the whole thing still has a real end.
// ------------------------------------------------------- ENDLESS / BOSS
// MoodRunner has no fixed final platform - the world generates forever.
// Every DISTANCE_STEP of world-x, LevelManager inserts one boss arena
// chunk instead of normal hazards; once the boss is defeated, normal
// endless generation just continues exactly as before.
export const BOSS = {
  DISTANCE_STEP: 3200,   // world-x between boss arenas (~320m apart)
  ARENA_WIDTH: 1000,
  WIDTH: 90,
  HEIGHT: 90,
  BASE_HEALTH: 220,
  BASE_SPEED: 55,
  CONTACT_DAMAGE: 30,
  SCORE_VALUE: 500,
  ATTACK_COOLDOWN_MS: 1400,
  PROJECTILE_SPEED: 280
};

// ------------------------------------------------------------ POWERUPS
export const POWERUP = {
  SPAWN_CHANCE: 0.35,     // per eligible chunk
  DURATION_MS: 9000,
  TYPES: {
    speed: { emoji: '⚡', label: 'Speed Boost', color: 0xffd54a },
    shield: { emoji: '🛡️', label: 'Shield', color: 0x7ab3ff },
    damage: { emoji: '💥', label: 'Damage Boost', color: 0xe0503a },
    invisible: { emoji: '👻', label: 'Invisibility', color: 0x8f7ad1 },
    balanced: { emoji: '✨', label: 'Balanced Boost', color: 0x9fd39f }
  },
  // Which power-up mood-appropriately drops more often while that mood is
  // live (spec: Happy->Speed, Sad->Shield, Angry->Damage, Fearful->
  // Invisibility, Neutral->Balanced) - still just a WEIGHT, every type can
  // still appear in any mood so the world doesn't feel on-rails.
  MOOD_WEIGHTS: {
    happy: { speed: 4, shield: 1, damage: 1, invisible: 1, balanced: 1 },
    neutral: { speed: 1, shield: 1, damage: 1, invisible: 1, balanced: 3 },
    sad: { speed: 1, shield: 4, damage: 1, invisible: 1, balanced: 1 },
    angry: { speed: 1, shield: 1, damage: 4, invisible: 1, balanced: 1 },
    fearful: { speed: 1, shield: 1, damage: 1, invisible: 4, balanced: 1 }
  }
};

// -------------------------------------------------------------- COMBO
export const COMBO = {
  WINDOW_MS: 4000,        // time since last combo action before it resets
  SCORE_STEP: 0.15,       // +15% score multiplier per combo stack
  MAX_MULTIPLIER: 3.0
};

// --------------------------------------------------- MOOD-BASED MUSIC
// No separate audio files exist in this project (all sound is
// synthesized at runtime - see SoundManager). Rather than silently doing
// nothing, each mood gets its own note pattern/tempo/waveform so the
// music audibly changes character live. Swapping in real per-mood audio
// files later only requires changing SoundManager.startMusic/_musicFor.
export const MOOD_MUSIC = {
  happy: { bpmMs: 300, waveform: 'triangle', pattern: [392.0, 440.0, 493.88, 587.33, 523.25, 493.88, 440.0, 392.0] },
  neutral: { bpmMs: 420, waveform: 'sine', pattern: [196.0, 220.0, 246.94, 220.0, 196.0, 174.61, 196.0, 220.0] },
  sad: { bpmMs: 560, waveform: 'sine', pattern: [174.61, 164.81, 146.83, 164.81, 174.61, 155.56, 146.83, 130.81] },
  angry: { bpmMs: 230, waveform: 'sawtooth', pattern: [220.0, 233.08, 220.0, 174.61, 220.0, 246.94, 220.0, 196.0] },
  fearful: { bpmMs: 480, waveform: 'triangle', pattern: [196.0, 207.65, 174.61, 185.0, 155.56, 174.61, 196.0, 174.61] }
};

export const LEVEL = {
  GOAL_DISTANCE_PX: 16000,   // legacy, unused now that the world is endless
  GOAL_PLAZA_WIDTH: 900
};

export const CHUNK_WIDTH = 900;
export const CHUNK_LOOKAHEAD = 2; // how many chunks ahead of camera to keep generated
export const CHUNK_CLEANUP_BEHIND = 1400; // px behind camera to despawn objects

export const COIN = { RADIUS: 12, VALUE: 10 };

export const SCORE = {
  DISTANCE_DIVISOR: 10 // 1 point per 10px traveled
};

export const DEPTHS = {
  SKY: 0,
  CLOUDS_FAR: 1,
  CLOUDS_NEAR: 2,
  TREES_FAR: 3,
  TREES_NEAR: 4,
  BUSHES: 5,
  GROUND: 6,
  PLATFORMS: 6,
  OBSTACLES: 7,
  COINS: 7,
  ENEMIES: 8,
  PLAYER: 9,
  UI: 20
};

export const COLORS = {
  SKY_TOP: 0xbfe3c8,
  SKY_BOTTOM: 0xe9f5ea,
  CLOUD: 0xf4faf3,
  MIST: 0xd7ead9,
  TREE_TRUNK: 0x5b3a24,
  TREE_TRUNK_DARK: 0x452a19,
  TREE_LEAF_DARK: 0x2f5d3a,
  TREE_LEAF: 0x3f7d4a,
  TREE_LEAF_LIGHT: 0x5aa363,
  BUSH: 0x3f7d4a,
  BUSH_LIGHT: 0x5aa363,
  GROUND_TOP: 0x4f8a52,
  GROUND_TOP_LIGHT: 0x63a668,
  GROUND_BODY: 0x6b4423,
  GROUND_BODY_DARK: 0x53341b,
  STONE: 0x8a8f8a,
  STONE_DARK: 0x686d68,
  STONE_LIGHT: 0xa6aba6,
  COIN: 0xffd54a,
  COIN_DARK: 0xc79a1e,
  SPIKE: 0x6d6d6d,
  SPIKE_DARK: 0x3f3f3f,
  WATER: 0x3f8f95,
  WATER_LIGHT: 0x63b3ba,
  PLAYER_SKIN: 0xe8b98a,
  PLAYER_HAIR: 0x3a2317,
  PLAYER_TUNIC: 0x2f6b3f,
  PLAYER_TUNIC_DARK: 0x214d2c,
  PLAYER_BELT: 0x6b4423,
  PLAYER_SWORD: 0xd6d9dc,
  WALKER_BODY: 0x7a4b8a,
  WALKER_DARK: 0x552f61,
  BIRD_BODY: 0x8a3f3f,
  BIRD_DARK: 0x5e2929,
  CROC_BODY: 0x4a7d3f,
  CROC_DARK: 0x30521f,
  TURTLE_SHELL: 0x5b7a3f,
  TURTLE_SHELL_DARK: 0x3d5429,
  TURTLE_BODY: 0x8fae5a,
  HEALTH_BG: 0x2b2b2b,
  HEALTH_FILL: 0x4caf50,
  HEALTH_LOW: 0xd0453a,
  UI_PANEL: 0x14261a
};

export const STORAGE_KEY = 'emerald-run-best-score';

// ------------------------------------------------------- MOOD DETECTION
export const MOOD = {
  DETECT_INTERVAL_MS: 1500,   // how often we sample the webcam (1-2s window)
  HISTORY_SIZE: 8,            // smoothing window: last N raw samples, majority vote
  MODEL_URI: 'https://justadudewhohacks.github.io/face-api.js/models',
  NOTIFICATION_MS: 2200
};

// Gameplay multipliers applied LIVE based on the smoothed mood. Read every
// frame by GameScene/Player/BaseEnemy/LevelManager - nothing here ever
// recreates the Phaser game, the scene, or the player; only numbers and
// tween targets change.
//
//   enemySpeedMult / enemySpawnMult  -> enemy movement speed & spawn rate
//   heroSpeedMult                    -> player max move speed
//   playerScale                      -> visual scale tween target (must be
//                                        OBVIOUS per spec - 80%/100%/125%/130%)
//   envTint / envAlpha               -> full-screen mood color wash
//   fogAlpha                         -> extra low-visibility haze layer
//   bgTint                           -> tint applied directly to the sky +
//                                        forest parallax layers themselves
//                                        (combined with the wash above, not
//                                        a single flat color swap)
//   erratic                          -> flying enemies (Bat) fly jitterier
export const MOOD_PROFILES = {
  happy: {
    enemySpeedMult: 1.25,
    enemySpawnMult: 1.35,
    heroSpeedMult: 1.15,
    scoreMult: 1.2,
    healthRegenPerSec: 0,
    shieldIntervalMs: 0,
    playerScale: 1.25,
    envTint: 0xfff08a,
    envAlpha: 0.22,
    bgTint: 0xfff4b0,
    fogAlpha: 0,
    erratic: false,
    label: 'Happy',
    emoji: '😄',
    color: 0xffd54a
  },
  neutral: {
    enemySpeedMult: 1.0,
    enemySpawnMult: 1.0,
    heroSpeedMult: 1.0,
    scoreMult: 1.0,
    healthRegenPerSec: 0,
    shieldIntervalMs: 0,
    playerScale: 1.0,
    envTint: 0xffffff,
    envAlpha: 0,
    bgTint: 0xffffff,
    fogAlpha: 0,
    erratic: false,
    label: 'Neutral',
    emoji: '😐',
    color: 0x9fd39f
  },
  sad: {
    enemySpeedMult: 0.75,
    enemySpawnMult: 0.65,
    heroSpeedMult: 0.85,
    scoreMult: 1.0,
    healthRegenPerSec: 1.5,
    shieldIntervalMs: 20000,
    playerScale: 0.80,
    envTint: 0x3d5a78,
    envAlpha: 0.42,
    bgTint: 0x6f88a0,
    fogAlpha: 0.18,
    erratic: false,
    label: 'Sad',
    emoji: '😢',
    color: 0x7ab3ff
  },
  angry: {
    enemySpeedMult: 1.6,
    enemySpawnMult: 1.3,
    heroSpeedMult: 1.2,
    scoreMult: 1.1,
    healthRegenPerSec: 0,
    shieldIntervalMs: 0,
    playerScale: 1.30,
    envTint: 0xc02c1c,
    envAlpha: 0.32,
    bgTint: 0xb5402c,
    fogAlpha: 0,
    erratic: false,
    label: 'Angry',
    emoji: '😠',
    color: 0xe0503a
  },
  fearful: {
    enemySpeedMult: 0.70,
    enemySpawnMult: 0.85,
    heroSpeedMult: 0.92,
    scoreMult: 1.0,
    healthRegenPerSec: 0,
    shieldIntervalMs: 0,
    playerScale: 0.80,
    envTint: 0x1c1730,
    envAlpha: 0.52,
    bgTint: 0x352a52,
    fogAlpha: 0.34,
    erratic: true,
    label: 'Fearful',
    emoji: '😨',
    color: 0x8f7ad1
  }
};
