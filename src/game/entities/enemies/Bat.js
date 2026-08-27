import BaseEnemy from './BaseEnemy.js';
import { ENEMY } from '../../utils/Constants.js';

// Fifth enemy type. Flies a sine-wave path like Bird, but layers on a
// random jitter that becomes much more pronounced when the live mood is
// "Fearful" (scene.currentMoodProfile.erratic) - satisfying the spec's
// "moderately slower/different behavior" requirement for Fearful without
// needing any new asset or a special-cased flight system.
export default class Bat extends BaseEnemy {
  constructor(scene, x, y) {
    super(scene, x, y, 'bat_0', ENEMY.BAT);
    this.enemyType = 'bat';
    this.baseY = y;
    this.spawnTime = scene.time.now;
    this.setSize(26, 20);
    this.setOffset(4, 6);
    this.body.setAllowGravity(false);
    this._animTimer = 0;
    this._frame = 0;
    this._jitterX = 0;
    this._jitterY = 0;
    this._jitterTimer = 0;
  }

  update(time, delta) {
    if (this.isDead) return;

    const erratic = !!(this.scene.currentMoodProfile && this.scene.currentMoodProfile.erratic);

    // Re-roll a small random offset periodically. Under Fearful mood the
    // reroll is faster and the jitter magnitude bigger, so the bat's path
    // reads as visibly "jumpier"/less predictable, without ever teleporting.
    this._jitterTimer += delta;
    const jitterInterval = erratic ? 140 : 420;
    if (this._jitterTimer > jitterInterval) {
      this._jitterTimer = 0;
      const mag = this.config.jitter * (erratic ? 1.6 : 0.5);
      this._jitterX = (Math.random() * 2 - 1) * mag;
      this._jitterY = (Math.random() * 2 - 1) * mag;
    }

    const elapsed = time - this.spawnTime;
    const wave = Math.sin(elapsed * this.config.frequency) * this.config.amplitude;
    this.y = this.baseY + wave + this._jitterY;
    this.setVelocityX(-this.config.speed * this.getSpeedMultiplier() + this._jitterX * 0.4);

    this._animTimer += delta;
    if (this._animTimer > 100) {
      this._animTimer = 0;
      this._frame = 1 - this._frame;
      this.setTexture(`bat_${this._frame}`);
    }
  }
}
