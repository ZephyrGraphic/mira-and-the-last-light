// Configuration, layout geometry, and shared identifiers for "Mira and the Last Light".

export const GAME_TITLE = 'Mira and the Last Light';
export const GAME_SUBTITLE = 'A Storm-Night Tale of Karang Senja';
export const GAME_CREDITS = 'Original Canvas2D Point & Click  •  Mouse & Keyboard';

export const VIEW = Object.freeze({
  width: 1280,
  height: 720,
});

export const STEP = 1 / 60;
export const MAX_DT = 0.25;

export const SCREEN = Object.freeze({
  TITLE: 'title',
  PLAY: 'play',
  ENDING: 'ending',
});

export const SCENE = Object.freeze({
  COTTAGE: 'cottage',
  CLIFF: 'cliff',
  LANTERN: 'lantern',
});

// Layout bands inside the 1280x720 virtual stage.
// Top 560px is the painted scene; bottom 160px holds the dialogue panel (left) and inventory strip (right).
export const HUD = Object.freeze({
  sceneHeight: 560,
  barY: 560,
  barHeight: 160,
  dialogueBox: { x: 20, y: 574, w: 760, h: 132 },
  inventoryBox: { x: 796, y: 574, w: 464, h: 132 },
  slotCount: 4,
  slotSize: 92,
  slotGap: 14,
  slotStartX: 816,
  slotY: 602,
  topBarHeight: 40,
});

export const PLAYER = Object.freeze({
  walkSpeed: 240,       // virtual px per second
  arriveRadius: 12,
  width: 44,
  height: 112,
});

export const ITEMS = Object.freeze({
  matches: Object.freeze({
    id: 'matches',
    name: 'Storm Matches',
    shortName: 'Matches',
    description: 'Wax-dipped phosphorus matches in a tin box. Strikes even in sea spray.',
  }),
  oil_can: Object.freeze({
    id: 'oil_can',
    name: 'Oil Can',
    shortName: 'Oil Can',
    description: 'A heavy copper spout-can sloshing with clear whale-free lamp oil.',
  }),
  brass_key: Object.freeze({
    id: 'brass_key',
    name: 'Brass Key',
    shortName: 'Brass Key',
    description: 'Grandfather\'s salt-worn key to the Karang Senja lighthouse tower.',
  }),
  lens_cloth: Object.freeze({
    id: 'lens_cloth',
    name: 'Lens Cloth',
    shortName: 'Lens Cloth',
    description: 'Soft chamois leather kept in oilskin—cuts salt crust off Fresnel glass.',
  }),
});

export const ITEM_ORDER = Object.freeze([
  'matches',
  'oil_can',
  'brass_key',
  'lens_cloth',
]);

export const PALETTE = Object.freeze({
  ink: '#0d131f',
  nightDeep: '#09101c',
  stormSky: '#152236',
  warmAmber: '#f5b95b',
  lampGold: '#ffe39b',
  brass: '#cfa24d',
  seaFoam: '#79c2cc',
  parchment: '#f3ebd8',
  mutedText: '#a8b7c9',
  panelBg: 'rgba(12, 18, 30, 0.94)',
  panelBorder: '#3b4e6b',
  highlight: '#f7c96e',
});
