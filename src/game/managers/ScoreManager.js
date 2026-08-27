import { SCORE, STORAGE_KEY, COMBO } from '../utils/Constants.js';

export default class ScoreManager {
  constructor() {
    this.distance = 0; // meters (derived from the player's FURTHEST x reached)
    this.coins = 0;
    this.coinCount = 0; // raw number of coins collected, shown in the HUD
    this.enemyScore = 0;
    this.best = this._loadBest();
    // Set by GameScene from the current mood profile (1.0 = normal,
    // >1.0 = Happy bonus). Applied to points *earned from actions*
    // (coins, enemy kills) - distance itself is left unscaled since
    // it's a raw measure of progress, not a rewarded action.
    this.scoreMultiplier = 1;

    // --- Combo system --------------------------------------------------
    // Every successful action (enemy defeated, coin collected) advances
    // the combo and pushes its expiry window forward; taking damage or
    // letting the window lapse resets it. comboMultiplier stacks on top
    // of scoreMultiplier for points earned from actions.
    this.comboCount = 0;
    this.comboExpiresAt = 0;
    this.highestCombo = 0;

    // --- Session analytics (item 8: MOOD + GAMEPLAY ANALYTICS) ---------
    // Pure gameplay-performance data - no medical/psychological framing,
    // just counts/timings for the end-of-run summary + AI coach.
    this.sessionStartMs = Date.now();
    this.enemiesDefeated = 0;
    this.powerUpsCollected = 0;
    this.bossDefeats = 0;
    this.moodMs = { happy: 0, neutral: 0, sad: 0, angry: 0, fearful: 0 };
    // Best score seen *while* each mood was live, for AI-coach insights
    // like "your highest score during Happy sessions was...".
    this.scoreAtMoodStart = { happy: 0, neutral: 0, sad: 0, angry: 0, fearful: 0 };
    this.bestScoreByMood = { happy: 0, neutral: 0, sad: 0, angry: 0, fearful: 0 };
  }

  setScoreMultiplier(multiplier) {
    this.scoreMultiplier = multiplier;
  }

  _loadBest() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      return raw ? parseInt(raw, 10) || 0 : 0;
    } catch (e) {
      return 0;
    }
  }

  saveBestIfNeeded() {
    const total = this.getScore();
    if (total > this.best) {
      this.best = total;
      try {
        window.localStorage.setItem(STORAGE_KEY, String(this.best));
      } catch (e) {
        // localStorage unavailable (private mode etc) - ignore silently
      }
    }
    return this.best;
  }

  // Distance only ever goes up - it tracks the player's furthest point
  // reached, not their current position, so free bidirectional movement
  // (walking back to dodge an enemy, etc.) never docks score/progress.
  updateDistanceFromX(playerX, startX) {
    const reached = Math.max(0, Math.floor((playerX - startX) / SCORE.DISTANCE_DIVISOR));
    if (reached > this.distance) this.distance = reached;
  }

  // ------------------------------------------------------------ COMBO
  get comboMultiplier() {
    return Math.min(1 + this.comboCount * COMBO.SCORE_STEP, COMBO.MAX_MULTIPLIER);
  }

  registerComboAction(nowMs) {
    this.comboCount += 1;
    this.comboExpiresAt = nowMs + COMBO.WINDOW_MS;
    if (this.comboCount > this.highestCombo) this.highestCombo = this.comboCount;
  }

  // Call once per frame with the current scene time; resets the combo if
  // its window has lapsed with no new successful action.
  updateCombo(nowMs) {
    if (this.comboCount > 0 && nowMs > this.comboExpiresAt) {
      this.comboCount = 0;
    }
  }

  resetCombo() {
    this.comboCount = 0;
  }

  addCoin(value, nowMs) {
    this.coins += Math.round(value * this.scoreMultiplier * this.comboMultiplier);
    this.coinCount += 1;
    this.registerComboAction(nowMs);
  }

  addEnemyScore(value, nowMs) {
    this.enemyScore += Math.round(value * this.scoreMultiplier * this.comboMultiplier);
    this.enemiesDefeated += 1;
    this.registerComboAction(nowMs);
  }

  addPowerUp() {
    this.powerUpsCollected += 1;
  }

  addBossDefeat() {
    this.bossDefeats += 1;
  }

  getScore() {
    return this.distance + this.coins + this.enemyScore;
  }

  // ------------------------------------------------------- MOOD ANALYTICS
  // Called every frame by GameScene with the live mood and delta-ms, to
  // build up both a time-based mood distribution and a "best score seen
  // while this mood was active" figure for the AI coach.
  recordMoodTime(mood, deltaMs) {
    if (this.moodMs[mood] === undefined) return;
    this.moodMs[mood] += deltaMs;
    const score = this.getScore();
    if (score > this.bestScoreByMood[mood]) this.bestScoreByMood[mood] = score;
  }

  getMoodDistribution() {
    const total = Object.values(this.moodMs).reduce((a, b) => a + b, 0) || 1;
    const dist = {};
    Object.keys(this.moodMs).forEach((mood) => {
      dist[mood] = Math.round((this.moodMs[mood] / total) * 100);
    });
    return dist;
  }

  getSessionDurationSec() {
    return Math.round((Date.now() - this.sessionStartMs) / 1000);
  }

  getSummary() {
    return {
      score: this.getScore(),
      distance: this.distance,
      coins: this.coinCount,
      enemiesDefeated: this.enemiesDefeated,
      powerUpsCollected: this.powerUpsCollected,
      bossDefeats: this.bossDefeats,
      highestCombo: this.highestCombo,
      durationSec: this.getSessionDurationSec(),
      moodDistribution: this.getMoodDistribution(),
      bestScoreByMood: { ...this.bestScoreByMood }
    };
  }

  reset() {
    this.distance = 0;
    this.coins = 0;
    this.coinCount = 0;
    this.enemyScore = 0;
    this.comboCount = 0;
    this.comboExpiresAt = 0;
    this.highestCombo = 0;
    this.sessionStartMs = Date.now();
    this.enemiesDefeated = 0;
    this.powerUpsCollected = 0;
    this.bossDefeats = 0;
    this.moodMs = { happy: 0, neutral: 0, sad: 0, angry: 0, fearful: 0 };
    this.bestScoreByMood = { happy: 0, neutral: 0, sad: 0, angry: 0, fearful: 0 };
  }
}
