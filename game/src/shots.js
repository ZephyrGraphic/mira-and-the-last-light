// Deterministic screenshot staging behind ?shot=start|cottage|lantern|end.
// Resets and advances the real world state from the query seed so every capture is reproducible.

import { SCENE, SCREEN, STEP } from './config.js';

function advanceSteps(world, count) {
  for (let i = 0; i < count; i += 1) {
    world.step(STEP, 0);
  }
}

export function stageShot(shotName, world) {
  const seed = world.state.seed;
  world.reset(seed);
  const s = world.state;

  if (shotName === 'cottage') {
    s.screen = SCREEN.PLAY;
    s.sceneId = SCENE.COTTAGE;
    s.flags.hasMatches = true;
    s.flags.hasOilCan = true;
    s.inventory = ['matches', 'oil_can'];
    s.selectedItem = null;
    s.hoveredSlot = -1;
    s.lightning.alpha = 0.22;

    // If a dedicated keeper's-log hotspot exists in the cottage scene, trigger it
    // deterministically at its standPos so the staged dialogue is its real opening line.
    const hotspots = (world.currentScene && world.currentScene()?.hotspots) || [];
    const logHotspot = hotspots.find(
      (h) => h && h.id !== 'table' && (/log/i.test(h.id) || /log/i.test(h.name || '')),
    ) || null;

    let stagedLogDialogue = false;
    if (logHotspot && typeof world.triggerHotspot === 'function') {
      const stand = logHotspot.standPos || { x: 585, y: 482 };
      s.mira.x = stand.x;
      s.mira.y = stand.y;
      s.mira.targetX = stand.x;
      s.mira.targetY = stand.y;
      s.mira.walking = false;
      world.triggerHotspot(logHotspot.id);
      stagedLogDialogue = Boolean(s.dialogue.active && s.dialogue.current);
    }

    s.mira.x = 585;
    s.mira.y = 482;
    s.mira.targetX = 585;
    s.mira.targetY = 482;
    s.mira.facing = 1;
    s.mira.walking = false;
    s.selectedItem = stagedLogDialogue ? null : 'matches';
    s.hoveredHotspot = stagedLogDialogue ? logHotspot : world.getHotspotById('painting');

    if (!stagedLogDialogue) {
      world.say([
        {
          speaker: 'Mira',
          text: "Matches and lamp oil are in my pack—now where did Grandfather hide the brass lighthouse key? That painting looks crooked…",
        },
      ]);
    }
    advanceSteps(world, 45);
    // Re-assert gentle window lightning glint for visual drama, deterministically
    s.lightning.alpha = 0.28;
    return;
  }

  if (shotName === 'lantern') {
    s.screen = SCREEN.PLAY;
    s.sceneId = SCENE.LANTERN;
    s.flags.hasMatches = true;
    s.flags.hasOilCan = true;
    s.flags.paintingExamined = true;
    s.flags.hasBrassKey = true;
    s.flags.hasLensCloth = true;
    s.flags.visitedCliff = true;
    s.flags.lighthouseUnlocked = true;
    s.flags.lensCleaned = true;
    s.flags.lampFilled = true;
    s.flags.lampLit = true;
    s.inventory = ['matches', 'oil_can', 'brass_key', 'lens_cloth'];
    s.selectedItem = null;
    s.mira.x = 430;
    s.mira.y = 484;
    s.mira.targetX = 430;
    s.mira.targetY = 484;
    s.mira.facing = 1;
    s.mira.walking = false;
    s.hoveredHotspot = null;
    s.hoveredSlot = -1;
    s.beamAngle = 0.15;
    s.shipTurnProgress = 0.58;
    s.dawnProgress = 0.42;
    world.say([
      {
        speaker: 'Mira',
        text: 'The Great Lamp is lit! Golden fire sweeps across Karang Senja reef—and the ship is turning clear of the rocks!',
      },
    ]);
    advanceSteps(world, 36);
    // Lock beam sweep to a dramatic composition sweeping directly toward the turning ship
    s.beamAngle = 0.18;
    return;
  }

  if (shotName === 'end') {
    s.screen = SCREEN.ENDING;
    s.sceneId = SCENE.LANTERN;
    s.flags.lampLit = true;
    s.dawnProgress = 1;
    s.shipTurnProgress = 1;
    advanceSteps(world, 30);
    s.dawnProgress = 1;
    s.shipTurnProgress = 1;
    return;
  }

  // Default: 'start' title screen
  s.screen = SCREEN.TITLE;
  s.sceneId = SCENE.CLIFF;
  s.beamAngle = 0.25;
  advanceSteps(world, 32);
  s.lightning.alpha = 0.18;
}
