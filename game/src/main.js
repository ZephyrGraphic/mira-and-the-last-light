// Entry point and fixed-timestep engine loop for "Mira and the Last Light".

import { createAudio } from './audio.js';
import { HUD, MAX_DT, SCREEN, STEP, VIEW } from './config.js';
import { computeViewportTransform, createInput } from './input.js';
import { parseSeedFromQuery } from './random.js';
import { createRenderer } from './render.js';
import { stageShot } from './shots.js';
import { createWorld } from './world.js';

const canvas = document.getElementById('game');
const statusEl = document.getElementById('status');
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = parseSeedFromQuery(window.location.search);

const audio = createAudio();
const world = createWorld(seed, (soundName) => audio.play(soundName));
const renderer = createRenderer();

let cssWidth = window.innerWidth;
let cssHeight = window.innerHeight;
let dpr = window.devicePixelRatio || 1;
let lastStatusText = '';
let keyboardCycleIndex = -1;

function resizeCanvas() {
  cssWidth = Math.max(320, canvas.clientWidth || window.innerWidth);
  cssHeight = Math.max(240, canvas.clientHeight || window.innerHeight);
  dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(cssWidth * dpr);
  canvas.height = Math.round(cssHeight * dpr);
}

window.addEventListener('resize', resizeCanvas);
resizeCanvas();

function hitTestInventorySlot(x, y) {
  for (let i = 0; i < HUD.slotCount; i += 1) {
    const sx = HUD.slotStartX + i * (HUD.slotSize + HUD.slotGap);
    const sy = HUD.slotY;
    if (x >= sx && x <= sx + HUD.slotSize && y >= sy && y <= sy + HUD.slotSize) {
      return i;
    }
  }
  return -1;
}

function hitTestPauseButton(x, y) {
  return x >= VIEW.width - 118 && x <= VIEW.width - 16 && y >= 8 && y <= 34;
}

function updateCursor(x, y) {
  const s = world.state;
  if (s.screen === SCREEN.TITLE || s.screen === SCREEN.ENDING || s.paused) {
    canvas.style.cursor = 'pointer';
    return;
  }
  if (s.dialogue.active && y >= HUD.barY && x <= HUD.dialogueBox.x + HUD.dialogueBox.w) {
    canvas.style.cursor = 'pointer';
    return;
  }
  if (s.hoveredHotspot || s.hoveredSlot >= 0 || hitTestPauseButton(x, y)) {
    canvas.style.cursor = 'pointer';
    return;
  }
  canvas.style.cursor = 'default';
}

function handleHover(x, y) {
  const s = world.state;
  if (s.screen !== SCREEN.PLAY || s.paused) {
    s.hoveredHotspot = null;
    s.hoveredSlot = -1;
    updateCursor(x, y);
    return;
  }
  const slot = hitTestInventorySlot(x, y);
  s.hoveredSlot = slot >= 0 && slot < s.inventory.length ? slot : -1;
  if (y < HUD.sceneHeight && s.hoveredSlot === -1) {
    s.hoveredHotspot = world.findHotspotAt(x, y);
  } else {
    s.hoveredHotspot = null;
  }
  updateCursor(x, y);
}

function handleClick(x, y) {
  const s = world.state;

  if (s.screen === SCREEN.TITLE) {
    world.startNewGame();
    audio.setAmbienceLevel(s.sceneId, s.flags.lampLit);
    return;
  }

  if (s.screen === SCREEN.ENDING) {
    world.startNewGame();
    audio.setAmbienceLevel(s.sceneId, s.flags.lampLit);
    return;
  }

  if (s.paused) {
    s.paused = false;
    return;
  }

  if (hitTestPauseButton(x, y)) {
    s.paused = true;
    return;
  }

  // Click inventory slot (allowed anytime during play, even while dialogue is open)
  const slot = hitTestInventorySlot(x, y);
  if (slot >= 0) {
    if (slot < s.inventory.length) {
      world.selectSlot(slot);
    } else {
      world.selectItem(null);
    }
    return;
  }

  // Clicking dialogue bar or anywhere while dialogue is active advances the line
  if (s.dialogue.active) {
    world.advanceDialogue();
    return;
  }

  // Scene interaction
  if (y < HUD.sceneHeight) {
    const hotspot = world.findHotspotAt(x, y);
    if (hotspot) {
      world.triggerHotspot(hotspot.id);
    } else {
      if (s.selectedItem) world.selectItem(null);
      world.walkTo(x, y);
    }
  }
}

function handleRightClick() {
  const s = world.state;
  if (s.selectedItem) {
    world.selectItem(null);
  }
}

function handleConfirm() {
  const s = world.state;
  if (s.screen === SCREEN.TITLE || s.screen === SCREEN.ENDING) {
    world.startNewGame();
    audio.setAmbienceLevel(s.sceneId, s.flags.lampLit);
    return;
  }
  if (s.paused) {
    s.paused = false;
    return;
  }
  if (s.dialogue.active) {
    world.advanceDialogue();
    return;
  }
  if (s.hoveredHotspot) {
    world.triggerHotspot(s.hoveredHotspot.id);
  }
}

function handleCycleHotspot(dir) {
  const s = world.state;
  if (s.screen !== SCREEN.PLAY || s.paused) return;
  const list = world.currentScene().hotspots;
  if (list.length === 0) return;
  keyboardCycleIndex = (keyboardCycleIndex + dir + list.length) % list.length;
  s.hoveredHotspot = list[keyboardCycleIndex];
}

const input = createInput(canvas, {
  onUserGesture: () => audio.unlock(),
  onHover: handleHover,
  onClick: handleClick,
  onRightClick: handleRightClick,
  onConfirm: handleConfirm,
  onPauseToggle: () => {
    if (world.state.screen === SCREEN.PLAY) {
      world.state.paused = !world.state.paused;
    }
  },
  onMuteToggle: () => audio.toggleMute(),
  onSelectSlot: (idx) => {
    if (world.state.screen === SCREEN.PLAY && !world.state.paused) {
      world.selectSlot(idx);
    }
  },
  onCycleHotspot: handleCycleHotspot,
  onWindowBlur: () => {
    if (!shotName && world.state.screen === SCREEN.PLAY) {
      world.state.paused = true;
    }
  },
});

// Deterministic screenshot staging when ?shot=... is provided
if (shotName) {
  stageShot(shotName, world);
}

function drawFrame() {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = '#09101c';
  ctx.fillRect(0, 0, cssWidth, cssHeight);

  const { scale, offsetX, offsetY } = computeViewportTransform(cssWidth, cssHeight);
  ctx.save();
  ctx.translate(offsetX, offsetY);
  ctx.scale(scale, scale);

  // Clip to the 1280x720 virtual stage
  ctx.beginPath();
  ctx.rect(0, 0, VIEW.width, VIEW.height);
  ctx.clip();

  renderer.render(ctx, world, {
    pointer: input.pointer,
    muted: audio.isMuted(),
  });

  ctx.restore();
}

function syncAccessibilityStatus() {
  const text = world.state.statusAnnouncement;
  if (text && text !== lastStatusText && statusEl) {
    lastStatusText = text;
    statusEl.textContent = text;
  }
}

let lastTime = performance.now();
let accumulator = 0;
let lastSceneId = world.state.sceneId;
let lastLampLit = world.state.flags.lampLit;

function frame(now) {
  let dt = (now - lastTime) / 1000;
  lastTime = now;
  if (dt > MAX_DT) dt = MAX_DT;

  if (!world.state.paused && !shotName) {
    accumulator += dt;
    while (accumulator >= STEP) {
      world.step(STEP, input.getWalkDirection());
      accumulator -= STEP;
    }
    if (world.state.sceneId !== lastSceneId || world.state.flags.lampLit !== lastLampLit) {
      if (world.state.sceneId !== lastSceneId) {
        lastSceneId = world.state.sceneId;
        keyboardCycleIndex = -1;
      }
      lastLampLit = world.state.flags.lampLit;
      audio.setAmbienceLevel(world.state.sceneId, world.state.flags.lampLit);
    }
  }

  syncAccessibilityStatus();
  drawFrame();
  window.requestAnimationFrame(frame);
}

drawFrame();
window.requestAnimationFrame(frame);
