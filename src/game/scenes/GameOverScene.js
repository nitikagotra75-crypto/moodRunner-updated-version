import Phaser from 'phaser';
import { GAME_WIDTH, GAME_HEIGHT } from '../utils/Constants.js';
import { generateCoachFeedback } from '../utils/AICoach.js';

const MOOD_META = {
  happy: { emoji: '😄', color: '#ffd54a' },
  neutral: { emoji: '😐', color: '#9fd39f' },
  sad: { emoji: '😢', color: '#7ab3ff' },
  angry: { emoji: '😠', color: '#e0503a' },
  fearful: { emoji: '😨', color: '#8f7ad1' }
};

// Endless mode has no fixed final platform (see LevelManager), so this
// screen only ever fires on death now - it doubles as the item 8/9
// end-of-session GAME SUMMARY + optional local AI Game Coach.
export default class GameOverScene extends Phaser.Scene {
  constructor() {
    super('GameOverScene');
  }

  init(data) {
    this.finalScore = data.score || 0;
    this.finalDistance = data.distance || 0;
    this.best = data.best || 0;
    this.summary = data.summary || null;
  }

  create() {
    this.add.image(GAME_WIDTH / 2, GAME_HEIGHT / 2, 'sky').setDisplaySize(GAME_WIDTH, GAME_HEIGHT).setAlpha(0.5);
    this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x0e1b12, 0.6);

    const panel = this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, 620, 470, 0x14261a, 0.9)
      .setStrokeStyle(3, 0xd0453a);

    let y = GAME_HEIGHT / 2 - panel.height / 2 + 34;

    this.add.text(GAME_WIDTH / 2, y, 'GAME OVER', {
      fontFamily: 'Trebuchet MS', fontSize: '34px', color: '#ff8a8a', fontStyle: 'bold'
    }).setOrigin(0.5);
    y += 40;

    const isNewBest = this.finalScore >= this.best && this.finalScore > 0;
    this.add.text(GAME_WIDTH / 2, y, isNewBest ? `New Best Score: ${this.finalScore}!` : `Score: ${this.finalScore}   (Best: ${this.best})`, {
      fontFamily: 'Trebuchet MS', fontSize: '20px', color: isNewBest ? '#ffd54a' : '#ffffff', fontStyle: 'bold'
    }).setOrigin(0.5);
    y += 36;

    // --- GAME SUMMARY (item 8) ------------------------------------
    this.add.text(GAME_WIDTH / 2, y, 'GAME SUMMARY', {
      fontFamily: 'Trebuchet MS', fontSize: '15px', color: '#9fd39f', fontStyle: 'bold'
    }).setOrigin(0.5);
    y += 22;

    if (this.summary) {
      const s = this.summary;
      const statLines = [
        `Distance: ${s.distance}m     Coins: ${s.coins}`,
        `Enemies Defeated: ${s.enemiesDefeated}     Boss Defeats: ${s.bossDefeats}`,
        `Highest Combo: x${s.highestCombo}     Power-ups: ${s.powerUpsCollected}`,
        `Session length: ${s.durationSec}s`
      ];
      statLines.forEach((line) => {
        this.add.text(GAME_WIDTH / 2, y, line, {
          fontFamily: 'Trebuchet MS', fontSize: '14px', color: '#cdeccd'
        }).setOrigin(0.5);
        y += 20;
      });

      y += 6;
      this.add.text(GAME_WIDTH / 2, y, 'Mood Distribution', {
        fontFamily: 'Trebuchet MS', fontSize: '13px', color: '#9fd39f', fontStyle: 'bold'
      }).setOrigin(0.5);
      y += 18;

      // Small horizontal bar per mood so the distribution is a glance,
      // not just numbers - still pure gameplay analytics, no diagnosis.
      const barX = GAME_WIDTH / 2 - 240;
      const barW = 480;
      Object.entries(s.moodDistribution).forEach(([mood, pct]) => {
        const meta = MOOD_META[mood] || MOOD_META.neutral;
        this.add.text(barX, y, `${meta.emoji} ${mood[0].toUpperCase()}${mood.slice(1)}`, {
          fontFamily: 'Trebuchet MS', fontSize: '12px', color: '#eafbea'
        }).setOrigin(0, 0.5);
        this.add.rectangle(barX + 110, y, barW - 160, 10, 0x1a1a1a, 0.7).setOrigin(0, 0.5);
        this.add.rectangle(barX + 111, y, Math.max(2, (barW - 162) * (pct / 100)), 8, Phaser.Display.Color.HexStringToColor(meta.color).color, 1)
          .setOrigin(0, 0.5);
        this.add.text(barX + barW - 30, y, `${pct}%`, {
          fontFamily: 'Trebuchet MS', fontSize: '11px', color: '#9fd39f'
        }).setOrigin(0, 0.5);
        y += 17;
      });

      // --- AI GAME COACH (item 9) ---------------------------------
      y += 10;
      this.add.text(GAME_WIDTH / 2, y, '🤖 AI GAME COACH', {
        fontFamily: 'Trebuchet MS', fontSize: '14px', color: '#ffd54a', fontStyle: 'bold'
      }).setOrigin(0.5);
      y += 18;

      const coachLines = generateCoachFeedback(s);
      const coachText = coachLines.slice(0, 3).join('\n');
      this.add.text(GAME_WIDTH / 2, y, coachText, {
        fontFamily: 'Trebuchet MS', fontSize: '12px', color: '#cdeccd', align: 'center',
        wordWrap: { width: 560 }
      }).setOrigin(0.5, 0);
    }

    const restartBtn = this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2 + panel.height / 2 - 34, 220, 48, 0x4caf50)
      .setStrokeStyle(3, 0x2f6b3f).setInteractive({ useHandCursor: true });
    const restartText = this.add.text(GAME_WIDTH / 2, GAME_HEIGHT / 2 + panel.height / 2 - 34, 'RUN AGAIN', {
      fontFamily: 'Trebuchet MS', fontSize: '18px', color: '#0e1b12', fontStyle: 'bold'
    }).setOrigin(0.5);

    this.tweens.add({ targets: [restartBtn, restartText], scale: 1.05, yoyo: true, repeat: -1, duration: 700 });

    const restart = () => {
      const soundManager = this.game.registry.get('soundManager');
      if (soundManager) soundManager.playStart();
      this.cameras.main.fadeOut(220, 14, 38, 26);
      this.cameras.main.once('camerafadeoutcomplete', () => {
        this.scene.start('GameScene');
      });
    };

    restartBtn.on('pointerdown', restart);
    restartText.setInteractive({ useHandCursor: true }).on('pointerdown', restart);
    this.input.keyboard.once('keydown-SPACE', restart);
    this.input.keyboard.once('keydown-ENTER', restart);
  }
}
