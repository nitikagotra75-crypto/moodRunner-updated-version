// Post-game "AI Game Coach" (item 9). This project has no AI API key
// configured anywhere, so per the brief this is built as a fully local,
// deterministic rule-based generator that reads ONLY the gameplay
// analytics from ScoreManager.getSummary() - never mental-health framing,
// never a diagnosis, just performance feedback in the same voice a real
// LLM call would produce.
//
// TO CONNECT A REAL AI API LATER: replace the body of
// `generateCoachFeedback()` with a call to your backend/LLM endpoint,
// passing it the same `summary` object this function already receives
// (score, distance, coins, enemiesDefeated, highestCombo, moodDistribution,
// bestScoreByMood, durationSec) and prompting it with the same
// "gameplay-performance only, no diagnosis" constraint documented above.
// Nothing else in the app needs to change - GameOverScene just calls
// generateCoachFeedback(summary) and renders whatever string array it gets
// back, synchronously or (if you swap in a real fetch) via a small loading
// state.

const MOOD_LABELS = { happy: 'Happy', neutral: 'Neutral', sad: 'Sad', angry: 'Angry', fearful: 'Fearful' };

export function generateCoachFeedback(summary) {
  const lines = [];

  // Best-performing mood, by score accumulated while it was live.
  const moodEntries = Object.entries(summary.bestScoreByMood).filter(([, v]) => v > 0);
  if (moodEntries.length > 0) {
    moodEntries.sort((a, b) => b[1] - a[1]);
    const [topMood, topScore] = moodEntries[0];
    lines.push(`You achieved your highest score (${topScore}) during your ${MOOD_LABELS[topMood]} sessions.`);
  }

  lines.push(`Your run covered ${summary.distance}m before it ended.`);

  if (summary.highestCombo >= 2) {
    lines.push(`You maintained a combo of x${summary.highestCombo} at your best.`);
  } else {
    lines.push(`Try chaining coins and enemy defeats quickly next time to build a bigger combo.`);
  }

  if (summary.enemiesDefeated > 0) {
    lines.push(`You took down ${summary.enemiesDefeated} enem${summary.enemiesDefeated === 1 ? 'y' : 'ies'} this run.`);
  }

  if (summary.bossDefeats > 0) {
    lines.push(`You defeated ${summary.bossDefeats} boss${summary.bossDefeats === 1 ? '' : 'es'} - nice work.`);
  }

  if (summary.powerUpsCollected > 0) {
    lines.push(`You picked up ${summary.powerUpsCollected} power-up${summary.powerUpsCollected === 1 ? '' : 's'} along the way.`);
  }

  // Dominant detected mood this session, purely descriptive of gameplay
  // conditions (never a claim about the player's actual emotional state).
  const distEntries = Object.entries(summary.moodDistribution).filter(([, v]) => v > 0);
  if (distEntries.length > 0) {
    distEntries.sort((a, b) => b[1] - a[1]);
    const [domMood, domPct] = distEntries[0];
    lines.push(`Most of this run was played with ${MOOD_LABELS[domMood]} detected (${domPct}% of the time).`);
  }

  return lines;
}
