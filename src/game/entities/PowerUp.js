import Phaser from 'phaser';
import { DEPTHS, POWERUP } from '../utils/Constants.js';
import { pick } from '../utils/MathUtils.js';

// A single collectible power-up. Which TYPE it is gets picked at spawn
// time, weighted by the CURRENT live mood (POWERUP.MOOD_WEIGHTS) - e.g. a
// power-up spawned while the player is detected Happy is much more likely
// to be a Speed Boost, matching the spec's mood->power-up mapping, while
// still leaving every type possible in any mood.
export default class PowerUp extends Phaser.Physics.Arcade.Sprite {
  constructor(scene, x, y) {
    const mood = scene.currentMood || 'neutral';
    const weights = POWERUP.MOOD_WEIGHTS[mood] || POWERUP.MOOD_WEIGHTS.neutral;
    const type = PowerUp._weightedPick(weights);

    super(scene, x, y, `powerup_${type}`);
    this.scene = scene;
    this.type = type;
    this.collected = false;

    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.body.setAllowGravity(false);
    this.setDepth(DEPTHS.COINS);
    this.setSize(24, 24);

    scene.tweens.add({
      targets: this, y: y - 12, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut'
    });
    scene.tweens.add({
      targets: this, angle: 360, duration: 3200, repeat: -1, ease: 'Linear'
    });
  }

  static _weightedPick(weights) {
    const entries = Object.entries(weights);
    const total = entries.reduce((sum, [, w]) => sum + w, 0);
    let roll = Math.random() * total;
    for (const [type, w] of entries) {
      if (roll < w) return type;
      roll -= w;
    }
    return entries[0][0];
  }

  collect() {
    if (this.collected) return;
    this.collected = true;
    this.scene.onPowerUpCollected(this.type);
    this.scene.tweens.add({
      targets: this, scale: 1.6, alpha: 0, duration: 220, ease: 'Back.easeIn',
      onComplete: () => this.destroy()
    });
  }
}
