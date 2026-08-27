import Phaser from 'phaser';
import {
  GAME_WIDTH, GAME_HEIGHT, WORLD_DEATH_Y, GRAVITY_Y,
  PLAYER, DEPTHS, MOOD_PROFILES, POWERUP
} from '../utils/Constants.js';
import Player from '../entities/Player.js';
import LevelManager from '../managers/LevelManager.js';
import ScoreManager from '../managers/ScoreManager.js';
import InputManager from '../managers/InputManager.js';
import MoodBus from '../utils/MoodBus.js';

export default class GameScene extends Phaser.Scene {
  constructor() {
    super('GameScene');
  }

  create() {
    this.isGameOver = false;
    this.soundManager = this.game.registry.get('soundManager');
    this.moodDetector = this.game.registry.get('moodDetector') || null;
    this.scoreManager = new ScoreManager();

    // --- Mood-driven difficulty state -------------------------------
    // moodMultipliers is read every frame by Player/enemies/LevelManager
    // to scale speed, spawn rate, etc. live, without any of them needing
    // to know mood detection exists - they just read a plain number.
    this.currentMood = 'neutral';
    this.currentMoodProfile = MOOD_PROFILES.neutral;
    this.moodMultipliers = { enemySpeed: 1, enemySpawn: 1, heroSpeed: 1 };
    this._sadShieldTimer = 0;
    this._currentBgTint = 0xffffff;

    // Endless mode: the world has no fixed final platform (see
    // LevelManager). The only "encounter" state left to track here is
    // whether a boss fight is currently underway.
    this.activeBoss = null;

    // Currently active collected power-up, for the HUD status readout
    // (item 16). `type`/`expiresAt` only - actual effects live on Player.
    this.activePowerUp = null;

    this.physics.world.gravity.y = GRAVITY_Y;
    this.physics.world.setBounds(0, -400, 1e7, GAME_HEIGHT + 400);

    this._createBackground();
    this._createMoodOverlay();
    this._createGroups();

    this.levelManager = new LevelManager(this, {
      grounds: this.grounds,
      platforms: this.platforms,
      coins: this.coins,
      obstacles: this.obstacles,
      enemies: this.enemies,
      decor: this.decor,
      powerUps: this.powerUps
    });

    this.player = new Player(this, PLAYER.START_X, PLAYER.START_Y);
    this.inputManager = new InputManager(this);

    this._createParticleEmitters();
    this._createWorldEventEmitters();
    this._setupCollisions();
    this._setupCamera();

    this.currentSpeed = PLAYER.START_SPEED;

    // Pick up whatever mood was already detected before this scene
    // existed (e.g. player made a face while still on the menu screen),
    // applied silently - no toast for the very first sync.
    this._applyMoodProfile(this.moodDetector ? this.moodDetector.getCurrentMood() : 'neutral');

    this._onMoodChanged = (payload) => this._handleMoodChanged(payload);
    MoodBus.on('mood-changed', this._onMoodChanged);

    this.scene.launch('UIScene', { gameScene: this });
    this.soundManager.startMusic();

    this.events.once('shutdown', () => this._shutdown());
  }

  _createBackground() {
    this.skyImage = this.add.image(GAME_WIDTH / 2, GAME_HEIGHT / 2, 'sky')
      .setScrollFactor(0)
      .setDisplaySize(GAME_WIDTH, GAME_HEIGHT)
      .setDepth(DEPTHS.SKY);

    this.cloudsFar = this.add.tileSprite(GAME_WIDTH / 2, 90, GAME_WIDTH, 90, 'cloud_med')
      .setScrollFactor(0).setAlpha(0.75).setDepth(DEPTHS.CLOUDS_FAR);
    this.cloudsNear = this.add.tileSprite(GAME_WIDTH / 2, 150, GAME_WIDTH, 110, 'cloud_big')
      .setScrollFactor(0).setAlpha(0.55).setDepth(DEPTHS.CLOUDS_NEAR);

    this.forestFar = this.add.tileSprite(GAME_WIDTH / 2, GAME_HEIGHT - 190, GAME_WIDTH, 220, 'forest_far')
      .setScrollFactor(0).setAlpha(0.55).setDepth(DEPTHS.TREES_FAR);
    this.forestNear = this.add.tileSprite(GAME_WIDTH / 2, GAME_HEIGHT - 130, GAME_WIDTH, 260, 'forest_near')
      .setScrollFactor(0).setAlpha(0.8).setDepth(DEPTHS.TREES_NEAR);

    // Every parallax layer that should visibly recolor with mood, grouped
    // so _tweenEnvironment can loop over them instead of hand-tinting each.
    this._bgLayers = [this.skyImage, this.cloudsFar, this.cloudsNear, this.forestFar, this.forestNear];
  }

  // A full-screen color wash + haze layer, both scroll-locked to the
  // camera. Live mood changes only tween this rectangle's tint/alpha -
  // the sky/forest textures underneath are never touched or regenerated,
  // so this never reloads the scene or recreates any game object.
  _createMoodOverlay() {
    this.moodOverlay = this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0xffffff, 0)
      .setScrollFactor(0)
      .setDepth(DEPTHS.PLAYER + 1);

    this.fogOverlay = this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x9fb0cc, 0)
      .setScrollFactor(0)
      .setDepth(DEPTHS.PLAYER + 2);
  }

  _createGroups() {
    // Every entity (ground/platform tiles, coins, obstacles, enemies)
    // creates its own Arcade physics body in its own constructor via
    // scene.physics.add.existing(...). These are plain Phaser display
    // groups used purely for tracking/iteration/cleanup - Phaser's
    // collider/overlap happily works against a group's children as long
    // as each child has a body, so we don't need "physics groups" here
    // and avoid any static/dynamic auto-conversion ambiguity.
    this.grounds = this.add.group();
    this.platforms = this.add.group();
    this.coins = this.add.group();
    this.obstacles = this.add.group();
    this.enemies = this.add.group();
    this.decor = this.add.group();
    this.powerUps = this.add.group();
  }

  _createParticleEmitters() {
    this.sparkleEmitter = this.add.particles(0, 0, 'particle_spark', {
      speed: { min: 60, max: 160 },
      angle: { min: 0, max: 360 },
      scale: { start: 1, end: 0 },
      alpha: { start: 1, end: 0 },
      lifespan: 350,
      quantity: 8,
      emitting: false
    }).setDepth(DEPTHS.UI);

    this.dustEmitter = this.add.particles(0, 0, 'particle_dust', {
      speed: { min: 20, max: 70 },
      angle: { min: 200, max: 340 },
      scale: { start: 0.6, end: 0 },
      alpha: { start: 0.6, end: 0 },
      lifespan: 300,
      quantity: 5,
      emitting: false
    }).setDepth(DEPTHS.GROUND + 1);

    this.hitEmitter = this.add.particles(0, 0, 'particle_hit', {
      speed: { min: 80, max: 200 },
      angle: { min: 0, max: 360 },
      scale: { start: 1, end: 0 },
      lifespan: 300,
      quantity: 10,
      emitting: false
    }).setDepth(DEPTHS.UI);
  }

  spawnSparkle(x, y) { this.sparkleEmitter.explode(8, x, y); }
  spawnDustPuff(x, y) { this.dustEmitter.explode(5, x, y); }
  spawnHitPuff(x, y) { this.hitEmitter.explode(10, x, y); }

  // ----------------------------------------------------- WORLD EVENTS
  // One ambient particle emitter per mood (item 5), all created up front
  // and scroll-locked to the camera so they read as full-screen weather/
  // ambience rather than world-space debris. Only ever their `.on`/`.off`
  // + emit-rate get toggled when the mood changes (_applyWorldEvent) -
  // nothing here is created or destroyed on a mood change.
  _createWorldEventEmitters() {
    this.butterflyEmitter = this.add.particles(0, 0, 'particle_butterfly', {
      x: { min: 0, max: GAME_WIDTH },
      y: { min: 40, max: GAME_HEIGHT - 160 },
      speedX: { min: -20, max: 20 },
      speedY: { min: -25, max: 25 },
      scale: { min: 0.8, max: 1.3 },
      alpha: { start: 0.9, end: 0.9 },
      lifespan: 3200,
      frequency: 220,
      quantity: 1
    }).setScrollFactor(0).setDepth(DEPTHS.CLOUDS_NEAR + 1).stop();

    this.rainEmitter = this.add.particles(0, 0, 'particle_rain', {
      x: { min: 0, max: GAME_WIDTH },
      y: -10,
      speedY: { min: 420, max: 560 },
      speedX: -40,
      scale: 1,
      alpha: 0.7,
      lifespan: 900,
      frequency: 28,
      quantity: 1
    }).setScrollFactor(0).setDepth(DEPTHS.CLOUDS_NEAR + 1).stop();

    this.emberEmitter = this.add.particles(0, 0, 'particle_ember', {
      x: { min: 0, max: GAME_WIDTH },
      y: GAME_HEIGHT + 10,
      speedY: { min: -140, max: -220 },
      speedX: { min: -30, max: 30 },
      scale: { start: 1, end: 0.3 },
      alpha: { start: 1, end: 0 },
      lifespan: 1800,
      frequency: 60,
      quantity: 1
    }).setScrollFactor(0).setDepth(DEPTHS.CLOUDS_NEAR + 1).stop();

    this.shadowEmitter = this.add.particles(0, 0, 'particle_shadow', {
      x: { min: 0, max: GAME_WIDTH },
      y: { min: 60, max: GAME_HEIGHT - 120 },
      speedX: { min: -12, max: -35 },
      speedY: { min: -8, max: 8 },
      scale: { min: 0.9, max: 1.8 },
      alpha: { start: 0.5, end: 0 },
      lifespan: 2600,
      frequency: 400,
      quantity: 1
    }).setScrollFactor(0).setDepth(DEPTHS.PLAYER + 1).stop();

    this._worldEventEmitters = {
      happy: this.butterflyEmitter,
      sad: this.rainEmitter,
      angry: this.emberEmitter,
      fearful: this.shadowEmitter,
      neutral: null
    };
  }

  // Switches which ambient emitter is running - Neutral runs none. Called
  // once per mood change (not every frame), so this is cheap even though
  // it touches four particle managers.
  _applyWorldEvent(mood) {
    Object.values(this._worldEventEmitters).forEach((emitter) => { if (emitter) emitter.stop(); });
    const active = this._worldEventEmitters[mood];
    if (active) active.start();
  }

  _setupCollisions() {
    this.physics.add.collider(this.player, this.grounds);
    this.physics.add.collider(this.player, this.platforms);
    this.physics.add.collider(this.enemies, this.grounds);
    this.physics.add.collider(this.enemies, this.platforms);

    this.physics.add.overlap(this.player, this.coins, (player, coin) => coin.collect());

    this.physics.add.overlap(this.player, this.obstacles, (player) => {
      if (!player.isInvulnerable && !player.isDead && !player.isInvisible()) {
        player.takeDamage(PLAYER.FALL_DAMAGE_OBSTACLE, player.facing);
        this.scoreManager.resetCombo();
      }
    });

    this.physics.add.overlap(this.player, this.enemies, (player, enemy) => {
      if (enemy.isDead || player.isDead) return;

      const playerIsAbove = player.body.velocity.y > 0 && (player.y + player.height / 2) < (enemy.y - enemy.height * 0.15);
      const playerAttackHit = player.isAttacking && Phaser.Geom.Intersects.RectangleToRectangle(
        player.attackHitbox, enemy.getBounds()
      );

      if (playerAttackHit) {
        enemy.takeDamage(player.getAttackDamage());
        this.spawnHitPuff(enemy.x, enemy.y);
        return;
      }

      if (playerIsAbove && enemy.enemyType !== 'bird' && enemy.enemyType !== 'bat') {
        enemy.takeDamage(player.getAttackDamage());
        this.spawnHitPuff(enemy.x, enemy.y);
        player.setVelocityY(PLAYER.JUMP_VELOCITY * 0.6);
        return;
      }

      // Fearful power-up: temporary invisibility means enemies simply
      // can't land a hit while it's active - no health/shield consumed.
      if (player.isInvisible()) return;

      if (!player.isInvulnerable) {
        player.takeDamage(enemy.damage, player.facing);
        this.spawnHitPuff(player.x, player.y);
        this.scoreManager.resetCombo();
      }
    });

    this.physics.add.overlap(this.player, this.powerUps, (player, powerUp) => powerUp.collect());
  }

  _setupCamera() {
    const cam = this.cameras.main;
    cam.startFollow(this.player, true, 0.08, 0.08);
    cam.setFollowOffset(-180, 40);
    cam.setDeadzone(80, 140);
    cam.fadeIn(300, 14, 38, 26);
  }

  onEnemyKilled(enemy) {
    this.scoreManager.addEnemyScore(enemy.scoreValue, this.time.now);
  }

  // --------------------------------------------------------- BOSS SYSTEM
  // Called by LevelManager right after it spawns a Boss into a dedicated
  // arena chunk (see LevelManager._buildBossChunk). The world keeps
  // generating normally in the background - this just tracks state for
  // the HUD boss-health readout.
  onBossSpawned(boss) {
    this.activeBoss = boss;
    this.events.emit('boss-notification', { active: true, label: 'BOSS INCOMING!' });
    this.soundManager.playBossAlert();
  }

  // Called by Boss.onDeath(). Hands control straight back to normal
  // endless generation - never ends the run, never touches the scene.
  onBossDefeated(boss) {
    this.activeBoss = null;
    this.scoreManager.addBossDefeat();
    this.events.emit('boss-notification', { active: false });
    this.events.emit('mood-notification', { label: 'Boss Defeated!', emoji: '👑', color: 0xffd54a });
  }

  // --------------------------------------------------------- POWER-UPS
  onPowerUpCollected(type) {
    const cfg = POWERUP.TYPES[type];
    this.scoreManager.addPowerUp();
    this.soundManager.playPowerUp();
    this.spawnSparkle(this.player.x, this.player.y);

    switch (type) {
      case 'speed': this.player.activateSpeedBoost(POWERUP.DURATION_MS); break;
      case 'shield': this.player.addShield(); break;
      case 'damage': this.player.activateDamageBoost(POWERUP.DURATION_MS); break;
      case 'invisible': this.player.activateInvisibility(POWERUP.DURATION_MS); break;
      case 'balanced':
        this.player.activateSpeedBoost(POWERUP.DURATION_MS * 0.6);
        this.player.healPassive(20);
        break;
      default: break;
    }

    this.activePowerUp = type !== 'shield' ? { type, expiresAt: this.time.now + POWERUP.DURATION_MS } : null;
    this.events.emit('mood-notification', { label: `${cfg.label}!`, emoji: cfg.emoji, color: cfg.color });
  }

  // --------------------------------------------------------- MOOD SYSTEM
  _handleMoodChanged({ mood }) {
    this._applyMoodProfile(mood);
    this.soundManager.playMoodChange();
    this.events.emit('mood-notification', {
      label: this.currentMoodProfile.label,
      emoji: this.currentMoodProfile.emoji,
      color: this.currentMoodProfile.color
    });
  }

  _applyMoodProfile(mood) {
    const profile = MOOD_PROFILES[mood] || MOOD_PROFILES.neutral;
    this.currentMood = mood;
    this.currentMoodProfile = profile;
    this.moodMultipliers.enemySpeed = profile.enemySpeedMult;
    this.moodMultipliers.enemySpawn = profile.enemySpawnMult;
    this.moodMultipliers.heroSpeed = profile.heroSpeedMult;
    this.scoreManager.setScoreMultiplier(profile.scoreMult);
    // Reset the shield-grant timer whenever mood changes so a fresh
    // "Sad" streak always takes a full interval before the first shield,
    // rather than instantly firing off leftover progress from before.
    this._sadShieldTimer = 0;

    // Live player size + background/environment reaction. Both are pure
    // tweens on existing objects - the player and the scene are never
    // recreated, and neither collision, position, nor animation state is
    // touched.
    if (this.player) this.player.applyMoodScale(profile.playerScale);
    this._tweenEnvironment(profile);
    if (this._worldEventEmitters) this._applyWorldEvent(mood);
    if (this.soundManager) this.soundManager.setMood(mood);
  }

  // Smoothly cross-fades both the overlay's alpha AND its color (via a
  // manual Color.Interpolate on every tween tick) so switching straight
  // between two saturated mood tints - e.g. Angry red to Sad blue - never
  // pops instantly, only ever eases. ALSO tints the sky/cloud/forest
  // parallax layers themselves in the same tween, so the change reads as
  // a real environment shift (multiple layers reacting together) rather
  // than a single flat color swap over the top of everything.
  _tweenEnvironment(profile) {
    if (this._envTween) this._envTween.stop();
    if (this._fogTween) this._fogTween.stop();

    const fromColor = Phaser.Display.Color.ValueToColor(this.moodOverlay.fillColor);
    const toColor = Phaser.Display.Color.ValueToColor(profile.envTint);
    const fromBg = Phaser.Display.Color.ValueToColor(this._currentBgTint || 0xffffff);
    const toBg = Phaser.Display.Color.ValueToColor(profile.bgTint);
    const fromAlpha = this.moodOverlay.alpha;
    const proxy = { t: 0 };

    this._envTween = this.tweens.add({
      targets: proxy,
      t: 1,
      duration: 900,
      ease: 'Sine.easeInOut',
      onUpdate: () => {
        const c = Phaser.Display.Color.Interpolate.ColorWithColor(fromColor, toColor, 100, proxy.t * 100);
        this.moodOverlay.fillColor = Phaser.Display.Color.GetColor(c.r, c.g, c.b);
        this.moodOverlay.alpha = Phaser.Math.Linear(fromAlpha, profile.envAlpha, proxy.t);

        const bg = Phaser.Display.Color.Interpolate.ColorWithColor(fromBg, toBg, 100, proxy.t * 100);
        const bgHex = Phaser.Display.Color.GetColor(bg.r, bg.g, bg.b);
        this._bgLayers.forEach((layer) => layer.setTint(bgHex));
      },
      onComplete: () => { this._currentBgTint = profile.bgTint; }
    });

    this._fogTween = this.tweens.add({
      targets: this.fogOverlay,
      alpha: profile.fogAlpha,
      duration: 900,
      ease: 'Sine.easeInOut'
    });
  }

  // Applies Sad-mode's gentle-assist effects: slow passive healing and a
  // periodic bonus shield. Called every frame; internally no-ops unless
  // the current mood profile actually specifies these values.
  _applyMoodAssist(delta) {
    const profile = this.currentMoodProfile;
    if (profile.healthRegenPerSec > 0 && !this.player.isDead) {
      this.player.healPassive(profile.healthRegenPerSec * (delta / 1000));
    }
    if (profile.shieldIntervalMs > 0 && !this.player.isDead) {
      this._sadShieldTimer += delta;
      if (this._sadShieldTimer >= profile.shieldIntervalMs) {
        this._sadShieldTimer = 0;
        this.player.addShield();
        this.events.emit('mood-notification', { label: 'Shield granted!', emoji: '🛡️', color: profile.color });
      }
    }
  }

  onPlayerDied() {
    if (this.isGameOver) return;
    this.isGameOver = true;
    this.scoreManager.saveBestIfNeeded();
    this.soundManager.stopMusic();

    const summary = this.scoreManager.getSummary();

    this.time.delayedCall(900, () => {
      this.scene.stop('UIScene');
      this.scene.start('GameOverScene', {
        outcome: 'gameover',
        score: summary.score,
        distance: summary.distance,
        best: this.scoreManager.best,
        summary
      });
    });
  }

  update(time, delta) {
    if (this.isGameOver) return;

    this.inputManager.update();

    // Free bidirectional movement now (no forced auto-scroll), so the
    // player's max move speed is just PLAYER.MOVE_SPEED scaled live by
    // the current mood's heroSpeedMult (Happy/Angry run faster, Sad/
    // Fearful run slower), further boosted by an active Speed power-up.
    // this.currentSpeed is what Player.js treats as its per-frame max
    // horizontal velocity.
    this.scoreManager.updateDistanceFromX(this.player.x, PLAYER.START_X);
    const speedBoostMult = this.player.isSpeedBoosted() ? 1.35 : 1;
    this.currentSpeed = PLAYER.MOVE_SPEED * this.moodMultipliers.heroSpeed * speedBoostMult;

    this.player.update(time, delta, this.inputManager.state, this.currentSpeed);
    this._applyMoodAssist(delta);

    this.enemies.getChildren().forEach((enemy) => {
      if (enemy.update) enemy.update(time, delta, this.player.x, this.player.y);
    });

    this.coins.getChildren().forEach((coin) => {
      coin.y += Math.sin((time + coin.x) * 0.004) * 0.15;
    });

    this.levelManager.update();
    this.scoreManager.updateCombo(time);
    this.scoreManager.recordMoodTime(this.currentMood, delta);

    // Parallax scroll tied to camera position.
    const scrollX = this.cameras.main.scrollX;
    this.cloudsFar.tilePositionX = scrollX * 0.15;
    this.cloudsNear.tilePositionX = scrollX * 0.28;
    this.forestFar.tilePositionX = scrollX * 0.4;
    this.forestNear.tilePositionX = scrollX * 0.65;

    // Falling off the world = death.
    if (this.player.y > WORLD_DEATH_Y && !this.player.isDead) {
      this.player.health = 0;
      this.player.die();
    }

    const powerUpActive = this.activePowerUp && time < this.activePowerUp.expiresAt ? this.activePowerUp : null;
    if (this.activePowerUp && !powerUpActive) this.activePowerUp = null;

    this.events.emit('hud-update', {
      health: this.player.health,
      maxHealth: this.player.maxHealth,
      score: this.scoreManager.getScore(),
      coinCount: this.scoreManager.coinCount,
      distance: this.scoreManager.distance,
      speed: Math.round(this.currentSpeed),
      mood: this.currentMood,
      moodLabel: this.currentMoodProfile.label,
      moodEmoji: this.currentMoodProfile.emoji,
      moodColor: this.currentMoodProfile.color,
      playerScalePct: Math.round(this.currentMoodProfile.playerScale * 100),
      shieldCount: this.player.shieldCount,
      comboCount: this.scoreManager.comboCount,
      comboMultiplier: this.scoreManager.comboMultiplier,
      powerUp: powerUpActive ? { ...POWERUP.TYPES[powerUpActive.type], msLeft: powerUpActive.expiresAt - time } : null,
      bossActive: !!this.activeBoss,
      bossHealthPct: this.activeBoss ? Math.round((this.activeBoss.health / this.activeBoss.maxHealth) * 100) : 0
    });
  }

  _shutdown() {
    if (this.inputManager) this.inputManager.destroy();
    if (this._onMoodChanged) MoodBus.off('mood-changed', this._onMoodChanged);
  }
}
