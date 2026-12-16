// Game state and rules: levels, timer, scoring, combos, hints and effects.
// Pure logic — rendering reads this state, input calls these functions.
import { COMBO_WINDOW, FIND_POINTS, HINTS_PER_LEVEL, MISS_TIME_PENALTY } from './config.js';
import { createRandom } from './random.js';
import { buildLevel, LEVELS } from './scenes.js';

export const SCREEN = { TITLE: 'title', PLAY: 'play', PAUSED: 'paused', COMPLETE: 'complete', FAILED: 'failed', VICTORY: 'victory', LEVELS: 'levels' };

export function createGame(seed) {
  const rng = createRandom(seed);
  const state = {
    screen: SCREEN.TITLE,
    seed,
    levelIndex: 0,
    level: null,
    score: 0,
    levelScore: 0,
    totalScore: 0,
    timeLeft: 0,
    elapsed: 0,
    mistakes: 0,
    hintsLeft: HINTS_PER_LEVEL,
    hintsUsed: 0,
    combo: 0,
    comboTimer: 0,
    lastTickSecond: -1,
    effects: [], // {kind:'find'|'miss'|'sparkle', x, y, side, age, life, vx, vy}
    hintZone: null,
    hintAge: 0,
    shake: 0,
    stars: 0,
    unlocked: 1,
    message: '',
    messageAge: 0,
  };

  function loadLevel(index) {
    state.levelIndex = index;
    state.level = buildLevel(index, seed + index * 7919, createRandom(seed + index * 104729));
    state.timeLeft = state.level.seconds;
    state.elapsed = 0;
    state.mistakes = 0;
    state.hintsLeft = HINTS_PER_LEVEL;
    state.hintsUsed = 0;
    state.combo = 0;
    state.comboTimer = 0;
    state.levelScore = 0;
    state.effects = [];
    state.hintZone = null;
    state.shake = 0;
    state.lastTickSecond = -1;
  }

  function foundCount() {
    return state.level.zones.filter((z) => z.found).length;
  }
  function remaining() {
    return state.level.zones.length - foundCount();
  }

  function burst(x, y, side) {
    for (let i = 0; i < 12; i += 1) {
      const a = (i / 12) * Math.PI * 2 + rng.range(-0.2, 0.2);
      const sp = rng.range(30, 90);
      state.effects.push({ kind: 'sparkle', x, y, side, age: 0, life: rng.range(0.5, 0.9), vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 24 });
    }
  }

  function finishLevel() {
    const timeBonus = Math.round(state.timeLeft) * 5;
    const cleanBonus = state.mistakes === 0 ? 150 : state.mistakes <= 2 ? 60 : 0;
    state.levelScore += timeBonus + cleanBonus;
    state.totalScore += state.levelScore;
    state.stars = 1 + (state.mistakes <= 2 ? 1 : 0) + (state.hintsUsed === 0 && state.mistakes <= 1 ? 1 : 0);
    state.unlocked = Math.max(state.unlocked, state.levelIndex + 2);
    state.screen = state.levelIndex >= LEVELS.length - 1 && state.levelIndex < LEVELS.length ? SCREEN.VICTORY : SCREEN.COMPLETE;
    if (state.levelIndex >= LEVELS.length) state.screen = SCREEN.COMPLETE;
    return { timeBonus, cleanBonus };
  }

  return {
    state,
    loadLevel,
    foundCount,
    remaining,
    startRun(fromLevel = 0) {
      state.totalScore = 0;
      state.score = 0;
      loadLevel(fromLevel);
      state.screen = SCREEN.PLAY;
      state.message = `Find ${state.level.zones.length} differences!`;
      state.messageAge = 0;
    },
    /** Judge a click in panel coordinates. Returns 'find' | 'miss' | 'again' | null. */
    clickAt(side, x, y) {
      if (state.screen !== SCREEN.PLAY) return null;
      // Nearest unfound zone within its radius wins; a found zone only answers
      // 'again' when no unfound zone is also in reach.
      let zone = null;
      let zoneDist = Infinity;
      let foundNear = false;
      for (const z of state.level.zones) {
        const d = Math.hypot(z.x - x, z.y - y);
        if (d > z.r) continue;
        if (z.found) foundNear = true;
        else if (d < zoneDist) {
          zone = z;
          zoneDist = d;
        }
      }
      if (!zone && foundNear) return 'again';
      if (zone) {
        zone.found = true;
        zone.born = state.elapsed;
        state.combo = state.comboTimer > 0 ? state.combo + 1 : 1;
        state.comboTimer = COMBO_WINDOW;
        const points = FIND_POINTS + (state.combo - 1) * 25;
        state.levelScore += points;
        state.effects.push({ kind: 'find', x: zone.x, y: zone.y, side, age: 0, life: 0.6, points });
        burst(zone.x, zone.y, 0);
        burst(zone.x, zone.y, 1);
        if (state.hintZone === zone) state.hintZone = null;
        state.message = remaining() === 0 ? 'All found!' : `${remaining()} to go`;
        state.messageAge = 0;
        if (remaining() === 0) return { result: 'find', combo: state.combo, finished: finishLevel() };
        return { result: 'find', combo: state.combo };
      }
      state.mistakes += 1;
      state.combo = 0;
      state.comboTimer = 0;
      state.timeLeft = Math.max(0, state.timeLeft - MISS_TIME_PENALTY);
      state.shake = 0.35;
      state.effects.push({ kind: 'miss', x, y, side, age: 0, life: 0.7 });
      state.message = `Not there — minus ${MISS_TIME_PENALTY}s`;
      state.messageAge = 0;
      if (state.timeLeft <= 0) {
        state.screen = SCREEN.FAILED;
        return { result: 'miss', failed: true };
      }
      return { result: 'miss' };
    },
    useHint() {
      if (state.screen !== SCREEN.PLAY || state.hintsLeft <= 0) return false;
      const open = state.level.zones.filter((z) => !z.found);
      if (open.length === 0) return false;
      state.hintZone = open[Math.floor(rng.next() * open.length)];
      state.hintAge = 0;
      state.hintsLeft -= 1;
      state.hintsUsed += 1;
      state.message = 'Hint: look inside the glowing ring';
      state.messageAge = 0;
      return true;
    },
    pause() {
      if (state.screen === SCREEN.PLAY) state.screen = SCREEN.PAUSED;
    },
    resume() {
      if (state.screen === SCREEN.PAUSED) state.screen = SCREEN.PLAY;
    },
    nextLevel() {
      loadLevel(state.levelIndex + 1);
      state.screen = SCREEN.PLAY;
      state.message = `Find ${state.level.zones.length} differences!`;
      state.messageAge = 0;
    },
    retryLevel() {
      // Restarting a finished level must not bank its score twice.
      if (state.screen === SCREEN.COMPLETE || state.screen === SCREEN.VICTORY) state.totalScore -= state.levelScore;
      loadLevel(state.levelIndex);
      state.screen = SCREEN.PLAY;
    },
    toTitle() {
      state.screen = SCREEN.TITLE;
      loadLevel(state.levelIndex);
    },
    toLevels() {
      state.screen = SCREEN.LEVELS;
    },
    /** Advance timers and effects. Returns 'tick' when the last seconds should beep. */
    step(dt) {
      state.messageAge += dt;
      state.effects = state.effects.filter((e) => (e.age += dt) < e.life);
      for (const e of state.effects) {
        if (e.kind === 'sparkle') {
          e.x += e.vx * dt;
          e.y += e.vy * dt;
          e.vy += 130 * dt;
        }
      }
      if (state.shake > 0) state.shake = Math.max(0, state.shake - dt);
      if (state.hintZone) {
        state.hintAge += dt;
        if (state.hintAge > 3) state.hintZone = null;
      }
      if (state.screen !== SCREEN.PLAY) return null;
      state.elapsed += dt;
      state.timeLeft -= dt;
      if (state.comboTimer > 0) {
        state.comboTimer -= dt;
        if (state.comboTimer <= 0) state.combo = 0;
      }
      const sec = Math.ceil(state.timeLeft);
      let event = null;
      if (sec <= 5 && sec > 0 && sec !== state.lastTickSecond) {
        state.lastTickSecond = sec;
        event = 'tick';
      }
      if (state.timeLeft <= 0) {
        state.timeLeft = 0;
        state.screen = SCREEN.FAILED;
        event = 'failed';
      }
      return event;
    },
  };
}
