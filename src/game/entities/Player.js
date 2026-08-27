import Phaser from 'phaser';
import { PLAYER, DEPTHS } from '../utils/Constants.js';

export default class Player extends Phaser.Physics.Arcade.Sprite {
  constructor(scene, x, y) {
    super(scene, x, y, 'player_idle_0');
    this.scene = scene;

    scene.add.existing(this);
    scene.physics.add.existing(this);

    this.setSize(PLAYER.WIDTH, PLAYER.HEIGHT - 4);
    this.setOffset((48 - PLAYER.WIDTH) / 2, 6);
    this._baseBodyHeight = PLAYER.HEIGHT - 4;
    this._baseOffsetY = 6;
    this.setDepth(DEPTHS.PLAYER);
    this.setDragX(PLAYER.DRAG_X);
    this.setMaxVelocity(PLAYER.MAX_SPEED + 300, 1400);
    // True platformer world bounds: can't walk off the left edge of the
    // level (x < 0) or fall past the right edge of the physics world; the
    // vertical death-plane (falling into a pit) is still handled by
    // GameScene checking WORLD_DEATH_Y every frame.
    this.setCollideWorldBounds(true);
    this._crouching = false;
    this._moodScaleTween = null;

    this.health = PLAYER.MAX_HEALTH;
    this.maxHealth = PLAYER.MAX_HEALTH;
    this.jumpsUsed = 0;
    this.isAttacking = false;
    this.isInvulnerable = false;
    this.isDead = false;
    this.facing = 1; // 1 = right, -1 = left
    this._attackTimer = null;
    this._attackCooldownUntil = 0;
    this.attackHitbox = new Phaser.Geom.Rectangle(0, 0, PLAYER.ATTACK_RANGE_W, PLAYER.ATTACK_RANGE_H);

    // Granted periodically while the detected mood is "Sad" (see
    // GameScene's mood-adaptation logic) OR by collecting a Shield
    // power-up. A shield absorbs exactly one hit instead of losing health.
    this.shieldCount = 0;

    // --- Mood-themed power-up effects (item 4) ----------------------
    // Plain expiry timestamps compared against scene.time.now - no extra
    // per-frame decay bookkeeping needed, and nothing here recreates the
    // player or touches its physics body.
    this.speedBoostUntil = 0;
    this.damageBoostUntil = 0;
    this.invisibleUntil = 0;

    this._currentAnim = null;
    this.moodScale = 1;
    this._knockbackUntil = 0;
    this.play('player-idle');
  }

  // ------------------------------------------------------- POWER-UPS
  activateSpeedBoost(durationMs) { this.speedBoostUntil = this.scene.time.now + durationMs; }
  activateDamageBoost(durationMs) { this.damageBoostUntil = this.scene.time.now + durationMs; }
  activateInvisibility(durationMs) { this.invisibleUntil = this.scene.time.now + durationMs; }

  isSpeedBoosted() { return this.scene.time.now < this.speedBoostUntil; }
  isDamageBoosted() { return this.scene.time.now < this.damageBoostUntil; }
  isInvisible() { return this.scene.time.now < this.invisibleUntil; }

  getAttackDamage() {
    return this.isDamageBoosted() ? PLAYER.ATTACK_DAMAGE_BOOSTED : PLAYER.ATTACK_DAMAGE;
  }

  // currentSpeed is the player's forward auto-run speed for this frame
  // (base speed * live mood heroSpeedMult, computed by GameScene). The
  // player auto-runs right by default - Jump is the only input you need
  // to play - and Left can be held to slow down/step back if you want to
  // dodge something.
  update(time, delta, input, currentSpeed) {
    if (this.isDead) return;

    const onGround = this.body.blocked.down || this.body.touching.down;
    if (onGround) this.jumpsUsed = 0;

    // --- Crouch: only while grounded and not mid-attack. Shrinks the
    // collision body (so the player can duck under low obstacles) and the
    // visual scale, and slows horizontal movement while held.
    const wantsCrouch = !!input.down && onGround && !this.isAttacking;
    if (wantsCrouch !== this._crouching) {
      this._crouching = wantsCrouch;
      this._applyCrouchBody();
      this._refreshScale();
    }

    // --- Horizontal movement: player auto-runs forward by default (so
    // you only need to tap Jump to play), and Left can be held to slow
    // down / step back if you need to dodge something - skipped for a
    // brief window right after taking a hit so the knockback impulse is
    // actually visible instead of being overwritten on the next frame.
    if (time > this._knockbackUntil) {
      let vx = currentSpeed; // auto-run forward
      this.facing = 1;
      if (input.left && !input.right) {
        vx = -currentSpeed * 0.6;
        this.facing = -1;
      } else if (input.right) {
        vx = currentSpeed; // holding right just keeps the auto-run speed
        this.facing = 1;
      }
      if (this._crouching) vx *= 0.4;
      this.setVelocityX(vx);
    }
    this.setFlipX(this.facing === -1);

    // --- Jump (supports a double jump; disabled while crouching, like
    // most platformers, so crouch reads as an intentional grounded pose) ---
    if (input.jumpPressed && this.jumpsUsed < PLAYER.MAX_JUMPS && !this._crouching) {
      const vy = this.jumpsUsed === 0 ? PLAYER.JUMP_VELOCITY : PLAYER.DOUBLE_JUMP_VELOCITY;
      this.setVelocityY(vy);
      this.jumpsUsed++;
      this.scene.soundManager.playJump();
      this.scene.spawnDustPuff(this.x, this.y + PLAYER.HEIGHT / 2);
    }

    // --- Attack ---
    if (input.attackPressed && time > this._attackCooldownUntil && !this.isAttacking && !this._crouching) {
      this._startAttack(time);
    }

    if (this.isAttacking) {
      const hbX = this.facing === 1 ? this.x + 10 : this.x - 10 - PLAYER.ATTACK_RANGE_W;
      this.attackHitbox.setPosition(hbX, this.y - PLAYER.ATTACK_RANGE_H / 2);
    }

    this._updateAnimation(onGround);

    if (this.isInvulnerable) {
      this.setAlpha(Math.floor(time / 80) % 2 === 0 ? 0.35 : 1);
    } else if (this.isInvisible()) {
      // Fearful power-up: a steady translucent look (distinct from the
      // fast invulnerability flicker above) reads clearly as "can't be
      // hit right now" without being mistaken for damage feedback.
      this.setAlpha(0.4);
    } else {
      this.setAlpha(1);
    }
  }

  // ------------------------------------------------------- MOOD REACTIONS
  // Called by GameScene whenever the live detected mood changes. Only
  // tweens scaleX/scaleY - never touches position, collision body (that's
  // owned separately by crouch), or animation state, and the player object
  // itself is never destroyed/recreated.
  applyMoodScale(scale) {
    this.moodScale = scale;
    this._refreshScale();
  }

  _refreshScale() {
    const crouchSquash = this._crouching ? 0.8 : 1;
    if (this._moodScaleTween) this._moodScaleTween.stop();
    this._moodScaleTween = this.scene.tweens.add({
      targets: this,
      scaleX: this.moodScale,
      scaleY: this.moodScale * crouchSquash,
      duration: 350,
      ease: 'Sine.easeInOut'
    });
  }

  // Shrinks/restores the Arcade body height (and compensates the offset so
  // the player's feet stay planted on the ground instead of floating or
  // sinking) when entering/leaving a crouch.
  _applyCrouchBody() {
    if (this._crouching) {
      const h = this._baseBodyHeight * 0.6;
      this.body.setSize(PLAYER.WIDTH, h);
      this.body.setOffset((48 - PLAYER.WIDTH) / 2, this._baseOffsetY + (this._baseBodyHeight - h));
    } else {
      this.body.setSize(PLAYER.WIDTH, this._baseBodyHeight);
      this.body.setOffset((48 - PLAYER.WIDTH) / 2, this._baseOffsetY);
    }
  }

  _startAttack(time) {
    this.isAttacking = true;
    this._attackCooldownUntil = time + PLAYER.ATTACK_COOLDOWN_MS;
    this.scene.soundManager.playAttack();
    this.play('player-attack', true);
    if (this._attackTimer) this._attackTimer.remove();
    this._attackTimer = this.scene.time.delayedCall(PLAYER.ATTACK_DURATION_MS, () => {
      this.isAttacking = false;
    });
  }

  _updateAnimation(onGround) {
    if (this.isAttacking) {
      if (this._currentAnim !== 'player-attack') this.play('player-attack', true);
      this._currentAnim = 'player-attack';
      return;
    }
    if (!onGround) {
      const key = this.body.velocity.y < 0 ? 'player-jump' : 'player-fall';
      if (this._currentAnim !== key) this.play(key, true);
      this._currentAnim = key;
      return;
    }
    const moving = Math.abs(this.body.velocity.x) > 40;
    const key = moving ? 'player-run' : 'player-idle';
    if (this._currentAnim !== key) this.play(key, true);
    this._currentAnim = key;
  }

  takeDamage(amount, knockbackDir = -1) {
    if (this.isInvulnerable || this.isDead) return;

    // A shield (granted during sustained Sad mood) absorbs one hit
    // entirely - no health lost, brief invulnerability still applies so
    // the player isn't immediately re-hit by the same enemy.
    if (this.shieldCount > 0) {
      this.shieldCount--;
      this.isInvulnerable = true;
      this.scene.soundManager.playShieldBreak();
      this.scene.spawnHitPuff(this.x, this.y);
      this.scene.time.delayedCall(500, () => { this.isInvulnerable = false; this.setAlpha(1); });
      return;
    }

    this.health = Math.max(0, this.health - amount);
    this.isInvulnerable = true;
    this.setVelocity(PLAYER.KNOCKBACK_X * knockbackDir * -1, PLAYER.KNOCKBACK_Y);
    // Freeze normal left/right control for a short beat so the knockback
    // impulse set above actually reads on screen instead of being
    // overwritten by held input on the very next frame.
    this._knockbackUntil = this.scene.time.now + 180;
    this.scene.soundManager.playHit();
    this.scene.cameras.main.shake(150, 0.006);

    this.scene.time.delayedCall(PLAYER.INVULNERABLE_MS, () => {
      this.isInvulnerable = false;
      this.setAlpha(1);
    });

    if (this.health <= 0) {
      this.die();
    }
  }

  // Slow passive regeneration, used while the detected mood is "Sad" to
  // make the game gently more forgiving (see GameScene).
  healPassive(amount) {
    if (this.isDead || amount <= 0) return;
    this.health = Math.min(this.maxHealth, this.health + amount);
  }

  addShield() {
    this.shieldCount++;
    this.scene.soundManager.playShieldGain();
  }

  die() {
    if (this.isDead) return;
    this.isDead = true;
    this.setTint(0xff8080);
    this.setVelocity(-100, -300);
    this.scene.soundManager.playGameOver();
    this.scene.onPlayerDied();
  }
}
