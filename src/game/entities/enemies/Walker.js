import BaseEnemy from './BaseEnemy.js';
import { ENEMY } from '../../utils/Constants.js';
import { chance } from '../../utils/MathUtils.js';

export default class Walker extends BaseEnemy {
  constructor(scene, x, y, patrolMinX, patrolMaxX) {
    super(scene, x, y, 'walker_0', ENEMY.WALKER);
    this.enemyType = 'walker';
    this.direction = -1;
    this.patrolMinX = patrolMinX;
    this.patrolMaxX = patrolMaxX;
    this.setSize(30, 26);
    this.setOffset(6, 12);
    this.body.setAllowGravity(true);
    this._animTimer = 0;
    this._frame = 0;
    this._reverseCheckTimer = 0;
  }

  update(time, delta) {
    if (this.isDead) return;

    if (this.x <= this.patrolMinX) this.direction = 1;
    else if (this.x >= this.patrolMaxX) this.direction = -1;

    // Fearful mood: movement becomes unpredictable - occasionally reverses
    // direction mid-patrol instead of only turning at the patrol edges.
    if (this.getMoodProfile().erratic) {
      this._reverseCheckTimer += delta;
      if (this._reverseCheckTimer > 900) {
        this._reverseCheckTimer = 0;
        if (chance(0.35)) this.direction *= -1;
      }
    }

    this.setVelocityX(this.direction * this.config.speed * this.getSpeedMultiplier());
    this.setFlipX(this.direction > 0);

    this._animTimer += delta;
    if (this._animTimer > (this.isAngry() ? 150 : 220)) {
      this._animTimer = 0;
      this._frame = 1 - this._frame;
      this.setTexture(`walker_${this._frame}`);
    }
  }
}
