// Screenshot staging behind ?shot=cover|market|oasis&seed=N.
// Each scene puts the real game into a genuine mid-play state: some differences already
// found (markers on both pictures), several still hiding, and the counter showing how
// many remain — exactly what a player sees a minute into a level.
import { SCREEN } from './game.js';
import { PANEL } from './config.js';

function stage(game, levelIndex, foundIndexes, timeLeft, score, combo, withHint) {
  game.startRun(levelIndex);
  const st = game.state;
  st.timeLeft = timeLeft;
  st.elapsed = 42;
  st.levelScore = score;
  st.combo = combo;
  foundIndexes.forEach((i, k) => {
    const zone = st.level.zones[i];
    if (zone) {
      zone.found = true;
      zone.born = 40 + k * 0.4;
    }
  });
  if (withHint) {
    const open = st.level.zones.find((z) => !z.found);
    if (open) {
      st.hintZone = open;
      st.hintAge = 0.4;
      st.hintsLeft -= 1;
      st.hintsUsed += 1;
    }
  }
  st.message = `${game.remaining()} to go`;
  st.messageAge = 0.4;
  st.screen = SCREEN.PLAY;
  const cursorZone = st.level.zones.find((z) => !z.found) || st.level.zones[0];
  return { x: 690 + cursorZone.x, y: PANEL.y + cursorZone.y };
}

export function stageShot(name, game) {
  if (name === 'market') return stage(game, 2, [0, 2, 4, 5], 83, 475, 3, true);
  if (name === 'oasis') return stage(game, 4, [0, 1, 3, 5, 7], 64, 650, 2, false);
  return stage(game, 0, [0, 2], 107, 225, 2, false);
}
