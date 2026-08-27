import Phaser from 'phaser';
import { DEPTHS } from '../utils/Constants.js';

// The finish flag. Reaching it (overlap with the player) fires
// GameScene.onLevelComplete() exactly once. Purely a trigger volume - the
// pole/flag texture is decorative, drawn by TextureGenerator._genGoalFrames.
export default class Goal extends Phaser.Physics.Arcade.Sprite {
  constructor(scene, x, y) {
    super(scene, x, y, 'goal_flag');
    this.scene = scene;
    this.triggered = false;
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.body.setAllowGravity(false);
    this.body.setImmovable(true);
    this.setDepth(DEPTHS.OBSTACLES);
    this.setSize(24, 120);
    this.setOffset((this.width - 24) / 2, this.height - 120);
    this.play('goal-wave');
  }

  trigger() {
    if (this.triggered) return;
    this.triggered = true;
    this.scene.onLevelComplete();
  }
}
