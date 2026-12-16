// Boot, input and the frame loop for Twin Tides.
// Mouse/touch clicks and a keyboard crosshair both mark differences; the same judging
// path handles every input. ?shot=cover|market|oasis stages a screenshot scene and
// sets window.__shotReady once painted. ?seed=N fixes the level layouts.
import { BEST_KEY, BUTTONS, OVERLAY_BUTTONS, PANEL, PANEL_X, STEP, VIEW, panelAt, pointInRect } from './config.js';
import { createGame, SCREEN } from './game.js';
import { createRenderer, levelButtonRect } from './render.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';
import { LEVELS } from './scenes.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const game = createGame(seed);
const renderer = createRenderer(canvas);
const audio = createAudio();
game.loadLevel(0);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}
function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage may be unavailable; the best score then lasts this visit only.
  }
}
let best = readBest();

function announce(message) {
  status.textContent = message;
}

function toLogical(event) {
  const rect = canvas.getBoundingClientRect();
  const scale = Math.min(rect.width / VIEW.width, rect.height / VIEW.height);
  const ox = (rect.width - VIEW.width * scale) / 2;
  const oy = (rect.height - VIEW.height * scale) / 2;
  return { x: (event.clientX - rect.left - ox) / scale, y: (event.clientY - rect.top - oy) / scale };
}

// Keyboard crosshair lives in panel coordinates on one active panel.
const cursor = { side: 1, x: PANEL.width / 2, y: PANEL.height / 2, visible: false };
function cursorLogical() {
  if (!cursor.visible) return null;
  return { x: PANEL_X[cursor.side] + cursor.x, y: PANEL.y + cursor.y };
}

function handleResult(result) {
  if (!result || result === 'again') return;
  if (result.result === 'find') {
    audio.find(result.combo);
    announce(`Found one. ${game.remaining()} differences left.`);
    if (result.finished) {
      audio.win();
      if (game.state.totalScore > best) {
        best = game.state.totalScore;
        saveBest(best);
      }
      announce(`Level complete. Score ${game.state.totalScore}.`);
    }
  } else if (result.result === 'miss') {
    audio.miss();
    announce(result.failed ? 'Out of time.' : 'Not a difference. Five seconds lost.');
    if (result.failed) audio.lose();
  }
}

function pressButton(x, y) {
  const st = game.state;
  if (pointInRect(x, y, BUTTONS.sound)) {
    audio.toggleMuted();
    return true;
  }
  if (pointInRect(x, y, BUTTONS.hint)) {
    if (game.useHint()) audio.hint();
    return true;
  }
  if (pointInRect(x, y, BUTTONS.pause)) {
    if (st.screen === SCREEN.PLAY) game.pause();
    else if (st.screen === SCREEN.PAUSED) game.resume();
    audio.click();
    return true;
  }
  if (pointInRect(x, y, BUTTONS.restart)) {
    if (st.screen !== SCREEN.TITLE) game.retryLevel();
    audio.click();
    return true;
  }
  if (pointInRect(x, y, BUTTONS.level)) {
    game.toLevels();
    audio.click();
    return true;
  }
  if (st.screen === SCREEN.LEVELS) {
    for (let i = 0; i < LEVELS.length; i += 1) {
      if (pointInRect(x, y, levelButtonRect(i)) && i + 1 <= st.unlocked) {
        game.startRun(i);
        audio.click();
        announce(`${LEVELS[i].name}. Find ${game.state.level.zones.length} differences.`);
        return true;
      }
    }
    if (pointInRect(x, y, { x: 490, y: 520, w: 300, h: 52 })) {
      game.toTitle();
      audio.click();
      return true;
    }
    return true;
  }
  if (st.screen !== SCREEN.PLAY) {
    if (pointInRect(x, y, OVERLAY_BUTTONS.primary)) {
      audio.click();
      if (st.screen === SCREEN.TITLE) game.startRun(0);
      else if (st.screen === SCREEN.PAUSED) game.resume();
      else if (st.screen === SCREEN.COMPLETE || st.screen === SCREEN.VICTORY) game.nextLevel();
      else if (st.screen === SCREEN.FAILED) game.retryLevel();
      return true;
    }
    if (pointInRect(x, y, OVERLAY_BUTTONS.secondary)) {
      audio.click();
      if (st.screen === SCREEN.PAUSED) game.retryLevel();
      else game.toLevels();
      return true;
    }
  }
  return false;
}

canvas.addEventListener('pointermove', (event) => {
  const p = toLogical(event);
  const hit = panelAt(p.x, p.y);
  if (hit) {
    cursor.side = hit.side;
    cursor.x = hit.x;
    cursor.y = hit.y;
    cursor.visible = true;
  }
});
canvas.addEventListener('pointerdown', (event) => {
  audio.unlock();
  const p = toLogical(event);
  if (pressButton(p.x, p.y)) return;
  const hit = panelAt(p.x, p.y);
  if (hit) {
    cursor.side = hit.side;
    cursor.x = hit.x;
    cursor.y = hit.y;
    cursor.visible = true;
    handleResult(game.clickAt(hit.side, hit.x, hit.y));
  }
});

const MOVE = 14;
window.addEventListener('keydown', (event) => {
  const st = game.state;
  const key = event.key;
  if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' '].includes(key)) event.preventDefault();
  audio.unlock();
  if (key === 'ArrowLeft' || key === 'a') cursor.x = Math.max(4, cursor.x - MOVE);
  else if (key === 'ArrowRight' || key === 'd') cursor.x = Math.min(PANEL.width - 4, cursor.x + MOVE);
  else if (key === 'ArrowUp' || key === 'w') cursor.y = Math.max(4, cursor.y - MOVE);
  else if (key === 'ArrowDown' || key === 's') cursor.y = Math.min(PANEL.height - 4, cursor.y + MOVE);
  else if (key === 'Tab') {
    event.preventDefault();
    cursor.side = 1 - cursor.side;
  } else if (key === 'Enter' || key === ' ') {
    if (st.screen === SCREEN.PLAY) handleResult(game.clickAt(cursor.side, cursor.x, cursor.y));
    else if (st.screen === SCREEN.TITLE) game.startRun(0);
    else if (st.screen === SCREEN.COMPLETE || st.screen === SCREEN.VICTORY) game.nextLevel();
    else if (st.screen === SCREEN.FAILED) game.retryLevel();
    else if (st.screen === SCREEN.PAUSED) game.resume();
  } else if (key === 'h' || key === 'H') {
    if (game.useHint()) audio.hint();
  } else if (key === 'p' || key === 'P' || key === 'Escape') {
    if (st.screen === SCREEN.PLAY) game.pause();
    else if (st.screen === SCREEN.PAUSED) game.resume();
  } else if (key === 'm' || key === 'M') audio.toggleMuted();
  else if (key === 'r' || key === 'R') {
    if (st.screen !== SCREEN.TITLE) game.retryLevel();
  } else if (st.screen === SCREEN.LEVELS && /^[1-9]$/.test(key)) {
    const i = Number(key) - 1;
    if (i < LEVELS.length && i + 1 <= st.unlocked) {
      game.startRun(i);
      announce(`${LEVELS[i].name}. Find ${game.state.level.zones.length} differences.`);
    }
  } else if (st.screen === SCREEN.LEVELS && key === 'Escape') {
    game.toTitle();
  }
  if (key.startsWith('Arrow') || ['w', 'a', 's', 'd'].includes(key)) cursor.visible = true;
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden) game.pause();
});

function runShot(name) {
  const shotCursor = stageShot(name, game);
  let painted = 0;
  function paint() {
    renderer.draw(game, 12.5, shotCursor, audio, 1250);
    painted += 1;
    if (painted < 3) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  let accumulator = 0;
  let last = performance.now();
  let t = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, 0.25);
    last = now;
    while (accumulator >= STEP) {
      const event = game.step(STEP);
      if (event === 'tick') audio.tick();
      if (event === 'failed') {
        audio.lose();
        announce('Out of time.');
      }
      t += STEP;
      accumulator -= STEP;
    }
    renderer.draw(game, t, cursorLogical(), audio, best);
  }
  announce('Twin Tides, a spot-the-difference game. Press Start Finding, or Enter.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
