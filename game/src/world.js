// World state, scenes, hotspots, character movement, dialogue queue, and puzzle state machine
// for "Mira and the Last Light".

import { ITEMS, PLAYER, SCENE, SCREEN, VIEW } from './config.js';
import { createSeededRng, randomRange } from './random.js';

export const SCENES = Object.freeze({
  [SCENE.COTTAGE]: Object.freeze({
    id: SCENE.COTTAGE,
    title: "Keeper's Cottage — Karang Senja",
    walkArea: { minX: 115, maxX: 1135, minY: 438, maxY: 516 },
    spawn: { x: 470, y: 478, facing: 1 },
    hotspots: [
      {
        id: 'window',
        name: 'Rain Window',
        verb: 'Look through',
        rect: { x: 112, y: 112, w: 224, h: 176 },
        standPos: { x: 235, y: 458 },
      },
      {
        id: 'shutters',
        name: 'Storm Shutters',
        verb: 'Close',
        rect: { x: 96, y: 270, w: 256, h: 36 },
        standPos: { x: 235, y: 458 },
      },
      {
        id: 'stove',
        name: 'Iron Stove',
        verb: 'Warm hands at',
        rect: { x: 372, y: 242, w: 118, h: 184 },
        standPos: { x: 430, y: 462 },
      },
      {
        id: 'painting',
        name: "Keeper's Painting",
        verb: 'Examine',
        rect: { x: 540, y: 108, w: 184, h: 134 },
        standPos: { x: 632, y: 454 },
      },
      {
        id: 'table',
        name: 'Oak Table',
        verb: 'Inspect',
        rect: { x: 506, y: 344, w: 232, h: 112 },
        standPos: { x: 622, y: 474 },
      },
      {
        id: 'logbook',
        name: "Keeper's Logbook",
        verb: 'Read',
        rect: { x: 620, y: 324, w: 88, h: 44 },
        standPos: { x: 658, y: 474 },
      },
      {
        id: 'shelf',
        name: 'Brass Shelf',
        verb: 'Check',
        rect: { x: 786, y: 152, w: 192, h: 132 },
        standPos: { x: 878, y: 456 },
      },
      {
        id: 'cat',
        name: 'Sable the Cat',
        verb: 'Talk to',
        rect: { x: 816, y: 372, w: 118, h: 80 },
        standPos: { x: 802, y: 478 },
      },
      {
        id: 'cottage_door',
        name: 'Storm Door',
        verb: 'Go outside via',
        rect: { x: 1034, y: 142, w: 156, h: 302 },
        standPos: { x: 1085, y: 470 },
      },
    ],
  }),

  [SCENE.CLIFF]: Object.freeze({
    id: SCENE.CLIFF,
    title: 'Storm Cliff Path — Karang Senja',
    walkArea: { minX: 110, maxX: 1135, minY: 440, maxY: 516 },
    spawn: { x: 205, y: 476, facing: 1 },
    hotspots: [
      {
        id: 'cottage_return',
        name: 'Cottage Door',
        verb: 'Return inside',
        rect: { x: 42, y: 196, w: 148, h: 266 },
        standPos: { x: 165, y: 472 },
      },
      {
        id: 'signpost',
        name: 'Weathered Signpost',
        verb: 'Read',
        rect: { x: 264, y: 248, w: 112, h: 184 },
        standPos: { x: 326, y: 468 },
      },
      {
        id: 'tide_pool',
        name: 'Tide Pool',
        verb: 'Peer into',
        rect: { x: 432, y: 430, w: 212, h: 78 },
        standPos: { x: 525, y: 456 },
      },
      {
        id: 'crates',
        name: 'Supply Crates',
        verb: 'Search',
        rect: { x: 676, y: 320, w: 178, h: 122 },
        standPos: { x: 758, y: 468 },
      },
      {
        id: 'lighthouse_door',
        name: 'Lighthouse Door',
        verb: 'Open',
        rect: { x: 960, y: 166, w: 172, h: 288 },
        standPos: { x: 1018, y: 470 },
      },
    ],
  }),

  [SCENE.LANTERN]: Object.freeze({
    id: SCENE.LANTERN,
    title: 'Lantern Room — Great Tower',
    walkArea: { minX: 165, maxX: 1110, minY: 442, maxY: 516 },
    spawn: { x: 255, y: 478, facing: 1 },
    hotspots: [
      {
        id: 'stairs_down',
        name: 'Tower Stairs',
        verb: 'Descend',
        rect: { x: 72, y: 312, w: 156, h: 170 },
        standPos: { x: 205, y: 474 },
      },
      {
        id: 'rail',
        name: 'Gallery Rail',
        verb: 'Look over',
        rect: { x: 256, y: 274, w: 218, h: 132 },
        standPos: { x: 365, y: 468 },
      },
      {
        id: 'lens',
        name: 'Fresnel Lens',
        verb: 'Examine',
        rect: { x: 504, y: 118, w: 272, h: 154 },
        standPos: { x: 640, y: 462 },
      },
      {
        id: 'lamp',
        name: 'Great Lamp',
        verb: 'Inspect',
        rect: { x: 562, y: 274, w: 156, h: 146 },
        standPos: { x: 640, y: 472 },
      },
      {
        id: 'ship',
        name: 'Approaching Ship',
        verb: 'Watch',
        rect: { x: 844, y: 152, w: 336, h: 208 },
        standPos: { x: 960, y: 468 },
      },
    ],
  }),
});

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function makeRain(rng, count = 90) {
  const drops = [];
  for (let i = 0; i < count; i += 1) {
    drops.push({
      x: randomRange(rng, 0, VIEW.width),
      y: randomRange(rng, 0, 560),
      speed: randomRange(rng, 520, 820),
      length: randomRange(rng, 14, 28),
    });
  }
  return drops;
}

export function createWorld(seed = 1, onSound = null) {
  let rng = createSeededRng(seed);

  function emitSound(name) {
    if (onSound) onSound(name);
  }

  function freshState() {
    rng = createSeededRng(seed);
    return {
      seed,
      screen: SCREEN.TITLE,
      sceneId: SCENE.COTTAGE,
      time: 0,
      paused: false,
      mira: {
        x: 470,
        y: 478,
        targetX: 470,
        targetY: 478,
        facing: 1,
        walking: false,
        walkPhase: 0,
        stepTimer: 0,
      },
      pendingAction: null, // { type: 'hotspot', hotspotId, itemId }
      inventory: [],
      selectedItem: null,
      dialogue: {
        active: false,
        current: null, // { speaker, text }
        queue: [],
      },
      flags: {
        hasMatches: false,
        hasOilCan: false,
        paintingExamined: false,
        hasBrassKey: false,
        hasLensCloth: false,
        visitedCliff: false,
        lighthouseUnlocked: false,
        lensCleaned: false,
        lampFilled: false,
        lampLit: false,
        logbookRead: false,
        cozyShutters: false,
        catTalkCount: 0,
        catRemarkedOnKey: false,
        catRemarkedOnStorm: false,
        catRemarkedOnUnlock: false,
        catRemarkedOnShutters: false,
      },
      beamAngle: -0.4,
      shipProgress: 0.28,
      shipTurnProgress: 0,
      dawnProgress: 0,
      foghornDelay: 0,
      lightning: { alpha: 0, cooldown: 5.5 },
      rain: makeRain(rng, 96),
      hoveredHotspot: null,
      hoveredSlot: -1,
      statusAnnouncement: '',
    };
  }

  const state = freshState();

  function reset(nextSeed = seed) {
    seed = nextSeed;
    const next = freshState();
    Object.assign(state, next);
  }

  function currentScene() {
    return SCENES[state.sceneId];
  }

  function getHotspotById(id) {
    return currentScene().hotspots.find((h) => h.id === id) || null;
  }

  function say(lines, { onComplete = null } = {}) {
    const entries = lines.map((entry, idx) => ({
      speaker: entry.speaker,
      text: entry.text,
      onDone: idx === lines.length - 1 ? onComplete : null,
    }));
    if (entries.length === 0) return;
    state.dialogue.current = entries[0];
    state.dialogue.queue = entries.slice(1);
    state.dialogue.active = true;
    state.statusAnnouncement = `${entries[0].speaker}: ${entries[0].text}`;
  }

  function advanceDialogue() {
    if (!state.dialogue.active) return false;
    const finished = state.dialogue.current;
    if (state.dialogue.queue.length > 0) {
      const next = state.dialogue.queue.shift();
      state.dialogue.current = next;
      state.statusAnnouncement = `${next.speaker}: ${next.text}`;
      emitSound('click');
      return true;
    }
    state.dialogue.active = false;
    state.dialogue.current = null;
    if (finished && typeof finished.onDone === 'function') {
      finished.onDone();
    }
    return true;
  }

  function addItem(itemId) {
    if (!ITEMS[itemId]) return false;
    if (!state.inventory.includes(itemId)) {
      state.inventory.push(itemId);
      emitSound('pickup');
      return true;
    }
    return false;
  }

  function selectItem(itemId) {
    if (itemId === null || state.selectedItem === itemId) {
      state.selectedItem = null;
      emitSound('click');
      return;
    }
    if (state.inventory.includes(itemId)) {
      state.selectedItem = itemId;
      emitSound('select');
    }
  }

  function selectSlot(index) {
    if (index < 0 || index >= state.inventory.length) {
      state.selectedItem = null;
      return;
    }
    selectItem(state.inventory[index]);
  }

  function startNewGame() {
    reset(seed);
    state.screen = SCREEN.PLAY;
    state.sceneId = SCENE.COTTAGE;
    state.mira.x = 460;
    state.mira.y = 478;
    state.mira.targetX = 460;
    state.mira.targetY = 478;
    state.mira.facing = 1;
    say([
      {
        speaker: 'Mira',
        text: 'The thunder shook the rafters—and the tower beam is gone! A merchant hull is already creeping toward Karang Senja reef.',
      },
      {
        speaker: 'Mira',
        text: 'I need to gather lamp supplies here in the cottage, climb the cliff path, and relight the Great Lamp before she strikes.',
      },
    ]);
  }

  function goToScene(nextSceneId, spawnOverride = null) {
    const target = SCENES[nextSceneId];
    if (!target) return;
    state.sceneId = nextSceneId;
    const pos = spawnOverride || target.spawn;
    state.mira.x = pos.x;
    state.mira.y = pos.y;
    state.mira.targetX = pos.x;
    state.mira.targetY = pos.y;
    state.mira.facing = pos.facing ?? 1;
    state.mira.walking = false;
    state.pendingAction = null;
    state.hoveredHotspot = null;
    emitSound('door');

    if (nextSceneId === SCENE.CLIFF) {
      const firstVisit = !state.flags.visitedCliff;
      state.flags.visitedCliff = true;
      if (firstVisit) {
        const missing = [];
        if (!state.flags.hasMatches) missing.push('matches');
        if (!state.flags.hasOilCan) missing.push('oil');
        if (!state.flags.hasBrassKey) missing.push('the tower key');
        if (missing.length > 0) {
          const missingText =
            missing.length === 1
              ? missing[0]
              : missing.length === 2
                ? `${missing[0]} or ${missing[1]}`
                : `${missing.slice(0, -1).join(', ')}, or ${missing[missing.length - 1]}`;
          say([
            {
              speaker: 'Mira',
              text: `Gale-force spray out here! I can still duck back inside if I need ${missingText}.`,
            },
          ]);
        } else {
          say([
            {
              speaker: 'Mira',
              text: 'Rain is lashing the cliff stones. The tower stands just ahead—keep your footing, Mira.',
            },
          ]);
        }
      }
    } else if (nextSceneId === SCENE.LANTERN && !state.flags.lampLit) {
      say([
        {
          speaker: 'Mira',
          text: 'The lantern room is pitch dark. Through the curved glass, that ship is closing on the reef.',
        },
      ]);
    }
  }

  function walkTo(x, y, pendingAction = null) {
    const area = currentScene().walkArea;
    const clampedX = clamp(x, area.minX, area.maxX);
    const clampedY = clamp(y, area.minY, area.maxY);
    state.mira.targetX = clampedX;
    state.mira.targetY = clampedY;
    state.pendingAction = pendingAction;

    const dx = clampedX - state.mira.x;
    const dy = clampedY - state.mira.y;
    const dist = Math.hypot(dx, dy);
    if (dist <= PLAYER.arriveRadius) {
      state.mira.walking = false;
      if (pendingAction) {
        state.pendingAction = null;
        executeHotspotAction(pendingAction.hotspotId, pendingAction.itemId);
      }
      return;
    }
    if (Math.abs(dx) > 2) state.mira.facing = dx >= 0 ? 1 : -1;
    state.mira.walking = true;
  }

  function triggerHotspot(hotspotId) {
    const hs = getHotspotById(hotspotId);
    if (!hs) return;
    const itemId = state.selectedItem;
    walkTo(hs.standPos.x, hs.standPos.y, {
      type: 'hotspot',
      hotspotId,
      itemId,
    });
  }

  function handleCatTalk() {
    const f = state.flags;
    f.catTalkCount += 1;
    emitSound('cat');

    // Optional beat: one-time reaction after Mira closes the storm shutters
    if (f.cozyShutters && !f.catRemarkedOnShutters) {
      f.catRemarkedOnShutters = true;
      say([
        {
          speaker: 'Sable',
          text: 'Purrrr… You latched the storm shutters? Now that is proper lighthouse keeping. My whiskers finally stopped shivering.',
        },
      ]);
      return;
    }

    // Progress state: Ready to light (lens cleaned & lamp filled)
    if (f.lensCleaned && f.lampFilled && !f.lampLit) {
      say([
        {
          speaker: 'Sable',
          text: 'The Fresnel lens is gleaming and the oil basin is brimming—why are you down here chatting with a cat?! Climb back up and strike a storm match on the Great Lamp!',
        },
      ]);
      return;
    }

    // Progress state: Lens cleaned, needs oil in the Great Lamp
    if (f.lensCleaned && !f.lampFilled) {
      say([
        {
          speaker: 'Sable',
          text: f.hasOilCan
            ? 'Sparkling prisms, empty basin—hurry back up the tower and pour that copper oil can into the Great Lamp before the brig runs out of sea room!'
            : 'You polished the lens without grabbing the lamp oil? Classic Mira. Take the copper oil can off the brass shelf and fill the Great Lamp.',
        },
      ]);
      return;
    }

    // Progress state: Has lens cloth, needs to unlock tower or clean lens
    if (f.hasLensCloth && !f.lensCleaned) {
      if (!f.hasBrassKey) {
        say([
          {
            speaker: 'Sable',
            text: 'Lovely chamois cloth, truly—shame you still need the brass key behind the crooked painting to get inside the tower.',
          },
        ]);
        return;
      }
      if (!f.lighthouseUnlocked) {
        say([
          {
            speaker: 'Sable',
            text: 'Chamois cloth in your pocket and brass key in hand! Unlock the lighthouse door out on the cliff and wipe the salt off that Fresnel lens.',
          },
        ]);
        return;
      }
      if (!f.catRemarkedOnUnlock) {
        f.catRemarkedOnUnlock = true;
        say([
          {
            speaker: 'Sable',
            text: 'Mrrrow. You finally turned that stubborn brass lock? Good—now hurry up the stairs before the reef claims another hull.',
          },
        ]);
        return;
      }
      say([
        {
          speaker: 'Sable',
          text: 'Quit dawdling by the stove—climb the tower stairs and polish the salt-crusted Fresnel lens with that chamois cloth first!',
        },
      ]);
      return;
    }

    // Progress state: Lighthouse unlocked, still needs lens cloth
    if (f.lighthouseUnlocked && !f.lampLit) {
      if (!f.catRemarkedOnUnlock) {
        f.catRemarkedOnUnlock = true;
        say([
          {
            speaker: 'Sable',
            text: 'Mrrrow. You finally turned that stubborn brass lock? Good—now hurry up the stairs before the reef claims another hull.',
          },
        ]);
        return;
      }
      if (f.visitedCliff && !f.catRemarkedOnStorm) {
        f.catRemarkedOnStorm = true;
        say([
          {
            speaker: 'Sable',
            text: 'Pfft! You smell like salt spray and soaked wool. Did you check the crates out on the cliff path? Grandfather kept chamois cloth in there.',
          },
        ]);
        return;
      }
      say([
        {
          speaker: 'Sable',
          text: 'The tower door is unlocked, brilliant—now raid the supply crates out on the cliff path for the chamois cloth so you can clean the Fresnel lens.',
        },
      ]);
      return;
    }

    if (f.visitedCliff && !f.catRemarkedOnStorm) {
      f.catRemarkedOnStorm = true;
      say([
        {
          speaker: 'Sable',
          text: 'Pfft! You smell like salt spray and soaked wool. Did you check the crates out on the cliff path? Grandfather kept chamois cloth in there.',
        },
      ]);
      return;
    }

    // Progress state: Has brass key (needs remaining cottage supplies or cliff/tower)
    if (f.hasBrassKey && !f.lampLit) {
      if (!f.catRemarkedOnKey) {
        f.catRemarkedOnKey = true;
        say([
          {
            speaker: 'Sable',
            text: 'Purrr… So you found the brass key behind the painting! I watched Grandfather hide it there every winter.',
          },
          {
            speaker: 'Mira',
            text: 'You could have told me ten minutes ago, Sable.',
          },
        ]);
        return;
      }
      if (!f.hasMatches) {
        say([
          {
            speaker: 'Sable',
            text: 'Tower key secured—still need a spark, though. Grab the storm matches off the oak table before you brave the gale.',
          },
        ]);
        return;
      }
      if (!f.hasOilCan) {
        say([
          {
            speaker: 'Sable',
            text: 'Brass key in pocket, yet the copper oil can is still sitting on the brass shelf. Take it—fire is picky about fuel.',
          },
        ]);
        return;
      }
      say([
        {
          speaker: 'Sable',
          text: 'You have the brass key, oil, and matches—now march out the storm door, unlock the lighthouse, and check the cliff crates for chamois cloth.',
        },
      ]);
      return;
    }

    // Progress state: Start (first talk)
    if (f.catTalkCount === 1 && !f.hasMatches && !f.hasOilCan) {
      say([
        {
          speaker: 'Sable',
          text: 'Mrow? A ship on the rocks and you wake me from my stove-nap? Check the crooked painting on the wall—your grandfather never hung anything straight without a reason.',
        },
      ]);
      return;
    }

    // Progress state: Has matches, needs oil
    if (f.hasMatches && !f.hasOilCan) {
      say([
        {
          speaker: 'Sable',
          text: 'Storm matches in your pocket—lovely, now stop admiring them and grab the copper oil can off the brass shelf. A dry wick will not save that ship.',
        },
      ]);
      return;
    }

    // Progress state: Has oil, needs matches
    if (!f.hasMatches && f.hasOilCan) {
      say([
        {
          speaker: 'Sable',
          text: 'You remembered the lamp oil, clever girl, yet you walked right past the storm matches on the oak table. Honestly, my paws would be faster.',
        },
      ]);
      return;
    }

    // Progress state: Start (neither matches nor oil, repeat talk)
    if (!f.hasMatches || !f.hasOilCan) {
      say([
        {
          speaker: 'Sable',
          text: 'Yawn… Matches on the table, oil on the brass shelf. Honestly, who is the real lighthouse keeper in this cottage?',
        },
      ]);
      return;
    }

    // Progress state: Has matches & oil, needs brass key
    if (!f.hasBrassKey && !f.lampLit) {
      say([
        {
          speaker: 'Sable',
          text: f.paintingExamined
            ? 'The painting is already swung aside and the brass key is practically winking at you from the nook. Snag it before I bat it under the stove.'
            : 'Matches and oil both packed—now all you lack is the tower key. Try that crooked painting on the wall; Grandfather never hung anything straight without a secret.',
        },
      ]);
      return;
    }

    say([
      {
        speaker: 'Sable',
        text: 'Purrr. I will guard the stove while you save the sailors. Bring back a dry sardine if you survive the stairs.',
      },
    ]);
  }

  function handleCatItem(itemId) {
    emitSound('cat');
    switch (itemId) {
      case 'matches':
        say([{ speaker: 'Sable', text: 'Hiss! Keep those sulphur sticks away from my whiskers, Mira.' }]);
        break;
      case 'oil_can':
        say([{ speaker: 'Sable', text: 'Mrow—that is lamp oil, not cod-liver oil. My coat is glossy enough already.' }]);
        break;
      case 'brass_key':
        say([{ speaker: 'Sable', text: 'Yes, yes, the tower key. Try it on the lighthouse door, not on a dignified cat.' }]);
        break;
      case 'lens_cloth':
        say([{ speaker: 'Sable', text: 'Soft chamois… tempting as a pillow, but the Fresnel lens up in the tower needs it more.' }]);
        break;
      default:
        break;
    }
  }

  function executeHotspotAction(hotspotId, itemId) {
    const f = state.flags;

    // Using an item on a hotspot clears the selection after attempting it.
    if (itemId) {
      state.selectedItem = null;
      handleUseItem(itemId, hotspotId);
      return;
    }

    // Direct examine / interact (no item selected)
    switch (hotspotId) {
      // --- COTTAGE ---
      case 'window':
        say([
          {
            speaker: 'Mira',
            text: f.lampLit
              ? 'Golden light sweeps over the whitecaps. The storm looks smaller already.'
              : f.cozyShutters
                ? 'Peeking between the latched shutter slats, I can still see that tiny red masthead light drifting straight toward Karang Senja reef.'
                : 'Sheets of rain hammer the panes. Out beyond the headland, a tiny red masthead light is drifting straight toward Karang Senja reef.',
          },
        ]);
        break;

      case 'shutters':
        if (!f.cozyShutters) {
          f.cozyShutters = true;
          emitSound('door');
          say([
            {
              speaker: 'Mira',
              text: 'There—storm shutters latched tight. The howling wind drops to a dull hum, and the stove warmth stays inside where it belongs.',
            },
          ]);
        } else {
          say([
            {
              speaker: 'Mira',
              text: 'The oak storm shutters are bolted snug against the squall. Cozy enough in here for a whole winter.',
            },
          ]);
        }
        break;

      case 'stove':
        say([
          {
            speaker: 'Narrator',
            text: 'Driftwood embers crackle inside the cast-iron stove. A copper kettle hums softly—the last quiet thing on the island tonight.',
          },
        ]);
        break;

      case 'painting':
        if (!f.paintingExamined) {
          f.paintingExamined = true;
          emitSound('click');
          say([
            {
              speaker: 'Mira',
              text: "Grandfather's oil painting of Karang Senja at dawn—and it is hanging crooked. Wait… there is a recessed nook behind the frame!",
            },
            {
              speaker: 'Narrator',
              text: 'A salt-worn Brass Key glints on a hook behind the canvas. Click the painting again to take it.',
            },
          ]);
        } else if (!f.hasBrassKey) {
          f.hasBrassKey = true;
          addItem('brass_key');
          say([
            {
              speaker: 'Mira',
              text: 'Got the Brass Key! That will open the heavy ironbound door at the base of the lighthouse.',
            },
          ]);
        } else {
          say([
            {
              speaker: 'Mira',
              text: "Grandfather painted the tower's beam cutting a calm indigo sea. Tonight it is my turn to keep that promise.",
            },
          ]);
        }
        break;

      case 'table':
        if (!f.hasMatches) {
          f.hasMatches = true;
          addItem('matches');
          say([
            {
              speaker: 'Mira',
              text: 'Storm Matches—wax-dipped in a brass tin. Grandfather swore they would strike inside a breaker wave.',
            },
          ]);
        } else {
          say([
            {
              speaker: 'Narrator',
              text: 'The keeper\'s logbook lies open to a salt-stained page: "Never light a dirty lens or a dry basin. Clean, fill, then strike."',
            },
          ]);
        }
        break;

      case 'logbook':
        emitSound('click');
        if (!f.logbookRead) {
          say(
            [
              {
                speaker: "Keeper's Log",
                text: "Oct 14 — Barometer fell two fingers before dusk. Checked the Fresnel prisms for salt haze; a clouded lens steals half the beacon's reach.",
              },
              {
                speaker: "Keeper's Log",
                text: 'Nov 2 — West monsoon chewed the cliff path again. Tucked the dry chamois cloth inside the tarpaulin crates—only spot the spray cannot reach.',
              },
              {
                speaker: "Keeper's Log",
                text: 'Nov 19 — Hung the brass tower key behind my dawn painting after the latch froze. If my knees fail me on those spiral stairs, Mira knows where to look.',
              },
              {
                speaker: "Keeper's Log",
                text: 'Dec 6 — Worst squall in ten winters rolling off the strait. The spice brigs still cut the outer shipping channel past Karang Senja reef—if the Great Lamp dies tonight, she will run blind.',
              },
              {
                speaker: 'Mira',
                text: 'Grandfather wrote that last entry only hours ago… Hold on out there. I will not let Karang Senja go dark.',
              },
            ],
            {
              onComplete: () => {
                f.logbookRead = true;
              },
            },
          );
        } else {
          say([
            {
              speaker: "Keeper's Log",
              text: 'Grandfather\'s storm notes lie open at Dec 6—the outer ship channel past Karang Senja reef, the chamois in the cliff crates, and his final rule: "Clean, fill, then strike."',
            },
          ]);
        }
        break;

      case 'shelf':
        if (!f.hasOilCan) {
          f.hasOilCan = true;
          addItem('oil_can');
          say([
            {
              speaker: 'Mira',
              text: 'Heavy and full! This copper Oil Can holds enough clear lamp oil to burn straight through to sunrise.',
            },
          ]);
        } else {
          say([
            {
              speaker: 'Narrator',
              text: 'Spare cotton wicks, brass polish, and seashells Mira collected as a child line the timber shelf.',
            },
          ]);
        }
        break;

      case 'cat':
        handleCatTalk();
        break;

      case 'cottage_door':
        goToScene(SCENE.CLIFF, { x: 205, y: 476, facing: 1 });
        break;

      // --- CLIFF ---
      case 'cottage_return':
        goToScene(SCENE.COTTAGE, { x: 1030, y: 472, facing: -1 });
        break;

      case 'signpost':
        say([
          {
            speaker: 'Narrator',
            text: 'Carved deep into weathered ironwood: "KARANG SENJA LIGHT — Est. 1894. Clean the glass, fill the basin, strike the flame."',
          },
        ]);
        break;

      case 'tide_pool':
        say([
          {
            speaker: 'Mira',
            text: 'Sea-foam swirls in the basalt hollow. Every flash of lightning shows the black teeth of the reef just below the headland.',
          },
        ]);
        break;

      case 'crates':
        if (!f.hasLensCloth) {
          f.hasLensCloth = true;
          addItem('lens_cloth');
          say([
            {
              speaker: 'Mira',
              text: 'Tucked under the tarpaulin—a dry chamois Lens Cloth! Just what I need to clear salt crust from the Fresnel prisms.',
            },
          ]);
        } else {
          say([
            {
              speaker: 'Narrator',
              text: 'Only coiled hemp rope and empty oilskins remain in the storm-lashed supply crates.',
            },
          ]);
        }
        break;

      case 'lighthouse_door':
        if (!f.lighthouseUnlocked) {
          emitSound('error');
          say([
            {
              speaker: 'Mira',
              text: 'The ironbound tower door is bolted tight against the gale. I need the Brass Key to unlock it.',
            },
          ]);
        } else {
          goToScene(SCENE.LANTERN, { x: 255, y: 478, facing: 1 });
        }
        break;

      // --- LANTERN ---
      case 'stairs_down':
        if (f.lampLit) {
          say([
            {
              speaker: 'Mira',
              text: 'The beam is turning true! Let me watch the ship clear the reef first.',
            },
          ]);
        } else {
          goToScene(SCENE.CLIFF, { x: 970, y: 472, facing: -1 });
        }
        break;

      case 'rail':
        say([
          {
            speaker: 'Narrator',
            text: 'Eighty feet above the breakers, the iron gallery rail hums like a harp string in the storm wind.',
          },
        ]);
        break;

      case 'lens':
        if (!f.lensCleaned) {
          say([
            {
              speaker: 'Mira',
              text: 'The great Fresnel lens is milky with blown salt and lamp soot. I should wipe it clean with a soft cloth before lighting the lamp.',
            },
          ]);
        } else if (!f.lampLit) {
          say([
            {
              speaker: 'Mira',
              text: 'Every glass prism gleams like cut crystal. Once the lamp is filled and lit, this lens will throw light ten miles out to sea.',
            },
          ]);
        } else {
          say([
            {
              speaker: 'Mira',
              text: 'The prisms spin in steady golden arcs, slicing clean through the squall.',
            },
          ]);
        }
        break;

      case 'lamp':
        if (f.lampLit) {
          say([
            {
              speaker: 'Mira',
              text: 'The Great Lamp burns fierce and steady. Karang Senja is awake again.',
            },
          ]);
        } else if (!f.lensCleaned) {
          say([
            {
              speaker: 'Mira',
              text: 'The brass basin is dry and the wick is cold—and the Fresnel lens above it is still clouded with storm salt.',
            },
          ]);
        } else if (!f.lampFilled) {
          say([
            {
              speaker: 'Mira',
              text: 'The lens is spotless now, but the Great Lamp reservoir is empty. I need to fill it with lamp oil.',
            },
          ]);
        } else {
          say([
            {
              speaker: 'Mira',
              text: 'The basin is brimming and the wick is soaked. One storm match will bring the light back!',
            },
          ]);
        }
        break;

      case 'ship':
        if (!f.lampLit) {
          say([
            {
              speaker: 'Mira',
              text: 'A two-masted cargo brig—she is riding blind in the squall, barely half a mile off the outer rocks!',
            },
          ]);
        } else {
          say([
            {
              speaker: 'Mira',
              text: 'She sees the beam! Her helm is hard over, swinging wide into deep water!',
            },
          ]);
        }
        break;

      default:
        break;
    }
  }

  function handleUseItem(itemId, hotspotId) {
    const f = state.flags;

    if (hotspotId === 'cat') {
      handleCatItem(itemId);
      return;
    }

    // Unlock lighthouse door with brass_key
    if (hotspotId === 'lighthouse_door' && itemId === 'brass_key') {
      if (f.lighthouseUnlocked) {
        goToScene(SCENE.LANTERN, { x: 255, y: 478, facing: 1 });
        return;
      }
      f.lighthouseUnlocked = true;
      emitSound('unlock');
      say(
        [
          {
            speaker: 'Mira',
            text: 'The brass tumblers turn with a heavy clunk! The tower door swings inward—up the spiral stairs to the lantern room.',
          },
        ],
        {
          onComplete: () => {
            goToScene(SCENE.LANTERN, { x: 255, y: 478, facing: 1 });
          },
        },
      );
      return;
    }

    // Step 1 of Lantern Puzzle: use lens_cloth on lens
    if (hotspotId === 'lens' && itemId === 'lens_cloth') {
      if (f.lensCleaned) {
        say([{ speaker: 'Mira', text: 'The Fresnel prisms are already gleaming clean.' }]);
        return;
      }
      f.lensCleaned = true;
      emitSound('wipe');
      say([
        {
          speaker: 'Mira',
          text: 'Salt and soot come right off on the chamois. Now the glass is clear enough to throw a beam ten miles!',
        },
      ]);
      return;
    }

    // Step 2 of Lantern Puzzle: use oil_can on lamp
    if (hotspotId === 'lamp' && itemId === 'oil_can') {
      if (f.lampLit) {
        say([{ speaker: 'Mira', text: 'The lamp is already burning brightly—best not pour oil near an open flame!' }]);
        return;
      }
      if (!f.lensCleaned) {
        emitSound('error');
        say([
          {
            speaker: 'Mira',
            text: 'Better wipe the salt off the Fresnel lens first—otherwise dust will flake straight into the fresh oil basin.',
          },
        ]);
        return;
      }
      if (f.lampFilled) {
        say([{ speaker: 'Mira', text: 'The brass reservoir is already filled to the brim.' }]);
        return;
      }
      f.lampFilled = true;
      emitSound('oil');
      say([
        {
          speaker: 'Mira',
          text: 'Clear oil glugs into the brass reservoir and climbs the cotton wick. Now all it needs is a flame!',
        },
      ]);
      return;
    }

    // Step 3 of Lantern Puzzle: use matches on lamp -> VICTORY
    if (hotspotId === 'lamp' && itemId === 'matches') {
      if (f.lampLit) {
        say([{ speaker: 'Mira', text: 'The Great Lamp is already lit and sweeping the sea!' }]);
        return;
      }
      if (!f.lensCleaned) {
        emitSound('error');
        say([
          {
            speaker: 'Mira',
            text: 'Wait—the Fresnel lens is still crusted with salt. I should clean the lens first so the beam cuts the storm.',
          },
        ]);
        return;
      }
      if (!f.lampFilled) {
        emitSound('error');
        say([
          {
            speaker: 'Mira',
            text: 'A dry wick will only char. I need to fill the lamp with oil from the Oil Can first.',
          },
        ]);
        return;
      }

      // Light the Great Lamp!
      f.lampLit = true;
      state.foghornDelay = 0.55;
      emitSound('ignite');
      const endingLines = [
        {
          speaker: 'Mira',
          text: 'The match catches—WHOOSH! Golden fire blooms inside the Fresnel cage and sweeps out across the black sea!',
        },
        {
          speaker: 'Narrator',
          text: 'Through the rain-streaked glass, a deep foghorn answers from the waves. The ship turns hard to starboard, clearing Karang Senja reef.',
        },
        {
          speaker: 'Mira',
          text: 'She is clear! Look at the eastern horizon—the storm is breaking at last.',
        },
      ];
      if (f.cozyShutters) {
        endingLines.push({
          speaker: 'Narrator',
          text: "Down below the headland, behind snug storm shutters, the cottage hearth glows warm—and Sable is already purring for Mira's return.",
        });
      }
      say(endingLines, {
        onComplete: () => {
          state.screen = SCREEN.ENDING;
          state.dawnProgress = 1;
          state.statusAnnouncement = f.cozyShutters
            ? 'The ship is safe. Dawn comes to Karang Senja, and the shuttered cottage waits warm below.'
            : 'The ship is safe. Dawn comes to Karang Senja.';
        },
      });
      return;
    }

    // Helpful contextual mismatches
    if (hotspotId === 'lens' && (itemId === 'oil_can' || itemId === 'matches')) {
      emitSound('error');
      say([
        {
          speaker: 'Mira',
          text: itemId === 'oil_can'
            ? 'Oil belongs in the Great Lamp basin below, not on the glass prisms!'
            : 'I cannot light glass! The wick is down inside the Great Lamp.',
        },
      ]);
      return;
    }

    if (hotspotId === 'stove' && itemId === 'matches') {
      say([{ speaker: 'Mira', text: 'The stove already has good embers—better save my storm matches for the Great Lamp.' }]);
      return;
    }

    emitSound('error');
    const itemName = ITEMS[itemId]?.name || 'that';
    const hs = getHotspotById(hotspotId);
    say([
      {
        speaker: 'Mira',
        text: `Using the ${itemName} on the ${hs ? hs.name : 'object'} will not help relight the tower.`,
      },
    ]);
  }

  function step(dt, keyboardWalkDir = 0) {
    state.time += dt;

    // Rain update (deterministic via seeded state)
    const windX = state.sceneId === SCENE.CLIFF ? -185 : -95;
    for (let i = 0; i < state.rain.length; i += 1) {
      const drop = state.rain[i];
      drop.x += windX * dt;
      drop.y += drop.speed * dt;
      if (drop.y > 560) {
        drop.y -= 580;
        drop.x = ((drop.x % VIEW.width) + VIEW.width) % VIEW.width;
      }
      if (drop.x < 0) drop.x += VIEW.width;
    }

    // Periodic distant lightning flash during the storm
    if (!state.flags.lampLit && state.screen === SCREEN.PLAY) {
      state.lightning.cooldown -= dt;
      if (state.lightning.cooldown <= 0) {
        state.lightning.alpha = 0.65;
        state.lightning.cooldown = 6.5 + rng() * 6.0;
      }
    }
    if (state.lightning.alpha > 0) {
      state.lightning.alpha = Math.max(0, state.lightning.alpha - dt * 2.2);
    }

    // Lantern beam sweep & ship motion
    if (state.foghornDelay > 0) {
      state.foghornDelay = Math.max(0, state.foghornDelay - dt);
      if (state.foghornDelay === 0) emitSound('foghorn');
    }
    if (state.flags.lampLit) {
      state.beamAngle += dt * 1.15;
      state.shipTurnProgress = Math.min(1, state.shipTurnProgress + dt * 0.28);
      state.dawnProgress = Math.min(1, state.dawnProgress + dt * 0.16);
    } else if (state.screen === SCREEN.PLAY) {
      state.shipProgress = Math.min(0.82, state.shipProgress + dt * 0.0035);
    }

    if (state.screen !== SCREEN.PLAY) return;

    // Keyboard direct walk override (only when no dialogue is blocking)
    if (keyboardWalkDir !== 0 && !state.dialogue.active) {
      const area = currentScene().walkArea;
      state.pendingAction = null;
      state.mira.x = clamp(state.mira.x + keyboardWalkDir * PLAYER.walkSpeed * dt, area.minX, area.maxX);
      state.mira.targetX = state.mira.x;
      state.mira.targetY = state.mira.y;
      state.mira.facing = keyboardWalkDir > 0 ? 1 : -1;
      state.mira.walking = true;
      state.mira.walkPhase += dt * 10.5;
      state.mira.stepTimer += dt;
      if (state.mira.stepTimer >= 0.32) {
        state.mira.stepTimer = 0;
        emitSound('step');
      }
      return;
    }

    // Walk-to-click interpolation
    if (state.mira.walking) {
      const dx = state.mira.targetX - state.mira.x;
      const dy = state.mira.targetY - state.mira.y;
      const dist = Math.hypot(dx, dy);
      const maxStep = PLAYER.walkSpeed * dt;

      if (dist <= maxStep || dist <= PLAYER.arriveRadius) {
        state.mira.x = state.mira.targetX;
        state.mira.y = state.mira.targetY;
        state.mira.walking = false;
        state.mira.walkPhase = 0;
        state.mira.stepTimer = 0;
        if (state.pendingAction) {
          const action = state.pendingAction;
          state.pendingAction = null;
          executeHotspotAction(action.hotspotId, action.itemId);
        }
      } else {
        state.mira.x += (dx / dist) * maxStep;
        state.mira.y += (dy / dist) * maxStep;
        if (Math.abs(dx) > 1) state.mira.facing = dx >= 0 ? 1 : -1;
        state.mira.walkPhase += dt * 10.5;
        state.mira.stepTimer += dt;
        if (state.mira.stepTimer >= 0.32) {
          state.mira.stepTimer = 0;
          emitSound('step');
        }
      }
    }
  }

  function findHotspotAt(x, y) {
    const list = currentScene().hotspots;
    // Check in reverse order so foreground hotspots win overlap
    for (let i = list.length - 1; i >= 0; i -= 1) {
      const hs = list[i];
      const r = hs.rect;
      if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) {
        return hs;
      }
    }
    return null;
  }

  function getHoverLabel(hotspot) {
    if (!hotspot) return '';
    if (state.selectedItem) {
      const itemName = ITEMS[state.selectedItem]?.shortName || state.selectedItem;
      return `Use ${itemName} on ${hotspot.name}`;
    }
    if (hotspot.id === 'table' && !state.flags.hasMatches) return 'Take Matches from Oak Table';
    if (hotspot.id === 'logbook' && state.flags.logbookRead) return "Re-read Keeper's Logbook";
    if (hotspot.id === 'shutters' && state.flags.cozyShutters) return 'Check Storm Shutters';
    if (hotspot.id === 'shelf' && !state.flags.hasOilCan) return 'Take Oil Can from Brass Shelf';
    if (hotspot.id === 'painting' && state.flags.paintingExamined && !state.flags.hasBrassKey) {
      return 'Take Brass Key behind Painting';
    }
    if (hotspot.id === 'crates' && !state.flags.hasLensCloth) return 'Search Supply Crates';
    if (hotspot.id === 'lighthouse_door' && state.flags.lighthouseUnlocked) return 'Enter Lighthouse Tower';
    return `${hotspot.verb} ${hotspot.name}`;
  }

  return {
    state,
    reset,
    currentScene,
    getHotspotById,
    findHotspotAt,
    getHoverLabel,
    startNewGame,
    goToScene,
    walkTo,
    triggerHotspot,
    selectItem,
    selectSlot,
    addItem,
    say,
    advanceDialogue,
    step,
  };
}
