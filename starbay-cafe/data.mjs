// 星湾咖啡馆 · 静态业务数据与场景几何。
// 编写：TRAE / DeepSeek / DeepSeek-V4.1-Flash

export const SCHEMA = 'starbay-cafe';
export const SAVE_VERSION = 1;
export const SAVE_KEY = 'starbay-cafe.save.v1';

export const START_COINS = 80;
export const DAILY_GIFT = 20;
export const GOAL_GUESTS = 6;
export const GOAL_REWARD = 35;
export const ARRIVAL_BASE = 16000;
export const ARRIVAL_SPREAD = 11000;
export const MAX_SEATS = 4;
export const START_SEATS = 2;
export const SPEED_FACTOR = Object.freeze([1, 0.82, 0.68]);
export const MAX_LEVEL = 3;

export const STATIONS = [
  { id: 'espresso', spot: { x: 54, y: 232, w: 108, h: 64 } },
  { id: 'brew', spot: { x: 172, y: 242, w: 86, h: 54 } },
  { id: 'oven', spot: { x: 264, y: 298, w: 90, h: 72 } },
  { id: 'cold', spot: { x: 364, y: 250, w: 100, h: 48 } },
];

export const UPGRADES = {
  espresso: [{ cost: 90 }, { cost: 180 }],
  brew: [{ cost: 100 }, { cost: 190 }],
  cold: [{ cost: 100 }, { cost: 190 }],
  oven: [{ cost: 110 }, { cost: 200 }],
};

export const RECIPES = [
  { id: 'seasalt', station: 'espresso', art: 'latte', kind: 'coffee', price: 14, seconds: 6, level: 1, tint: '#c8956a' },
  { id: 'americano', station: 'espresso', art: 'cup', kind: 'coffee', price: 11, seconds: 4, level: 1, tint: '#7a4a32' },
  { id: 'mocha', station: 'espresso', art: 'latte', kind: 'coffee', price: 17, seconds: 8, level: 2, tint: '#8b5a42' },
  { id: 'macchiato', station: 'espresso', art: 'glass', kind: 'coffee', price: 19, seconds: 9, level: 3, tint: '#c07a4d' },
  { id: 'oolong', station: 'brew', art: 'tea', kind: 'tea', price: 13, seconds: 8, level: 1, tint: '#b99a55' },
  { id: 'pourover', station: 'brew', art: 'tea', kind: 'tea', price: 16, seconds: 10, level: 2, tint: '#8e6a3d' },
  { id: 'coldbrew', station: 'brew', art: 'bottle', kind: 'tea', price: 21, seconds: 13, level: 3, tint: '#6b4430' },
  { id: 'soda', station: 'cold', art: 'glass', kind: 'cold', price: 12, seconds: 5, level: 1, tint: '#c9c85f' },
  { id: 'smoothie', station: 'cold', art: 'glass', kind: 'cold', price: 17, seconds: 9, level: 2, tint: '#b96d92' },
  { id: 'peach', station: 'cold', art: 'glass', kind: 'cold', price: 18, seconds: 8, level: 3, tint: '#d99a76' },
  { id: 'croissant', station: 'oven', art: 'croissant', kind: 'bake', price: 13, seconds: 8, level: 1, tint: '#c99552' },
  { id: 'cinnamon', station: 'oven', art: 'roll', kind: 'bake', price: 16, seconds: 10, level: 2, tint: '#b67c46' },
  { id: 'tart', station: 'oven', art: 'tart', kind: 'bake', price: 19, seconds: 11, level: 3, tint: '#d8a659' },
];

export const DECOR = [
  { id: 'lights', cost: 80, tip: 1, arrival: 4 },
  { id: 'plants', cost: 110, tip: 1, arrival: 4 },
  { id: 'lamp', cost: 150, tip: 1, arrival: 4 },
  { id: 'gramophone', cost: 180, tip: 1, arrival: 4 },
];

export const SEAT_UPGRADES = [
  { seats: 3, cost: 150 },
  { seats: 4, cost: 320 },
];

export const GUESTS = [
  { id: 'lin', hair: 'bun', hairTone: '#46322a', coat: '#b9776e', trim: '#f0d9c2', skin: '#f0cdb0', favorite: ['coffee', 'bake'], patience: 112 },
  { id: 'yue', hair: 'bob', hairTone: '#2f3a45', coat: '#7f9a8d', trim: '#f3e2c9', skin: '#e9c2a1', favorite: ['bake', 'tea'], patience: 126 },
  { id: 'noa', hair: 'wave', hairTone: '#6b4a35', coat: '#8b7fa8', trim: '#efdfca', skin: '#d8a37c', favorite: ['tea', 'cold'], patience: 118 },
  { id: 'xia', hair: 'pony', hairTone: '#7a3f33', coat: '#c9a24a', trim: '#f6e5c8', skin: '#f2d6ba', favorite: ['cold', 'bake'], patience: 104 },
  { id: 'he', hair: 'short', hairTone: '#3b2c26', coat: '#9c6f62', trim: '#eddbc4', skin: '#cf9a72', favorite: ['coffee', 'tea'], patience: 134 },
  { id: 'qi', hair: 'long', hairTone: '#b08d5a', coat: '#5f7f8c', trim: '#ecdbc3', skin: '#eec9ad', favorite: ['tea', 'coffee'], patience: 120 },
];

// 座位锚点使用场景 viewBox（900 × 410）坐标；feet 为客人脚底位置。
export const SEATS = [
  { id: 0, table: { x: 624, y: 224, r: 30 }, feet: { x: 578, y: 306 } },
  { id: 1, table: { x: 780, y: 224, r: 30 }, feet: { x: 812, y: 306 } },
  { id: 2, table: { x: 624, y: 350, r: 30 }, feet: { x: 578, y: 404 } },
  { id: 3, table: { x: 780, y: 350, r: 30 }, feet: { x: 812, y: 404 } },
];

export const SCENE = { width: 900, height: 410 };
export const DOOR = { x: 866, y: 348 };

export const recipeById = new Map(RECIPES.map(recipe => [recipe.id, recipe]));
export const stationById = new Map(STATIONS.map(station => [station.id, station]));
export const guestById = new Map(GUESTS.map(guest => [guest.id, guest]));
export const decorById = new Map(DECOR.map(item => [item.id, item]));

export function recipesOf(stationId) {
  return RECIPES.filter(recipe => recipe.station === stationId);
}

export function nextSeatCost(seats) {
  return SEAT_UPGRADES.find(entry => entry.seats === seats + 1) || null;
}
