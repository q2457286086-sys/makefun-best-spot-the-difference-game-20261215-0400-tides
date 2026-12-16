// Twin Tides — a spot-the-difference game. Shared layout and tuning constants.
// The canvas is drawn in a fixed 1280x760 logical space and scaled to fit the window,
// so every hit test below is in logical pixels no matter the display size.
export const VIEW = { width: 1280, height: 760 };
export const PANEL = { width: 560, height: 430, y: 128 };
export const PANEL_X = [30, 690]; // left ("original") and right ("twin") panel origins
export const BEST_KEY = 'twin-tides-best';
export const MISS_TIME_PENALTY = 5; // seconds docked for a wrong click
export const HINTS_PER_LEVEL = 3;
export const FIND_POINTS = 100;
export const COMBO_WINDOW = 6; // seconds between finds that keeps a combo alive
export const STEP = 1 / 60;

// Button rectangles in logical pixels; render.js paints them, main.js hit-tests them.
export const BUTTONS = {
  hint: { x: 872, y: 24, w: 118, h: 44, label: 'Hint' },
  pause: { x: 1002, y: 24, w: 118, h: 44, label: 'Pause' },
  sound: { x: 1132, y: 24, w: 118, h: 44, label: 'Sound' },
  restart: { x: 872, y: 76, w: 118, h: 36, label: 'Restart' },
  level: { x: 1002, y: 76, w: 248, h: 36, label: 'Levels' },
};
// Overlay buttons (title / pause / complete / failed screens), centred in the view.
export const OVERLAY_BUTTONS = {
  primary: { x: 490, y: 470, w: 300, h: 58 },
  secondary: { x: 490, y: 540, w: 300, h: 48 },
};

export function pointInRect(x, y, rect) {
  return x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
}

/** Which panel a logical point falls in: 0, 1, or -1. Returns panel-local coordinates too. */
export function panelAt(x, y) {
  for (let side = 0; side < 2; side += 1) {
    const px = x - PANEL_X[side];
    const py = y - PANEL.y;
    if (px >= 0 && px <= PANEL.width && py >= 0 && py <= PANEL.height) return { side, x: px, y: py };
  }
  return null;
}
