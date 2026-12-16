// Scene painting and difference generation.
// A scene is a background painter plus a list of props. Each prop is drawn by a small
// original vector routine (no image assets). The twin panel re-draws the same props with
// a handful of mutations applied; every mutation records a hit zone so a click on either
// panel can be judged. Background animation (sparkle, drifting light) is a pure function
// of time and index, identical on both panels, so it can never look like a difference.
import { PANEL } from './config.js';
import { hashNoise } from './random.js';

const W = PANEL.width;
const H = PANEL.height;

function P(kind, x, y, s, c, extra = {}) {
  return { kind, x, y, s, c, c2: extra.c2 || '#ffffff', flip: extra.flip || 1, v: extra.v || 0, r: extra.r || 26 };
}

// ---------- prop painters (drawn around origin, scaled by p.s, flipped by p.flip) ----------
function circle(ctx, x, y, r, fill) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
}
function ellipse(ctx, x, y, rx, ry, fill) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
}
function tri(ctx, x1, y1, x2, y2, x3, y3, fill) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.lineTo(x3, y3);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}
function rect(ctx, x, y, w, h, fill) {
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, w, h);
}
function line(ctx, x1, y1, x2, y2, stroke, width = 2) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.strokeStyle = stroke;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.stroke();
}

const PAINTERS = {
  sun(ctx, p) {
    ctx.strokeStyle = p.c;
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 26, Math.sin(a) * 26);
      ctx.lineTo(Math.cos(a) * 38, Math.sin(a) * 38);
      ctx.stroke();
    }
    circle(ctx, 0, 0, 22, p.c);
    circle(ctx, -7, -3, 3, '#8a5a12');
    circle(ctx, 7, -3, 3, '#8a5a12');
    ctx.beginPath();
    ctx.arc(0, 3, 9, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.strokeStyle = '#8a5a12';
    ctx.lineWidth = 3;
    ctx.stroke();
  },
  moon(ctx, p) {
    circle(ctx, 0, 0, 24, p.c);
    circle(ctx, 11, -7, 20, p.c2);
    circle(ctx, -9, 6, 4, 'rgba(0,0,0,0.12)');
    circle(ctx, -14, -8, 3, 'rgba(0,0,0,0.12)');
  },
  cloud(ctx, p) {
    ellipse(ctx, 0, 4, 34, 14, p.c);
    circle(ctx, -16, -4, 15, p.c);
    circle(ctx, 6, -10, 19, p.c);
    circle(ctx, 24, -3, 13, p.c);
    if (p.v) ellipse(ctx, 2, 10, 30, 8, 'rgba(120,140,170,0.35)');
  },
  star(ctx, p) {
    ctx.beginPath();
    for (let i = 0; i < 10; i += 1) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const rad = i % 2 === 0 ? 14 : 6;
      const x = Math.cos(a) * rad;
      const y = Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fillStyle = p.c;
    ctx.fill();
  },
  gull(ctx, p) {
    ctx.beginPath();
    ctx.arc(-13, 0, 13, Math.PI * 1.08, Math.PI * 1.92);
    ctx.arc(13, 0, 13, Math.PI * 1.08, Math.PI * 1.92);
    ctx.strokeStyle = p.c;
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.stroke();
    if (p.v) circle(ctx, 0, -3, 3.5, p.c);
  },
  boat(ctx, p) {
    line(ctx, 0, -34, 0, 8, '#6b4a2b', 4);
    tri(ctx, 3, -32, 3, 2, 30, 2, p.c);
    tri(ctx, -3, -26, -3, 2, -24, 2, p.c2);
    if (p.v) circle(ctx, 12, -12, 5, '#e5534b');
    tri(ctx, 0, -34, 16, -29, 0, -24, '#e5534b');
    ctx.beginPath();
    ctx.moveTo(-34, 8);
    ctx.lineTo(34, 8);
    ctx.lineTo(24, 24);
    ctx.lineTo(-24, 24);
    ctx.closePath();
    ctx.fillStyle = '#8a5a33';
    ctx.fill();
    rect(ctx, -34, 8, 68, 5, '#6b4a2b');
    circle(ctx, -12, 16, 3.5, '#f2e3c6');
    circle(ctx, 2, 16, 3.5, '#f2e3c6');
    circle(ctx, 16, 16, 3.5, '#f2e3c6');
  },
  lighthouse(ctx, p) {
    ctx.beginPath();
    ctx.moveTo(-13, 44);
    ctx.lineTo(-9, -22);
    ctx.lineTo(9, -22);
    ctx.lineTo(13, 44);
    ctx.closePath();
    ctx.fillStyle = '#f4f1e8';
    ctx.fill();
    ctx.save();
    ctx.clip();
    rect(ctx, -14, -12, 28, 11, p.c);
    rect(ctx, -14, 8, 28, 11, p.c);
    rect(ctx, -14, 28, 28, 11, p.c);
    ctx.restore();
    rect(ctx, -11, -32, 22, 11, '#33404f');
    circle(ctx, 0, -26, 5, p.v ? '#ffd94d' : '#9fb4c4');
    tri(ctx, -14, -32, 14, -32, 0, -44, '#33404f');
    rect(ctx, -4, 30, 8, 14, '#33404f');
  },
  house(ctx, p) {
    rect(ctx, -26, -6, 52, 40, p.c);
    tri(ctx, -32, -6, 32, -6, 0, -30, p.c2);
    rect(ctx, 12, -26, 8, 14, '#8a5a33');
    rect(ctx, -6, 12, 12, 22, '#6b4a2b');
    circle(ctx, 3, 23, 2, '#ffd94d');
    rect(ctx, -21, 4, 11, 11, p.v ? '#ffd94d' : '#bfe3f2');
    rect(ctx, 10, 4, 11, 11, p.v ? '#bfe3f2' : '#ffd94d');
    line(ctx, -15, 4, -15, 15, '#6b4a2b', 2);
    line(ctx, 15, 4, 15, 15, '#6b4a2b', 2);
  },
  buoy(ctx, p) {
    tri(ctx, -12, 14, 12, 14, 6, -12, p.c);
    rect(ctx, -9, -2, 18, 6, '#f4f1e8');
    circle(ctx, 0, -16, 5, p.v ? '#ffd94d' : '#e5534b');
    ellipse(ctx, 0, 17, 18, 4, 'rgba(255,255,255,0.5)');
  },
  crate(ctx, p) {
    rect(ctx, -18, -14, 36, 30, p.c);
    line(ctx, -18, -14, 18, 16, '#6b4a2b', 3);
    line(ctx, 18, -14, -18, 16, '#6b4a2b', 3);
    rect(ctx, -18, -14, 36, 4, '#8a5a33');
    if (p.v) circle(ctx, 0, 1, 6, '#e5534b');
  },
  lantern(ctx, p) {
    const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 30);
    glow.addColorStop(0, 'rgba(255,217,77,0.55)');
    glow.addColorStop(1, 'rgba(255,217,77,0)');
    circle(ctx, 0, 0, 30, glow);
    ellipse(ctx, 0, 0, 13, 16, p.c);
    rect(ctx, -7, -19, 14, 4, '#33404f');
    rect(ctx, -7, 15, 14, 4, '#33404f');
    line(ctx, -6, -14, -6, 14, 'rgba(0,0,0,0.25)', 2);
    line(ctx, 6, -14, 6, 14, 'rgba(0,0,0,0.25)', 2);
    if (p.v) circle(ctx, 0, 0, 4, '#fff3b0');
  },
  shell(ctx, p) {
    ctx.beginPath();
    ctx.arc(0, 4, 14, Math.PI, 0);
    ctx.closePath();
    ctx.fillStyle = p.c;
    ctx.fill();
    for (let i = -2; i <= 2; i += 1) line(ctx, 0, 5, i * 6, -8 + Math.abs(i) * 2, 'rgba(0,0,0,0.2)', 2);
    rect(ctx, -14, 4, 28, 4, p.c2);
  },
  fish(ctx, p) {
    ellipse(ctx, 0, 0, 20, 10, p.c);
    tri(ctx, 16, 0, 30, -10, 30, 10, p.c2);
    circle(ctx, -11, -2, 3, '#16303f');
    if (p.v) {
      line(ctx, -2, -8, -2, 8, 'rgba(255,255,255,0.7)', 3);
      line(ctx, 5, -7, 5, 7, 'rgba(255,255,255,0.7)', 3);
    }
  },
  tree(ctx, p) {
    rect(ctx, -5, 8, 10, 30, '#7a4a26');
    circle(ctx, 0, -16, 24, p.c);
    circle(ctx, -18, -4, 16, p.c);
    circle(ctx, 18, -4, 16, p.c);
    circle(ctx, 0, -30, 15, p.c);
    if (p.v) {
      circle(ctx, -10, -14, 4, '#e5534b');
      circle(ctx, 9, -22, 4, '#e5534b');
      circle(ctx, 14, -6, 4, '#e5534b');
      circle(ctx, -16, -2, 4, '#e5534b');
    }
  },
  flower(ctx, p) {
    line(ctx, 0, 0, 0, 20, '#3f7d3a', 3);
    ellipse(ctx, -6, 12, 7, 3.5, '#4c9950');
    const petals = p.v ? 6 : 5;
    for (let i = 0; i < petals; i += 1) {
      const a = (i / petals) * Math.PI * 2;
      circle(ctx, Math.cos(a) * 8, -6 + Math.sin(a) * 8, 6, p.c);
    }
    circle(ctx, 0, -6, 5, '#ffd94d');
  },
  butterfly(ctx, p) {
    ellipse(ctx, -11, -6, 11, 7, p.c);
    ellipse(ctx, 11, -6, 11, 7, p.c);
    ellipse(ctx, -9, 5, 9, 6, p.c2);
    ellipse(ctx, 9, 5, 9, 6, p.c2);
    ellipse(ctx, 0, 0, 3.5, 11, '#33404f');
    line(ctx, 0, -9, -7, -16, '#33404f', 2);
    line(ctx, 0, -9, 7, -16, '#33404f', 2);
    if (p.v) {
      circle(ctx, -11, -6, 3, '#ffffff');
      circle(ctx, 11, -6, 3, '#ffffff');
    }
  },
  balloon(ctx, p) {
    ellipse(ctx, 0, -12, 15, 19, p.c);
    tri(ctx, -4, 6, 4, 6, 0, 12, p.c2);
    ctx.beginPath();
    ctx.moveTo(0, 12);
    ctx.quadraticCurveTo(6, 20, 0, 30);
    ctx.strokeStyle = '#5a6b7a';
    ctx.lineWidth = 2;
    ctx.stroke();
    ellipse(ctx, -5, -20, 4, 7, 'rgba(255,255,255,0.55)');
    if (p.v) rect(ctx, -15, -14, 30, 5, p.c2);
  },
  teapot(ctx, p) {
    ellipse(ctx, 0, 2, 20, 14, p.c);
    tri(ctx, -18, -2, -30, -10, -16, 6, p.c);
    ctx.beginPath();
    ctx.arc(22, 0, 8, -1.2, 1.2);
    ctx.strokeStyle = p.c;
    ctx.lineWidth = 5;
    ctx.stroke();
    rect(ctx, -7, -15, 14, 5, p.c2);
    circle(ctx, 0, -17, 4, p.c2);
    if (p.v) circle(ctx, -6, 2, 3.5, '#ffffff');
  },
  cup(ctx, p) {
    rect(ctx, -11, -8, 22, 16, p.c);
    ctx.beginPath();
    ctx.arc(14, 0, 6, -1.2, 1.2);
    ctx.strokeStyle = p.c;
    ctx.lineWidth = 4;
    ctx.stroke();
    rect(ctx, -14, 9, 28, 3, p.c2);
    if (p.v) circle(ctx, 0, 0, 3.5, '#ffffff');
  },
  fence(ctx, p) {
    for (let i = -2; i <= 2; i += 1) {
      rect(ctx, i * 14 - 4, -14, 8, 30, p.c);
      tri(ctx, i * 14 - 4, -14, i * 14 + 4, -14, i * 14, -21, p.c);
    }
    rect(ctx, -34, -6, 68, 5, p.c2);
    rect(ctx, -34, 6, 68, 5, p.c2);
  },
  mushroom(ctx, p) {
    rect(ctx, -5, 0, 10, 16, '#f4ead2');
    ctx.beginPath();
    ctx.arc(0, 2, 18, Math.PI, 0);
    ctx.closePath();
    ctx.fillStyle = p.c;
    ctx.fill();
    circle(ctx, -8, -7, 3.5, '#ffffff');
    circle(ctx, 5, -11, 3, '#ffffff');
    if (p.v) circle(ctx, 11, -4, 2.5, '#ffffff');
  },
  kite(ctx, p) {
    tri(ctx, 0, -22, 14, 0, 0, 0, p.c);
    tri(ctx, 0, -22, -14, 0, 0, 0, p.c2);
    tri(ctx, 0, 22, 14, 0, 0, 0, p.c2);
    tri(ctx, 0, 22, -14, 0, 0, 0, p.c);
    ctx.beginPath();
    ctx.moveTo(0, 22);
    ctx.quadraticCurveTo(8, 32, 2, 42);
    ctx.strokeStyle = '#5a6b7a';
    ctx.lineWidth = 2;
    ctx.stroke();
    if (p.v) circle(ctx, 0, 0, 4, '#ffd94d');
  },
  stall(ctx, p) {
    rect(ctx, -30, -2, 60, 34, '#8a5a33');
    rect(ctx, -26, 6, 52, 8, p.c2);
    circle(ctx, -16, 10, 4, '#e5534b');
    circle(ctx, -4, 10, 4, '#f2a03d');
    circle(ctx, 8, 10, 4, '#7fc24c');
    circle(ctx, 19, 10, 4, '#e5534b');
    for (let i = 0; i < 5; i += 1) rect(ctx, -32 + i * 13, -24, 13, 12, i % 2 === 0 ? p.c : '#f4f1e8');
    tri(ctx, -32, -12, 32, -12, 24, -24, 'rgba(0,0,0,0)');
    if (p.v) rect(ctx, -8, -34, 16, 9, '#ffd94d');
  },
  banner(ctx, p) {
    ctx.beginPath();
    ctx.moveTo(-36, -12);
    ctx.quadraticCurveTo(0, 4, 36, -12);
    ctx.strokeStyle = '#5a6b7a';
    ctx.lineWidth = 2;
    ctx.stroke();
    const cols = [p.c, '#f2a03d', '#7fc24c', '#4fc3f7', '#e5534b'];
    for (let i = 0; i < 5; i += 1) {
      const x = -28 + i * 14;
      const y = -8 + Math.sin((i / 4) * Math.PI) * 5;
      tri(ctx, x, y, x + 11, y, x + 5.5, y + 13, cols[(i + p.v) % cols.length]);
    }
  },
  pine(ctx, p) {
    rect(ctx, -4, 22, 8, 14, '#6b4a2b');
    tri(ctx, -22, 24, 22, 24, 0, -4, p.c);
    tri(ctx, -17, 6, 17, 6, 0, -20, p.c);
    tri(ctx, -12, -10, 12, -10, 0, -32, p.c);
    ellipse(ctx, 0, -28, 8, 4, '#ffffff');
    if (p.v) {
      circle(ctx, -7, 8, 3, '#e5534b');
      circle(ctx, 6, -2, 3, '#ffd94d');
      circle(ctx, 2, 16, 3, '#4fc3f7');
    }
  },
  snowman(ctx, p) {
    circle(ctx, 0, 16, 16, '#ffffff');
    circle(ctx, 0, -8, 11, '#ffffff');
    rect(ctx, -9, -22, 18, 4, '#33404f');
    rect(ctx, -6, -32, 12, 11, '#33404f');
    circle(ctx, -4, -10, 1.8, '#33404f');
    circle(ctx, 4, -10, 1.8, '#33404f');
    tri(ctx, 0, -7, 9, -5, 0, -3, '#f2a03d');
    rect(ctx, -10, 0, 20, 5, p.c);
    if (p.v) rect(ctx, 6, 4, 5, 12, p.c);
    circle(ctx, 0, 12, 2, '#33404f');
    circle(ctx, 0, 19, 2, '#33404f');
  },
  sled(ctx, p) {
    line(ctx, -26, 14, 26, 14, '#8a5a33', 4);
    ctx.beginPath();
    ctx.arc(28, 8, 7, Math.PI * 0.5, Math.PI * 1.4);
    ctx.strokeStyle = '#8a5a33';
    ctx.lineWidth = 4;
    ctx.stroke();
    rect(ctx, -24, 4, 44, 6, p.c);
    line(ctx, -16, 4, -16, 14, '#6b4a2b', 3);
    line(ctx, 12, 4, 12, 14, '#6b4a2b', 3);
    if (p.v) rect(ctx, -24, -3, 20, 7, p.c2);
  },
  cabin(ctx, p) {
    rect(ctx, -28, -4, 56, 38, p.c);
    tri(ctx, -34, -4, 34, -4, 0, -28, '#5a3d22');
    ellipse(ctx, 0, -26, 20, 6, '#ffffff');
    rect(ctx, 14, -24, 8, 16, '#8a5a33');
    rect(ctx, -6, 10, 12, 24, '#4a3220');
    rect(ctx, -22, 4, 11, 11, p.v ? '#ffd94d' : '#bfe3f2');
    rect(ctx, 11, 4, 11, 11, p.v ? '#bfe3f2' : '#ffd94d');
    rect(ctx, -28, 32, 56, 4, '#ffffff');
  },
  smoke(ctx, p) {
    circle(ctx, 0, 10, 8, p.c);
    circle(ctx, 4, -2, 10, p.c);
    circle(ctx, 10, -14, 12, p.c);
    if (p.v) circle(ctx, 18, -24, 9, p.c);
  },
  cactus(ctx, p) {
    rect(ctx, -7, -26, 14, 52, p.c);
    circle(ctx, 0, -26, 7, p.c);
    rect(ctx, -20, -12, 8, 20, p.c);
    rect(ctx, -20, -12, 14, 7, p.c);
    rect(ctx, 12, -18, 8, 22, p.c);
    rect(ctx, 6, -18, 14, 7, p.c);
    if (p.v) circle(ctx, 0, -34, 5, '#e5534b');
  },
  palm(ctx, p) {
    ctx.beginPath();
    ctx.moveTo(0, 30);
    ctx.quadraticCurveTo(6, 0, 14, -24);
    ctx.strokeStyle = '#8a5a33';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.stroke();
    ctx.strokeStyle = p.c;
    ctx.lineWidth = 5;
    const fronds = [[-26, -34], [-8, -42], [14, -42], [32, -34], [26, -22]];
    for (const [fx, fy] of fronds) {
      ctx.beginPath();
      ctx.moveTo(14, -24);
      ctx.quadraticCurveTo(14 + fx / 2, -24 + fy / 2 - 6, 14 + fx, -24 + fy / 2 + 8);
      ctx.stroke();
    }
    circle(ctx, 10, -20, 5, '#6b4a2b');
    circle(ctx, 18, -19, 5, '#6b4a2b');
    if (p.v) circle(ctx, 14, -14, 4, '#6b4a2b');
  },
  tent(ctx, p) {
    tri(ctx, -30, 18, 30, 18, 0, -20, p.c);
    tri(ctx, -11, 18, 11, 18, 0, -6, '#4a3220');
    line(ctx, 0, -20, 0, -30, '#5a6b7a', 2);
    tri(ctx, 0, -30, 12, -26, 0, -22, p.v ? '#4fc3f7' : '#e5534b');
  },
  lamp(ctx, p) {
    line(ctx, 0, 30, 0, -18, '#33404f', 5);
    rect(ctx, -8, 28, 16, 5, '#33404f');
    const glow = ctx.createRadialGradient(0, -24, 2, 0, -24, 26);
    glow.addColorStop(0, 'rgba(255,217,77,0.5)');
    glow.addColorStop(1, 'rgba(255,217,77,0)');
    circle(ctx, 0, -24, 26, glow);
    circle(ctx, 0, -24, 8, p.v ? p.c : '#cfd8e0');
    tri(ctx, -10, -30, 10, -30, 0, -38, '#33404f');
  },
  cat(ctx, p) {
    ellipse(ctx, 0, 10, 16, 11, p.c);
    circle(ctx, -12, -4, 10, p.c);
    tri(ctx, -20, -10, -17, -19, -12, -12, p.c);
    tri(ctx, -11, -12, -6, -19, -4, -10, p.c);
    ctx.beginPath();
    ctx.moveTo(14, 12);
    ctx.quadraticCurveTo(26, 6, 22, -8);
    ctx.strokeStyle = p.c;
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.stroke();
    if (p.v) {
      line(ctx, -16, -4, -13, -4, '#33404f', 2);
      line(ctx, -9, -4, -6, -4, '#33404f', 2);
    } else {
      circle(ctx, -15, -4, 1.8, '#33404f');
      circle(ctx, -8, -4, 1.8, '#33404f');
    }
    circle(ctx, -11, 0, 1.6, '#e58aa5');
  },
  bench(ctx, p) {
    rect(ctx, -26, -12, 52, 6, p.c);
    rect(ctx, -26, -2, 52, 6, p.c);
    rect(ctx, -26, 10, 52, 6, p.c2);
    line(ctx, -20, 16, -20, 26, '#33404f', 4);
    line(ctx, 20, 16, 20, 26, '#33404f', 4);
    if (p.v) rect(ctx, -6, 2, 12, 8, '#e5534b');
  },
  clocktower(ctx, p) {
    rect(ctx, -15, -30, 30, 74, p.c);
    tri(ctx, -20, -30, 20, -30, 0, -48, p.c2);
    circle(ctx, 0, -14, 11, '#f4f1e8');
    line(ctx, 0, -14, 0, -21, '#33404f', 3);
    line(ctx, 0, -14, p.v ? -6 : 6, -10, '#33404f', 3);
    rect(ctx, -6, 22, 12, 22, '#4a3220');
    rect(ctx, -8, 2, 16, 10, '#bfe3f2');
  },
};

export function drawProp(ctx, p) {
  const painter = PAINTERS[p.kind];
  if (!painter) return;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.scale(p.flip * p.s, p.s);
  painter(ctx, p);
  ctx.restore();
}

// ---------- backgrounds (identical on both panels) ----------
function skyGradient(ctx, top, bottom, horizon = H) {
  const g = ctx.createLinearGradient(0, 0, 0, horizon);
  g.addColorStop(0, top);
  g.addColorStop(1, bottom);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, horizon);
}
function sparkles(ctx, t, count, yMax, color) {
  for (let i = 0; i < count; i += 1) {
    const x = hashNoise(i * 7 + 1) * W;
    const y = hashNoise(i * 13 + 5) * yMax;
    const tw = 0.35 + 0.65 * Math.abs(Math.sin(t * 1.7 + i * 1.31));
    ctx.globalAlpha = tw * 0.8;
    circle(ctx, x, y, 1.8, color);
  }
  ctx.globalAlpha = 1;
}
function waveLines(ctx, t, y0, rows, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.5;
  ctx.lineCap = 'round';
  for (let r = 0; r < rows; r += 1) {
    const y = y0 + r * 22;
    for (let i = 0; i < 9; i += 1) {
      const x = ((i * 67 + r * 31 + Math.sin(t * 0.9 + r + i) * 5) % (W + 40)) - 20;
      ctx.beginPath();
      ctx.arc(x, y, 11, Math.PI * 1.12, Math.PI * 1.88);
      ctx.stroke();
    }
  }
}

const BACKGROUNDS = {
  harbor(ctx, t) {
    skyGradient(ctx, '#7ec8e8', '#dff3fb', 300);
    ellipse(ctx, 90, 300, 190, 46, '#9fd3a8');
    ellipse(ctx, 480, 302, 170, 42, '#8fc79b');
    const sea = ctx.createLinearGradient(0, 292, 0, H);
    sea.addColorStop(0, '#3d9bc4');
    sea.addColorStop(1, '#1f6f9e');
    ctx.fillStyle = sea;
    ctx.fillRect(0, 292, W, H - 292);
    waveLines(ctx, t, 312, 5, 'rgba(255,255,255,0.55)');
    ctx.fillStyle = '#f2d492';
    ctx.fillRect(0, 392, W, H - 392);
    sparkles(ctx, t, 14, 120, '#ffffff');
  },
  garden(ctx, t) {
    skyGradient(ctx, '#8fd0f0', '#eafaf0', 260);
    ellipse(ctx, 120, 262, 220, 40, '#7fc24c');
    ellipse(ctx, 460, 266, 210, 44, '#74b846');
    const lawn = ctx.createLinearGradient(0, 250, 0, H);
    lawn.addColorStop(0, '#8fd35f');
    lawn.addColorStop(1, '#5da83e');
    ctx.fillStyle = lawn;
    ctx.fillRect(0, 250, W, H - 250);
    ctx.beginPath();
    ctx.moveTo(235, H);
    ctx.quadraticCurveTo(280, 330, 268, 252);
    ctx.lineTo(316, 252);
    ctx.quadraticCurveTo(322, 340, 365, H);
    ctx.closePath();
    ctx.fillStyle = '#e8d9ae';
    ctx.fill();
    for (let i = 0; i < 26; i += 1) {
      const x = hashNoise(i * 3 + 2) * W;
      const y = 262 + hashNoise(i * 11 + 4) * 150;
      circle(ctx, x, y, 2.4, i % 3 === 0 ? '#ffffff' : '#ffe98a');
    }
  },
  market(ctx, t) {
    skyGradient(ctx, '#2c3560', '#7a5a8c', 300);
    sparkles(ctx, t, 42, 190, '#ffeeb0');
    ctx.fillStyle = '#4a3a5e';
    ctx.fillRect(0, 252, W, 60);
    ellipse(ctx, 70, 258, 120, 26, '#3a2d4d');
    ellipse(ctx, 500, 260, 130, 24, '#3a2d4d');
    const plaza = ctx.createLinearGradient(0, 306, 0, H);
    plaza.addColorStop(0, '#8a6a72');
    plaza.addColorStop(1, '#6b4f5e');
    ctx.fillStyle = plaza;
    ctx.fillRect(0, 306, W, H - 306);
    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 5; i += 1) line(ctx, 0, 330 + i * 24, W, 330 + i * 24, 'rgba(255,255,255,0.14)', 2);
  },
  snow(ctx, t) {
    skyGradient(ctx, '#a8c8e8', '#eaf4fc', 280);
    ellipse(ctx, 110, 284, 210, 44, '#ffffff');
    ellipse(ctx, 470, 288, 200, 48, '#f4f9ff');
    ctx.fillStyle = '#fbfdff';
    ctx.fillRect(0, 292, W, H - 292);
    ellipse(ctx, 280, 360, 240, 30, '#eef6fd');
    for (let i = 0; i < 30; i += 1) {
      const x = (hashNoise(i * 5 + 3) * W + Math.sin(t * 0.7 + i) * 8 + W) % W;
      const y = (hashNoise(i * 17 + 9) * H + t * (10 + (i % 5) * 4)) % H;
      circle(ctx, x, y, 2.2, 'rgba(255,255,255,0.9)');
    }
  },
  oasis(ctx, t) {
    skyGradient(ctx, '#7ec8e8', '#fdeec9', 280);
    ellipse(ctx, 100, 286, 220, 40, '#f2d492');
    ellipse(ctx, 480, 290, 210, 44, '#ecc987');
    const sand = ctx.createLinearGradient(0, 272, 0, H);
    sand.addColorStop(0, '#f6dd9e');
    sand.addColorStop(1, '#e9c46f');
    ctx.fillStyle = sand;
    ctx.fillRect(0, 272, W, H - 272);
    ellipse(ctx, 280, 356, 150, 42, '#3d9bc4');
    ellipse(ctx, 280, 350, 132, 34, '#57b6d9');
    waveLines(ctx, t, 338, 2, 'rgba(255,255,255,0.6)');
    sparkles(ctx, t, 10, 100, '#ffffff');
  },
};

// ---------- scene definitions ----------
function harborProps() {
  return [
    P('sun', 486, 62, 1, '#ffd94d', { r: 40 }),
    P('cloud', 110, 56, 1, '#ffffff', { r: 34 }),
    P('cloud', 300, 38, 0.8, '#ffffff', { v: 1, r: 28 }),
    P('gull', 196, 96, 1, '#ffffff', { r: 24 }),
    P('gull', 392, 122, 0.8, '#eef6fb', { v: 1, r: 20 }),
    P('gull', 70, 138, 0.7, '#ffffff', { r: 18 }),
    P('lighthouse', 502, 232, 1.15, '#e5534b', { v: 1, r: 48 }),
    P('house', 66, 252, 1, '#f2a03d', { c2: '#b5502f', r: 34 }),
    P('house', 142, 262, 0.85, '#7fc24c', { c2: '#4c7a3a', v: 1, r: 30 }),
    P('tree', 222, 252, 1, '#4c9950', { v: 1, r: 32 }),
    P('boat', 120, 330, 1.1, '#f4f1e8', { c2: '#bfe3f2', v: 1, r: 38 }),
    P('boat', 330, 318, 0.9, '#ffd94d', { c2: '#f4f1e8', flip: -1, r: 32 }),
    P('boat', 452, 352, 0.75, '#f4f1e8', { c2: '#ffd9d9', r: 28 }),
    P('buoy', 238, 356, 1, '#e5534b', { r: 22 }),
    P('buoy', 400, 392, 0.85, '#f2a03d', { v: 1, r: 20 }),
    P('fish', 180, 382, 1, '#f2a03d', { c2: '#e5534b', v: 1, r: 24 }),
    P('fish', 300, 404, 0.8, '#4fc3f7', { c2: '#2b7fb8', flip: -1, r: 20 }),
    P('crate', 60, 404, 1, '#c98d4b', { v: 1, r: 24 }),
    P('crate', 104, 410, 0.8, '#b57e3e', { r: 20 }),
    P('lantern', 168, 402, 0.9, '#e5534b', { r: 22 }),
    P('shell', 262, 414, 1, '#f2a7c3', { c2: '#e5534b', r: 18 }),
    P('shell', 486, 412, 0.85, '#bfe3f2', { c2: '#4fc3f7', r: 16 }),
    P('cat', 420, 404, 1, '#5a6b7a', { r: 24 }),
    P('kite', 262, 108, 1, '#e5534b', { c2: '#ffd94d', v: 1, r: 26 }),
  ];
}
function gardenProps() {
  return [
    P('sun', 66, 58, 0.95, '#ffd94d', { r: 38 }),
    P('cloud', 250, 48, 0.9, '#ffffff', { r: 30 }),
    P('cloud', 460, 66, 0.75, '#ffffff', { v: 1, r: 26 }),
    P('tree', 84, 190, 1.25, '#4c9950', { v: 1, r: 40 }),
    P('tree', 486, 196, 1.1, '#5da83e', { r: 36 }),
    P('tree', 330, 168, 0.8, '#74b846', { v: 1, r: 28 }),
    P('fence', 180, 252, 1, '#c98d4b', { c2: '#a8743a', r: 34 }),
    P('fence', 430, 258, 0.9, '#c98d4b', { c2: '#a8743a', r: 30 }),
    P('balloon', 168, 96, 1, '#e5534b', { c2: '#b53a34', v: 1, r: 26 }),
    P('balloon', 398, 84, 0.85, '#4fc3f7', { c2: '#2b7fb8', r: 22 }),
    P('butterfly', 240, 150, 1, '#b07fe8', { c2: '#e5a7f2', v: 1, r: 20 }),
    P('butterfly', 120, 286, 0.85, '#f2a03d', { c2: '#ffd94d', flip: -1, r: 18 }),
    P('butterfly', 452, 300, 0.9, '#4fc3f7', { c2: '#bfe3f2', r: 18 }),
    P('teapot', 268, 338, 1.1, '#e5534b', { c2: '#ffd94d', v: 1, r: 26 }),
    P('cup', 322, 344, 1, '#4fc3f7', { c2: '#f4f1e8', r: 18 }),
    P('cup', 216, 348, 0.9, '#7fc24c', { c2: '#f4f1e8', v: 1, r: 16 }),
    P('mushroom', 66, 340, 1, '#e5534b', { v: 1, r: 20 }),
    P('mushroom', 500, 356, 0.85, '#f2a03d', { r: 18 }),
    P('flower', 140, 368, 1, '#e58aa5', { r: 16 }),
    P('flower', 186, 392, 0.9, '#b07fe8', { v: 1, r: 15 }),
    P('flower', 380, 380, 1, '#ffd94d', { r: 16 }),
    P('flower', 424, 404, 0.85, '#e5534b', { v: 1, r: 14 }),
    P('flower', 96, 404, 0.8, '#4fc3f7', { r: 14 }),
    P('cat', 330, 398, 1, '#e8a04c', { v: 1, r: 24 }),
    P('bench', 452, 332, 0.95, '#8a5a33', { c2: '#6b4a2b', v: 1, r: 28 }),
    P('kite', 320, 66, 0.85, '#7fc24c', { c2: '#f4f1e8', r: 22 }),
  ];
}
function marketProps() {
  return [
    P('moon', 492, 56, 1, '#ffeeb0', { c2: '#2c3560', r: 30 }),
    P('star', 90, 52, 1, '#ffeeb0', { r: 16 }),
    P('star', 210, 84, 0.8, '#ffffff', { r: 13 }),
    P('star', 350, 44, 0.9, '#ffeeb0', { r: 15 }),
    P('star', 440, 110, 0.7, '#ffffff', { r: 12 }),
    P('banner', 140, 118, 1, '#e5534b', { r: 30 }),
    P('banner', 380, 128, 1, '#4fc3f7', { v: 2, r: 30 }),
    P('lantern', 70, 168, 1, '#f2a03d', { v: 1, r: 24 }),
    P('lantern', 262, 158, 0.9, '#e5534b', { r: 22 }),
    P('lantern', 486, 176, 1.05, '#ffd94d', { v: 1, r: 25 }),
    P('stall', 96, 262, 1.15, '#e5534b', { c2: '#f2d492', v: 1, r: 40 }),
    P('stall', 272, 252, 1.05, '#4fc3f7', { c2: '#bfe3f2', r: 38 }),
    P('stall', 448, 264, 1.15, '#7fc24c', { c2: '#eaf5d2', v: 1, r: 40 }),
    P('clocktower', 272, 176, 0.9, '#8a6a9e', { c2: '#5e4a72', r: 34 }),
    P('lamp', 178, 300, 1, '#ffd94d', { v: 1, r: 26 }),
    P('lamp', 376, 304, 0.9, '#ffd94d', { r: 24 }),
    P('crate', 60, 352, 1, '#c98d4b', { v: 1, r: 24 }),
    P('crate', 500, 358, 0.9, '#b57e3e', { r: 22 }),
    P('teapot', 170, 362, 0.95, '#4fc3f7', { c2: '#ffd94d', r: 22 }),
    P('cup', 220, 368, 0.9, '#e5534b', { c2: '#f4f1e8', v: 1, r: 16 }),
    P('cat', 322, 366, 1, '#3a3f4a', { r: 24 }),
    P('balloon', 416, 368, 0.85, '#b07fe8', { c2: '#8a5ac2', v: 1, r: 22 }),
    P('mushroom', 120, 398, 0.85, '#b07fe8', { v: 1, r: 18 }),
    P('flower', 262, 404, 0.9, '#e58aa5', { r: 15 }),
    P('shell', 452, 404, 0.9, '#f2a7c3', { c2: '#e5534b', r: 16 }),
  ];
}
function snowProps() {
  return [
    P('moon', 72, 56, 0.95, '#f4f9ff', { c2: '#a8c8e8', r: 28 }),
    P('star', 200, 48, 0.85, '#ffffff', { r: 14 }),
    P('star', 330, 76, 0.75, '#ffeeb0', { r: 12 }),
    P('star', 470, 44, 0.9, '#ffffff', { r: 15 }),
    P('cloud', 270, 52, 0.85, '#ffffff', { r: 28 }),
    P('cabin', 140, 252, 1.2, '#a8743a', { v: 1, r: 42 }),
    P('smoke', 176, 196, 1, 'rgba(255,255,255,0.85)', { v: 1, r: 24 }),
    P('pine', 292, 228, 1.15, '#3f7d4e', { v: 1, r: 34 }),
    P('pine', 360, 246, 0.95, '#4c9950', { r: 30 }),
    P('pine', 496, 222, 1.25, '#3f7d4e', { v: 1, r: 36 }),
    P('pine', 56, 330, 0.9, '#4c9950', { r: 28 }),
    P('snowman', 432, 322, 1.15, '#e5534b', { v: 1, r: 30 }),
    P('snowman', 240, 356, 0.85, '#4fc3f7', { r: 24 }),
    P('sled', 330, 386, 1.05, '#e5534b', { c2: '#ffd94d', v: 1, r: 28 }),
    P('lamp', 96, 356, 0.95, '#ffd94d', { v: 1, r: 24 }),
    P('lantern', 500, 372, 0.9, '#f2a03d', { r: 22 }),
    P('cat', 168, 392, 0.95, '#e8a04c', { r: 22 }),
    P('crate', 60, 404, 0.85, '#c98d4b', { r: 20 }),
    P('mushroom', 420, 404, 0.8, '#e5534b', { v: 1, r: 16 }),
    P('gull', 400, 120, 0.8, '#ffffff', { v: 1, r: 18 }),
    P('kite', 150, 116, 0.85, '#4fc3f7', { c2: '#ffffff', r: 22 }),
    P('balloon', 470, 150, 0.8, '#e5534b', { c2: '#b53a34', r: 20 }),
  ];
}
function oasisProps() {
  return [
    P('sun', 80, 60, 1, '#ffd94d', { r: 40 }),
    P('cloud', 280, 46, 0.85, '#ffffff', { r: 28 }),
    P('cloud', 470, 74, 0.7, '#ffffff', { v: 1, r: 24 }),
    P('gull', 190, 100, 0.9, '#ffffff', { r: 20 }),
    P('gull', 380, 128, 0.75, '#eef6fb', { v: 1, r: 17 }),
    P('palm', 96, 252, 1.15, '#4c9950', { v: 1, r: 36 }),
    P('palm', 478, 246, 1.05, '#5da83e', { r: 34 }),
    P('palm', 330, 210, 0.8, '#74b846', { flip: -1, r: 28 }),
    P('cactus', 196, 286, 1, '#4c9950', { v: 1, r: 26 }),
    P('cactus', 520, 330, 0.85, '#5da83e', { r: 22 }),
    P('tent', 420, 300, 1.05, '#e58aa5', { v: 1, r: 32 }),
    P('tent', 120, 348, 0.9, '#4fc3f7', { r: 28 }),
    P('fish', 230, 356, 1, '#f2a03d', { c2: '#e5534b', v: 1, r: 22 }),
    P('fish', 330, 368, 0.85, '#f2a7c3', { c2: '#e5534b', flip: -1, r: 19 }),
    P('buoy', 282, 330, 0.9, '#e5534b', { v: 1, r: 20 }),
    P('shell', 180, 404, 1, '#f2a7c3', { c2: '#e5534b', r: 17 }),
    P('shell', 392, 410, 0.85, '#bfe3f2', { c2: '#4fc3f7', r: 15 }),
    P('crate', 60, 404, 0.95, '#c98d4b', { v: 1, r: 22 }),
    P('lantern', 492, 398, 0.9, '#f2a03d', { r: 21 }),
    P('cat', 262, 402, 0.95, '#5a6b7a', { v: 1, r: 22 }),
    P('kite', 330, 84, 0.9, '#e5534b', { c2: '#ffd94d', r: 23 }),
    P('balloon', 440, 150, 0.8, '#7fc24c', { c2: '#4c7a3a', v: 1, r: 20 }),
    P('flower', 150, 300, 0.9, '#e5534b', { v: 1, r: 15 }),
    P('mushroom', 530, 392, 0.75, '#f2a03d', { r: 15 }),
  ];
}

export const LEVELS = [
  { name: 'Harbor Morning', bg: 'harbor', props: harborProps, diffs: 5, seconds: 150 },
  { name: 'Garden Party', bg: 'garden', props: gardenProps, diffs: 6, seconds: 150 },
  { name: 'Night Market', bg: 'market', props: marketProps, diffs: 7, seconds: 140 },
  { name: 'Snowy Cabin', bg: 'snow', props: snowProps, diffs: 8, seconds: 140 },
  { name: 'Desert Oasis', bg: 'oasis', props: oasisProps, diffs: 9, seconds: 130 },
];

const RECOLORS = {
  '#ffd94d': '#f2a03d', '#f2a03d': '#e5534b', '#e5534b': '#b07fe8', '#b07fe8': '#4fc3f7',
  '#4fc3f7': '#7fc24c', '#7fc24c': '#ffd94d', '#ffffff': '#ffd9d9', '#f4f1e8': '#ffd94d',
  '#4c9950': '#e5534b', '#5da83e': '#f2a03d', '#74b846': '#e58aa5', '#3f7d4e': '#b07fe8',
  '#e58aa5': '#4fc3f7', '#c98d4b': '#7fc24c', '#b57e3e': '#4fc3f7', '#a8743a': '#5da83e',
  '#5a6b7a': '#e8a04c', '#e8a04c': '#5a6b7a', '#3a3f4a': '#e8a04c', '#ffeeb0': '#ffd94d',
  '#8a6a9e': '#4fc3f7', '#f2a7c3': '#bfe3f2', '#bfe3f2': '#f2a7c3',
};
// Only kinds whose painter actually reads the mutated field may take that mutation:
// a flip of a symmetric drawing, or a variant flag no painter reads, would be an
// invisible difference — an unfair, unfindable zone. (sun/shell painters ignore v;
// gull/butterfly are left-right symmetric.)
const FLIPPABLE = new Set(['boat', 'kite', 'fish', 'palm', 'sled']);
const VARIANT_KINDS = new Set(['cloud', 'gull', 'boat', 'lighthouse', 'house', 'buoy', 'crate', 'lantern', 'fish', 'tree', 'flower', 'butterfly', 'balloon', 'teapot', 'cup', 'mushroom', 'kite', 'stall', 'banner', 'pine', 'snowman', 'sled', 'cabin', 'smoke', 'cactus', 'palm', 'tent', 'lamp', 'cat', 'bench', 'clocktower']);
const ADDABLE = [
  () => P('shell', 0, 0, 0.95, '#f2a7c3', { c2: '#e5534b', r: 17 }),
  () => P('star', 0, 0, 0.95, '#ffeeb0', { r: 15 }),
  () => P('flower', 0, 0, 0.95, '#e58aa5', { r: 15 }),
  () => P('mushroom', 0, 0, 0.9, '#e5534b', { v: 1, r: 17 }),
];

/**
 * Build one level: the base props, the twin props (mutated), and the difference zones.
 * Zones: {x, y, r, found, born} in panel coordinates; a click within r of (x, y) on
 * either panel counts. Mutations are chosen on well-spread props so zones never overlap.
 */
export function buildLevel(levelIndex, seed, rng) {
  const def = LEVELS[levelIndex % LEVELS.length];
  const endless = levelIndex >= LEVELS.length;
  const diffCount = endless ? Math.min(10, def.diffs + Math.floor(levelIndex / LEVELS.length)) : def.diffs;
  const seconds = endless ? 120 : def.seconds;
  const base = def.props();
  const twin = base.map((p) => ({ ...p }));
  const candidates = rng.shuffle(base.map((p, i) => i).filter((i) => base[i].r >= 15));
  const zones = [];
  const used = [];
  // Zones must never overlap: centres stay farther apart than both radii plus slack,
  // so one click can only ever mean one difference.
  const farEnough = (x, y, r = 34) => used.every((u) => Math.hypot(u.x - x, u.y - y) > u.r + r + 12);
  for (const i of candidates) {
    if (zones.length >= diffCount) break;
    const p = base[i];
    const zoneR = Math.max(30, p.r * p.s * 1.25);
    if (!farEnough(p.x, p.y, zoneR)) continue;
    // 'recolor' only where the painter reads c for the visible body: a lamp's bulb
    // takes its colour from c only when lit (v=1), so an unlit lamp cannot recolor.
    const kinds = ['remove', 'move', 'scale'];
    if (p.kind !== 'lamp' || p.v) kinds.push('recolor');
    if (VARIANT_KINDS.has(p.kind)) kinds.push('variant', 'variant');
    if (FLIPPABLE.has(p.kind)) kinds.push('flip');
    const kind = rng.pick(kinds);
    const q = { ...twin[i] };
    let zx = p.x;
    let zy = p.y;
    if (kind === 'remove') q.removed = true;
    else if (kind === 'recolor') q.c = RECOLORS[p.c] || '#e5534b';
    else if (kind === 'move') {
      q.x += rng.pick([-1, 1]) * rng.range(20, 34);
      q.y += rng.pick([-1, 1]) * rng.range(10, 22);
      q.x = Math.max(30, Math.min(W - 30, q.x));
      q.y = Math.max(30, Math.min(H - 24, q.y));
      zx = (p.x + q.x) / 2;
      zy = (p.y + q.y) / 2;
    } else if (kind === 'scale') q.s = p.s * rng.pick([0.68, 1.38]);
    else if (kind === 'variant') q.v = p.v ? 0 : 1;
    else if (kind === 'flip') q.flip = -p.flip;
    // A moved zone's centre drifts: re-check spacing at its final centre before
    // committing the mutation, so zones still cannot overlap.
    if (!farEnough(zx, zy, zoneR)) continue;
    twin[i] = q;
    const zone = { x: zx, y: zy, r: zoneR, found: false, born: 0, kind };
    zones.push(zone);
    used.push(zone);
  }
  // If spacing starved us, top up with added props on the twin side only.
  let guard = 0;
  while (zones.length < diffCount && guard < 60) {
    guard += 1;
    const x = rng.range(50, W - 50);
    const y = rng.range(60, H - 40);
    if (!farEnough(x, y)) continue;
    const extra = rng.pick(ADDABLE)();
    extra.x = x;
    extra.y = y;
    twin.push(extra);
    const zone = { x, y, r: 30, found: false, born: 0, kind: 'add' };
    zones.push(zone);
    used.push(zone);
  }
  return {
    index: levelIndex,
    name: endless ? `${def.name} Remix` : def.name,
    bg: def.bg,
    seconds,
    base,
    twin,
    zones,
    seed,
  };
}

export function paintPanel(ctx, level, side, t) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, W, H);
  ctx.clip();
  BACKGROUNDS[level.bg](ctx, t);
  const props = side === 0 ? level.base : level.twin;
  for (const p of props) {
    if (p.removed) continue;
    drawProp(ctx, p);
  }
  ctx.restore();
}
