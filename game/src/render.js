// Canvas rendering: HUD, the twin panels, markers, effects and overlay screens.
// Everything is drawn in the 1280x760 logical space; main.js scales the canvas to fit.
import { BUTTONS, OVERLAY_BUTTONS, PANEL, PANEL_X, VIEW } from './config.js';
import { paintPanel, LEVELS } from './scenes.js';
import { SCREEN } from './game.js';

const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
const INK = '#f2f5f9';
const MUTED = '#9fb0c3';
const ACCENT = '#ffd94d';
const GOOD = '#57d977';
const BAD = '#ff6b5e';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function text(ctx, str, x, y, size, color = INK, align = 'left', weight = 600) {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}
function button(ctx, rect, label, opts = {}) {
  const { active = false, disabled = false, primary = false } = opts;
  rr(ctx, rect.x, rect.y, rect.w, rect.h, 12);
  ctx.fillStyle = disabled ? '#39424f' : primary ? '#e8a020' : active ? '#2f6f4f' : '#2a3442';
  ctx.fill();
  ctx.strokeStyle = primary ? '#ffd94d' : '#4a5a6e';
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, label, rect.x + rect.w / 2, rect.y + rect.h / 2 + 1, primary ? 24 : 19, disabled ? MUTED : primary ? '#2a1c05' : INK, 'center', 700);
}
function formatTime(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function drawPanelFrame(ctx, side, label) {
  const x = PANEL_X[side];
  const y = PANEL.y;
  rr(ctx, x - 6, y - 6, PANEL.width + 12, PANEL.height + 12, 18);
  ctx.fillStyle = '#202935';
  ctx.fill();
  ctx.strokeStyle = side === 0 ? '#4fc3f7' : '#e58aa5';
  ctx.lineWidth = 3;
  ctx.stroke();
}

function drawPanelLabel(ctx, side, label) {
  const x = PANEL_X[side];
  const y = PANEL.y;
  rr(ctx, x + 10, y + 8, 118, 26, 13);
  ctx.fillStyle = 'rgba(16,22,32,0.72)';
  ctx.fill();
  text(ctx, label, x + 69, y + 22, 14, INK, 'center', 700);
}

function drawMarker(ctx, zone, foundAge) {
  const pop = Math.min(1, Math.max(0, foundAge) * 4);
  const scale = 0.6 + 0.4 * pop + Math.sin(pop * Math.PI) * 0.12;
  ctx.save();
  ctx.translate(zone.x, zone.y);
  ctx.scale(scale, scale);
  ctx.beginPath();
  ctx.arc(0, 0, zone.r * 0.82, 0, Math.PI * 2);
  ctx.strokeStyle = GOOD;
  ctx.lineWidth = 4.5;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, zone.r * 0.82, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-9, 0);
  ctx.lineTo(-3, 7);
  ctx.lineTo(10, -7);
  ctx.strokeStyle = GOOD;
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.restore();
}

function drawEffects(ctx, game, side) {
  const st = game.state;
  for (const e of st.effects) {
    if (e.side !== side) continue;
    const k = e.age / e.life;
    if (e.kind === 'miss') {
      ctx.save();
      ctx.globalAlpha = 1 - k;
      ctx.translate(e.x, e.y);
      ctx.strokeStyle = BAD;
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-11, -11);
      ctx.lineTo(11, 11);
      ctx.moveTo(11, -11);
      ctx.lineTo(-11, 11);
      ctx.stroke();
      ctx.restore();
    } else if (e.kind === 'sparkle') {
      ctx.save();
      ctx.globalAlpha = 1 - k;
      ctx.beginPath();
      ctx.arc(e.x, e.y, 3.2 * (1 - k) + 1, 0, Math.PI * 2);
      ctx.fillStyle = ACCENT;
      ctx.fill();
      ctx.restore();
    } else if (e.kind === 'find') {
      ctx.save();
      ctx.globalAlpha = 1 - k * 0.6;
      text(ctx, `+${e.points}`, e.x, e.y - 34 - k * 26, 22, ACCENT, 'center', 800);
      ctx.restore();
    }
  }
}

function drawPanels(ctx, game, t, cursor) {
  const st = game.state;
  const shakeX = st.shake > 0 ? Math.sin(t * 70) * 5 * st.shake : 0;
  for (let side = 0; side < 2; side += 1) {
    drawPanelFrame(ctx, side, side === 0 ? 'ORIGINAL' : 'THE TWIN');
    ctx.save();
    ctx.translate(PANEL_X[side] + shakeX, PANEL.y);
    rr(ctx, 0, 0, PANEL.width, PANEL.height, 12);
    ctx.clip();
    paintPanel(ctx, st.level, side, t);
    for (const zone of st.level.zones) {
      if (zone.found) drawMarker(ctx, zone, st.elapsed - zone.born);
    }
    if (st.hintZone && !st.hintZone.found) {
      const pulse = 1 + Math.sin(t * 6) * 0.12;
      ctx.beginPath();
      ctx.arc(st.hintZone.x, st.hintZone.y, st.hintZone.r * 1.5 * pulse, 0, Math.PI * 2);
      ctx.strokeStyle = ACCENT;
      ctx.lineWidth = 4;
      ctx.setLineDash([10, 7]);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    drawEffects(ctx, game, side);
    ctx.restore();
    drawPanelLabel(ctx, side, side === 0 ? 'ORIGINAL' : 'THE TWIN');
  }
  const cx = VIEW.width / 2;
  const cy = PANEL.y + PANEL.height / 2;
  ctx.beginPath();
  ctx.arc(cx, cy, 34, 0, Math.PI * 2);
  ctx.fillStyle = '#202935';
  ctx.fill();
  ctx.strokeStyle = ACCENT;
  ctx.lineWidth = 3;
  ctx.stroke();
  text(ctx, `${game.foundCount()}/${st.level.zones.length}`, cx, cy - 8, 20, INK, 'center', 800);
  text(ctx, 'found', cx, cy + 13, 12, MUTED, 'center', 600);
  if (cursor && st.screen === SCREEN.PLAY) {
    ctx.save();
    ctx.translate(cursor.x, cursor.y);
    ctx.beginPath();
    ctx.arc(0, 0, 17, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255,217,77,0.95)';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 2.4, 0, Math.PI * 2);
    ctx.fillStyle = ACCENT;
    ctx.fill();
    for (const [dx, dy] of [[-26, 0], [26, 0], [0, -26], [0, 26]]) {
      ctx.beginPath();
      ctx.moveTo(dx * 0.62, dy * 0.62);
      ctx.lineTo(dx, dy);
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawHud(ctx, game, audio) {
  const st = game.state;
  text(ctx, 'TWIN TIDES', 30, 36, 30, INK, 'left', 800);
  text(ctx, 'spot the difference', 30, 64, 15, MUTED, 'left', 600);
  text(ctx, `Level ${st.levelIndex + 1} · ${st.level.name}`, 300, 34, 21, INK, 'left', 700);
  const left = game.remaining();
  text(ctx, `${left} difference${left === 1 ? '' : 's'} left`, 300, 64, 19, left <= 2 ? ACCENT : INK, 'left', 700);
  const frac = Math.max(0, st.timeLeft / st.level.seconds);
  rr(ctx, 300, 80, 340, 14, 7);
  ctx.fillStyle = '#2a3442';
  ctx.fill();
  rr(ctx, 300, 80, Math.max(8, 340 * frac), 14, 7);
  ctx.fillStyle = frac < 0.18 ? BAD : frac < 0.4 ? '#f2a03d' : GOOD;
  ctx.fill();
  text(ctx, formatTime(st.timeLeft), 656, 88, 22, frac < 0.18 ? BAD : INK, 'left', 800);
  const banked = st.screen === SCREEN.COMPLETE || st.screen === SCREEN.VICTORY;
  text(ctx, `Score ${banked ? st.totalScore : st.totalScore + st.levelScore}`, 300, 104, 16, MUTED, 'left', 600);
  if (st.combo >= 2) text(ctx, `Combo x${st.combo}!`, 470, 104, 16, ACCENT, 'left', 800);
  if (st.mistakes > 0) text(ctx, `Mistakes ${st.mistakes}`, 590, 104, 16, MUTED, 'left', 600);
  button(ctx, BUTTONS.hint, `Hint (${st.hintsLeft})`, { disabled: st.hintsLeft <= 0 || st.screen !== SCREEN.PLAY });
  button(ctx, BUTTONS.pause, st.screen === SCREEN.PAUSED ? 'Resume' : 'Pause');
  button(ctx, BUTTONS.sound, audio.isMuted() ? 'Muted' : 'Sound', { active: !audio.isMuted() });
  button(ctx, BUTTONS.restart, 'Restart');
  button(ctx, BUTTONS.level, 'Level Select');
  if (st.message && st.messageAge < 3.2) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, (3.2 - st.messageAge) / 0.6);
    text(ctx, st.message, VIEW.width / 2, 578, 21, ACCENT, 'center', 700);
    ctx.restore();
  }
  text(ctx, 'Click a difference on either picture  ·  Arrow keys move the ring, Enter marks  ·  H hint  ·  P pause  ·  M sound', VIEW.width / 2, 606, 15.5, MUTED, 'center', 500);
  const total = st.level.zones.length;
  const startX = VIEW.width / 2 - (total * 26) / 2 + 13;
  st.level.zones.forEach((zone, i) => {
    ctx.beginPath();
    ctx.arc(startX + i * 26, 640, 9, 0, Math.PI * 2);
    ctx.fillStyle = zone.found ? GOOD : '#39424f';
    ctx.fill();
    ctx.strokeStyle = zone.found ? '#bff0cd' : '#5a6b7a';
    ctx.lineWidth = 2;
    ctx.stroke();
  });
  text(ctx, 'Wrong clicks cost 5 seconds. Find them all before the tide runs out!', VIEW.width / 2, 676, 15, MUTED, 'center', 500);
}

function overlayCard(ctx, title, lines) {
  ctx.fillStyle = 'rgba(10,14,22,0.62)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  rr(ctx, 360, 190, 560, 430, 22);
  ctx.fillStyle = '#1c2534';
  ctx.fill();
  ctx.strokeStyle = '#4a5a6e';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  text(ctx, title, VIEW.width / 2, 252, 40, INK, 'center', 800);
  lines.forEach((line, i) => text(ctx, line, VIEW.width / 2, 306 + i * 30, 19, MUTED, 'center', 500));
}

function drawStars(ctx, stars, cy) {
  for (let i = 0; i < 3; i += 1) {
    const x = VIEW.width / 2 + (i - 1) * 64;
    ctx.save();
    ctx.translate(x, cy);
    ctx.beginPath();
    for (let k = 0; k < 10; k += 1) {
      const a = -Math.PI / 2 + (k * Math.PI) / 5;
      const rad = k % 2 === 0 ? 22 : 9.5;
      const px = Math.cos(a) * rad;
      const py = Math.sin(a) * rad;
      if (k === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = i < stars ? ACCENT : '#39424f';
    ctx.fill();
    ctx.restore();
  }
}

export function levelButtonRect(i) {
  const col = i % 3;
  const row = Math.floor(i / 3);
  return { x: 290 + col * 240, y: 300 + row * 92, w: 210, h: 72 };
}

function drawOverlays(ctx, game, best) {
  const st = game.state;
  if (st.screen === SCREEN.TITLE) {
    overlayCard(ctx, 'TWIN TIDES', [
      'Two pictures. One is hiding little changes.',
      'Find every difference before time runs out!',
      `Best score: ${best}`,
    ]);
    button(ctx, OVERLAY_BUTTONS.primary, 'Start Finding', { primary: true });
    button(ctx, OVERLAY_BUTTONS.secondary, 'Level Select');
  } else if (st.screen === SCREEN.PAUSED) {
    overlayCard(ctx, 'Paused', ['The tide waits for no one… well, just this once.']);
    button(ctx, OVERLAY_BUTTONS.primary, 'Resume', { primary: true });
    button(ctx, OVERLAY_BUTTONS.secondary, 'Restart Level');
  } else if (st.screen === SCREEN.COMPLETE || st.screen === SCREEN.VICTORY) {
    const victory = st.screen === SCREEN.VICTORY;
    overlayCard(ctx, victory ? 'You Win!' : 'Level Complete!', [
      victory ? 'Every picture solved. The twins are tamed!' : `${st.level.name} solved with ${formatTime(st.timeLeft)} to spare`,
      `Level score ${st.levelScore}   ·   Total ${st.totalScore}`,
      `Mistakes ${st.mistakes}   ·   Hints used ${st.hintsUsed}`,
    ]);
    drawStars(ctx, st.stars, 408);
    button(ctx, OVERLAY_BUTTONS.primary, victory ? 'Play Endless Remix' : 'Next Level', { primary: true });
    button(ctx, OVERLAY_BUTTONS.secondary, 'Level Select');
  } else if (st.screen === SCREEN.FAILED) {
    overlayCard(ctx, 'Out of Time', [
      `You found ${game.foundCount()} of ${st.level.zones.length} differences.`,
      'The tide came in. Shake off the sand and try again!',
    ]);
    button(ctx, OVERLAY_BUTTONS.primary, 'Try Again', { primary: true });
    button(ctx, OVERLAY_BUTTONS.secondary, 'Level Select');
  } else if (st.screen === SCREEN.LEVELS) {
    ctx.fillStyle = 'rgba(10,14,22,0.78)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    text(ctx, 'Choose a Picture', VIEW.width / 2, 220, 36, INK, 'center', 800);
    LEVELS.forEach((def, i) => {
      const locked = i + 1 > st.unlocked;
      const rect = levelButtonRect(i);
      button(ctx, rect, locked ? `Locked: ${def.name}` : `${i + 1}. ${def.name}`, { disabled: locked });
      text(ctx, `${def.diffs} differences · ${def.seconds}s`, rect.x + 105, rect.y + 56, 13, MUTED, 'center', 500);
    });
    button(ctx, { x: 490, y: 520, w: 300, h: 52 }, 'Back');
  }
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  function resize() {
    // Letterbox the canvas element itself to the logical aspect ratio, centred in
    // the window, so a click's logical position is exact at any window shape.
    const scale = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height);
    const cssW = Math.floor(VIEW.width * scale);
    const cssH = Math.floor(VIEW.height * scale);
    canvas.style.width = `${cssW}px`;
    canvas.style.height = `${cssH}px`;
    canvas.style.left = `${Math.floor((window.innerWidth - cssW) / 2)}px`;
    canvas.style.top = `${Math.floor((window.innerHeight - cssH) / 2)}px`;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(VIEW.width * dpr);
    canvas.height = Math.round(VIEW.height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resize();
  window.addEventListener('resize', resize);
  return {
    draw(game, t, cursor, audio, best) {
      const g = ctx.createLinearGradient(0, 0, 0, VIEW.height);
      g.addColorStop(0, '#141b28');
      g.addColorStop(1, '#0d121c');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
      drawPanels(ctx, game, t, cursor);
      drawHud(ctx, game, audio);
      drawOverlays(ctx, game, best);
    },
  };
}
