import BaseEnemy from './BaseEnemy.js';
import { ENEMY } from '../../utils/Constants.js';
import { chance } from '../../utils/MathUtils.js';

export default class Crocodile extends BaseEnemy {
  constructor(scene, x, y, patrolMinX, patrolMaxX) {
    super(scene, x, y, 'crocodile_0', ENEMY.CROCODILE);
    this.enemyType = 'crocodile';
    this.direction = -1;
    this.patrolMinX = patrolMinX;
    this.patrolMaxX = patrolMaxX;
    this.setSize(56, 20);
    this.setOffset(8, 10);
    this.body.setAllowGravity(true);
    this._animTimer = 0;
    this._frame = 0;
    this._lungeCooldown = 0;
  }

  update(time, delta, playerX, playerY) {
    if (this.isDead) return;

    if (this.x <= this.patrolMinX) this.direction = 1;
    else if (this.x >= this.patrolMaxX) this.direction = -1;

    let speed = this.config.speed;
    const angry = this.isAngry();
    const erratic = this.getMoodProfile().erratic;

    // Angry: lunges harder, more often, and from farther away (more
    // aggressive). Fearful: lunges are unpredictable - sometimes away
    // from the player instead of toward them.
    const lungeRange = angry ? 260 : 160;
    const lungeCooldownMs = angry ? 700 : 1400;
    const dist = Math.abs(playerX - this.x);
    if (dist < lungeRange && time > this._lungeCooldown) {
      speed = this.config.speed * (angry ? 3.8 : 3.2);
      let towardPlayer = playerX < this.x ? -1 : 1;
      if (erratic && chance(0.4)) towardPlayer *= -1;
      this.direction = towardPlayer;
      this._lungeCooldown = time + lungeCooldownMs;
    }

    this.setVelocityX(this.direction * speed * this.getSpeedMultiplier());
    this.setFlipX(this.direction > 0);

    this._animTimer += delta;
    if (this._animTimer > 260) {
      this._animTimer = 0;
      this._frame = 1 - this._frame;
      this.setTexture(`crocodile_${this._frame}`);
    }
  }
}
