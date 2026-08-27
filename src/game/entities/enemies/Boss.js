import BaseEnemy from './BaseEnemy.js';
import { BOSS, DEPTHS } from '../../utils/Constants.js';
import { chance, clamp } from '../../utils/MathUtils.js';

// Appears every BOSS.DISTANCE_STEP of world distance (see LevelManager)
// in its own flat arena chunk. Reacts to the live mood the same way
// normal enemies do (via getSpeedMultiplier/getMoodProfile from
// BaseEnemy), plus its own extra behavior:
//   Angry   -> faster movement + shorter attack cooldown (more aggressive)
//   Fearful -> movement direction/target jitter (unpredictable)
//   Sad     -> takes the plain slow-down like everything else (easier)
// Defeating it hands control straight back to normal endless generation
// (scene.onBossDefeated), it never ends the run.
export default class Boss extends BaseEnemy {
  constructor(scene, x, y) {
    super(scene, x, y, 'boss_0', {
      health: BOSS.BASE_HEALTH,
      damage: BOSS.CONTACT_DAMAGE,
      scoreValue: BOSS.SCORE_VALUE
    });
    this.enemyType = 'boss';
    this.setSize(BOSS.WIDTH - 10, BOSS.HEIGHT - 10);
    this.setOffset(5, 8);
    this.setDepth(DEPTHS.ENEMIES + 1);
    this.body.setAllowGravity(true);
    this.body.setImmovable(false);

    this.direction = -1;
    this.baseY = y;
    this._attackCooldown = 0;
    this._animTimer = 0;
    this._frame = 0;
    this._telegraphed = false;

    this._makeHealthBar();
  }

  _makeHealthBar() {
    this.hpBarBg = this.scene.add.rectangle(this.x, this.y - 70, 90, 10, 0x1a1a1a, 0.8).setDepth(DEPTHS.UI - 1);
    this.hpBarFill = this.scene.add.rectangle(this.x - 44, this.y - 70, 88, 8, 0xe0503a, 1).setOrigin(0, 0.5).setDepth(DEPTHS.UI - 1);
  }

  takeDamage(amount) {
    super.takeDamage(amount);
    if (this.hpBarFill) {
      const ratio = clamp(this.health / this.maxHealth, 0, 1);
      this.hpBarFill.width = 88 * ratio;
    }
  }

  onDeath() {
    if (this.isDead) return;
    if (this.hpBarBg) this.hpBarBg.destroy();
    if (this.hpBarFill) this.hpBarFill.destroy();
    this.scene.onBossDefeated(this);
    super.onDeath();
  }

  despawn() {
    // Bosses never despawn from camera cleanup mid-fight; only a real
    // death should remove one, so a lagging player can't accidentally
    // skip the encounter by falling behind the arena bounds.
  }

  update(time, delta, playerX, playerY) {
    if (this.isDead) return;

    const angry = this.isAngry();
    const erratic = this.getMoodProfile().erratic;
    const speedMult = this.getSpeedMultiplier();
    const moveSpeed = BOSS.BASE_SPEED * (angry ? 1.6 : 1) * speedMult;

    // Simple horizontal patrol toward/away the player, with an occasional
    // dash-attack telegraphed by a brief tint flash.
    const dist = playerX - this.x;
    this.direction = dist === 0 ? this.direction : Math.sign(dist);
    if (erratic && chance(0.02)) this.direction *= -1; // unpredictable under Fearful

    const cooldownMs = angry ? BOSS.ATTACK_COOLDOWN_MS * 0.6 : BOSS.ATTACK_COOLDOWN_MS;
    let vx = this.direction * moveSpeed;

    if (time > this._attackCooldown && Math.abs(dist) < 260) {
      vx = this.direction * moveSpeed * 3.2;
      this._attackCooldown = time + cooldownMs;
      this.setTintFill(0xffcccc);
      this.scene.time.delayedCall(120, () => { if (this.active) this.clearTint(); });
    }

    this.setVelocityX(vx);
    this.setFlipX(this.direction > 0);

    if (this.hpBarBg) {
      this.hpBarBg.setPosition(this.x, this.y - 70);
      this.hpBarFill.setPosition(this.x - 44, this.y - 70);
    }

    this._animTimer += delta;
    if (this._animTimer > 180) {
      this._animTimer = 0;
      this._frame = 1 - this._frame;
      this.setTexture(`boss_${this._frame}`);
    }
  }
}
