// Painterly Canvas2D renderer for "Mira and the Last Light".
// Preserves the engine render contract: createRenderer() -> { render(ctx, world, ui) }.
// Zero external assets, zero network calls, 100% deterministic procedural art at 1280x720.

import {
  GAME_CREDITS,
  GAME_SUBTITLE,
  GAME_TITLE,
  HUD,
  ITEMS,
  PALETTE,
  SCENE,
  SCREEN,
  VIEW,
} from './config.js';

const SERIF = 'Georgia, "Palatino Linotype", "Book Antiqua", Palatino, serif';
const SANS = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

// Deterministic hash in [0, 1) for procedural grain, clouds, stars, and foam
function hash01(n) {
  let x = (Math.imul(n | 0, 374761393) + 668265263) | 0;
  x = Math.imul(x ^ (x >>> 13), 1274126177);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function drawRoundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight, maxLines = 4) {
  const words = text.split(' ');
  let line = '';
  let cy = y;
  let count = 0;
  for (let i = 0; i < words.length; i += 1) {
    const test = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(test).width > maxWidth && line) {
      count += 1;
      if (count >= maxLines) {
        ctx.fillText(`${line}…`, x, cy);
        return;
      }
      ctx.fillText(line, x, cy);
      line = words[i];
      cy += lineHeight;
    } else {
      line = test;
    }
  }
  if (line) ctx.fillText(line, x, cy);
}

// ---------------------------------------------------------------------------
// Shared Painterly Helpers (Wood, Clouds, Sea, Rain, Lightning, Vignette)
// ---------------------------------------------------------------------------

function drawWoodPlanksVertical(ctx, x, y, w, h, plankCount, baseHue, seedOffset = 0) {
  const pw = w / plankCount;
  for (let i = 0; i < plankCount; i += 1) {
    const px = x + i * pw;
    const v = hash01(seedOffset + i * 17);
    const v2 = hash01(seedOffset + i * 29 + 3);
    const hueShift = (v2 - 0.5) * 4;
    const l = baseHue.l + (v - 0.5) * 7;
    const g = ctx.createLinearGradient(px, y, px + pw, y);
    g.addColorStop(0, `hsl(${baseHue.h + hueShift}, ${baseHue.s}%, ${l - 4.5}%)`);
    g.addColorStop(0.18, `hsl(${baseHue.h + hueShift}, ${baseHue.s + 2}%, ${l + 2.5}%)`);
    g.addColorStop(0.55, `hsl(${baseHue.h + hueShift}, ${baseHue.s}%, ${l + 0.5}%)`);
    g.addColorStop(0.84, `hsl(${baseHue.h + hueShift}, ${baseHue.s}%, ${l - 1}%)`);
    g.addColorStop(1, `hsl(${baseHue.h + hueShift}, ${baseHue.s}%, ${l - 6.5}%)`);
    ctx.fillStyle = g;
    ctx.fillRect(px, y, pw + 0.5, h);

    // Subtle wood grain curves (varied warm & dark fibers)
    for (let k = 0; k < 4; k += 1) {
      const gx = px + pw * (0.14 + k * 0.24 + (hash01(seedOffset + i * 31 + k) - 0.5) * 0.08);
      ctx.strokeStyle = k % 2 === 0
        ? `rgba(18, 10, 6, ${(0.13 + v * 0.1).toFixed(3)})`
        : `rgba(255, 198, 128, ${(0.03 + v2 * 0.03).toFixed(3)})`;
      ctx.lineWidth = k === 0 ? 1.3 : 0.9;
      ctx.beginPath();
      ctx.moveTo(gx, y);
      ctx.bezierCurveTo(
        gx + (v - 0.5) * 8,
        y + h * 0.33,
        gx - (v - 0.5) * 8,
        y + h * 0.66,
        gx + (hash01(seedOffset + i * 43 + k) - 0.5) * 4,
        y + h,
      );
      ctx.stroke();
    }

    // Occasional timber knot
    if (v2 > 0.68 && pw > 24) {
      const kx = px + pw * (0.3 + v * 0.4);
      const ky = y + h * (0.18 + hash01(seedOffset + i * 53) * 0.64);
      ctx.fillStyle = 'rgba(20, 11, 6, 0.32)';
      ctx.beginPath();
      ctx.ellipse(kx, ky, 3.2, 6.5, (v - 0.5) * 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 200, 130, 0.08)';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.ellipse(kx, ky, 5, 9.5, (v - 0.5) * 0.3, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Plank seam shadow & warm bevel catchlight
    ctx.fillStyle = 'rgba(10, 6, 4, 0.55)';
    ctx.fillRect(px, y, 1.5, h);
    ctx.fillStyle = 'rgba(255, 210, 150, 0.065)';
    ctx.fillRect(px + 1.5, y, 1, h);
  }
}

function drawWoodPlanksHorizontal(ctx, x, y, w, h, plankCount, baseHue, seedOffset = 100) {
  const ph = h / plankCount;
  for (let i = 0; i < plankCount; i += 1) {
    const py = y + i * ph;
    const v = hash01(seedOffset + i * 19);
    const v2 = hash01(seedOffset + i * 37 + 5);
    const hueShift = (v2 - 0.5) * 4;
    const l = baseHue.l + (v - 0.5) * 6;
    const g = ctx.createLinearGradient(x, py, x, py + ph);
    g.addColorStop(0, `hsl(${baseHue.h + hueShift}, ${baseHue.s + 2}%, ${l + 3}%)`);
    g.addColorStop(0.48, `hsl(${baseHue.h + hueShift}, ${baseHue.s}%, ${l}%)`);
    g.addColorStop(1, `hsl(${baseHue.h + hueShift}, ${baseHue.s}%, ${l - 5}%)`);
    ctx.fillStyle = g;
    ctx.fillRect(x, py, w, ph + 0.5);

    // Grain strokes
    for (let k = 0; k < 3; k += 1) {
      const gy = py + ph * (0.22 + k * 0.28);
      ctx.strokeStyle = k === 1
        ? `rgba(255, 204, 136, ${(0.035 + v2 * 0.03).toFixed(3)})`
        : `rgba(18, 10, 6, ${(0.11 + v * 0.1).toFixed(3)})`;
      ctx.lineWidth = k === 0 ? 1.2 : 0.9;
      ctx.beginPath();
      ctx.moveTo(x, gy);
      ctx.bezierCurveTo(
        x + w * 0.33,
        gy + (v - 0.5) * 4.5,
        x + w * 0.66,
        gy - (v - 0.5) * 4.5,
        x + w,
        gy,
      );
      ctx.stroke();
    }

    // Seam + warm top edge highlight
    ctx.fillStyle = 'rgba(255, 212, 152, 0.05)';
    ctx.fillRect(x, py, w, 1);
    ctx.fillStyle = 'rgba(8, 5, 3, 0.5)';
    ctx.fillRect(x, py + ph - 1.2, w, 1.4);
  }
}

function drawCloudBank(ctx, cx, cy, rx, ry, bodyColor, rimColor, seed = 1) {
  ctx.save();
  for (let i = 0; i < 6; i += 1) {
    const t = (i / 5) * 2 - 1;
    const ox = t * rx * 0.72 + (hash01(seed + i * 7) - 0.5) * rx * 0.25;
    const oy = Math.abs(t) * ry * 0.28 + (hash01(seed + i * 13) - 0.5) * ry * 0.2;
    const prx = rx * (0.48 - Math.abs(t) * 0.14);
    const pry = ry * (0.65 - Math.abs(t) * 0.16);

    // Soft rim highlight on upper curve
    if (rimColor) {
      ctx.fillStyle = rimColor;
      ctx.beginPath();
      ctx.ellipse(cx + ox, cy + oy - 4, prx * 0.96, pry * 0.92, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = bodyColor;
    ctx.beginPath();
    ctx.ellipse(cx + ox, cy + oy + 2, prx, pry, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawStormRain(ctx, rain, {
  clipRect = null,
  windOffset = -10,
  alpha = 0.42,
  color = '190, 218, 242',
  width = 1.35,
} = {}) {
  ctx.save();
  if (clipRect) {
    ctx.beginPath();
    ctx.rect(clipRect.x, clipRect.y, clipRect.w, clipRect.h);
    ctx.clip();
  }

  // Far thin layer
  ctx.strokeStyle = `rgba(${color}, ${(alpha * 0.55).toFixed(3)})`;
  ctx.lineWidth = width * 0.75;
  ctx.beginPath();
  for (let i = 0; i < rain.length; i += 2) {
    const d = rain[i];
    const len = d.length * 0.85;
    ctx.moveTo(d.x, d.y);
    ctx.lineTo(d.x + windOffset * 0.65, d.y + len);
  }
  ctx.stroke();

  // Near brighter layer
  ctx.strokeStyle = `rgba(${color}, ${alpha.toFixed(3)})`;
  ctx.lineWidth = width;
  ctx.beginPath();
  for (let i = 1; i < rain.length; i += 2) {
    const d = rain[i];
    ctx.moveTo(d.x, d.y);
    ctx.lineTo(d.x + windOffset, d.y + d.length * 1.15);
  }
  ctx.stroke();

  ctx.restore();
}

function drawLightningBolt(ctx, x, y, h, alpha, seed = 1) {
  if (alpha <= 0.02) return;
  ctx.save();
  ctx.strokeStyle = `rgba(225, 242, 255, ${(alpha * 0.92).toFixed(3)})`;
  ctx.shadowColor = 'rgba(150, 210, 255, 0.92)';
  ctx.shadowBlur = 16;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  let cx = x;
  let cy = y;
  let forkX = x;
  let forkY = y;
  ctx.moveTo(cx, cy);
  const segs = 7;
  for (let i = 1; i <= segs; i += 1) {
    cx += (hash01(seed + i * 11) - 0.45) * 34;
    cy = y + (h * i) / segs;
    ctx.lineTo(cx, cy);
    if (i === 3) {
      forkX = cx;
      forkY = cy;
    }
  }
  ctx.stroke();

  // Secondary deterministic lightning fork
  ctx.lineWidth = 1.3;
  ctx.strokeStyle = `rgba(205, 232, 255, ${(alpha * 0.62).toFixed(3)})`;
  ctx.beginPath();
  ctx.moveTo(forkX, forkY);
  let fx = forkX;
  let fy = forkY;
  for (let j = 1; j <= 3; j += 1) {
    fx += (hash01(seed + 70 + j * 13) > 0.4 ? 1 : -1) * (14 + j * 4);
    fy += h * 0.11;
    ctx.lineTo(fx, fy);
  }
  ctx.stroke();
  ctx.restore();
}

// Deterministic seeded lightning pulse for outdoor storm atmosphere (frozen in shot mode when time is fixed)
function computeDeterministicStormFlash(seed, time) {
  const s = (seed | 0) || 1;
  const cycle = Math.floor(time / 7.5);
  const localT = time - cycle * 7.5;
  const triggerAt = 1.4 + hash01(s * 97 + cycle * 31) * 4.2;
  const dt = localT - triggerAt;
  if (dt < 0 || dt > 0.36) return 0;
  // Crisp double-flicker envelope
  const primary = Math.exp(-dt * 14);
  const secondary = dt > 0.12 ? Math.exp(-(dt - 0.12) * 18) * 0.62 : 0;
  return clamp((primary + secondary) * 0.68, 0, 0.72);
}

function drawSceneVignette(ctx, h = HUD.sceneHeight, strength = 0.45) {
  const vig = ctx.createRadialGradient(
    VIEW.width * 0.5,
    h * 0.46,
    VIEW.width * 0.28,
    VIEW.width * 0.5,
    h * 0.5,
    VIEW.width * 0.68,
  );
  vig.addColorStop(0, 'rgba(6, 10, 18, 0)');
  vig.addColorStop(1, `rgba(5, 9, 16, ${strength.toFixed(3)})`);
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, VIEW.width, h);
}

function drawCargoShip(ctx, x, y, scale, {
  lit = false,
  dawn = false,
  facing = -1,
  time = 0,
} = {}) {
  const bob = Math.sin(time * 2.1) * 2.2;
  const rock = Math.sin(time * 1.65) * 0.045;

  ctx.save();
  ctx.translate(x, y + bob);
  ctx.scale(scale * facing, scale);
  ctx.rotate(rock);

  // Foam wake under hull
  ctx.fillStyle = dawn ? 'rgba(255, 224, 178, 0.45)' : 'rgba(155, 205, 225, 0.34)';
  ctx.beginPath();
  ctx.ellipse(-6, 17, 66, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  // Hull
  const hullGrad = ctx.createLinearGradient(0, -4, 0, 18);
  hullGrad.addColorStop(0, dawn ? '#2a3548' : '#141d2c');
  hullGrad.addColorStop(1, '#0a0f18');
  ctx.fillStyle = hullGrad;
  ctx.beginPath();
  ctx.moveTo(-64, -2);
  ctx.lineTo(54, -4);
  ctx.lineTo(66, -12);
  ctx.lineTo(44, 16);
  ctx.lineTo(-46, 16);
  ctx.closePath();
  ctx.fill();

  // Subtle rim light on hull
  ctx.strokeStyle = dawn
    ? 'rgba(255, 210, 140, 0.65)'
    : lit
      ? 'rgba(255, 225, 130, 0.6)'
      : 'rgba(130, 170, 210, 0.3)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-62, -2);
  ctx.lineTo(54, -4);
  ctx.lineTo(65, -11);
  ctx.stroke();

  // Masts & spars
  ctx.strokeStyle = dawn ? '#2a3444' : '#101723';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-18, -2);
  ctx.lineTo(-18, -56);
  ctx.moveTo(18, -2);
  ctx.lineTo(18, -46);
  ctx.moveTo(54, -4);
  ctx.lineTo(74, -20);
  ctx.stroke();

  // Billowing sails
  const sailColor = dawn
    ? 'rgba(248, 220, 186, 0.85)'
    : lit
      ? 'rgba(224, 206, 168, 0.55)'
      : 'rgba(110, 136, 164, 0.36)';
  ctx.fillStyle = sailColor;
  // Main sail
  ctx.beginPath();
  ctx.moveTo(-18, -48);
  ctx.quadraticCurveTo(-2, -32, -16, -10);
  ctx.lineTo(-34, -14);
  ctx.quadraticCurveTo(-26, -32, -32, -46);
  ctx.closePath();
  ctx.fill();
  // Fore sail
  ctx.beginPath();
  ctx.moveTo(18, -40);
  ctx.quadraticCurveTo(32, -26, 20, -10);
  ctx.lineTo(4, -12);
  ctx.quadraticCurveTo(12, -26, 6, -38);
  ctx.closePath();
  ctx.fill();
  // Jib
  ctx.beginPath();
  ctx.moveTo(18, -40);
  ctx.quadraticCurveTo(44, -24, 64, -14);
  ctx.lineTo(36, -10);
  ctx.closePath();
  ctx.fill();

  // Rigging lines
  ctx.strokeStyle = dawn ? 'rgba(40, 48, 64, 0.45)' : 'rgba(130, 160, 190, 0.22)';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(-18, -54);
  ctx.lineTo(-56, -2);
  ctx.moveTo(-18, -54);
  ctx.lineTo(18, -44);
  ctx.moveTo(18, -44);
  ctx.lineTo(70, -18);
  ctx.stroke();

  // Cabin portholes
  ctx.fillStyle = '#f8c56b';
  ctx.fillRect(-34, 2, 4, 3);
  ctx.fillRect(-25, 2, 4, 3);
  ctx.fillRect(-16, 2, 4, 3);

  // Masthead lantern
  const lampColor = lit || dawn ? '#ffe48f' : '#ff4d42';
  const glow = ctx.createRadialGradient(-18, -58, 1, -18, -58, lit || dawn ? 16 : 12);
  glow.addColorStop(0, lampColor);
  glow.addColorStop(1, 'rgba(255, 160, 80, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(-18, -58, 16, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#fff5d4';
  ctx.beginPath();
  ctx.arc(-18, -58, 2.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

// ---------------------------------------------------------------------------
// Hand-Drawn-Style Inventory Item Icons
// ---------------------------------------------------------------------------

function drawItemIcon(ctx, itemId, cx, cy, scale = 1) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  if (itemId === 'matches') {
    // Soft shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.beginPath();
    ctx.ellipse(2, 16, 22, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    // Brass-edged crimson matchbox
    ctx.save();
    ctx.rotate(-0.12);
    const boxGrad = ctx.createLinearGradient(-20, -14, 18, 14);
    boxGrad.addColorStop(0, '#c84836');
    boxGrad.addColorStop(1, '#7c2419');
    drawRoundedRect(ctx, -20, -12, 36, 26, 3);
    ctx.fillStyle = boxGrad;
    ctx.fill();
    ctx.strokeStyle = '#d9ae54';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Inner vintage parchment label
    ctx.fillStyle = '#f0d89e';
    ctx.fillRect(-15, -7, 26, 15);
    ctx.strokeStyle = '#8b4d26';
    ctx.lineWidth = 1;
    ctx.strokeRect(-13, -5, 22, 11);

    // Tiny lighthouse emblem on matchbox label
    ctx.fillStyle = '#7c2419';
    ctx.fillRect(-3.5, -3, 3, 7);
    ctx.fillStyle = '#e5a43b';
    ctx.beginPath();
    ctx.arc(-2, -3.5, 2, 0, Math.PI * 2);
    ctx.fill();

    // Striker strip along bottom
    ctx.fillStyle = '#3b241b';
    ctx.fillRect(-20, 10, 36, 4);
    ctx.restore();

    // Two protruding storm matchsticks
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#edd5a4';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(-2, 0);
    ctx.lineTo(15, -20);
    ctx.moveTo(4, 4);
    ctx.lineTo(22, -12);
    ctx.stroke();

    // Phosphorus tips
    ctx.fillStyle = '#e84a2a';
    ctx.beginPath();
    ctx.ellipse(16, -21, 4.6, 3.4, -0.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ff9848';
    ctx.beginPath();
    ctx.arc(15, -22, 1.6, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#d43d22';
    ctx.beginPath();
    ctx.ellipse(23, -13, 4.2, 3.1, -0.6, 0, Math.PI * 2);
    ctx.fill();
  } else if (itemId === 'oil_can') {
    // Shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.beginPath();
    ctx.ellipse(0, 18, 20, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Loop handle on left
    ctx.strokeStyle = '#b46a2a';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(-14, 3, 9, Math.PI * 0.45, Math.PI * 1.55);
    ctx.stroke();
    ctx.strokeStyle = '#f2c678';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(-14, 3, 9, Math.PI * 0.6, Math.PI * 1.35);
    ctx.stroke();

    // Long curved brass spout
    ctx.strokeStyle = '#d99a44';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(7, -6);
    ctx.quadraticCurveTo(16, -15, 25, -22);
    ctx.stroke();
    ctx.strokeStyle = '#ffdf9b';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(9, -8);
    ctx.quadraticCurveTo(16, -15, 24, -22);
    ctx.stroke();

    // Hammered copper conical body
    const bodyGrad = ctx.createLinearGradient(-16, 0, 16, 0);
    bodyGrad.addColorStop(0, '#783e16');
    bodyGrad.addColorStop(0.32, '#de9343');
    bodyGrad.addColorStop(0.55, '#f6cb7a');
    bodyGrad.addColorStop(0.85, '#a85a20');
    bodyGrad.addColorStop(1, '#613010');
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.moveTo(-16, 16);
    ctx.lineTo(-11, -7);
    ctx.lineTo(11, -7);
    ctx.lineTo(16, 16);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#4a240c';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Rim & brass screw cap
    ctx.fillStyle = '#e8b95c';
    ctx.fillRect(-12, -10, 24, 4);
    drawRoundedRect(ctx, -6, -16, 12, 7, 2);
    ctx.fill();
    ctx.strokeStyle = '#6d4515';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Specular oil drop at spout tip
    ctx.fillStyle = '#ffe594';
    ctx.beginPath();
    ctx.arc(26, -18, 2.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (itemId === 'brass_key') {
    ctx.save();
    ctx.rotate(-0.28);

    // Shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.beginPath();
    ctx.ellipse(2, 12, 24, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    const goldGrad = ctx.createLinearGradient(-22, -12, 24, 12);
    goldGrad.addColorStop(0, '#a67622');
    goldGrad.addColorStop(0.4, '#f8d778');
    goldGrad.addColorStop(0.7, '#d9a43b');
    goldGrad.addColorStop(1, '#8c6018');

    // Ornate bow (ring)
    ctx.strokeStyle = goldGrad;
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.arc(-14, 0, 10, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#5a3b0c';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(-14, 0, 12, 0, Math.PI * 2);
    ctx.stroke();

    // Decorative collar
    ctx.fillStyle = '#f6d478';
    ctx.fillRect(-5, -5, 4, 10);

    // Shaft
    ctx.strokeStyle = goldGrad;
    ctx.lineWidth = 4.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-2, 0);
    ctx.lineTo(24, 0);
    ctx.stroke();

    // Warded teeth
    ctx.lineWidth = 3.8;
    ctx.beginPath();
    ctx.moveTo(12, 1);
    ctx.lineTo(12, 11);
    ctx.moveTo(17, 1);
    ctx.lineTo(17, 7);
    ctx.moveTo(22, 1);
    ctx.lineTo(22, 11);
    ctx.stroke();

    // Glint highlight
    ctx.fillStyle = '#fff5cc';
    ctx.beginPath();
    ctx.arc(-17, -4, 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else if (itemId === 'lens_cloth') {
    // Shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.32)';
    ctx.beginPath();
    ctx.ellipse(0, 17, 22, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Draped chamois cloth
    const clothGrad = ctx.createLinearGradient(-20, -16, 20, 18);
    clothGrad.addColorStop(0, '#f2e4c2');
    clothGrad.addColorStop(0.5, '#d9c293');
    clothGrad.addColorStop(1, '#a98e5e');
    ctx.fillStyle = clothGrad;
    ctx.beginPath();
    ctx.moveTo(-20, -10);
    ctx.quadraticCurveTo(-2, -19, 19, -9);
    ctx.quadraticCurveTo(24, 5, 13, 17);
    ctx.quadraticCurveTo(-2, 12, -21, 15);
    ctx.quadraticCurveTo(-17, 2, -20, -10);
    ctx.closePath();
    ctx.fill();

    // Soft fold shadow
    ctx.fillStyle = 'rgba(105, 82, 46, 0.35)';
    ctx.beginPath();
    ctx.moveTo(-8, -12);
    ctx.quadraticCurveTo(2, 2, -6, 13);
    ctx.quadraticCurveTo(8, 12, 12, 15);
    ctx.quadraticCurveTo(10, -2, -8, -12);
    ctx.fill();

    // Stitched border
    ctx.strokeStyle = '#7d653d';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 248, 224, 0.7)';
    ctx.setLineDash([3, 3]);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-15, -7);
    ctx.quadraticCurveTo(0, -13, 14, -6);
    ctx.stroke();
    ctx.setLineDash([]);

    // Clean sparkle star
    ctx.fillStyle = '#fff9de';
    ctx.beginPath();
    ctx.moveTo(14, -18);
    ctx.lineTo(15.5, -14);
    ctx.lineTo(19.5, -12.5);
    ctx.lineTo(15.5, -11);
    ctx.lineTo(14, -7);
    ctx.lineTo(12.5, -11);
    ctx.lineTo(8.5, -12.5);
    ctx.lineTo(12.5, -14);
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();
}

// ---------------------------------------------------------------------------
// Mira Character (Yellow Raincoat, Dark Hair, Boots, Walk Cycle & Breathing)
// ---------------------------------------------------------------------------

function drawMira(ctx, state) {
  const mira = state.mira;
  const t = state.time || 0;
  const walking = mira.walking;
  const stride = walking ? Math.sin(mira.walkPhase) : 0;
  const bob = walking ? Math.abs(Math.cos(mira.walkPhase)) * 3.5 : 0;
  const breathe = walking ? 0 : Math.sin(t * 2.2) * 1.4;
  const windOutdoors = state.sceneId === SCENE.CLIFF;
  const scarfFlutter = Math.sin(t * (windOutdoors ? 8.5 : 2.6)) * (windOutdoors ? 5.5 : 1.4);

  // Scene-aware rim light tint
  const warmRim = state.sceneId === SCENE.COTTAGE || state.flags.lampLit;
  const rimColor = warmRim ? 'rgba(255, 226, 148, 0.55)' : 'rgba(155, 204, 245, 0.45)';

  ctx.save();
  ctx.translate(Math.round(mira.x), Math.round(mira.y));

  // Soft contact shadow on ground
  const shad = ctx.createRadialGradient(0, 3, 4, 0, 3, 28);
  shad.addColorStop(0, 'rgba(4, 7, 14, 0.58)');
  shad.addColorStop(1, 'rgba(4, 7, 14, 0)');
  ctx.fillStyle = shad;
  ctx.beginPath();
  ctx.ellipse(0, 3, 28, 8.5, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.translate(0, -bob);
  ctx.scale(mira.facing, 1);

  const legSwing = stride * 11;
  const backArmSwing = -stride * 9;
  const frontArmSwing = stride * 9;

  // Back leg + rain boot
  ctx.strokeStyle = '#182130';
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-5, -34);
  ctx.lineTo(-6 - legSwing, -4);
  ctx.stroke();
  // Back boot toe
  ctx.fillStyle = '#141c29';
  ctx.beginPath();
  ctx.ellipse(-3 - legSwing, -2, 8.5, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Back sleeve
  ctx.strokeStyle = '#b97e20';
  ctx.lineWidth = 7.5;
  ctx.beginPath();
  ctx.moveTo(6, -68 + breathe * 0.5);
  ctx.lineTo(9 + backArmSwing, -42 + breathe * 0.5);
  ctx.stroke();

  // Front leg + rain boot
  ctx.strokeStyle = '#202c40';
  ctx.lineWidth = 8.5;
  ctx.beginPath();
  ctx.moveTo(4, -34);
  ctx.lineTo(5 + legSwing, -4);
  ctx.stroke();
  ctx.fillStyle = '#1b2638';
  ctx.beginPath();
  ctx.ellipse(8 + legSwing, -2, 9, 4.8, 0, 0, Math.PI * 2);
  ctx.fill();
  // Boot wet highlight
  ctx.fillStyle = 'rgba(210, 232, 250, 0.28)';
  ctx.fillRect(5 + legSwing, -18, 2.5, 11);

  // Flowing yellow storm raincoat
  const hemSway = stride * 3.5 + (windOutdoors ? -3 : 0);
  const coatGrad = ctx.createLinearGradient(-20, -78, 22, -24);
  coatGrad.addColorStop(0, '#c88720');
  coatGrad.addColorStop(0.45, '#f2b83e');
  coatGrad.addColorStop(0.85, '#ffd469');
  coatGrad.addColorStop(1, '#d18e24');
  ctx.fillStyle = coatGrad;
  ctx.beginPath();
  ctx.moveTo(-14, -77 + breathe);
  ctx.lineTo(13, -77 + breathe);
  ctx.quadraticCurveTo(21, -52, 22 + hemSway * 0.5, -25);
  ctx.quadraticCurveTo(0, -21, -21 + hemSway, -26);
  ctx.quadraticCurveTo(-19, -52, -14, -77 + breathe);
  ctx.closePath();
  ctx.fill();

  // Coat fold shadow
  ctx.fillStyle = 'rgba(122, 68, 12, 0.28)';
  ctx.beginPath();
  ctx.moveTo(-14, -77 + breathe);
  ctx.lineTo(-4, -75 + breathe);
  ctx.lineTo(-9 + hemSway * 0.7, -25);
  ctx.lineTo(-21 + hemSway, -26);
  ctx.closePath();
  ctx.fill();

  // Coat rim highlight
  ctx.strokeStyle = rimColor;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(13, -76 + breathe);
  ctx.quadraticCurveTo(20, -52, 21 + hemSway * 0.5, -26);
  ctx.stroke();

  // Coat outline
  ctx.strokeStyle = '#5e390b';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-14, -77 + breathe);
  ctx.lineTo(13, -77 + breathe);
  ctx.quadraticCurveTo(21, -52, 22 + hemSway * 0.5, -25);
  ctx.quadraticCurveTo(0, -21, -21 + hemSway, -26);
  ctx.quadraticCurveTo(-19, -52, -14, -77 + breathe);
  ctx.closePath();
  ctx.stroke();

  // Storm cape shoulder yoke
  ctx.fillStyle = '#e8a832';
  ctx.beginPath();
  ctx.moveTo(-16, -76 + breathe);
  ctx.lineTo(15, -76 + breathe);
  ctx.lineTo(18, -61 + breathe);
  ctx.quadraticCurveTo(0, -57 + breathe, -18, -61 + breathe);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#6f4510';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Brass buttons & pocket
  ctx.fillStyle = '#6f4510';
  for (let b = 0; b < 3; b += 1) {
    ctx.beginPath();
    ctx.arc(5, -56 + b * 11 + breathe * 0.5, 1.9, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = '#7c4c12';
  ctx.lineWidth = 1.3;
  ctx.strokeRect(-11, -46, 10, 9);

  // Front arm + mitten/hand
  ctx.strokeStyle = '#e5a42e';
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-3, -68 + breathe);
  ctx.lineTo(-4 + frontArmSwing, -41 + breathe * 0.6);
  ctx.stroke();
  ctx.strokeStyle = '#6d4310';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-7, -64 + breathe);
  ctx.lineTo(-8 + frontArmSwing, -42 + breathe * 0.6);
  ctx.stroke();
  // Hand
  ctx.fillStyle = '#f2cbb0';
  ctx.beginPath();
  ctx.arc(-4 + frontArmSwing, -39 + breathe * 0.6, 4.2, 0, Math.PI * 2);
  ctx.fill();

  // Crimson knit scarf + fluttering tail
  ctx.fillStyle = '#a83228';
  ctx.beginPath();
  ctx.moveTo(-12, -77 + breathe);
  ctx.quadraticCurveTo(-24, -71 + scarfFlutter * 0.5, -28, -58 + scarfFlutter);
  ctx.lineTo(-21, -55 + scarfFlutter);
  ctx.quadraticCurveTo(-17, -66 + scarfFlutter * 0.4, -7, -72 + breathe);
  ctx.closePath();
  ctx.fill();

  const scarfGrad = ctx.createLinearGradient(-14, -81 + breathe, 14, -71 + breathe);
  scarfGrad.addColorStop(0, '#8d241d');
  scarfGrad.addColorStop(0.5, '#c94034');
  scarfGrad.addColorStop(1, '#9d2c22');
  drawRoundedRect(ctx, -14, -81 + breathe, 28, 10, 4);
  ctx.fillStyle = scarfGrad;
  ctx.fill();
  ctx.strokeStyle = '#5c1712';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Head & neck
  ctx.fillStyle = '#e5b89a';
  ctx.fillRect(-4, -85 + breathe, 8, 6);

  const faceGrad = ctx.createRadialGradient(4, -96 + breathe, 2, 0, -94 + breathe, 15);
  faceGrad.addColorStop(0, '#fae0c8');
  faceGrad.addColorStop(1, '#e0b394');
  ctx.fillStyle = faceGrad;
  ctx.beginPath();
  ctx.arc(0, -94 + breathe, 13.5, 0, Math.PI * 2);
  ctx.fill();

  // Soft cheek blush
  ctx.fillStyle = 'rgba(218, 118, 102, 0.34)';
  ctx.beginPath();
  ctx.ellipse(6, -90 + breathe, 3.6, 2.2, 0, 0, Math.PI * 2);
  ctx.fill();

  // Dark windswept hair (back waves + bangs)
  ctx.fillStyle = '#181e2c';
  ctx.beginPath();
  ctx.arc(-3, -96 + breathe, 14.5, Math.PI * 0.55, Math.PI * 2.02);
  ctx.quadraticCurveTo(-16, -86 + breathe, -14, -77 + breathe);
  ctx.quadraticCurveTo(-9, -82 + breathe, -7, -86 + breathe);
  ctx.closePath();
  ctx.fill();

  // Hair sheen
  ctx.strokeStyle = 'rgba(130, 160, 205, 0.28)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(-3, -96 + breathe, 12, Math.PI * 1.15, Math.PI * 1.65);
  ctx.stroke();

  // Expressive eye & brow
  ctx.fillStyle = '#141926';
  ctx.beginPath();
  ctx.ellipse(6.5, -94 + breathe, 2.2, 2.7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(7.2, -95 + breathe, 0.9, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#252c3e';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(4, -99 + breathe);
  ctx.quadraticCurveTo(7, -100.5 + breathe, 10, -98.5 + breathe);
  ctx.stroke();

  // Subtle determined smile
  ctx.strokeStyle = '#8b5748';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(6.5, -87 + breathe);
  ctx.quadraticCurveTo(9, -86 + breathe, 10.5, -87.5 + breathe);
  ctx.stroke();

  // Navy keeper's cap with brass emblem
  const capGrad = ctx.createLinearGradient(-14, -112 + breathe, 14, -98 + breathe);
  capGrad.addColorStop(0, '#18283e');
  capGrad.addColorStop(0.6, '#2a4262');
  capGrad.addColorStop(1, '#142032');
  ctx.fillStyle = capGrad;
  ctx.beginPath();
  ctx.moveTo(-14, -101 + breathe);
  ctx.quadraticCurveTo(-12, -114 + breathe, 2, -113 + breathe);
  ctx.quadraticCurveTo(14, -112 + breathe, 14, -101 + breathe);
  ctx.closePath();
  ctx.fill();

  // Cap visor
  ctx.fillStyle = '#0f1826';
  ctx.beginPath();
  ctx.moveTo(2, -102 + breathe);
  ctx.lineTo(19, -99 + breathe);
  ctx.quadraticCurveTo(16, -96 + breathe, 2, -98 + breathe);
  ctx.closePath();
  ctx.fill();

  // Brass cap band & star badge
  ctx.fillStyle = '#d9ac4e';
  ctx.fillRect(-13, -103 + breathe, 26, 2.5);
  ctx.fillStyle = '#ffe18b';
  ctx.beginPath();
  ctx.arc(5, -106 + breathe, 2.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

// ---------------------------------------------------------------------------
// SCENE 1: Keeper's Cottage Interior
// ---------------------------------------------------------------------------

function drawCottageScene(ctx, state) {
  const t = state.time || 0;
  const flicker = 0.92 + Math.sin(t * 7.3) * 0.04 + Math.sin(t * 13.1) * 0.03;
  const shuttersClosed = Boolean(state.flags && state.flags.cozyShutters);
  const flash = shuttersClosed ? 0 : state.lightning.alpha;

  // 1. Warmer timber wall planks
  drawWoodPlanksVertical(ctx, 0, 0, VIEW.width, 434, 22, { h: 25, s: 36, l: 17.5 }, 11);

  // Subtle warm plaster/timber wainscoting tone shift below chair rail
  ctx.fillStyle = 'rgba(28, 15, 8, 0.24)';
  ctx.fillRect(0, 322, VIEW.width, 108);

  // Subtle ceiling beams & wainscoting molding
  const ceilGrad = ctx.createLinearGradient(0, 0, 0, 74);
  ceilGrad.addColorStop(0, '#120c0e');
  ceilGrad.addColorStop(1, 'rgba(20, 14, 14, 0)');
  ctx.fillStyle = ceilGrad;
  ctx.fillRect(0, 0, VIEW.width, 74);

  // Exposed dark oak rafters with timber brackets
  ctx.fillStyle = '#22150e';
  ctx.fillRect(0, 38, VIEW.width, 16);
  ctx.fillStyle = 'rgba(255, 202, 128, 0.14)';
  ctx.fillRect(0, 54, VIEW.width, 2);
  for (let rx = 180; rx <= 1100; rx += 300) {
    ctx.fillStyle = '#1b110b';
    ctx.fillRect(rx - 8, 54, 16, 14);
    ctx.fillStyle = 'rgba(255, 198, 120, 0.12)';
    ctx.fillRect(rx - 6, 55, 12, 2);
  }

  // Chair rail / dado molding
  ctx.fillStyle = '#2f1d13';
  ctx.fillRect(0, 314, VIEW.width, 10);
  ctx.fillStyle = 'rgba(255, 206, 132, 0.14)';
  ctx.fillRect(0, 314, VIEW.width, 2);

  // Baseboard
  ctx.fillStyle = '#1e130c';
  ctx.fillRect(0, 418, VIEW.width, 16);

  // Cozy wall details: hanging maritime barometer & coiled hemp rope near door
  ctx.save();
  // Brass barometer between shelf and door
  ctx.fillStyle = '#2b1b11';
  ctx.beginPath();
  ctx.arc(1004, 214, 18, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#c89b44';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#efe2c4';
  ctx.beginPath();
  ctx.arc(1004, 214, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#2a221c';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(1004, 214);
  ctx.lineTo(1011, 207);
  ctx.stroke();
  // Wall peg & coiled storm rope below barometer
  ctx.fillStyle = '#472c1a';
  ctx.fillRect(998, 258, 12, 6);
  ctx.strokeStyle = '#9c7c4c';
  ctx.lineWidth = 4.2;
  for (let c = 0; c < 3; c += 1) {
    ctx.beginPath();
    ctx.ellipse(1004, 286 + c * 4, 13 + c * 1.5, 20 + c * 1.5, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255, 232, 184, 0.25)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.ellipse(1003, 288, 14, 21, 0, Math.PI * 0.8, Math.PI * 1.6);
  ctx.stroke();
  ctx.restore();

  // 2. Perspective plank floor (warmer amber-oak finish)
  drawWoodPlanksHorizontal(ctx, 0, 430, VIEW.width, 134, 7, { h: 24, s: 42, l: 21.5 }, 200);
  // Perspective plank joints
  ctx.strokeStyle = 'rgba(12, 7, 4, 0.45)';
  ctx.lineWidth = 1.4;
  for (let i = -3; i <= 11; i += 1) {
    const topX = i * 125;
    const botX = VIEW.width * 0.5 + (topX - VIEW.width * 0.5) * 1.42;
    ctx.beginPath();
    ctx.moveTo(topX, 430);
    ctx.lineTo(botX, 560);
    ctx.stroke();
  }

  // Braided coastal oval rug near stove & table with woven fabric stitch texture
  ctx.save();
  ctx.translate(585, 488);
  // Soft rug floor shadow
  ctx.fillStyle = 'rgba(6, 3, 2, 0.36)';
  ctx.beginPath();
  ctx.ellipse(0, 4, 202, 43, 0, 0, Math.PI * 2);
  ctx.fill();

  const rugRings = [
    { rx: 196, ry: 40, c: '#3d2224', weave: 'rgba(235, 192, 138, 0.22)' },
    { rx: 174, ry: 34, c: '#83372a', weave: 'rgba(255, 216, 152, 0.26)' },
    { rx: 146, ry: 27, c: '#be8748', weave: 'rgba(92, 46, 20, 0.28)' },
    { rx: 118, ry: 21, c: '#2b4758', weave: 'rgba(195, 224, 232, 0.22)' },
    { rx: 86, ry: 15, c: '#94402f', weave: 'rgba(255, 218, 154, 0.26)' },
    { rx: 52, ry: 9, c: '#ce9f5c', weave: 'rgba(105, 58, 24, 0.26)' },
  ];
  for (let idx = 0; idx < rugRings.length; idx += 1) {
    const r = rugRings[idx];
    ctx.fillStyle = r.c;
    ctx.beginPath();
    ctx.ellipse(0, 0, r.rx, r.ry, 0, 0, Math.PI * 2);
    ctx.fill();
    // Braided wool stitch band
    ctx.strokeStyle = r.weave;
    ctx.lineWidth = 2.2;
    ctx.setLineDash([7, 5]);
    ctx.beginPath();
    ctx.ellipse(0, 0, Math.max(8, r.rx - 7), Math.max(2, r.ry - 2.2), 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  // Subtle warm fabric sheen across center of rug
  const rugSheen = ctx.createRadialGradient(-20, -6, 10, 0, 0, 190);
  rugSheen.addColorStop(0, 'rgba(255, 224, 158, 0.14)');
  rugSheen.addColorStop(1, 'rgba(20, 10, 6, 0.18)');
  ctx.fillStyle = rugSheen;
  ctx.beginPath();
  ctx.ellipse(0, 0, 196, 40, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(20, 10, 8, 0.42)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.restore();

  // 3. Rain-Streaked Window & Hinged Storm Shutters (Hotspot: 112, 112, 224, 176)
  const wx = 116;
  const wy = 116;
  const ww = 216;
  const wh = 168;

  // Stormy night vista inside window (covered when cozyShutters is set)
  ctx.save();
  ctx.beginPath();
  ctx.rect(wx, wy, ww, wh);
  ctx.clip();

  const winSky = ctx.createLinearGradient(wx, wy, wx, wy + wh);
  winSky.addColorStop(0, flash > 0.08 ? '#2b476e' : '#081222');
  winSky.addColorStop(0.55, flash > 0.08 ? '#4a6f9c' : '#132742');
  winSky.addColorStop(1, '#0b1b2e');
  ctx.fillStyle = winSky;
  ctx.fillRect(wx, wy, ww, wh);

  // Storm clouds through window
  drawCloudBank(ctx, wx + 65, wy + 44, 62, 22, '#0e1d33', 'rgba(130, 175, 220, 0.16)', 5);
  drawCloudBank(ctx, wx + 165, wy + 34, 70, 24, '#0c1a2e', 'rgba(130, 175, 220, 0.14)', 9);

  if (flash > 0.08) {
    drawLightningBolt(ctx, wx + 152, wy + 6, 95, flash * 1.15, 7);
  }

  // Distant sea & headland
  ctx.fillStyle = '#091829';
  ctx.fillRect(wx, wy + 114, ww, 54);
  ctx.fillStyle = '#060c16';
  ctx.beginPath();
  ctx.moveTo(wx + 125, wy + 132);
  ctx.lineTo(wx + 178, wy + 106);
  ctx.lineTo(wx + ww, wy + 112);
  ctx.lineTo(wx + ww, wy + wh);
  ctx.lineTo(wx + 125, wy + wh);
  ctx.closePath();
  ctx.fill();

  // Distant lighthouse silhouette on headland
  ctx.fillStyle = '#0f1826';
  ctx.fillRect(wx + 174, wy + 64, 14, 46);
  if (state.flags.lampLit) {
    const bGlow = ctx.createRadialGradient(wx + 181, wy + 64, 2, wx + 181, wy + 64, 52);
    bGlow.addColorStop(0, 'rgba(255, 236, 158, 0.95)');
    bGlow.addColorStop(1, 'rgba(255, 210, 110, 0)');
    ctx.fillStyle = bGlow;
    ctx.fillRect(wx, wy, ww, wh);
  }

  // Tiny red ship masthead light drifting offshore
  ctx.fillStyle = state.flags.lampLit ? '#ffe285' : '#ff4d42';
  ctx.beginPath();
  ctx.arc(wx + 56, wy + 118, 2.6, 0, Math.PI * 2);
  ctx.fill();
  const shipGlow = ctx.createRadialGradient(wx + 56, wy + 118, 1, wx + 56, wy + 118, 11);
  shipGlow.addColorStop(0, state.flags.lampLit ? 'rgba(255, 226, 133, 0.65)' : 'rgba(255, 77, 66, 0.6)');
  shipGlow.addColorStop(1, 'rgba(255, 77, 66, 0)');
  ctx.fillStyle = shipGlow;
  ctx.beginPath();
  ctx.arc(wx + 56, wy + 118, 11, 0, Math.PI * 2);
  ctx.fill();

  // Animated storm rain outside window
  drawStormRain(ctx, state.rain, {
    clipRect: { x: wx, y: wy, w: ww, h: wh },
    windOffset: -12,
    alpha: 0.55,
  });

  // Glass rain streaks & condensation corners
  ctx.strokeStyle = 'rgba(200, 228, 250, 0.28)';
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 16; i += 1) {
    const rx = wx + 10 + hash01(400 + i) * (ww - 20);
    const ry = wy + ((hash01(450 + i) * wh + t * (16 + (i % 4) * 5)) % wh);
    ctx.beginPath();
    ctx.moveTo(rx, ry);
    ctx.lineTo(rx - 1.5, ry + 9 + (i % 3) * 4);
    ctx.stroke();
  }
  const glassSheen = ctx.createLinearGradient(wx, wy, wx + ww, wy + wh);
  glassSheen.addColorStop(0, 'rgba(180, 220, 255, 0.14)');
  glassSheen.addColorStop(0.5, 'rgba(255, 255, 255, 0)');
  glassSheen.addColorStop(1, 'rgba(140, 190, 230, 0.12)');
  ctx.fillStyle = glassSheen;
  ctx.fillRect(wx, wy, ww, wh);
  ctx.restore();

  // Window casing, mullions, sill
  ctx.strokeStyle = '#3b2416';
  ctx.lineWidth = 10;
  ctx.strokeRect(wx - 2, wy - 2, ww + 4, wh + 4);
  if (!shuttersClosed) {
    ctx.strokeStyle = '#5c3c27';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(wx + ww * 0.5, wy);
    ctx.lineTo(wx + ww * 0.5, wy + wh);
    ctx.moveTo(wx, wy + wh * 0.5);
    ctx.lineTo(wx + ww, wy + wh * 0.5);
    ctx.stroke();
  }

  // Helper to draw a paneled louvered timber storm shutter leaf
  const drawShutterLeaf = (sx, sy, sw, sh, seedBase, hingeOnLeft) => {
    ctx.save();
    // Soft wall shadow
    ctx.fillStyle = 'rgba(8, 5, 3, 0.42)';
    ctx.fillRect(sx + 3, sy + 3, sw, sh);
    // Planked shutter body
    drawWoodPlanksVertical(ctx, sx, sy, sw, sh, 3, { h: 24, s: 38, l: 21 }, seedBase);
    ctx.strokeStyle = '#2d1b10';
    ctx.lineWidth = 2.4;
    ctx.strokeRect(sx, sy, sw, sh);
    // Louver slats inside upper & lower recessed panels
    const inset = Math.max(6, Math.round(sw * 0.14));
    const pw = sw - inset * 2;
    const drawLouvers = (py, ph) => {
      ctx.fillStyle = 'rgba(18, 10, 6, 0.36)';
      ctx.fillRect(sx + inset, py, pw, ph);
      ctx.strokeStyle = '#29180d';
      ctx.lineWidth = 1.4;
      ctx.strokeRect(sx + inset, py, pw, ph);
      for (let ly = py + 8; ly < py + ph - 4; ly += 10) {
        ctx.fillStyle = 'rgba(255, 206, 136, 0.14)';
        ctx.fillRect(sx + inset + 2, ly, pw - 4, 2);
        ctx.fillStyle = 'rgba(10, 6, 3, 0.52)';
        ctx.fillRect(sx + inset + 2, ly + 2, pw - 4, 2.2);
      }
    };
    drawLouvers(sy + 12, sh * 0.42 - 10);
    drawLouvers(sy + sh * 0.5 + 4, sh * 0.42 - 10);
    // Iron hinges
    const hx = hingeOnLeft ? sx - 2 : sx + sw - 14;
    ctx.fillStyle = '#1b202a';
    ctx.fillRect(hx, sy + 24, 16, 7);
    ctx.fillRect(hx, sy + sh - 32, 16, 7);
    ctx.restore();
  };

  if (shuttersClosed) {
    // Shutters swung closed over the window glass
    const halfW = ww * 0.5;
    drawShutterLeaf(wx, wy, halfW - 1, wh, 470, true);
    drawShutterLeaf(wx + halfW + 1, wy, halfW - 1, wh, 485, false);
    // Thin hairline storm sliver down the center seam
    ctx.fillStyle = 'rgba(130, 180, 230, 0.22)';
    ctx.fillRect(wx + halfW - 0.8, wy + 2, 1.6, wh - 4);
    // Wrought-brass center storm latch bar
    ctx.fillStyle = '#cfa24d';
    drawRoundedRect(ctx, wx + halfW - 22, wy + wh * 0.5 - 5, 44, 10, 3);
    ctx.fill();
    ctx.strokeStyle = '#4f3510';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = '#ffe59b';
    ctx.beginPath();
    ctx.arc(wx + halfW - 14, wy + wh * 0.5, 2, 0, Math.PI * 2);
    ctx.arc(wx + halfW + 14, wy + wh * 0.5, 2, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Shutters folded open against the cottage wall flanking the window
    drawShutterLeaf(wx - 58, wy - 2, 52, wh + 4, 470, false);
    drawShutterLeaf(wx + ww + 6, wy - 2, 52, wh + 4, 485, true);
  }

  // Warm linen valance & cloth curtain trim along window top
  ctx.save();
  const valGrad = ctx.createLinearGradient(wx - 16, wy - 18, wx - 16, wy + 12);
  valGrad.addColorStop(0, '#7c3127');
  valGrad.addColorStop(0.65, '#5f221b');
  valGrad.addColorStop(1, '#3e1410');
  ctx.fillStyle = valGrad;
  ctx.beginPath();
  ctx.moveTo(wx - 18, wy - 14);
  ctx.lineTo(wx + ww + 18, wy - 14);
  ctx.lineTo(wx + ww + 18, wy + 4);
  for (let sx = wx + ww + 18; sx >= wx - 18; sx -= 42) {
    ctx.quadraticCurveTo(sx - 21, wy + 16, Math.max(wx - 18, sx - 42), wy + 4);
  }
  ctx.closePath();
  ctx.fill();
  // Woven gold trim along valance hem
  ctx.strokeStyle = 'rgba(232, 188, 104, 0.55)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // Wooden curtain rod
  ctx.fillStyle = '#3b2416';
  ctx.fillRect(wx - 24, wy - 18, ww + 48, 6);
  ctx.fillStyle = '#c89a44';
  ctx.beginPath();
  ctx.arc(wx - 24, wy - 15, 5, 0, Math.PI * 2);
  ctx.arc(wx + ww + 24, wy - 15, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Deep timber sill
  ctx.fillStyle = '#4e311f';
  ctx.fillRect(wx - 16, wy + wh + 2, ww + 32, 12);
  ctx.fillStyle = shuttersClosed
    ? 'rgba(255, 206, 134, 0.16)'
    : flash > 0.08
      ? 'rgba(180, 215, 255, 0.35)'
      : 'rgba(145, 185, 225, 0.16)';
  ctx.fillRect(wx - 14, wy + wh + 2, ww + 28, 3);

  // Cool moonlight / lightning spill onto cottage floor from window (suppressed when shutters closed)
  if (!shuttersClosed) {
    ctx.save();
    ctx.fillStyle = `rgba(110, 165, 225, ${(0.075 + flash * 0.18).toFixed(3)})`;
    ctx.beginPath();
    ctx.moveTo(wx, wy + wh + 14);
    ctx.lineTo(wx + ww, wy + wh + 14);
    ctx.lineTo(wx + ww + 58, 520);
    ctx.lineTo(wx - 36, 520);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // 4. Cast-Iron Stove (Hotspot: 372, 242, 118, 184)
  // Stovepipe rising to ceiling
  const pipeGrad = ctx.createLinearGradient(418, 0, 446, 0);
  pipeGrad.addColorStop(0, '#10141c');
  pipeGrad.addColorStop(0.45, '#30394a');
  pipeGrad.addColorStop(1, '#0d1016');
  ctx.fillStyle = pipeGrad;
  ctx.fillRect(418, 40, 28, 214);
  ctx.fillStyle = '#3d4759';
  ctx.fillRect(415, 155, 34, 6);

  // Stronger stove firelight pool on floor & hearth
  const stovePool = ctx.createRadialGradient(432, 424, 14, 432, 438, 215 * flicker);
  stovePool.addColorStop(0, `rgba(255, 164, 62, ${(0.48 * flicker).toFixed(3)})`);
  stovePool.addColorStop(0.42, `rgba(245, 118, 34, ${(0.24 * flicker).toFixed(3)})`);
  stovePool.addColorStop(1, 'rgba(240, 100, 20, 0)');
  ctx.fillStyle = stovePool;
  ctx.beginPath();
  ctx.ellipse(432, 446, 215, 72, 0, 0, Math.PI * 2);
  ctx.fill();

  // Stove body
  const stoveGrad = ctx.createLinearGradient(382, 250, 482, 420);
  stoveGrad.addColorStop(0, '#2c3240');
  stoveGrad.addColorStop(0.5, '#191e27');
  stoveGrad.addColorStop(1, '#0e1118');
  drawRoundedRect(ctx, 384, 256, 96, 152, 6);
  ctx.fillStyle = stoveGrad;
  ctx.fill();
  ctx.strokeStyle = '#3e4759';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Stove top plate & claw feet
  ctx.fillStyle = '#2e3543';
  drawRoundedRect(ctx, 376, 250, 112, 12, 4);
  ctx.fill();
  ctx.fillStyle = '#151922';
  ctx.fillRect(390, 408, 12, 18);
  ctx.fillRect(462, 408, 12, 18);

  // Copper kettle steaming on stove
  const ketGrad = ctx.createLinearGradient(440, 222, 476, 250);
  ketGrad.addColorStop(0, '#8c441c');
  ketGrad.addColorStop(0.5, '#ee9e4d');
  ketGrad.addColorStop(1, '#753816');
  ctx.fillStyle = ketGrad;
  ctx.beginPath();
  ctx.ellipse(456, 240, 18, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#4a240e';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(456, 232, 13, Math.PI, Math.PI * 2);
  ctx.stroke();
  // Gentle rising steam wisps
  ctx.strokeStyle = 'rgba(235, 228, 220, 0.28)';
  ctx.lineWidth = 2;
  for (let s = 0; s < 3; s += 1) {
    const sy = 224 - ((t * 18 + s * 14) % 40);
    const sx = 472 + Math.sin(t * 2.5 + s * 2) * 5;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.quadraticCurveTo(sx + 4, sy - 8, sx - 2, sy - 16);
    ctx.stroke();
  }

  // Glowing firebox grate
  const fireGrad = ctx.createRadialGradient(432, 356, 4, 432, 356, 38);
  fireGrad.addColorStop(0, '#fff6be');
  fireGrad.addColorStop(0.45, '#ff9c34');
  fireGrad.addColorStop(1, '#b83212');
  drawRoundedRect(ctx, 404, 336, 56, 38, 4);
  ctx.fillStyle = fireGrad;
  ctx.fill();
  // Cast-iron grate bars
  ctx.fillStyle = '#151820';
  for (let gx = 414; gx <= 450; gx += 12) {
    ctx.fillRect(gx, 336, 3.5, 38);
  }
  ctx.strokeStyle = '#3b4354';
  ctx.lineWidth = 2.5;
  drawRoundedRect(ctx, 404, 336, 56, 38, 4);
  ctx.stroke();

  // 5. Keeper's Painting (Hotspot: 540, 108, 184, 134)
  ctx.save();
  ctx.translate(632, 175);
  // Wall shadow behind painting
  ctx.fillStyle = 'rgba(6, 4, 3, 0.5)';
  ctx.fillRect(-84, -56, 172, 120);

  if (state.flags.paintingExamined && !state.flags.hasBrassKey) {
    // Dark recessed wall nook + gleaming Brass Key
    ctx.fillStyle = '#100c12';
    ctx.fillRect(-34, -26, 68, 52);
    ctx.strokeStyle = '#38271b';
    ctx.lineWidth = 3;
    ctx.strokeRect(-34, -26, 68, 52);
    // Brass hook & key
    drawItemIcon(ctx, 'brass_key', 0, 2, 0.88);
    // Painting swung aside
    ctx.translate(48, -16);
    ctx.rotate(0.24);
  } else if (!state.flags.paintingExamined) {
    // Subtly crooked before examination (matches Mira's clue!)
    ctx.rotate(-0.045);
  }

  // Painted dawn seascape inside ornate frame
  const pSky = ctx.createLinearGradient(0, -56, 0, 56);
  pSky.addColorStop(0, '#1e3c5e');
  pSky.addColorStop(0.5, '#8c655c');
  pSky.addColorStop(0.75, '#f0b868');
  pSky.addColorStop(1, '#1a354d');
  ctx.fillStyle = pSky;
  ctx.fillRect(-80, -54, 160, 108);

  // Miniature cliff + lighthouse + golden beam in painting
  ctx.fillStyle = 'rgba(255, 224, 140, 0.45)';
  ctx.beginPath();
  ctx.moveTo(-26, -12);
  ctx.lineTo(78, -38);
  ctx.lineTo(78, 16);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#182436';
  ctx.beginPath();
  ctx.moveTo(-80, 54);
  ctx.lineTo(-80, 14);
  ctx.lineTo(-14, 24);
  ctx.lineTo(12, 54);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#e8dfd0';
  ctx.fillRect(-33, -18, 13, 38);
  ctx.fillStyle = '#b43e30';
  ctx.fillRect(-33, -6, 13, 8);
  ctx.fillStyle = '#fff0a8';
  ctx.beginPath();
  ctx.arc(-26.5, -20, 5, 0, Math.PI * 2);
  ctx.fill();

  // Ornate gilded wood frame
  const frameGrad = ctx.createLinearGradient(-84, -58, 84, 58);
  frameGrad.addColorStop(0, '#d8ac54');
  frameGrad.addColorStop(0.5, '#8c6222');
  frameGrad.addColorStop(1, '#c69842');
  ctx.strokeStyle = frameGrad;
  ctx.lineWidth = 9;
  ctx.strokeRect(-82, -56, 164, 112);
  ctx.strokeStyle = '#472f10';
  ctx.lineWidth = 1.6;
  ctx.strokeRect(-86, -60, 172, 120);
  ctx.restore();

  // 6. Oak Table (Hotspot: 506, 344, 232, 112)
  // Table shadow on floor
  ctx.fillStyle = 'rgba(8, 5, 4, 0.45)';
  ctx.beginPath();
  ctx.ellipse(622, 452, 118, 14, 0, 0, Math.PI * 2);
  ctx.fill();

  // Legs
  ctx.fillStyle = '#3f2718';
  ctx.fillRect(528, 376, 16, 74);
  ctx.fillRect(700, 376, 16, 74);
  ctx.fillStyle = '#2d1b10';
  ctx.fillRect(544, 388, 156, 10);

  // Tabletop with warm oak grain & bevel highlight
  const tblGrad = ctx.createLinearGradient(508, 354, 508, 380);
  tblGrad.addColorStop(0, '#8d5f3b');
  tblGrad.addColorStop(0.5, '#664025');
  tblGrad.addColorStop(1, '#412817');
  drawRoundedRect(ctx, 508, 354, 228, 24, 4);
  ctx.fillStyle = tblGrad;
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 224, 162, 0.28)';
  ctx.fillRect(512, 355, 220, 3);

  // Prominent Open Keeper's Logbook on desk (leather cover, ruled pages, ribbon bookmark, inkwell & quill)
  ctx.save();
  ctx.translate(656, 348);
  // Book drop shadow on table
  ctx.fillStyle = 'rgba(12, 6, 3, 0.45)';
  ctx.fillRect(-46, 4, 92, 7);
  // Rich oxblood leather cover boards with brass corner clasps
  ctx.fillStyle = '#5e2319';
  drawRoundedRect(ctx, -46, -6, 92, 14, 2);
  ctx.fill();
  ctx.strokeStyle = '#33120c';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = '#d4a64a';
  ctx.fillRect(-46, -6, 6, 5);
  ctx.fillRect(40, -6, 6, 5);
  ctx.fillRect(-46, 3, 6, 5);
  ctx.fillRect(40, 3, 6, 5);
  // Thick stacked parchment page block
  ctx.fillStyle = '#d8c7a2';
  ctx.fillRect(-41, -3, 82, 10);
  // Open arched cream pages
  const pageGrad = ctx.createLinearGradient(-40, -14, 40, 4);
  pageGrad.addColorStop(0, '#f7ecd0');
  pageGrad.addColorStop(0.47, '#efe0b8');
  pageGrad.addColorStop(0.5, '#b89f72');
  pageGrad.addColorStop(0.53, '#f2e4c2');
  pageGrad.addColorStop(1, '#faf0d7');
  ctx.fillStyle = pageGrad;
  ctx.beginPath();
  ctx.moveTo(-40, 3);
  ctx.quadraticCurveTo(-20, -14, 0, -2);
  ctx.quadraticCurveTo(20, -14, 40, 3);
  ctx.lineTo(40, 7);
  ctx.lineTo(-40, 7);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(104, 76, 44, 0.55)';
  ctx.lineWidth = 1;
  ctx.stroke();
  // Ruled handwritten ink lines on both pages
  ctx.strokeStyle = 'rgba(64, 44, 28, 0.52)';
  ctx.lineWidth = 1;
  for (let ln = 0; ln < 3; ln += 1) {
    const ly = -4 + ln * 3;
    ctx.beginPath();
    ctx.moveTo(-33, ly);
    ctx.lineTo(-8, ly + 1);
    ctx.moveTo(8, ly + 1);
    ctx.lineTo(31, ly);
    ctx.stroke();
  }
  // Crimson ribbon bookmark draping over front table edge
  ctx.fillStyle = '#a82c24';
  ctx.beginPath();
  ctx.moveTo(-2, 4);
  ctx.lineTo(3, 4);
  ctx.lineTo(5, 22);
  ctx.lineTo(0.5, 18);
  ctx.lineTo(-3, 22);
  ctx.closePath();
  ctx.fill();
  // Brass-capped glass inkwell & feather quill on right side
  ctx.fillStyle = '#1d2734';
  drawRoundedRect(ctx, 48, -6, 12, 12, 2);
  ctx.fill();
  ctx.fillStyle = '#c89a44';
  ctx.fillRect(50, -9, 8, 3);
  // Feather quill resting in inkwell
  ctx.strokeStyle = '#f5ead2';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(54, -8);
  ctx.quadraticCurveTo(60, -22, 68, -32);
  ctx.stroke();
  ctx.fillStyle = 'rgba(248, 238, 212, 0.85)';
  ctx.beginPath();
  ctx.moveTo(57, -15);
  ctx.quadraticCurveTo(67, -20, 69, -32);
  ctx.quadraticCurveTo(60, -27, 57, -15);
  ctx.fill();
  ctx.restore();

  // Small brass table candle with stronger warm glow pool
  ctx.fillStyle = '#c89b44';
  ctx.fillRect(524, 346, 16, 8);
  ctx.fillStyle = '#f5ecd8';
  ctx.fillRect(528, 326, 8, 20);
  const candleGlow = ctx.createRadialGradient(532, 320, 2, 532, 326, 78 * flicker);
  candleGlow.addColorStop(0, 'rgba(255, 248, 198, 0.96)');
  candleGlow.addColorStop(0.28, 'rgba(255, 194, 88, 0.48)');
  candleGlow.addColorStop(0.62, 'rgba(245, 152, 48, 0.16)');
  candleGlow.addColorStop(1, 'rgba(255, 150, 45, 0)');
  ctx.fillStyle = candleGlow;
  ctx.beginPath();
  ctx.arc(532, 324, 78 * flicker, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff5b8';
  ctx.beginPath();
  ctx.ellipse(532, 321, 3.2, 6.2, 0, 0, Math.PI * 2);
  ctx.fill();

  // Matches box on table if not taken
  if (!state.flags.hasMatches) {
    drawItemIcon(ctx, 'matches', 586, 341, 0.74);
  }

  // 7. Brass Shelf (Hotspot: 786, 152, 192, 132)
  // Scrolled brass brackets
  ctx.strokeStyle = '#b48738';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(812, 266);
  ctx.quadraticCurveTo(812, 290, 796, 292);
  ctx.moveTo(952, 266);
  ctx.quadraticCurveTo(952, 290, 968, 292);
  ctx.stroke();

  // Heavy timber shelf plank
  const shGrad = ctx.createLinearGradient(786, 250, 786, 268);
  shGrad.addColorStop(0, '#855936');
  shGrad.addColorStop(1, '#4d301c');
  drawRoundedRect(ctx, 786, 250, 192, 17, 3);
  ctx.fillStyle = shGrad;
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 224, 165, 0.2)';
  ctx.fillRect(790, 251, 184, 2.5);

  // Decorative jars, seashells, coiled wicks on shelf
  // Amber bottle left
  ctx.fillStyle = 'rgba(180, 118, 42, 0.85)';
  drawRoundedRect(ctx, 804, 212, 22, 38, 5);
  ctx.fill();
  ctx.fillRect(810, 202, 10, 12);
  ctx.fillStyle = 'rgba(255, 232, 180, 0.35)';
  ctx.fillRect(808, 216, 4, 28);
  // Seashell & brass spyglass right
  ctx.fillStyle = '#d9c5a3';
  ctx.beginPath();
  ctx.arc(938, 244, 10, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#c89b44';
  ctx.fillRect(916, 240, 48, 9);

  // Oil Can on shelf if not taken
  if (!state.flags.hasOilCan) {
    drawItemIcon(ctx, 'oil_can', 874, 231, 0.84);
  }

  // 8. Sable the Cat (Hotspot: 816, 372, 118, 80)
  const catBreath = Math.sin(t * 2.0) * 1.4;
  const tailWag = Math.sin(t * 2.8) * 6;
  ctx.save();
  ctx.translate(876, 428);

  // Patchwork quilted cushion with fabric texture & tassels
  const cushGrad = ctx.createRadialGradient(0, 6, 8, 0, 8, 56);
  cushGrad.addColorStop(0, '#963f33');
  cushGrad.addColorStop(1, '#4c1d18');
  ctx.fillStyle = cushGrad;
  ctx.beginPath();
  ctx.ellipse(0, 8, 54, 19, 0, 0, Math.PI * 2);
  ctx.fill();
  // Quilted fabric cross-stitching on cushion
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(0, 8, 52, 17, 0, 0, Math.PI * 2);
  ctx.clip();
  ctx.strokeStyle = 'rgba(235, 192, 122, 0.25)';
  ctx.lineWidth = 1;
  ctx.setLineDash([3, 3]);
  for (let q = -44; q <= 44; q += 18) {
    ctx.beginPath();
    ctx.moveTo(q - 12, -10);
    ctx.lineTo(q + 14, 28);
    ctx.moveTo(q + 12, -10);
    ctx.lineTo(q - 14, 28);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  ctx.restore();
  ctx.strokeStyle = '#d4a252';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.ellipse(0, 8, 54, 19, 0, 0, Math.PI * 2);
  ctx.stroke();
  // Gold corner tassels
  ctx.fillStyle = '#d4a252';
  ctx.beginPath();
  ctx.arc(-55, 9, 3.2, 0, Math.PI * 2);
  ctx.arc(55, 9, 3.2, 0, Math.PI * 2);
  ctx.fill();

  // Curled tail
  ctx.strokeStyle = '#181a24';
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(28, 2);
  ctx.quadraticCurveTo(46, -4 + tailWag * 0.5, 36, -18 + tailWag);
  ctx.stroke();

  // Glossy midnight-black curled body
  const catGrad = ctx.createRadialGradient(-8, -10, 4, 2, -2, 42);
  catGrad.addColorStop(0, '#303446');
  catGrad.addColorStop(1, '#12131a');
  ctx.fillStyle = catGrad;
  ctx.beginPath();
  ctx.ellipse(4, -2 - catBreath * 0.4, 36, 20 + catBreath * 0.4, 0, 0, Math.PI * 2);
  ctx.fill();

  // Head & pointed ears
  ctx.fillStyle = '#181a24';
  ctx.beginPath();
  ctx.arc(-26, -14, 15, 0, Math.PI * 2);
  ctx.fill();
  // Ears
  ctx.beginPath();
  ctx.moveTo(-38, -22);
  ctx.lineTo(-35, -36);
  ctx.lineTo(-26, -26);
  ctx.moveTo(-24, -26);
  ctx.lineTo(-16, -36);
  ctx.lineTo(-13, -22);
  ctx.fill();
  // Golden amber eyes (blink periodically)
  const blink = (t % 5.2) > 5.0;
  ctx.fillStyle = '#f8c852';
  if (blink) {
    ctx.strokeStyle = '#f8c852';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-34, -15);
    ctx.lineTo(-29, -15);
    ctx.moveTo(-23, -15);
    ctx.lineTo(-18, -15);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.ellipse(-31.5, -15, 3.2, 2.5, 0, 0, Math.PI * 2);
    ctx.ellipse(-20.5, -15, 3.2, 2.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#12131a';
    ctx.fillRect(-32.2, -17, 1.4, 4);
    ctx.fillRect(-21.2, -17, 1.4, 4);
  }
  ctx.restore();

  // 9. Storm Door (Hotspot: 1034, 142, 156, 302)
  // Door casing
  ctx.fillStyle = '#2d1c12';
  ctx.fillRect(1034, 144, 156, 294);
  // Planked oak door
  drawWoodPlanksVertical(ctx, 1044, 154, 136, 282, 4, { h: 24, s: 36, l: 20 }, 310);
  // Wrought-iron strap hinges
  ctx.fillStyle = '#1b1f29';
  ctx.fillRect(1124, 198, 56, 12);
  ctx.fillRect(1124, 366, 56, 12);
  // Brass doorknob & plate
  ctx.fillStyle = '#a87d32';
  ctx.fillRect(1058, 282, 16, 36);
  ctx.fillStyle = '#f0c864';
  ctx.beginPath();
  ctx.arc(1066, 300, 7, 0, Math.PI * 2);
  ctx.fill();
  // Thin sliver of cold storm light under threshold
  ctx.fillStyle = `rgba(120, 180, 235, ${(0.22 + flash * 0.35).toFixed(3)})`;
  ctx.fillRect(1044, 434, 136, 4);

  // 10. Hanging Brass Ceiling Lantern & Stronger Warm Volumetric Glow Pools
  ctx.strokeStyle = '#2a221c';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(632, 0);
  ctx.lineTo(632, 62);
  ctx.stroke();
  ctx.fillStyle = '#b98938';
  ctx.beginPath();
  ctx.moveTo(600, 72);
  ctx.lineTo(632, 54);
  ctx.lineTo(664, 72);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#f5d27e';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(604, 72);
  ctx.lineTo(660, 72);
  ctx.stroke();
  ctx.fillStyle = '#fff5c8';
  ctx.beginPath();
  ctx.arc(632, 75, 9, 0, Math.PI * 2);
  ctx.fill();

  // Layered warm overhead cone + room & floor bounce glow pools
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  const warmBoost = shuttersClosed ? 1.15 : 1.0;

  // Concentrated downward lamp cone over painting & desk
  const lampCone = ctx.createLinearGradient(632, 74, 632, 470);
  lampCone.addColorStop(0, `rgba(255, 234, 160, ${(0.36 * flicker * warmBoost).toFixed(3)})`);
  lampCone.addColorStop(0.55, `rgba(255, 192, 92, ${(0.14 * flicker * warmBoost).toFixed(3)})`);
  lampCone.addColorStop(1, 'rgba(245, 160, 62, 0)');
  ctx.fillStyle = lampCone;
  ctx.beginPath();
  ctx.moveTo(604, 74);
  ctx.lineTo(660, 74);
  ctx.lineTo(860, 475);
  ctx.lineTo(404, 475);
  ctx.closePath();
  ctx.fill();

  // Broad warm ambient lantern pool across cottage
  const roomGlow = ctx.createRadialGradient(632, 96, 18, 632, 240, 610 * flicker);
  roomGlow.addColorStop(0, `rgba(255, 222, 134, ${(0.44 * flicker * warmBoost).toFixed(3)})`);
  roomGlow.addColorStop(0.45, `rgba(242, 164, 76, ${(0.19 * flicker * warmBoost).toFixed(3)})`);
  roomGlow.addColorStop(1, 'rgba(200, 120, 40, 0)');
  ctx.fillStyle = roomGlow;
  ctx.fillRect(0, 0, VIEW.width, HUD.sceneHeight);

  // Warm tabletop & rug bounce pool
  const tableBounce = ctx.createRadialGradient(622, 420, 16, 622, 456, 260 * flicker);
  tableBounce.addColorStop(0, `rgba(255, 204, 112, ${(0.22 * flicker * warmBoost).toFixed(3)})`);
  tableBounce.addColorStop(1, 'rgba(240, 150, 56, 0)');
  ctx.fillStyle = tableBounce;
  ctx.beginPath();
  ctx.ellipse(622, 464, 260, 82, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Floating warm dust motes in lamplight
  ctx.fillStyle = 'rgba(255, 232, 172, 0.44)';
  for (let i = 0; i < 22; i += 1) {
    const mx = 220 + hash01(600 + i) * 820 + Math.sin(t * 0.6 + i) * 14;
    const my = 90 + hash01(640 + i) * 320 + Math.cos(t * 0.5 + i * 1.3) * 10;
    ctx.beginPath();
    ctx.arc(mx, my, 1.3 + (i % 3) * 0.5, 0, Math.PI * 2);
    ctx.fill();
  }

  drawSceneVignette(ctx, HUD.sceneHeight, shuttersClosed ? 0.46 : 0.42);
}

// ---------------------------------------------------------------------------
// SCENE 2: Storm Cliff Path at Night
// ---------------------------------------------------------------------------

function drawCliffScene(ctx, state) {
  const t = state.time || 0;
  const detFlash = state.flags.lampLit ? 0 : computeDeterministicStormFlash(state.seed, t);
  const flash = Math.max(state.lightning.alpha || 0, detFlash);
  const flicker = 0.92 + Math.sin(t * 7.8) * 0.04 + Math.sin(t * 14.3) * 0.03;

  // 1. Layered stormy night sky
  const sky = ctx.createLinearGradient(0, 0, 0, 360);
  sky.addColorStop(0, flash > 0.08 ? '#223a5e' : '#060d19');
  sky.addColorStop(0.55, flash > 0.08 ? '#3b5d88' : '#112238');
  sky.addColorStop(1, flash > 0.08 ? '#2e4d70' : '#1d3650');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW.width, 360);

  // Moon peeking behind storm clouds
  const moonGlow = ctx.createRadialGradient(545, 96, 10, 545, 96, 125);
  moonGlow.addColorStop(0, 'rgba(218, 236, 255, 0.45)');
  moonGlow.addColorStop(0.4, 'rgba(130, 175, 220, 0.16)');
  moonGlow.addColorStop(1, 'rgba(80, 120, 170, 0)');
  ctx.fillStyle = moonGlow;
  ctx.beginPath();
  ctx.arc(545, 96, 125, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#dfeeff';
  ctx.beginPath();
  ctx.arc(545, 96, 20, 0, Math.PI * 2);
  ctx.fill();

  // Layered storm clouds drifting slowly (bellies brighten during lightning)
  const drift = (t * 8) % 240;
  const cloudRim = flash > 0.08
    ? `rgba(215, 236, 255, ${(0.22 + flash * 0.42).toFixed(3)})`
    : 'rgba(155, 195, 232, 0.16)';
  drawCloudBank(ctx, 210 - drift * 0.3, 86, 175, 48, '#0c1829', cloudRim, 21);
  drawCloudBank(ctx, 520 - drift * 0.2, 118, 210, 54, '#102036', cloudRim, 29);
  drawCloudBank(ctx, 840 - drift * 0.25, 92, 195, 50, '#0b1626', cloudRim, 37);

  if (flash > 0.08) {
    const boltSeed = 13 + ((state.seed | 0) || 1) * 7 + Math.floor(t / 7.5) * 19;
    const boltX = 360 + hash01(boltSeed) * 260;
    drawLightningBolt(ctx, boltX, 12, 235, flash, boltSeed);
  }

  // 2. Churning night sea & foam
  const seaGrad = ctx.createLinearGradient(0, 275, 0, 445);
  seaGrad.addColorStop(0, flash > 0.08 ? '#18334e' : '#0d1f33');
  seaGrad.addColorStop(0.55, '#133049');
  seaGrad.addColorStop(1, '#091826');
  ctx.fillStyle = seaGrad;
  ctx.fillRect(0, 275, VIEW.width, 175);

  // Distant struggling cargo brig on horizon
  drawCargoShip(ctx, 485 - state.shipProgress * 45, 294, 0.44, {
    lit: state.flags.lampLit,
    time: t,
  });

  // Animated wave crests & whitecaps
  for (let row = 0; row < 5; row += 1) {
    const wy = 296 + row * 24;
    ctx.strokeStyle = `rgba(138, 198, 218, ${(0.14 + row * 0.045 + flash * 0.12).toFixed(3)})`;
    ctx.lineWidth = 1.6 + row * 0.35;
    ctx.beginPath();
    for (let wx = 0; wx <= VIEW.width; wx += 48) {
      const oy = Math.sin(wx * 0.018 + t * (1.8 + row * 0.3) + row) * (3.5 + row);
      if (wx === 0) ctx.moveTo(wx, wy + oy);
      else ctx.lineTo(wx, wy + oy);
    }
    ctx.stroke();
  }

  // Jagged black reef teeth with wet specular rims & crashing sea-foam
  ctx.fillStyle = '#0d141e';
  ctx.beginPath();
  ctx.moveTo(310, 392);
  ctx.lineTo(352, 344);
  ctx.lineTo(395, 376);
  ctx.lineTo(438, 350);
  ctx.lineTo(476, 398);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = `rgba(175, 218, 245, ${(0.28 + flash * 0.38).toFixed(3)})`;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(324, 376);
  ctx.lineTo(352, 344);
  ctx.lineTo(372, 359);
  ctx.moveTo(418, 362);
  ctx.lineTo(438, 350);
  ctx.lineTo(454, 370);
  ctx.stroke();
  // Crashing foam spray
  ctx.fillStyle = 'rgba(204, 234, 245, 0.5)';
  for (let f = 0; f < 9; f += 1) {
    const fx = 330 + f * 18 + Math.sin(t * 3 + f) * 5;
    const fy = 384 - Math.abs(Math.sin(t * 2.4 + f * 1.1)) * 12;
    ctx.beginPath();
    ctx.arc(fx, fy, 4 + (f % 3) * 2.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // 3. Basalt cliff shelf & wet cobbled path
  const cliffGrad = ctx.createLinearGradient(0, 412, 0, 560);
  cliffGrad.addColorStop(0, '#2c384a');
  cliffGrad.addColorStop(0.35, '#1d2431');
  cliffGrad.addColorStop(1, '#111620');
  ctx.fillStyle = cliffGrad;
  ctx.beginPath();
  ctx.moveTo(0, 422);
  ctx.quadraticCurveTo(310, 410, 620, 424);
  ctx.quadraticCurveTo(940, 412, VIEW.width, 418);
  ctx.lineTo(VIEW.width, 560);
  ctx.lineTo(0, 560);
  ctx.closePath();
  ctx.fill();

  // Wet basalt rim highlight catching storm sky & lightning
  ctx.strokeStyle = `rgba(162, 206, 238, ${(0.32 + flash * 0.36).toFixed(3)})`;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(196, 419);
  ctx.quadraticCurveTo(420, 412, 620, 424);
  ctx.quadraticCurveTo(790, 417, 922, 416);
  ctx.stroke();

  // Wet stone path highlight + rain-slicked sheen streaks
  ctx.fillStyle = `rgba(130, 175, 215, ${(0.13 + flash * 0.14).toFixed(3)})`;
  ctx.beginPath();
  ctx.moveTo(140, 456);
  ctx.quadraticCurveTo(560, 438, 1020, 454);
  ctx.lineTo(1060, 514);
  ctx.quadraticCurveTo(560, 500, 110, 518);
  ctx.closePath();
  ctx.fill();

  // Stepping stones along path with wet top specular glints
  for (let i = 0; i < 12; i += 1) {
    const sx = 190 + i * 74 + (hash01(700 + i) - 0.5) * 18;
    const sy = 468 + (hash01(720 + i) - 0.5) * 22;
    const rot = (hash01(740 + i) - 0.5) * 0.2;
    ctx.fillStyle = 'rgba(48, 62, 80, 0.55)';
    ctx.beginPath();
    ctx.ellipse(sx, sy, 24, 8, rot, 0, Math.PI * 2);
    ctx.fill();
    // Wet rock catchlight (warm near porch/path lantern, cool silver elsewhere)
    const nearPathLantern = Math.abs(sx - 664) < 135;
    const nearPorch = sx < 245;
    ctx.strokeStyle = nearPathLantern || nearPorch
      ? 'rgba(255, 214, 132, 0.34)'
      : `rgba(182, 222, 248, ${(0.26 + flash * 0.3).toFixed(3)})`;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(sx, sy - 1.5, 19, 5, rot, Math.PI * 1.1, Math.PI * 1.9);
    ctx.stroke();
  }

  // Wet basalt facet streaks in foreground rock
  ctx.strokeStyle = `rgba(148, 194, 228, ${(0.18 + flash * 0.22).toFixed(3)})`;
  ctx.lineWidth = 1.6;
  for (let r = 0; r < 9; r += 1) {
    const rx = 120 + hash01(760 + r) * 1020;
    const ry = 516 + hash01(780 + r) * 32;
    ctx.beginPath();
    ctx.moveTo(rx, ry);
    ctx.lineTo(rx + 28 + (r % 3) * 14, ry - 2);
    ctx.stroke();
  }

  // Wind-bent coastal grass tufts
  ctx.strokeStyle = '#243c38';
  ctx.lineWidth = 2;
  for (let g = 0; g < 18; g += 1) {
    const gx = 200 + hash01(800 + g) * 740;
    const gy = 424 + hash01(830 + g) * 18;
    const bend = -10 - Math.sin(t * 5.2 + g) * 5;
    ctx.beginPath();
    ctx.moveTo(gx, gy);
    ctx.quadraticCurveTo(gx + bend * 0.5, gy - 12, gx + bend, gy - 18);
    ctx.stroke();
  }

  // 4. Cottage Exterior Left (Hotspot: 42, 196, 148, 266)
  // Stone cottage wall & pitched slate roof
  ctx.fillStyle = '#2d282c';
  ctx.fillRect(0, 152, 196, 296);
  ctx.fillStyle = '#1b1d26';
  ctx.beginPath();
  ctx.moveTo(0, 156);
  ctx.lineTo(105, 88);
  ctx.lineTo(212, 166);
  ctx.lineTo(0, 166);
  ctx.closePath();
  ctx.fill();
  // Wet slate roof rim sheen
  ctx.strokeStyle = `rgba(170, 210, 240, ${(0.24 + flash * 0.28).toFixed(3)})`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(105, 88);
  ctx.lineTo(210, 165);
  ctx.stroke();
  // Warm cottage door
  drawWoodPlanksVertical(ctx, 56, 206, 122, 240, 4, { h: 25, s: 38, l: 22 }, 410);
  ctx.strokeStyle = '#23160f';
  ctx.lineWidth = 5;
  ctx.strokeRect(56, 206, 122, 240);
  // Warm glowing porch lantern above door
  const porchGlow = ctx.createRadialGradient(116, 188, 4, 116, 224, 136 * flicker);
  porchGlow.addColorStop(0, 'rgba(255, 218, 128, 0.78)');
  porchGlow.addColorStop(0.5, 'rgba(245, 168, 68, 0.24)');
  porchGlow.addColorStop(1, 'rgba(245, 150, 50, 0)');
  ctx.fillStyle = porchGlow;
  ctx.beginPath();
  ctx.arc(116, 208, 136 * flicker, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffe9a8';
  ctx.fillRect(110, 180, 12, 15);

  // 5. Weathered Signpost (Hotspot: 264, 248, 112, 184)
  ctx.save();
  ctx.translate(320, 428);
  ctx.rotate(0.03);
  ctx.fillStyle = '#3d2c20';
  ctx.fillRect(-7, -172, 14, 172);
  // Directional carved sign board
  ctx.fillStyle = '#573d29';
  ctx.beginPath();
  ctx.moveTo(-54, -152);
  ctx.lineTo(42, -152);
  ctx.lineTo(58, -132);
  ctx.lineTo(42, -112);
  ctx.lineTo(-54, -112);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#26180f';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#d9c5a2';
  ctx.font = `700 11px ${SERIF}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('TOWER ▸', 0, -132);
  ctx.textAlign = 'left';
  ctx.restore();

  // 6. Tide Pool (Hotspot: 432, 430, 212, 78)
  const poolGrad = ctx.createRadialGradient(538, 468, 12, 538, 468, 102);
  poolGrad.addColorStop(0, flash > 0.08 ? '#4c8ea6' : '#2c687c');
  poolGrad.addColorStop(0.65, '#173b4f');
  poolGrad.addColorStop(1, '#0e202e');
  ctx.fillStyle = poolGrad;
  ctx.beginPath();
  ctx.ellipse(538, 468, 98, 28, 0, 0, Math.PI * 2);
  ctx.fill();
  // Sea-foam rim & raindrop ripples
  ctx.strokeStyle = 'rgba(178, 224, 238, 0.42)';
  ctx.lineWidth = 2;
  ctx.stroke();
  for (let r = 0; r < 3; r += 1) {
    const phase = ((t * 1.4 + r * 0.33) % 1);
    const rx = 500 + r * 36;
    const ry = 466 + (r % 2) * 5;
    ctx.strokeStyle = `rgba(205, 238, 250, ${((1 - phase) * 0.48).toFixed(3)})`;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(rx, ry, 4 + phase * 22, 1.5 + phase * 6.5, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // 7. Supply Crates (Hotspot: 676, 320, 178, 122)
  // Back crate
  drawWoodPlanksHorizontal(ctx, 684, 336, 92, 92, 5, { h: 28, s: 34, l: 25 }, 500);
  ctx.strokeStyle = '#2d1e12';
  ctx.lineWidth = 3;
  ctx.strokeRect(684, 336, 92, 92);
  ctx.beginPath();
  ctx.moveTo(684, 336);
  ctx.lineTo(776, 428);
  ctx.stroke();

  // Front crate
  drawWoodPlanksHorizontal(ctx, 760, 360, 86, 72, 4, { h: 26, s: 32, l: 22 }, 520);
  ctx.strokeStyle = '#26180f';
  ctx.lineWidth = 3;
  ctx.strokeRect(760, 360, 86, 72);

  // Oiled canvas tarp draped over corner with wet sheen
  ctx.fillStyle = '#33464b';
  ctx.beginPath();
  ctx.moveTo(678, 336);
  ctx.quadraticCurveTo(732, 326, 782, 344);
  ctx.lineTo(772, 376);
  ctx.quadraticCurveTo(724, 368, 676, 378);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(175, 215, 232, 0.3)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(684, 338);
  ctx.quadraticCurveTo(732, 329, 776, 345);
  ctx.stroke();
  ctx.strokeStyle = '#1b282c';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(678, 336);
  ctx.quadraticCurveTo(732, 326, 782, 344);
  ctx.lineTo(772, 376);
  ctx.quadraticCurveTo(724, 368, 676, 378);
  ctx.closePath();
  ctx.stroke();

  if (!state.flags.hasLensCloth) {
    drawItemIcon(ctx, 'lens_cloth', 734, 338, 0.72);
  }

  // 7b. Path Lantern Post near the Supply Crates (warm storm beacon along cliff)
  ctx.save();
  const postX = 656;
  const postBaseY = 434;
  const lanternSway = Math.sin(t * 3.1) * 0.08;
  // Ground shadow & warm golden bounce pool on wet stone & crates
  const pathFloorGlow = ctx.createRadialGradient(postX + 26, postBaseY + 12, 10, postX + 26, postBaseY + 16, 148 * flicker);
  pathFloorGlow.addColorStop(0, `rgba(255, 198, 96, ${(0.34 * flicker).toFixed(3)})`);
  pathFloorGlow.addColorStop(0.5, `rgba(245, 154, 56, ${(0.14 * flicker).toFixed(3)})`);
  pathFloorGlow.addColorStop(1, 'rgba(240, 140, 44, 0)');
  ctx.fillStyle = pathFloorGlow;
  ctx.beginPath();
  ctx.ellipse(postX + 26, postBaseY + 18, 148, 46, 0, 0, Math.PI * 2);
  ctx.fill();

  // Weathered timber & iron post
  ctx.fillStyle = '#2d2017';
  ctx.fillRect(postX - 5, postBaseY - 142, 10, 142);
  ctx.fillStyle = 'rgba(255, 204, 128, 0.16)';
  ctx.fillRect(postX + 2, postBaseY - 140, 2.5, 136);
  // Iron cross-arm hook extending toward crates
  ctx.strokeStyle = '#1b212b';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(postX - 6, postBaseY - 134);
  ctx.lineTo(postX + 28, postBaseY - 134);
  ctx.lineTo(postX + 28, postBaseY - 124);
  ctx.stroke();

  // Hanging brass storm lantern (swaying gently in the gale)
  ctx.translate(postX + 28, postBaseY - 124);
  ctx.rotate(lanternSway);
  // Wide warm atmospheric halo (screen blend)
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  const lanternHalo = ctx.createRadialGradient(0, 16, 3, 0, 16, 118 * flicker);
  lanternHalo.addColorStop(0, `rgba(255, 246, 192, ${(0.92 * flicker).toFixed(3)})`);
  lanternHalo.addColorStop(0.28, `rgba(255, 198, 92, ${(0.44 * flicker).toFixed(3)})`);
  lanternHalo.addColorStop(0.65, `rgba(240, 148, 48, ${(0.15 * flicker).toFixed(3)})`);
  lanternHalo.addColorStop(1, 'rgba(235, 130, 40, 0)');
  ctx.fillStyle = lanternHalo;
  ctx.beginPath();
  ctx.arc(0, 16, 118 * flicker, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Lantern cap, warm glass pane, iron guard ribs & base
  ctx.fillStyle = '#1b2029';
  ctx.beginPath();
  ctx.moveTo(-11, 5);
  ctx.lineTo(0, -3);
  ctx.lineTo(11, 5);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#fff0ae';
  ctx.fillRect(-7, 5, 14, 18);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.ellipse(0, 15, 3, 5.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#3a2c18';
  ctx.lineWidth = 1.6;
  ctx.strokeRect(-7, 5, 14, 18);
  ctx.beginPath();
  ctx.moveTo(0, 5);
  ctx.lineTo(0, 23);
  ctx.stroke();
  ctx.fillStyle = '#242934';
  ctx.fillRect(-9, 23, 18, 4);
  ctx.restore();

  // 8. Lighthouse Tower Base Right (Hotspot: 960, 166, 172, 288)
  const towerGrad = ctx.createLinearGradient(924, 0, 1210, 0);
  towerGrad.addColorStop(0, '#727c8c');
  towerGrad.addColorStop(0.28, '#cfd6df');
  towerGrad.addColorStop(0.68, '#9fa8b6');
  towerGrad.addColorStop(1, '#586272');
  ctx.fillStyle = towerGrad;
  ctx.beginPath();
  ctx.moveTo(936, 0);
  ctx.lineTo(1204, 0);
  ctx.lineTo(1224, 446);
  ctx.lineTo(918, 446);
  ctx.closePath();
  ctx.fill();

  // Classic crimson lighthouse stripe
  const redGrad = ctx.createLinearGradient(924, 0, 1210, 0);
  redGrad.addColorStop(0, '#5a1d18');
  redGrad.addColorStop(0.32, '#aa362c');
  redGrad.addColorStop(0.7, '#842820');
  redGrad.addColorStop(1, '#471511');
  ctx.fillStyle = redGrad;
  ctx.fillRect(928, 62, 282, 66);

  // Masonry joints
  ctx.strokeStyle = 'rgba(20, 28, 38, 0.16)';
  ctx.lineWidth = 1;
  for (let my = 20; my < 440; my += 24) {
    ctx.beginPath();
    ctx.moveTo(926, my);
    ctx.lineTo(1216, my);
    ctx.stroke();
  }

  // Arched stone doorway & heavy ironbound door
  ctx.fillStyle = '#3c4552';
  ctx.beginPath();
  ctx.moveTo(962, 444);
  ctx.lineTo(962, 224);
  ctx.arc(1046, 224, 84, Math.PI, 0);
  ctx.lineTo(1130, 444);
  ctx.closePath();
  ctx.fill();

  // Door leaf
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(976, 442);
  ctx.lineTo(976, 232);
  ctx.arc(1046, 232, 70, Math.PI, 0);
  ctx.lineTo(1116, 442);
  ctx.closePath();
  ctx.clip();
  if (state.flags.lighthouseUnlocked) {
    // Open dark spiral stairwell with warm hint
    const openGrad = ctx.createLinearGradient(976, 220, 1116, 442);
    openGrad.addColorStop(0, '#141216');
    openGrad.addColorStop(1, '#2b2016');
    ctx.fillStyle = openGrad;
    ctx.fillRect(976, 160, 140, 286);
    ctx.fillStyle = 'rgba(245, 192, 96, 0.22)';
    ctx.fillRect(996, 240, 96, 200);
  } else {
    drawWoodPlanksVertical(ctx, 976, 160, 140, 286, 4, { h: 25, s: 28, l: 18 }, 610);
    // Iron bands & brass lockplate
    ctx.fillStyle = '#181d26';
    ctx.fillRect(976, 260, 140, 12);
    ctx.fillRect(976, 376, 140, 12);
    ctx.fillStyle = '#cfa24d';
    ctx.fillRect(990, 304, 18, 34);
    ctx.fillStyle = '#12161e';
    ctx.beginPath();
    ctx.arc(999, 317, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(997, 319, 4, 9);
  }
  ctx.restore();

  // Door arch trim
  ctx.strokeStyle = '#c89e4c';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(976, 442);
  ctx.lineTo(976, 232);
  ctx.arc(1046, 232, 70, Math.PI, 0);
  ctx.lineTo(1116, 442);
  ctx.stroke();

  // 9. Driving coastal storm rain + tiny ground splash ticks
  drawStormRain(ctx, state.rain, {
    clipRect: { x: 0, y: 0, w: VIEW.width, h: HUD.sceneHeight },
    windOffset: -20,
    alpha: 0.54,
    width: 1.5,
  });
  ctx.strokeStyle = 'rgba(196, 226, 248, 0.34)';
  ctx.lineWidth = 1;
  for (let sp = 0; sp < 14; sp += 1) {
    const sx = 120 + hash01(860 + sp + Math.floor(t * 6)) * 1020;
    const sy = 446 + hash01(890 + sp) * 84;
    ctx.beginPath();
    ctx.moveTo(sx - 4, sy - 3);
    ctx.lineTo(sx, sy);
    ctx.lineTo(sx + 4, sy - 3);
    ctx.stroke();
  }

  // Subtle deterministic lightning wash on outdoor cliff
  if (detFlash > 0.02 && detFlash > (state.lightning.alpha || 0)) {
    ctx.fillStyle = `rgba(218, 238, 255, ${(detFlash * 0.22).toFixed(3)})`;
    ctx.fillRect(0, 0, VIEW.width, HUD.sceneHeight);
  }

  drawSceneVignette(ctx, HUD.sceneHeight, 0.4);
}

// ---------------------------------------------------------------------------
// SCENE 3: Lantern Room — Great Tower
// ---------------------------------------------------------------------------

function drawLanternScene(ctx, state) {
  const t = state.time || 0;
  const lit = state.flags.lampLit;
  const dawn = clamp(state.dawnProgress || 0, 0, 1);
  const flicker = 0.94 + Math.sin(t * 8.4) * 0.04;

  // 1. Panoramic sky seen through 360-degree lantern glass
  const sky = ctx.createLinearGradient(0, 0, 0, 315);
  if (lit) {
    sky.addColorStop(0, '#101d35');
    sky.addColorStop(0.48, '#2b3b5d');
    sky.addColorStop(0.8, `rgba(${Math.round(lerp(66, 164, dawn))}, ${Math.round(lerp(78, 104, dawn))}, ${Math.round(lerp(110, 92, dawn))}, 1)`);
    sky.addColorStop(1, `rgba(${Math.round(lerp(118, 224, dawn))}, ${Math.round(lerp(96, 146, dawn))}, ${Math.round(lerp(82, 96, dawn))}, 1)`);
  } else {
    sky.addColorStop(0, '#050c18');
    sky.addColorStop(0.6, '#10223b');
    sky.addColorStop(1, '#1a324e');
  }
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW.width, 320);

  // Storm clouds parting when lit
  drawCloudBank(ctx, 240, 108, 180, 44, lit ? '#1e2c46' : '#0b1728', lit ? 'rgba(240, 185, 120, 0.2)' : 'rgba(130, 175, 220, 0.12)', 81);
  drawCloudBank(ctx, 980, 96, 210, 48, lit ? '#24324c' : '#0c182a', lit ? 'rgba(255, 198, 130, 0.26)' : 'rgba(130, 175, 220, 0.12)', 89);

  // 2. Ocean vista outside glass
  const sea = ctx.createLinearGradient(0, 286, 0, 426);
  if (lit) {
    sea.addColorStop(0, '#2a4d68');
    sea.addColorStop(0.45, '#19374f');
    sea.addColorStop(1, '#0d2030');
  } else {
    sea.addColorStop(0, '#0c1e30');
    sea.addColorStop(1, '#071320');
  }
  ctx.fillStyle = sea;
  ctx.fillRect(0, 286, VIEW.width, 142);

  // Golden water shimmer when lamp is lit
  if (lit) {
    const shimmer = ctx.createRadialGradient(980, 312, 16, 980, 330, 260);
    shimmer.addColorStop(0, 'rgba(255, 220, 130, 0.34)');
    shimmer.addColorStop(1, 'rgba(255, 200, 100, 0)');
    ctx.fillStyle = shimmer;
    ctx.fillRect(620, 286, 660, 140);
  }

  // Wave highlights
  for (let row = 0; row < 4; row += 1) {
    const wy = 304 + row * 24;
    ctx.strokeStyle = lit
      ? `rgba(245, 215, 152, ${(0.16 + row * 0.04).toFixed(3)})`
      : `rgba(135, 188, 218, ${(0.14 + row * 0.04).toFixed(3)})`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let wx = 0; wx <= VIEW.width; wx += 56) {
      const oy = Math.sin(wx * 0.02 + t * 2.2 + row) * 3.5;
      if (wx === 0) ctx.moveTo(wx, wy + oy);
      else ctx.lineTo(wx, wy + oy);
    }
    ctx.stroke();
  }

  // Jagged Karang Senja reef rocks in right-midground water
  ctx.fillStyle = '#0c131d';
  ctx.beginPath();
  ctx.moveTo(820, 370);
  ctx.lineTo(860, 334);
  ctx.lineTo(898, 356);
  ctx.lineTo(932, 342);
  ctx.lineTo(960, 376);
  ctx.closePath();
  ctx.fill();

  // 3. Approaching / Turning Ship (Hotspot: 844, 152, 336, 208)
  const shipX = lit
    ? 970 + state.shipTurnProgress * 125
    : 1020 - state.shipProgress * 85;
  drawCargoShip(ctx, shipX, 306, 0.88, {
    lit,
    dawn: false,
    facing: lit ? 1 : -1,
    time: t,
  });

  // 4. Sweeping Volumetric Light Beam (behind mullions & lens front)
  if (lit) {
    const sweepY = Math.sin(state.beamAngle) * 48;
    ctx.save();
    ctx.translate(640, 206);
    ctx.globalCompositeOperation = 'screen';

    // Wide right volumetric cone sweeping toward the ship
    const rightGrad = ctx.createRadialGradient(0, 0, 14, 0, 0, 740);
    rightGrad.addColorStop(0, `rgba(255, 248, 204, ${(0.95 * flicker).toFixed(3)})`);
    rightGrad.addColorStop(0.28, `rgba(255, 222, 128, ${(0.56 * flicker).toFixed(3)})`);
    rightGrad.addColorStop(0.68, `rgba(255, 194, 86, ${(0.22 * flicker).toFixed(3)})`);
    rightGrad.addColorStop(1, 'rgba(255, 185, 70, 0)');
    ctx.fillStyle = rightGrad;
    ctx.beginPath();
    ctx.moveTo(0, -10);
    ctx.lineTo(680, -142 + sweepY);
    ctx.lineTo(680, 148 + sweepY);
    ctx.lineTo(0, 12);
    ctx.closePath();
    ctx.fill();

    // Inner concentrated beam core right
    const coreGrad = ctx.createLinearGradient(0, 0, 660, sweepY);
    coreGrad.addColorStop(0, 'rgba(255, 252, 224, 0.85)');
    coreGrad.addColorStop(0.55, 'rgba(255, 232, 156, 0.32)');
    coreGrad.addColorStop(1, 'rgba(255, 220, 120, 0)');
    ctx.fillStyle = coreGrad;
    ctx.beginPath();
    ctx.moveTo(0, -4);
    ctx.lineTo(660, -56 + sweepY);
    ctx.lineTo(660, 62 + sweepY);
    ctx.lineTo(0, 4);
    ctx.closePath();
    ctx.fill();

    // Counter-beam sweeping left
    const leftGrad = ctx.createRadialGradient(0, 0, 14, 0, 0, 680);
    leftGrad.addColorStop(0, `rgba(255, 246, 198, ${(0.88 * flicker).toFixed(3)})`);
    leftGrad.addColorStop(0.35, `rgba(255, 215, 118, ${(0.42 * flicker).toFixed(3)})`);
    leftGrad.addColorStop(1, 'rgba(255, 190, 75, 0)');
    ctx.fillStyle = leftGrad;
    ctx.beginPath();
    ctx.moveTo(0, -8);
    ctx.lineTo(-670, -118 - sweepY * 0.7);
    ctx.lineTo(-670, 122 - sweepY * 0.7);
    ctx.lineTo(0, 10);
    ctx.closePath();
    ctx.fill();

    // Soft shimmering prismatic sub-rays inside the lit beam cones
    for (let ray = -2; ray <= 2; ray += 1) {
      const shimmerPulse = 0.08 + Math.sin(t * 3.1 + ray * 1.4) * 0.04;
      const spread = ray * 34;
      const rayGrad = ctx.createLinearGradient(0, 0, 650, sweepY + spread);
      rayGrad.addColorStop(0, `rgba(255, 252, 224, ${(shimmerPulse * 1.7).toFixed(3)})`);
      rayGrad.addColorStop(0.6, `rgba(255, 230, 150, ${(shimmerPulse * 0.7).toFixed(3)})`);
      rayGrad.addColorStop(1, 'rgba(255, 215, 110, 0)');
      ctx.fillStyle = rayGrad;
      ctx.beginPath();
      ctx.moveTo(0, ray * 2 - 2);
      ctx.lineTo(660, spread - 12 + sweepY);
      ctx.lineTo(660, spread + 12 + sweepY);
      ctx.lineTo(0, ray * 2 + 2);
      ctx.closePath();
      ctx.fill();
    }

    // Glowing golden dust motes & mist sparkles suspended inside both beams
    for (let m = 0; m < 34; m += 1) {
      const dir = m % 2 === 0 ? 1 : -1;
      const frac = 0.14 + hash01(1400 + m) * 0.8;
      const mx = dir * frac * 620 + Math.sin(t * 0.8 + m) * 10;
      const centerY = dir > 0 ? frac * sweepY : -frac * sweepY * 0.7;
      const halfSpan = frac * (dir > 0 ? 112 : 94);
      const my = centerY + (hash01(1450 + m) * 2 - 1) * halfSpan + Math.cos(t * 1.1 + m * 1.3) * 6;
      const twinkle = 0.35 + Math.sin(t * 4.2 + m * 2.1) * 0.3;
      const rad = 1.2 + (m % 4) * 0.55;
      ctx.fillStyle = `rgba(255, 248, 206, ${(twinkle * (1 - frac * 0.45)).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(mx, my, rad, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Rain streaks on outer lantern glass
  drawStormRain(ctx, state.rain, {
    clipRect: { x: 0, y: 40, w: VIEW.width, h: 382 },
    windOffset: -11,
    alpha: lit ? 0.24 : 0.42,
  });

  // 5. Lantern Cupola Architecture (Dome Ceiling, Glass Mullions, Iron Floor)
  // Upper riveted cupola cornice
  const domeGrad = ctx.createLinearGradient(0, 0, 0, 88);
  domeGrad.addColorStop(0, '#10141c');
  domeGrad.addColorStop(0.7, '#222936');
  domeGrad.addColorStop(1, '#141922');
  ctx.fillStyle = domeGrad;
  ctx.fillRect(0, 0, VIEW.width, 74);
  ctx.fillStyle = lit ? '#8e6c34' : '#3a4456';
  ctx.fillRect(0, 70, VIEW.width, 6);

  // Curved glass window mullions (vertical + diagonal astragals)
  const mullionCols = [88, 286, 488, 792, 994, 1192];
  ctx.strokeStyle = lit ? '#2d3340' : '#181e29';
  ctx.lineWidth = 10;
  for (const mx of mullionCols) {
    ctx.beginPath();
    ctx.moveTo(mx, 72);
    ctx.lineTo(mx, 424);
    ctx.stroke();
    // Subtle golden rim bounce when lit
    if (lit) {
      ctx.strokeStyle = 'rgba(255, 224, 146, 0.34)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(mx + (mx < 640 ? 4 : -4), 74);
      ctx.lineTo(mx + (mx < 640 ? 4 : -4), 422);
      ctx.stroke();
      ctx.strokeStyle = '#2d3340';
      ctx.lineWidth = 10;
    }
  }
  // Horizontal glazing transom
  ctx.strokeStyle = '#1d2430';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(0, 228);
  ctx.lineTo(VIEW.width, 228);
  ctx.stroke();

  // Lower iron wainscot wall below glass
  const wallLow = ctx.createLinearGradient(0, 384, 0, 428);
  wallLow.addColorStop(0, lit ? '#3a3c44' : '#212733');
  wallLow.addColorStop(1, '#151922');
  ctx.fillStyle = wallLow;
  ctx.fillRect(0, 384, VIEW.width, 44);

  // Cast-iron checkered gallery floor
  const floorGrad = ctx.createLinearGradient(0, 424, 0, 560);
  floorGrad.addColorStop(0, lit ? '#3d3936' : '#242a35');
  floorGrad.addColorStop(1, '#141820');
  ctx.fillStyle = floorGrad;
  ctx.fillRect(0, 424, VIEW.width, 136);

  // Floor iron plate grid lines
  ctx.strokeStyle = 'rgba(10, 12, 18, 0.55)';
  ctx.lineWidth = 1.6;
  for (let fy = 448; fy < 560; fy += 28) {
    ctx.beginPath();
    ctx.moveTo(0, fy);
    ctx.lineTo(VIEW.width, fy);
    ctx.stroke();
  }
  for (let i = -2; i <= 10; i += 1) {
    const tx = i * 130;
    const bx = VIEW.width * 0.5 + (tx - VIEW.width * 0.5) * 1.38;
    ctx.beginPath();
    ctx.moveTo(tx, 424);
    ctx.lineTo(bx, 560);
    ctx.stroke();
  }

  // Golden bounce light on gallery floor when lit
  if (lit) {
    const floorPool = ctx.createRadialGradient(640, 466, 20, 640, 476, 420);
    floorPool.addColorStop(0, 'rgba(255, 214, 114, 0.34)');
    floorPool.addColorStop(0.6, 'rgba(245, 184, 78, 0.12)');
    floorPool.addColorStop(1, 'rgba(245, 180, 70, 0)');
    ctx.fillStyle = floorPool;
    ctx.fillRect(0, 424, VIEW.width, 136);
  }

  // 6. Tower Stairs Hatch (Hotspot: 72, 312, 156, 170)
  ctx.save();
  drawRoundedRect(ctx, 82, 326, 140, 148, 8);
  ctx.fillStyle = '#0d1018';
  ctx.fill();
  ctx.strokeStyle = '#475264';
  ctx.lineWidth = 4;
  ctx.stroke();
  // Descending iron spiral steps
  for (let s = 0; s < 5; s += 1) {
    ctx.fillStyle = `rgba(62, 72, 88, ${(0.75 - s * 0.13).toFixed(2)})`;
    ctx.fillRect(94 + s * 8, 344 + s * 24, 114 - s * 10, 11);
  }
  // Curved brass handrail
  ctx.strokeStyle = '#c29442';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(86, 324);
  ctx.lineTo(218, 324);
  ctx.lineTo(218, 418);
  ctx.stroke();
  ctx.restore();

  // 7. Gallery Rail (Hotspot: 256, 274, 218, 132)
  ctx.save();
  ctx.strokeStyle = lit ? '#6e727c' : '#404b5e';
  ctx.lineWidth = 4;
  for (let rx = 270; rx <= 462; rx += 24) {
    ctx.beginPath();
    ctx.moveTo(rx, 304);
    ctx.lineTo(rx, 404);
    ctx.stroke();
  }
  // Brass top rail
  ctx.strokeStyle = '#cfa24d';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(262, 304);
  ctx.lineTo(470, 304);
  ctx.stroke();
  ctx.strokeStyle = '#384152';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(262, 402);
  ctx.lineTo(470, 402);
  ctx.stroke();
  ctx.restore();

  // 8. Great Lamp Pedestal & Basin (Hotspot: 562, 274, 156, 146)
  // Pedestal base
  const pedGrad = ctx.createLinearGradient(566, 278, 714, 424);
  pedGrad.addColorStop(0, '#4f3a1a');
  pedGrad.addColorStop(0.45, '#b8893c');
  pedGrad.addColorStop(0.75, '#7c5a24');
  pedGrad.addColorStop(1, '#3b2b12');
  ctx.fillStyle = pedGrad;
  ctx.beginPath();
  ctx.moveTo(576, 282);
  ctx.lineTo(704, 282);
  ctx.lineTo(718, 422);
  ctx.lineTo(562, 422);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#2d200d';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Brass gear & clockwork trim
  ctx.strokeStyle = '#e5bd66';
  ctx.lineWidth = 2;
  ctx.fillStyle = '#292219';
  ctx.fillRect(592, 306, 96, 56);
  ctx.strokeRect(592, 306, 96, 56);

  // Oil reservoir sight-glass
  ctx.fillStyle = state.flags.lampFilled ? '#f0b63e' : '#1f2630';
  drawRoundedRect(ctx, 622, 316, 36, 36, 4);
  ctx.fill();
  if (state.flags.lampFilled) {
    ctx.fillStyle = '#ffe594';
    ctx.fillRect(626, 320, 8, 28);
  }
  ctx.strokeStyle = '#d9ac50';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Brass collar under lens
  ctx.fillStyle = '#cfa24d';
  ctx.fillRect(546, 272, 188, 16);
  ctx.fillStyle = '#ffe090';
  ctx.fillRect(552, 274, 176, 4);

  // 9. Fresnel Lens Cage (Hotspot: 504, 118, 272, 154)
  const lx = 524;
  const ly = 124;
  const lw = 232;
  const lh = 148;

  // Glass body
  const lensGrad = ctx.createLinearGradient(lx, ly, lx + lw, ly);
  if (lit) {
    lensGrad.addColorStop(0, 'rgba(255, 224, 132, 0.72)');
    lensGrad.addColorStop(0.5, 'rgba(255, 252, 220, 0.94)');
    lensGrad.addColorStop(1, 'rgba(255, 224, 132, 0.72)');
  } else if (state.flags.lensCleaned) {
    lensGrad.addColorStop(0, 'rgba(130, 195, 228, 0.45)');
    lensGrad.addColorStop(0.5, 'rgba(218, 245, 255, 0.72)');
    lensGrad.addColorStop(1, 'rgba(130, 195, 228, 0.45)');
  } else {
    lensGrad.addColorStop(0, 'rgba(118, 126, 136, 0.65)');
    lensGrad.addColorStop(0.5, 'rgba(155, 162, 168, 0.74)');
    lensGrad.addColorStop(1, 'rgba(110, 118, 128, 0.65)');
  }
  drawRoundedRect(ctx, lx, ly, lw, lh, 18);
  ctx.fillStyle = lensGrad;
  ctx.fill();

  // Concentric Fresnel prism rings
  ctx.save();
  drawRoundedRect(ctx, lx, ly, lw, lh, 18);
  ctx.clip();
  ctx.strokeStyle = lit
    ? 'rgba(255, 250, 210, 0.85)'
    : state.flags.lensCleaned
      ? 'rgba(230, 248, 255, 0.65)'
      : 'rgba(92, 98, 108, 0.48)';
  ctx.lineWidth = 2.4;
  for (let r = 20; r <= 96; r += 16) {
    ctx.beginPath();
    ctx.arc(640, 198, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Horizontal dioptric prism ribs
  for (let py = ly + 18; py < ly + lh; py += 16) {
    ctx.beginPath();
    ctx.moveTo(lx, py);
    ctx.lineTo(lx + lw, py);
    ctx.stroke();
  }

  // Salt crust & soot patches when uncleaned; crisp crystalline gleam once cleaned
  if (!state.flags.lensCleaned) {
    ctx.fillStyle = 'rgba(188, 196, 202, 0.46)';
    for (let s = 0; s < 14; s += 1) {
      const sx = lx + 16 + hash01(900 + s) * (lw - 32);
      const sy = ly + 16 + hash01(930 + s) * (lh - 32);
      ctx.beginPath();
      ctx.ellipse(sx, sy, 14 + (s % 4) * 5, 9 + (s % 3) * 4, hash01(960 + s), 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // Diagonal polished glass specular sweep across cleaned Fresnel prisms
    const gleamShift = Math.sin(t * 1.4) * 14;
    const gleamGrad = ctx.createLinearGradient(lx + 18 + gleamShift, ly, lx + 140 + gleamShift, ly + lh);
    gleamGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
    gleamGrad.addColorStop(0.42, lit ? 'rgba(255, 254, 232, 0.34)' : 'rgba(235, 252, 255, 0.46)');
    gleamGrad.addColorStop(0.5, lit ? 'rgba(255, 255, 245, 0.62)' : 'rgba(255, 255, 255, 0.72)');
    gleamGrad.addColorStop(0.58, lit ? 'rgba(255, 252, 224, 0.28)' : 'rgba(225, 248, 255, 0.38)');
    gleamGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = gleamGrad;
    ctx.fillRect(lx, ly, lw, lh);

    // Crisp 4-point sparkle glints on cleaned crystal facets
    const drawSparkle = (gx, gy, size, alpha) => {
      ctx.fillStyle = `rgba(255, 255, 242, ${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.moveTo(gx, gy - size);
      ctx.lineTo(gx + size * 0.24, gy - size * 0.24);
      ctx.lineTo(gx + size, gy);
      ctx.lineTo(gx + size * 0.24, gy + size * 0.24);
      ctx.lineTo(gx, gy + size);
      ctx.lineTo(gx - size * 0.24, gy + size * 0.24);
      ctx.lineTo(gx - size, gy);
      ctx.lineTo(gx - size * 0.24, gy - size * 0.24);
      ctx.closePath();
      ctx.fill();
    };
    const spPulse = 0.72 + Math.sin(t * 3.8) * 0.25;
    drawSparkle(lx + 44, ly + 36, 11 * spPulse, 0.9);
    drawSparkle(lx + lw - 42, ly + lh - 34, 8.5 * (1.2 - spPulse * 0.3), 0.78);
    drawSparkle(lx + lw * 0.68, ly + 42, 6.5, 0.68);
  }
  ctx.restore();

  // Brass Fresnel frame ribs & finial cap
  ctx.strokeStyle = '#d4a64a';
  ctx.lineWidth = 5;
  drawRoundedRect(ctx, lx, ly, lw, lh, 18);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(582, ly);
  ctx.lineTo(582, ly + lh);
  ctx.moveTo(698, ly);
  ctx.lineTo(698, ly + lh);
  ctx.stroke();
  // Top brass cupola cap over lens
  ctx.fillStyle = '#b48432';
  ctx.beginPath();
  ctx.moveTo(552, ly);
  ctx.quadraticCurveTo(640, ly - 32, 728, ly);
  ctx.closePath();
  ctx.fill();

  // 10. Incandescent Core Flame + Lens Flare when lit
  if (lit) {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';

    // Bright bloom core
    const flare = ctx.createRadialGradient(640, 202, 6, 640, 202, 165 * flicker);
    flare.addColorStop(0, 'rgba(255, 255, 240, 1)');
    flare.addColorStop(0.24, 'rgba(255, 234, 152, 0.85)');
    flare.addColorStop(0.58, 'rgba(255, 194, 82, 0.28)');
    flare.addColorStop(1, 'rgba(255, 175, 60, 0)');
    ctx.fillStyle = flare;
    ctx.beginPath();
    ctx.arc(640, 202, 165 * flicker, 0, Math.PI * 2);
    ctx.fill();

    // Horizontal anamorphic lens flare streak
    const streak = ctx.createLinearGradient(340, 202, 940, 202);
    streak.addColorStop(0, 'rgba(255, 224, 140, 0)');
    streak.addColorStop(0.5, 'rgba(255, 248, 210, 0.72)');
    streak.addColorStop(1, 'rgba(255, 224, 140, 0)');
    ctx.fillStyle = streak;
    ctx.fillRect(340, 198, 600, 8);

    // Subtle secondary flare rings
    ctx.strokeStyle = 'rgba(255, 228, 154, 0.24)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(768, 218, 22, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(845, 228, 12, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  drawSceneVignette(ctx, HUD.sceneHeight, lit ? 0.3 : 0.48);
}

// ---------------------------------------------------------------------------
// Hotspot Hover Glow & Floating Label
// ---------------------------------------------------------------------------

function drawHotspotHover(ctx, world) {
  const s = world.state;
  const hs = s.hoveredHotspot;
  if (!hs || s.paused) return;

  const t = s.time || 0;
  const pulse = 0.72 + Math.sin(t * 4.5) * 0.24;
  const r = hs.rect;

  ctx.save();

  // Soft warm ambient glow around hovered hotspot
  ctx.shadowColor = `rgba(255, 212, 114, ${(0.7 * pulse).toFixed(3)})`;
  ctx.shadowBlur = 18;
  drawRoundedRect(ctx, r.x - 2, r.y - 2, r.w + 4, r.h + 4, 10);
  ctx.strokeStyle = `rgba(255, 220, 134, ${(0.55 * pulse).toFixed(3)})`;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.shadowBlur = 0;

  // Delicate brass corner brackets (tactile, painterly — not raw dashed box)
  const b = 14;
  ctx.strokeStyle = `rgba(255, 232, 162, ${(0.95 * pulse).toFixed(3)})`;
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  // TL
  ctx.moveTo(r.x, r.y + b);
  ctx.lineTo(r.x, r.y);
  ctx.lineTo(r.x + b, r.y);
  // TR
  ctx.moveTo(r.x + r.w - b, r.y);
  ctx.lineTo(r.x + r.w, r.y);
  ctx.lineTo(r.x + r.w, r.y + b);
  // BR
  ctx.moveTo(r.x + r.w, r.y + r.h - b);
  ctx.lineTo(r.x + r.w, r.y + r.h);
  ctx.lineTo(r.x + r.w - b, r.y + r.h);
  // BL
  ctx.moveTo(r.x + b, r.y + r.h);
  ctx.lineTo(r.x, r.y + r.h);
  ctx.lineTo(r.x, r.y + r.h - b);
  ctx.stroke();

  // Floating parchment-and-ink label pill
  const label = world.getHoverLabel(hs);
  ctx.font = `600 15px ${SERIF}`;
  const textW = ctx.measureText(label).width;
  const pillW = textW + 30;
  const pillH = 32;
  const px = clamp(r.x + r.w * 0.5 - pillW * 0.5, 14, VIEW.width - pillW - 14);
  const py = Math.max(HUD.topBarHeight + 10, r.y - 42);

  // Pill shadow
  ctx.fillStyle = 'rgba(4, 8, 16, 0.58)';
  drawRoundedRect(ctx, px + 2, py + 3, pillW, pillH, 16);
  ctx.fill();

  // Pill fill
  const pillGrad = ctx.createLinearGradient(px, py, px, py + pillH);
  pillGrad.addColorStop(0, 'rgba(24, 34, 52, 0.96)');
  pillGrad.addColorStop(1, 'rgba(12, 18, 30, 0.96)');
  drawRoundedRect(ctx, px, py, pillW, pillH, 16);
  ctx.fillStyle = pillGrad;
  ctx.fill();
  ctx.strokeStyle = PALETTE.warmAmber;
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Tiny downward pointer triangle
  const cx = clamp(r.x + r.w * 0.5, px + 18, px + pillW - 18);
  ctx.fillStyle = '#0e1624';
  ctx.beginPath();
  ctx.moveTo(cx - 6, py + pillH - 1);
  ctx.lineTo(cx + 6, py + pillH - 1);
  ctx.lineTo(cx, py + pillH + 6);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#fbf2de';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  ctx.fillText(label, px + pillW * 0.5, py + pillH * 0.5 + 0.5);
  ctx.textAlign = 'left';
  ctx.restore();
}

// ---------------------------------------------------------------------------
// HUD: Top Maritime Bar, Parchment-Ink Dialogue Box, Wooden Inventory Strip
// ---------------------------------------------------------------------------

function drawHud(ctx, world, ui) {
  const s = world.state;
  const t = s.time || 0;

  // 1. Top Location Strip
  const topGrad = ctx.createLinearGradient(0, 0, 0, HUD.topBarHeight);
  topGrad.addColorStop(0, 'rgba(8, 14, 24, 0.92)');
  topGrad.addColorStop(1, 'rgba(14, 22, 36, 0.78)');
  ctx.fillStyle = topGrad;
  ctx.fillRect(0, 0, VIEW.width, HUD.topBarHeight);
  ctx.fillStyle = 'rgba(207, 162, 77, 0.45)';
  ctx.fillRect(0, HUD.topBarHeight - 1.5, VIEW.width, 1.5);

  // Small brass compass diamond ornament
  ctx.fillStyle = PALETTE.warmAmber;
  ctx.beginPath();
  ctx.moveTo(22, 14);
  ctx.lineTo(28, 20);
  ctx.lineTo(22, 26);
  ctx.lineTo(16, 20);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = PALETTE.parchment;
  ctx.font = `600 17px ${SERIF}`;
  ctx.textBaseline = 'middle';
  ctx.fillText(world.currentScene().title, 38, 20);

  // Pause button top-right (hit-tested at x: VIEW.width-118..VIEW.width-16, y: 8..34)
  drawRoundedRect(ctx, VIEW.width - 118, 7, 102, 26, 6);
  ctx.fillStyle = 'rgba(32, 46, 68, 0.9)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(207, 162, 77, 0.6)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = PALETTE.parchment;
  ctx.font = `600 12.5px ${SANS}`;
  ctx.textAlign = 'center';
  ctx.fillText(ui.muted ? 'Pause • Muted' : 'Pause [P]', VIEW.width - 67, 20);
  ctx.textAlign = 'left';

  // 2. Bottom Wooden Maritime Console Bar (y = 560..720)
  drawWoodPlanksHorizontal(ctx, 0, HUD.barY, VIEW.width, HUD.barHeight, 4, { h: 24, s: 32, l: 13 }, 777);
  // Bevelled brass top rail
  const railGrad = ctx.createLinearGradient(0, HUD.barY, 0, HUD.barY + 5);
  railGrad.addColorStop(0, '#e5bd66');
  railGrad.addColorStop(0.5, '#9d742c');
  railGrad.addColorStop(1, '#3b2810');
  ctx.fillStyle = railGrad;
  ctx.fillRect(0, HUD.barY, VIEW.width, 4.5);

  // 3. Dialogue Box (left: x: 20, y: 574, w: 760, h: 132)
  const db = HUD.dialogueBox;
  const dlgGrad = ctx.createLinearGradient(db.x, db.y, db.x, db.y + db.h);
  dlgGrad.addColorStop(0, '#161e2e');
  dlgGrad.addColorStop(1, '#0d1320');
  drawRoundedRect(ctx, db.x, db.y, db.w, db.h, 10);
  ctx.fillStyle = dlgGrad;
  ctx.fill();

  // Warm parchment inner inset border
  ctx.strokeStyle = s.dialogue.active ? PALETTE.warmAmber : '#5a4a35';
  ctx.lineWidth = s.dialogue.active ? 2.2 : 1.6;
  ctx.stroke();

  drawRoundedRect(ctx, db.x + 5, db.y + 5, db.w - 10, db.h - 10, 7);
  ctx.strokeStyle = 'rgba(243, 235, 216, 0.14)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Brass corner rivets on dialogue box
  ctx.fillStyle = '#c89a44';
  const corners = [
    [db.x + 11, db.y + 11],
    [db.x + db.w - 11, db.y + 11],
    [db.x + 11, db.y + db.h - 11],
    [db.x + db.w - 11, db.y + db.h - 11],
  ];
  for (const [cx, cy] of corners) {
    ctx.beginPath();
    ctx.arc(cx, cy, 2.3, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.textBaseline = 'top';
  if (s.dialogue.active && s.dialogue.current) {
    const speaker = s.dialogue.current.speaker;
    const speakerColor = speaker === 'Mira'
      ? '#f7c55e'
      : speaker === 'Sable'
        ? '#e89054'
        : '#9ec5d8';

    // Speaker name with subtle underline flourish
    ctx.fillStyle = speakerColor;
    ctx.font = `700 18px ${SERIF}`;
    ctx.fillText(speaker, db.x + 22, db.y + 15);
    const spW = ctx.measureText(speaker).width;
    ctx.fillStyle = 'rgba(245, 185, 91, 0.35)';
    ctx.fillRect(db.x + 22, db.y + 38, Math.max(64, spW + 8), 1.5);

    // Dialogue body text
    ctx.fillStyle = '#f5eedc';
    ctx.font = `18px ${SERIF}`;
    wrapText(ctx, s.dialogue.current.text, db.x + 22, db.y + 46, db.w - 44, 25, 3);

    // Subtle pulsing continue hint
    const hintAlpha = 0.65 + Math.sin(t * 4) * 0.25;
    ctx.fillStyle = `rgba(245, 200, 118, ${hintAlpha.toFixed(3)})`;
    ctx.font = `600 12.5px ${SANS}`;
    ctx.textAlign = 'right';
    ctx.fillText('Click or Space to continue ▸', db.x + db.w - 20, db.y + db.h - 24);
    ctx.textAlign = 'left';
  } else {
    ctx.fillStyle = '#b9c4d2';
    ctx.font = `italic 17px ${SERIF}`;
    const hint = s.selectedItem
      ? `Using ${ITEMS[s.selectedItem].name} — click an object in the scene, or right-click to put it away.`
      : 'Click anywhere to walk or examine objects. Click an item in your satchel on the right to use it.';
    wrapText(ctx, hint, db.x + 24, db.y + 46, db.w - 48, 25, 3);
  }

  // 4. Wooden Inventory Strip (right: x: 796, y: 574, w: 464, h: 132)
  const ib = HUD.inventoryBox;
  ctx.save();
  drawRoundedRect(ctx, ib.x, ib.y, ib.w, ib.h, 10);
  ctx.clip();
  drawWoodPlanksHorizontal(ctx, ib.x, ib.y, ib.w, ib.h, 3, { h: 26, s: 38, l: 19 }, 888);
  ctx.restore();

  drawRoundedRect(ctx, ib.x, ib.y, ib.w, ib.h, 10);
  ctx.strokeStyle = '#9a7334';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Brass label header
  ctx.fillStyle = '#e8c474';
  ctx.font = `700 12px ${SANS}`;
  ctx.fillText('KEEPER\'S SATCHEL', ib.x + 20, ib.y + 10);

  // 4 Framed Inventory Slots (exact hit-test geometry from HUD)
  for (let i = 0; i < HUD.slotCount; i += 1) {
    const sx = HUD.slotStartX + i * (HUD.slotSize + HUD.slotGap);
    const baseY = HUD.slotY;
    const itemId = s.inventory[i] || null;
    const selected = itemId !== null && s.selectedItem === itemId;
    const hovered = s.hoveredSlot === i;

    // Selected slot is visibly raised with warm golden shadow underneath
    const liftY = selected ? -6 : hovered ? -2 : 0;
    const sy = baseY + liftY;

    if (selected) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
      drawRoundedRect(ctx, sx + 2, baseY + 4, HUD.slotSize, HUD.slotSize, 8);
      ctx.fill();
    }

    // Slot recessed fill
    const slotGrad = ctx.createLinearGradient(sx, sy, sx, sy + HUD.slotSize);
    if (selected) {
      slotGrad.addColorStop(0, '#3a2c16');
      slotGrad.addColorStop(1, '#23190c');
    } else {
      slotGrad.addColorStop(0, '#121824');
      slotGrad.addColorStop(1, '#0b0f18');
    }
    drawRoundedRect(ctx, sx, sy, HUD.slotSize, HUD.slotSize, 8);
    ctx.fillStyle = slotGrad;
    ctx.fill();

    // Warm golden glow when selected
    if (selected) {
      ctx.save();
      ctx.shadowColor = 'rgba(255, 206, 98, 0.85)';
      ctx.shadowBlur = 14;
      ctx.strokeStyle = '#ffd670';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.restore();
    } else {
      ctx.strokeStyle = hovered ? '#d9b56c' : '#5e462a';
      ctx.lineWidth = hovered ? 2 : 1.6;
      ctx.stroke();
    }

    // Slot number hint in top-left corner
    ctx.fillStyle = selected ? '#ffd670' : 'rgba(185, 170, 145, 0.45)';
    ctx.font = `600 10px ${SANS}`;
    ctx.fillText(String(i + 1), sx + 6, sy + 5);

    if (itemId) {
      drawItemIcon(ctx, itemId, sx + HUD.slotSize * 0.5, sy + 38, selected ? 1.02 : 0.94);
      ctx.fillStyle = selected ? '#ffe9a8' : PALETTE.parchment;
      ctx.font = `600 11.5px ${SANS}`;
      ctx.textAlign = 'center';
      ctx.fillText(ITEMS[itemId].shortName, sx + HUD.slotSize * 0.5, sy + 74);
      ctx.textAlign = 'left';
    }
  }
}

// ---------------------------------------------------------------------------
// Title Screen (Painted Stormy Lighthouse on Cliff)
// ---------------------------------------------------------------------------

function drawTitleScreen(ctx, state) {
  const t = state.time || 0;
  const flash = state.lightning.alpha;

  // 1. Deep nocturnal storm sky
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  sky.addColorStop(0, '#050b16');
  sky.addColorStop(0.45, '#0e1f36');
  sky.addColorStop(0.75, '#19314d');
  sky.addColorStop(1, '#0b1829');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  // Subtle stars high in cloud breaks
  for (let i = 0; i < 36; i += 1) {
    const sx = hash01(1000 + i) * VIEW.width;
    const sy = hash01(1050 + i) * 210;
    const tw = 0.25 + Math.sin(t * 2 + i) * 0.2;
    ctx.fillStyle = `rgba(220, 236, 255, ${tw.toFixed(3)})`;
    ctx.fillRect(sx, sy, 1.8, 1.8);
  }

  // Crescent moon halo
  const mGlow = ctx.createRadialGradient(735, 132, 8, 735, 132, 130);
  mGlow.addColorStop(0, 'rgba(225, 240, 255, 0.42)');
  mGlow.addColorStop(1, 'rgba(100, 145, 195, 0)');
  ctx.fillStyle = mGlow;
  ctx.beginPath();
  ctx.arc(735, 132, 130, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e5f2ff';
  ctx.beginPath();
  ctx.arc(735, 132, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#0c1a2e';
  ctx.beginPath();
  ctx.arc(744, 126, 20, 0, Math.PI * 2);
  ctx.fill();

  // Storm cloud banks
  drawCloudBank(ctx, 260, 118, 220, 56, '#0b1627', 'rgba(130, 170, 215, 0.1)', 111);
  drawCloudBank(ctx, 640, 152, 210, 52, '#0e1d33', 'rgba(165, 205, 245, 0.14)', 121);
  drawCloudBank(ctx, 1080, 116, 220, 58, '#0a1525', 'rgba(130, 170, 215, 0.12)', 131);

  if (flash > 0.08) {
    drawLightningBolt(ctx, 590, 22, 260, flash * 0.9, 19);
  }

  // 2. Churning sea & distant cargo brig
  const sea = ctx.createLinearGradient(0, 468, 0, VIEW.height);
  sea.addColorStop(0, '#0e2238');
  sea.addColorStop(0.5, '#132f48');
  sea.addColorStop(1, '#08121f');
  ctx.fillStyle = sea;
  ctx.fillRect(0, 468, VIEW.width, 252);

  drawCargoShip(ctx, 640, 494, 0.62, { lit: false, time: t });

  for (let row = 0; row < 6; row += 1) {
    const wy = 490 + row * 36;
    ctx.strokeStyle = `rgba(145, 202, 224, ${(0.12 + row * 0.035).toFixed(3)})`;
    ctx.lineWidth = 1.6 + row * 0.3;
    ctx.beginPath();
    for (let wx = 0; wx <= VIEW.width; wx += 54) {
      const oy = Math.sin(wx * 0.016 + t * 2 + row) * (4 + row);
      if (wx === 0) ctx.moveTo(wx, wy + oy);
      else ctx.lineTo(wx, wy + oy);
    }
    ctx.stroke();
  }

  // 3. Sweeping golden lighthouse beam slicing across the storm sky
  const lx = 1046;
  const ly = 186;
  const sweep = Math.sin(t * 0.9 + (state.beamAngle || 0.25)) * 28;
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  const beam = ctx.createRadialGradient(lx, ly, 12, lx, ly, 860);
  beam.addColorStop(0, 'rgba(255, 246, 194, 0.95)');
  beam.addColorStop(0.28, 'rgba(255, 214, 118, 0.44)');
  beam.addColorStop(0.68, 'rgba(245, 184, 82, 0.14)');
  beam.addColorStop(1, 'rgba(245, 180, 72, 0)');
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(lx, ly - 8);
  ctx.lineTo(140, 62 + sweep);
  ctx.lineTo(140, 290 + sweep);
  ctx.lineTo(lx, ly + 10);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // 4. Dramatic Basalt Cliff Promontory & Lighthouse (Right)
  // Crashing foam at cliff base
  ctx.fillStyle = 'rgba(195, 232, 244, 0.42)';
  for (let f = 0; f < 10; f += 1) {
    ctx.beginPath();
    ctx.arc(822 + f * 18, 660 - Math.abs(Math.sin(t * 2 + f)) * 10, 8 + (f % 3) * 4, 0, Math.PI * 2);
    ctx.fill();
  }

  // Layered rocky headland
  const rockGrad = ctx.createLinearGradient(820, 440, 1280, 720);
  rockGrad.addColorStop(0, '#1e2a3b');
  rockGrad.addColorStop(0.5, '#121926');
  rockGrad.addColorStop(1, '#090d16');
  ctx.fillStyle = rockGrad;
  ctx.beginPath();
  ctx.moveTo(790, 720);
  ctx.lineTo(845, 588);
  ctx.lineTo(918, 492);
  ctx.lineTo(990, 464);
  ctx.lineTo(1148, 474);
  ctx.lineTo(1280, 504);
  ctx.lineTo(1280, 720);
  ctx.closePath();
  ctx.fill();

  // Rock facet rim light
  ctx.strokeStyle = 'rgba(155, 195, 232, 0.25)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(845, 588);
  ctx.lineTo(918, 492);
  ctx.lineTo(990, 464);
  ctx.lineTo(1148, 474);
  ctx.stroke();

  // Cozy keeper's cottage nestled beside tower
  ctx.fillStyle = '#1b2230';
  ctx.fillRect(906, 442, 86, 56);
  ctx.fillStyle = '#121722';
  ctx.beginPath();
  ctx.moveTo(898, 444);
  ctx.lineTo(949, 412);
  ctx.lineTo(1000, 444);
  ctx.closePath();
  ctx.fill();
  // Warm cottage window glow
  const cotGlow = ctx.createRadialGradient(944, 468, 2, 944, 468, 32);
  cotGlow.addColorStop(0, 'rgba(255, 206, 108, 0.95)');
  cotGlow.addColorStop(1, 'rgba(255, 168, 60, 0)');
  ctx.fillStyle = cotGlow;
  ctx.beginPath();
  ctx.arc(944, 468, 32, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffe294';
  ctx.fillRect(934, 458, 20, 18);

  // Karang Senja Lighthouse Tower
  const twGrad = ctx.createLinearGradient(1006, 210, 1088, 210);
  twGrad.addColorStop(0, '#6e7b8e');
  twGrad.addColorStop(0.35, '#d4dce6');
  twGrad.addColorStop(0.75, '#929eb0');
  twGrad.addColorStop(1, '#4b5566');
  ctx.fillStyle = twGrad;
  ctx.beginPath();
  ctx.moveTo(1018, 216);
  ctx.lineTo(1074, 216);
  ctx.lineTo(1090, 476);
  ctx.lineTo(1002, 476);
  ctx.closePath();
  ctx.fill();

  // Crimson stripes
  ctx.fillStyle = '#9e3228';
  ctx.beginPath();
  ctx.moveTo(1014, 286);
  ctx.lineTo(1078, 286);
  ctx.lineTo(1081, 336);
  ctx.lineTo(1011, 336);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(1007, 392);
  ctx.lineTo(1085, 392);
  ctx.lineTo(1088, 434);
  ctx.lineTo(1004, 434);
  ctx.closePath();
  ctx.fill();

  // Gallery deck & lantern cupola
  ctx.fillStyle = '#1b222e';
  ctx.fillRect(1004, 208, 84, 10);
  ctx.fillStyle = '#fff0b2';
  ctx.fillRect(1022, 168, 48, 40);
  ctx.fillStyle = '#1b222e';
  ctx.beginPath();
  ctx.moveTo(1014, 168);
  ctx.quadraticCurveTo(1046, 134, 1078, 168);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(1044, 132, 4, 18);

  // Lantern room warm bloom
  const lBloom = ctx.createRadialGradient(lx, ly, 4, lx, ly, 68);
  lBloom.addColorStop(0, 'rgba(255, 252, 224, 1)');
  lBloom.addColorStop(0.4, 'rgba(255, 216, 120, 0.55)');
  lBloom.addColorStop(1, 'rgba(255, 190, 80, 0)');
  ctx.fillStyle = lBloom;
  ctx.beginPath();
  ctx.arc(lx, ly, 68, 0, Math.PI * 2);
  ctx.fill();

  // Storm rain across title vista
  drawStormRain(ctx, state.rain, {
    clipRect: { x: 0, y: 0, w: VIEW.width, h: VIEW.height },
    windOffset: -14,
    alpha: 0.34,
  });

  // Subtle dark left gradient so title typography pops cleanly
  const titleScrim = ctx.createLinearGradient(0, 0, 740, 0);
  titleScrim.addColorStop(0, 'rgba(6, 11, 20, 0.78)');
  titleScrim.addColorStop(0.68, 'rgba(6, 11, 20, 0.32)');
  titleScrim.addColorStop(1, 'rgba(6, 11, 20, 0)');
  ctx.fillStyle = titleScrim;
  ctx.fillRect(0, 0, 740, VIEW.height);

  // 5. Title Typography & Call to Action
  ctx.save();
  // Decorative nautical brass rule above title
  ctx.strokeStyle = 'rgba(245, 198, 102, 0.65)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(96, 152);
  ctx.lineTo(256, 152);
  ctx.stroke();
  ctx.fillStyle = PALETTE.warmAmber;
  ctx.beginPath();
  ctx.moveTo(270, 145);
  ctx.lineTo(277, 152);
  ctx.lineTo(270, 159);
  ctx.lineTo(263, 152);
  ctx.closePath();
  ctx.fill();

  // Main Title
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.shadowColor = 'rgba(4, 8, 16, 0.85)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 4;
  const titleGrad = ctx.createLinearGradient(96, 174, 96, 250);
  titleGrad.addColorStop(0, '#fff7dc');
  titleGrad.addColorStop(0.55, '#f8d27c');
  titleGrad.addColorStop(1, '#cf9438');
  ctx.fillStyle = titleGrad;
  ctx.font = `700 64px ${SERIF}`;
  ctx.fillText(GAME_TITLE, 96, 174);
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;

  // Subtitle
  ctx.fillStyle = '#e7decb';
  ctx.font = `italic 26px ${SERIF}`;
  ctx.fillText(GAME_SUBTITLE, 98, 258);

  // Ornate "Click to Begin" button
  const btnPulse = 0.88 + Math.sin(t * 3.2) * 0.12;
  const bx = 98;
  const by = 352;
  const bw = 296;
  const bh = 64;
  ctx.shadowColor = `rgba(245, 185, 91, ${(0.45 * btnPulse).toFixed(3)})`;
  ctx.shadowBlur = 22;
  const btnGrad = ctx.createLinearGradient(bx, by, bx, by + bh);
  btnGrad.addColorStop(0, '#f8cb6e');
  btnGrad.addColorStop(1, '#c8872c');
  drawRoundedRect(ctx, bx, by, bw, bh, 12);
  ctx.fillStyle = btnGrad;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = '#fff0c4';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#15120d';
  ctx.font = `700 24px ${SERIF}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('Click to Begin', bx + bw * 0.5, by + bh * 0.5 + 1);

  // Credits line
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(186, 202, 222, 0.8)';
  ctx.font = `15px ${SANS}`;
  ctx.fillText(GAME_CREDITS, 98, 654);
  ctx.restore();

  drawSceneVignette(ctx, VIEW.height, 0.36);
}

// ---------------------------------------------------------------------------
// Ending Screen (Dawn Gradient, Ship Sailing Safe, Fading Beam, The End)
// ---------------------------------------------------------------------------

function drawEndingScreen(ctx, state) {
  const t = state.time || 0;

  // 1. Luminous Dawn Sky Gradient breaking on the horizon
  const sky = ctx.createLinearGradient(0, 0, 0, 476);
  sky.addColorStop(0, '#142342');
  sky.addColorStop(0.24, '#363d63');
  sky.addColorStop(0.5, '#8c5666');
  sky.addColorStop(0.72, '#d58464');
  sky.addColorStop(0.88, '#f4bc78');
  sky.addColorStop(1, '#fff0c2');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW.width, 476);

  // Rising sun halo & warm horizon dawn break
  const sunX = 760;
  const sunY = 456;

  // Wide low horizon dawn glow band
  const horizonGlow = ctx.createRadialGradient(sunX, 466, 30, sunX, 466, 620);
  horizonGlow.addColorStop(0, 'rgba(255, 248, 212, 0.85)');
  horizonGlow.addColorStop(0.35, 'rgba(255, 202, 128, 0.42)');
  horizonGlow.addColorStop(0.72, 'rgba(235, 138, 98, 0.14)');
  horizonGlow.addColorStop(1, 'rgba(220, 120, 90, 0)');
  ctx.fillStyle = horizonGlow;
  ctx.fillRect(0, 120, VIEW.width, 356);

  // Soft crepuscular dawn rays fanning upward from the breaking sun
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  for (let r = -3; r <= 3; r += 1) {
    const angle = -Math.PI * 0.5 + r * 0.24;
    const len = 360 + (Math.abs(r) % 2) * 70;
    const rayGrad = ctx.createLinearGradient(sunX, sunY, sunX + Math.cos(angle) * len, sunY + Math.sin(angle) * len);
    rayGrad.addColorStop(0, 'rgba(255, 244, 198, 0.22)');
    rayGrad.addColorStop(1, 'rgba(255, 214, 148, 0)');
    ctx.fillStyle = rayGrad;
    ctx.beginPath();
    ctx.moveTo(sunX, sunY);
    ctx.lineTo(sunX + Math.cos(angle - 0.055) * len, sunY + Math.sin(angle - 0.055) * len);
    ctx.lineTo(sunX + Math.cos(angle + 0.055) * len, sunY + Math.sin(angle + 0.055) * len);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  const sunHalo = ctx.createRadialGradient(sunX, sunY, 16, sunX, sunY, 240);
  sunHalo.addColorStop(0, 'rgba(255, 252, 228, 0.98)');
  sunHalo.addColorStop(0.32, 'rgba(255, 222, 148, 0.52)');
  sunHalo.addColorStop(1, 'rgba(242, 160, 108, 0)');
  ctx.fillStyle = sunHalo;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 240, 0, Math.PI * 2);
  ctx.fill();

  // Rising sun disc clipped cleanly at horizon
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, VIEW.width, 466);
  ctx.clip();
  ctx.fillStyle = '#fff8dc';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 44, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Soft painterly rose-gold morning cloud wisps (smooth gradients, no hard ellipse seams)
  const drawDawnWisp = (cx, cy, rx, ry) => {
    const cg = ctx.createRadialGradient(cx, cy + ry * 0.15, rx * 0.08, cx, cy, rx);
    cg.addColorStop(0, 'rgba(255, 214, 168, 0.34)');
    cg.addColorStop(0.45, 'rgba(182, 118, 128, 0.24)');
    cg.addColorStop(1, 'rgba(120, 82, 108, 0)');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  };
  drawDawnWisp(260, 146, 230, 34);
  drawDawnWisp(380, 168, 170, 26);
  drawDawnWisp(990, 160, 250, 36);
  drawDawnWisp(880, 190, 160, 24);
  drawDawnWisp(640, 368, 320, 28);

  // Distant seabirds gliding across dawn sky
  ctx.strokeStyle = 'rgba(38, 30, 44, 0.68)';
  ctx.lineWidth = 2;
  const birds = [
    [540, 172, 10],
    [575, 158, 8],
    [608, 182, 7],
    [884, 212, 9],
    [916, 198, 7],
  ];
  for (const [bx, by, bs] of birds) {
    const flap = Math.sin(t * 3.5 + bx) * 2.5;
    ctx.beginPath();
    ctx.moveTo(bx - bs, by + flap);
    ctx.quadraticCurveTo(bx - bs * 0.4, by - bs * 0.45, bx, by);
    ctx.quadraticCurveTo(bx + bs * 0.4, by - bs * 0.45, bx + bs, by + flap);
    ctx.stroke();
  }

  // 2. Calmer Shimmering Morning Sea
  const sea = ctx.createLinearGradient(0, 466, 0, VIEW.height);
  sea.addColorStop(0, '#5a6e82');
  sea.addColorStop(0.18, '#345573');
  sea.addColorStop(0.55, '#1d3c58');
  sea.addColorStop(1, '#0f2236');
  ctx.fillStyle = sea;
  ctx.fillRect(0, 466, VIEW.width, 254);

  // Warm golden horizon reflection wash across calm water
  const seaReflect = ctx.createRadialGradient(sunX, 468, 24, sunX, 490, 360);
  seaReflect.addColorStop(0, 'rgba(255, 236, 174, 0.56)');
  seaReflect.addColorStop(0.45, 'rgba(245, 186, 122, 0.22)');
  seaReflect.addColorStop(1, 'rgba(235, 160, 108, 0)');
  ctx.fillStyle = seaReflect;
  ctx.fillRect(0, 466, VIEW.width, 254);

  // Gentle calm morning water ripples & sun-path shimmer
  for (let i = 0; i < 16; i += 1) {
    const ry = 474 + i * 14.5;
    const spread = 104 - i * 3.2;
    const offset = Math.sin(t * 1.1 + i * 0.9) * 8;
    const alpha = Math.max(0.05, 0.42 - i * 0.021);
    ctx.fillStyle = `rgba(255, 234, 172, ${alpha.toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(sunX + offset, ry, Math.max(16, spread), 2.0, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Subtle calm horizontal water swell lines
  for (let row = 0; row < 5; row += 1) {
    const wy = 496 + row * 42;
    ctx.strokeStyle = `rgba(182, 212, 228, ${(0.09 + row * 0.015).toFixed(3)})`;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (let wx = 0; wx <= VIEW.width; wx += 80) {
      const oy = Math.sin(wx * 0.008 + t * 0.7 + row) * 1.6;
      if (wx === 0) ctx.moveTo(wx, wy + oy);
      else ctx.lineTo(wx, wy + oy);
    }
    ctx.stroke();
  }

  // Soft dawn horizon mist line
  const mist = ctx.createLinearGradient(0, 456, 0, 480);
  mist.addColorStop(0, 'rgba(255, 238, 198, 0)');
  mist.addColorStop(0.5, 'rgba(255, 238, 198, 0.28)');
  mist.addColorStop(1, 'rgba(255, 238, 198, 0)');
  ctx.fillStyle = mist;
  ctx.fillRect(0, 456, VIEW.width, 24);

  // 3. Fading Golden Lighthouse Beam from Left Headland
  const lx = 188;
  const ly = 298;
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  const fadeBeam = ctx.createRadialGradient(lx, ly, 8, lx, ly, 520);
  fadeBeam.addColorStop(0, 'rgba(255, 244, 192, 0.65)');
  fadeBeam.addColorStop(0.35, 'rgba(255, 214, 128, 0.22)');
  fadeBeam.addColorStop(1, 'rgba(255, 200, 110, 0)');
  ctx.fillStyle = fadeBeam;
  ctx.beginPath();
  ctx.moveTo(lx, ly - 6);
  ctx.lineTo(740, 238);
  ctx.lineTo(740, 358);
  ctx.lineTo(lx, ly + 6);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // 4. Karang Senja Headland & Lighthouse Silhouette (Left)
  ctx.fillStyle = '#1b2434';
  ctx.beginPath();
  ctx.moveTo(0, 720);
  ctx.lineTo(0, 462);
  ctx.lineTo(148, 456);
  ctx.lineTo(245, 488);
  ctx.lineTo(318, 560);
  ctx.lineTo(356, 720);
  ctx.closePath();
  ctx.fill();
  // Warm dawn rim along headland ridge
  ctx.strokeStyle = 'rgba(255, 204, 138, 0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(148, 456);
  ctx.lineTo(245, 488);
  ctx.lineTo(318, 560);
  ctx.stroke();

  // Lighthouse silhouette with warm dawn rim
  ctx.fillStyle = '#253145';
  ctx.beginPath();
  ctx.moveTo(168, 316);
  ctx.lineTo(208, 316);
  ctx.lineTo(218, 476);
  ctx.lineTo(158, 476);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 218, 152, 0.25)';
  ctx.beginPath();
  ctx.moveTo(204, 316);
  ctx.lineTo(208, 316);
  ctx.lineTo(218, 476);
  ctx.lineTo(212, 476);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffeab0';
  ctx.fillRect(174, 286, 28, 28);
  ctx.fillStyle = '#1a2333';
  ctx.beginPath();
  ctx.moveTo(166, 286);
  ctx.quadraticCurveTo(188, 264, 210, 286);
  ctx.closePath();
  ctx.fill();

  // 5. Cargo Brig Silhouetted Safe into Calm Open Water with Warm Lantern & Reflection (Right)
  const safeShipX = 975;
  const safeShipY = 514;
  // Soft mirrored reflection in calm morning water
  ctx.save();
  ctx.fillStyle = 'rgba(18, 28, 44, 0.26)';
  ctx.beginPath();
  ctx.ellipse(safeShipX - 4, safeShipY + 26, 70, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 224, 140, 0.28)';
  ctx.beginPath();
  ctx.ellipse(safeShipX - 18, safeShipY + 34, 18, 3.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  drawCargoShip(ctx, safeShipX, safeShipY, 1.15, {
    lit: true,
    dawn: true,
    facing: 1,
    time: t * 0.45,
  });

  // Warm extra lantern halo on the safe ship's masthead
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  const safeLampX = safeShipX - 21;
  const safeLampY = safeShipY - 66 + Math.sin(t * 0.45 * 2.1) * 2.2;
  const safeLampHalo = ctx.createRadialGradient(safeLampX, safeLampY, 2, safeLampX, safeLampY, 34);
  safeLampHalo.addColorStop(0, 'rgba(255, 248, 206, 0.92)');
  safeLampHalo.addColorStop(0.45, 'rgba(255, 212, 118, 0.36)');
  safeLampHalo.addColorStop(1, 'rgba(255, 190, 88, 0)');
  ctx.fillStyle = safeLampHalo;
  ctx.beginPath();
  ctx.arc(safeLampX, safeLampY, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 6. Ending Typography & Restart Hint
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Smooth unclipped radial halo behind text (no hard rectangle edges)
  const textBacking = ctx.createRadialGradient(VIEW.width * 0.5, 228, 30, VIEW.width * 0.5, 228, 420);
  textBacking.addColorStop(0, 'rgba(14, 20, 36, 0.46)');
  textBacking.addColorStop(0.6, 'rgba(14, 20, 36, 0.16)');
  textBacking.addColorStop(1, 'rgba(14, 20, 36, 0)');
  ctx.fillStyle = textBacking;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  ctx.shadowColor = 'rgba(10, 14, 24, 0.78)';
  ctx.shadowBlur = 16;
  ctx.fillStyle = '#fff6df';
  ctx.font = `700 54px ${SERIF}`;
  ctx.fillText('The End', VIEW.width * 0.5, 168);

  ctx.fillStyle = '#ffe5ad';
  ctx.font = `700 28px ${SERIF}`;
  ctx.fillText('The ship is safe. Dawn comes to Karang Senja.', VIEW.width * 0.5, 232);

  ctx.fillStyle = '#f5e6cb';
  ctx.font = `italic 21px ${SERIF}`;
  ctx.fillText('Mira kept the light alive through the storm.', VIEW.width * 0.5, 274);
  ctx.shadowBlur = 0;

  // Play Again button with generous horizontal padding
  const bw = 368;
  const bh = 56;
  const bx = VIEW.width * 0.5 - bw * 0.5;
  const by = 330;
  drawRoundedRect(ctx, bx, by, bw, bh, 12);
  ctx.fillStyle = 'rgba(18, 28, 46, 0.88)';
  ctx.fill();
  ctx.strokeStyle = PALETTE.lampGold;
  ctx.lineWidth = 2.2;
  ctx.stroke();

  ctx.fillStyle = PALETTE.lampGold;
  ctx.font = `700 21px ${SERIF}`;
  ctx.fillText('Click or Press Space to Play Again', VIEW.width * 0.5, by + bh * 0.5 + 1);
  ctx.restore();

  drawSceneVignette(ctx, VIEW.height, 0.24);
}

// ---------------------------------------------------------------------------
// Pause Overlay
// ---------------------------------------------------------------------------

function drawPauseOverlay(ctx) {
  ctx.save();
  ctx.fillStyle = 'rgba(6, 10, 18, 0.72)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  drawRoundedRect(ctx, VIEW.width * 0.5 - 230, VIEW.height * 0.5 - 92, 460, 184, 14);
  ctx.fillStyle = 'rgba(16, 24, 38, 0.96)';
  ctx.fill();
  ctx.strokeStyle = PALETTE.warmAmber;
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = PALETTE.lampGold;
  ctx.font = `700 42px ${SERIF}`;
  ctx.fillText('Paused', VIEW.width * 0.5, VIEW.height * 0.5 - 24);
  ctx.fillStyle = PALETTE.parchment;
  ctx.font = `18px ${SANS}`;
  ctx.fillText('Press Esc, P, or click anywhere to resume', VIEW.width * 0.5, VIEW.height * 0.5 + 32);
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Renderer Factory (Engine Contract)
// ---------------------------------------------------------------------------

export function createRenderer() {
  return {
    render(ctx, world, ui = {}) {
      const s = world.state;

      if (s.screen === SCREEN.TITLE) {
        drawTitleScreen(ctx, s);
        return;
      }
      if (s.screen === SCREEN.ENDING) {
        drawEndingScreen(ctx, s);
        return;
      }

      if (s.sceneId === SCENE.COTTAGE) {
        drawCottageScene(ctx, s);
      } else if (s.sceneId === SCENE.CLIFF) {
        drawCliffScene(ctx, s);
      } else if (s.sceneId === SCENE.LANTERN) {
        drawLanternScene(ctx, s);
      }

      // Subtle atmospheric lightning wash on outdoor/window storm scenes (suppressed when cottage shutters are closed)
      const cottageShut = s.sceneId === SCENE.COTTAGE && Boolean(s.flags && s.flags.cozyShutters);
      if (s.lightning.alpha > 0.01 && s.sceneId !== SCENE.LANTERN && !cottageShut) {
        const intensity = s.sceneId === SCENE.CLIFF ? 0.28 : 0.11;
        ctx.fillStyle = `rgba(218, 238, 255, ${(s.lightning.alpha * intensity).toFixed(3)})`;
        ctx.fillRect(0, 0, VIEW.width, HUD.sceneHeight);
      }

      drawMira(ctx, s);
      drawHotspotHover(ctx, world);
      drawHud(ctx, world, ui);

      if (s.paused) {
        drawPauseOverlay(ctx);
      }
    },
  };
}
