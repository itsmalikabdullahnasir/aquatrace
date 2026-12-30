import { CLAY, COARSE } from "./ground.ts";
import { feet, type Lens, type Place, type Village } from "./under.ts";

const FIELDS: [number, number][] = [[70, 160], [205, 295]];
const base = { years: 3, level: 8, far: { deep: 8, away: 500 }, lenses: [], fields: FIELDS, canal: null, rain: [350], hands: [], others: [], locked: {} } satisfies Partial<Place>;

/** Every village here is made up. The rain of an ordinary year, 350 mm, is about what Okara gets. */
export const PUZZLES: Place[] = [
  {
    ...base, id: "both", years: 2, budget: 260, hands: [{ x: 182.5, deep: 11 }],
    start: { wells: [{ id: 1, x: 162.5, deep: 14, rate: 0 }], pits: [], lined: false, crops: ["wheat", "cane"] },
    goals: [{ kind: "fields", share: 0.9 }, { kind: "hand", days: 20 }], par: { feet: 150, fell: 7 }, locked: { crops: true, pits: true, canal: true },
  },
  {
    ...base, id: "neighbour", budget: 130, canal: { x: 27.5 }, lenses: [{ kind: CLAY, from: 180, to: 400, deep: 24, thick: 6 }],
    others: [{ x: 342.5, deep: 54, rate: 300, from: 120 }],
    start: { wells: [{ id: 1, x: 307.5, deep: 22, rate: 50 }], pits: [], lined: false, crops: ["wheat", "rice"] },
    goals: [{ kind: "fields", share: 0.95 }], par: { feet: 100, fell: 26 }, locked: { crops: true, pits: true, canal: true },
  },
  {
    ...base, id: "back", years: 5, level: 16, far: { deep: 16, away: 500 }, budget: 200, canal: { x: 27.5 }, hands: [{ x: 182.5, deep: 16 }],
    lenses: [{ kind: CLAY, from: 120, to: 400, deep: 5, thick: 5 }],
    start: { wells: [{ id: 1, x: 252.5, deep: 30, rate: 90 }], pits: [], lined: true, crops: ["rice", "cane"] },
    goals: [{ kind: "table", deep: 13.1 }, { kind: "harvest", coins: 125 }], par: { feet: 130, fell: -15 }, locked: {},
  },
  {
    ...base, id: "salt", years: 3, budget: 330, saltDeep: 28, canal: { x: 27.5 },
    start: { wells: [{ id: 1, x: 182.5, deep: 27, rate: 80 }], pits: [], lined: false, crops: ["wheat", "cane"] },
    goals: [{ kind: "fields", share: 0.9 }, { kind: "fresh", days: 30 }], par: { feet: 130, fell: 6 }, locked: { crops: true },
  },
  {
    ...base, id: "dry", years: 5, level: 12, budget: 230, canal: { x: 27.5, dryFrom: 365 }, rain: [800, 200, 170, 210, 190], far: null, hands: [{ x: 182.5, deep: 15 }],
    lenses: [{ kind: CLAY, from: 60, to: 400, deep: 4, thick: 4 }],
    start: { wells: [{ id: 1, x: 252.5, deep: 24, rate: 50 }], pits: [], lined: false, crops: ["wheat", "rice"] },
    goals: [{ kind: "harvest", coins: 170 }, { kind: "hand", days: 60 }], par: { feet: 150, fell: 14 }, locked: {},
  },
];

/** Free play: a bit of everything, and no end. */
export const OPEN: Place = {
  ...base, id: "open", years: 1000, budget: 1e6, saltDeep: 44, far: { deep: 8, away: 450 }, canal: { x: 27.5 }, rain: [350, 420, 250, 300, 520, 330, 210],
  hands: [{ x: 182.5, deep: 12 }], lenses: [{ kind: CLAY, from: 215, to: 400, deep: 19, thick: 5, tilt: 0.012 }, { kind: COARSE, from: 0, to: 150, deep: 30, thick: 7, tilt: -0.02 }],
  start: { wells: [{ id: 1, x: 252.5, deep: 30, rate: 60 }], pits: [], lined: false, crops: ["wheat", "rice"] },
  goals: [], par: { feet: 0, fell: 0 },
};

/** The same seed always gives the same village. */
export const seeded = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
export const DAILY_YEARS = 4;
/** One village a day, the same for everybody. Four years, and a score instead of a goal. */
export function daily(seed: number): Place {
  const r = seeded(seed * 7919 + 13), pick = (a: number, b: number) => a + (b - a) * r(), at = (x: number) => (Math.round(x / 5 - 0.5) + 0.5) * 5;
  const level = pick(9, 13), left = r() < 0.5, lenses: Lens[] = [], from = pick(0, 190);
  lenses.push({ kind: CLAY, from, to: from + pick(130, 210), deep: r() < 0.5 ? pick(2.5, 4) : pick(18, 26), thick: pick(4, 6), tilt: pick(-0.015, 0.015) });
  if (r() < 0.6) { const x = pick(-40, 230); lenses.push({ kind: COARSE, from: Math.max(0, x), to: x + 160, deep: pick(29, 36), thick: pick(5, 8), tilt: pick(-0.02, 0.02) }); }
  const wet = Math.floor(r() * DAILY_YEARS), salty = r() < 0.6, far = r() < 0.7;
  return {
    ...base, id: "daily", years: DAILY_YEARS, level, far: far ? { deep: level + pick(-1, 2), away: pick(350, 800) } : null, saltDeep: salty ? pick(32, 42) : undefined, lenses,
    canal: { x: left ? 27.5 : 372.5, dryFrom: r() < 0.4 ? 365 * (1 + Math.floor(r() * 2)) : undefined },
    rain: Array.from({ length: DAILY_YEARS }, (_, y) => Math.round(y === wet ? pick(480, 720) : pick(160, 380))),
    hands: [{ x: at(182), deep: level + pick(2.6, 3.6) }],
    others: r() < 0.6 ? [{ x: left ? 342.5 : 52.5, deep: pick(34, 50), rate: Math.round(pick(4, 9)) * 10, from: 120 + Math.floor(r() * 10) * 30 }] : [],
    budget: 260, start: { wells: [{ id: 1, x: at(pick(200, 300)), deep: level + 9, rate: 0 }], pits: [], lined: r() < 0.3, crops: ["wheat", "wheat"] },
    goals: [], par: { feet: 0, fell: 0 },
  };
}
/** Coins from the harvest, less 3 for every foot the water fell (or more for every foot it rose) and 3 for every month without the hand pump. */
export function score(v: Village) {
  const coins = Math.round(v.harvest), water = Math.round(-3 * feet(v.fell)), dry = Math.round((-3 * v.dryDays) / 30);
  return { coins, water, dry, total: coins + water + dry };
}
