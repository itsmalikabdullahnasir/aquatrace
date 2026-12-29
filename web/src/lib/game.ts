/**
 * Rules of "Ten years, one well". No browser, no React, so `npm test` can check them.
 *
 * Real: yearly rain (NASA POWER) and yearly stored water (NASA GSFC) for each district.
 * From FAO: how much water each crop needs and how much of a watering reaches it.
 * Simplified for play: coins, one crop a year in a field, and how far the level moves.
 */
export type Crop = "pulses" | "wheat" | "maize" | "cotton" | "rice" | "cane";
export type Item = "laser" | "drip" | "pit" | "bore" | "deal";
export type GameDistrict = { slug: string; name: string; ur: string; rain: number[]; real: (number | null)[] };

export const FIRST_YEAR = 2010;
export const YEARS = 10;
export const MAX_HOURS = 16;

/**
 * need: mm over the season, the low end of FAO's range for that crop. Rice adds FAO's figures
 * for wetting the paddy (200 mm) and for seepage (6 mm a day, over 100 days).
 */
export const CROPS: Record<Crop, { need: number; rainShare: number; cost: number; pays: number; food: boolean; drip: boolean; laser: number }> = {
  pulses: { need: 300, rainShare: 0.15, cost: 3, pays: 11, food: true, drip: false, laser: 0.12 },
  wheat: { need: 450, rainShare: 0.15, cost: 4, pays: 15, food: true, drip: false, laser: 0.12 },
  maize: { need: 500, rainShare: 0.4, cost: 5, pays: 17, food: true, drip: true, laser: 0.12 },
  cotton: { need: 700, rainShare: 0.4, cost: 6, pays: 21, food: false, drip: true, laser: 0.12 },
  rice: { need: 450 + 200 + 600, rainShare: 0.4, cost: 8, pays: 28, food: true, drip: false, laser: 0.28 },
  cane: { need: 1500, rainShare: 0.5, cost: 11, pays: 35, food: false, drip: true, laser: 0.12 },
};
export const CROP_IDS = Object.keys(CROPS) as Crop[];
const FLOOD = 0.6; // share of the water that reaches the crop, FAO
const DRIP = 0.9;
const RICE_ET = 450 / 1250;
const MM_PER_HOUR = 110; // one hour of pumping every day for a year, over the whole farm
export const USUAL: Crop[] = ["wheat", "rice", "cotton", "wheat"];

export const HOME = 24; // coins the household needs each year
export const BUY_FOOD = 12;
export const DEBT = -40;
export const RICH = 90; // coins that count as doing well at the end
export const START_LEVEL = 30; // ft below the ground
export const TOP_LEVEL = 6;
export const MAX_BORE = 110;
export const NEIGHBOURS = 3;

export type YearLog = {
  year: number; rain: number; plots: Crop[]; hours: number; share: number; yields: number[]; earned: number; spent: number; fed: boolean;
  level: number; before: number; bore: number; dry: boolean; joined: number; broke: boolean; neighbourDry: number[]; built: Item[]; coins: number;
};
export type State = {
  turn: number; coins: number; level: number; bore: number; plots: Crop[]; hours: number;
  laser: boolean; drip: boolean; pit: boolean; deal: boolean; joined: number; wait: number; greed: number;
  neighbourBore: number[]; built: Item[]; log: YearLog[]; over: null | "done" | "debt";
};

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;
export const meanRain = (d: GameDistrict) => mean(d.rain);

/** mm the pump must send to one field so the crop gets all it needs. */
export function fieldNeed(crop: Crop, rain: number, kit: { laser: boolean; drip: boolean }) {
  const c = CROPS[crop];
  const net = Math.max(c.need * 0.2, c.need - rain * c.rainShare);
  if (kit.drip && c.drip) return net / DRIP;
  return (crop === "rice" ? net : net / FLOOD) * (kit.laser ? 1 - c.laser : 1);
}
export const hoursNeeded = (plots: Crop[], rain: number, kit: { laser: boolean; drip: boolean }) =>
  mean(plots.map((c) => fieldNeed(c, rain, kit))) / MM_PER_HOUR;

/** mm really lost from the ground. Half of what seeps past the roots finds its way back. */
function lost(plots: Crop[], rain: number, kit: { laser: boolean; drip: boolean }, share: number, pumped: number) {
  const sent = plots.map((c) => fieldNeed(c, rain, kit) * share);
  const extra = Math.max(0, pumped - mean(sent));
  const used = sent.map((mm, i) => mm * (kit.drip && CROPS[plots[i]].drip ? DRIP : plots[i] === "rice" ? RICE_ET : FLOOD));
  return mean(used) + (mean(sent) - mean(used) + extra) * 0.5;
}

const plain = { laser: false, drip: false };
export const usualHours = (d: GameDistrict) => hoursNeeded(USUAL, meanRain(d), plain);
export const limitHours = (d: GameDistrict) => Math.max(2, Math.round(usualHours(d) * 0.72));
export const realChange = (d: GameDistrict) => d.real[YEARS]! - d.real[0]!;

export const start = (d: GameDistrict): State => ({
  turn: 0, coins: 50, level: START_LEVEL, bore: 46, plots: [...USUAL], hours: Math.round(usualHours(d)),
  laser: false, drip: false, pit: false, deal: false, joined: 0, wait: 0, greed: 0,
  neighbourBore: [42, 50, 58], built: [], log: [], over: null,
});

export const price = (s: State, item: Item) =>
  ({ laser: 30, drip: 55, pit: 35, deal: 20, bore: 32 + Math.round((s.bore - 46) * 0.8) })[item];

export function canBuild(s: State, item: Item): "ok" | "have" | "poor" | "wait" | "deepest" {
  if (item === "bore" ? false : s[item]) return "have";
  if (item === "bore" && s.bore >= MAX_BORE) return "deepest";
  if (item === "deal" && s.wait > 0) return "wait";
  return s.coins >= price(s, item) ? "ok" : "poor";
}
export function build(s: State, item: Item): State {
  if (canBuild(s, item) !== "ok") return s;
  const next = { ...s, coins: s.coins - price(s, item), built: [...s.built, item] };
  if (item === "bore") next.bore = Math.min(MAX_BORE, s.bore + 16);
  else next[item] = true;
  if (item === "deal") next.joined = 1;
  return next;
}

/** How well the pump draws: it weakens as the water nears the bottom of the bore. */
export const pumpPower = (level: number, bore: number) => clamp((bore - level) / 6, 0, 1);

export function runYear(s: State, d: GameDistrict): State {
  if (s.over) return s;
  const rain = d.rain[s.turn];
  const avg = meanRain(d);
  const power = pumpPower(s.level, s.bore);
  const pumped = s.hours * MM_PER_HOUR * power;
  const need = mean(s.plots.map((c) => fieldNeed(c, rain, s)));
  const share = clamp(pumped / need, 0, 1);
  // Simplified: a crop with a quarter of its water gives nothing, and the rest is a straight line.
  const yields = s.plots.map(() => clamp((share - 0.25) / 0.75, 0, 1));

  const usualNeed = mean(USUAL.map((c) => fieldNeed(c, avg, plain)));
  const usualLoss = lost(USUAL, avg, plain, 1, usualNeed);
  const mine = lost(s.plots, rain, s, share, pumped) / usualLoss;
  const broke = s.deal && s.hours > limitHours(d);
  const joined = broke ? 0 : s.joined;
  const greed = clamp(s.greed + (mine > 1.15 ? 0.05 : -0.02), 0, 0.4);

  const neighbourDry: number[] = [];
  const neighbourBore = s.neighbourBore.map((b, i) => (s.level >= b ? (neighbourDry.push(i), Math.min(MAX_BORE, Math.ceil(s.level) + 12)) : b));
  let village = 1 - mine;
  for (let i = 0; i < NEIGHBOURS; i++) village += neighbourDry.includes(i) ? 0.5 : i < joined ? 0.42 : -greed;

  // Farming as usual ends exactly where the satellites say this district ended.
  const change = realChange(d) / YEARS + 5 * (rain / avg - 1) + 1.5 * village + (s.pit ? 0.7 * (rain / avg) : 0);
  const level = clamp(s.level - change, TOP_LEVEL, MAX_BORE + 10);

  const earned = Math.round(s.plots.reduce((sum, c, i) => sum + CROPS[c].pays * yields[i], 0));
  const fed = s.plots.some((c, i) => CROPS[c].food && yields[i] >= 0.5);
  const spent = Math.round(s.plots.reduce((sum, c) => sum + CROPS[c].cost, 0) + s.hours * 0.9 * (s.level / START_LEVEL) ** 1.3 + HOME + (fed ? 0 : BUY_FOOD));
  const coins = s.coins + earned - spent;
  const turn = s.turn + 1;
  const log: YearLog = {
    year: FIRST_YEAR + s.turn, rain, plots: s.plots, hours: s.hours, share, yields, earned, spent, fed, level, before: s.level,
    bore: s.bore, dry: power < 0.5, joined, broke, neighbourDry, built: s.built, coins,
  };
  return {
    ...s, turn, coins, level, greed, neighbourBore, built: [], log: [...s.log, log],
    deal: s.deal && !broke, joined: s.deal && !broke ? Math.min(NEIGHBOURS, joined + 1) : 0, wait: broke ? 2 : Math.max(0, s.wait - 1),
    over: coins < DEBT ? "debt" : turn >= YEARS ? "done" : null,
  };
}

/** Change in stored water since the start, in cm. In the drawing 1 cm moves the level 1 ft. */
export const waterChange = (s: State) => START_LEVEL - s.level;

export type Ending = "both" | "water" | "money" | "neither" | "debt";
export function result(s: State, d: GameDistrict) {
  const water = waterChange(s);
  const saved = water - realChange(d);
  const fedYears = s.log.filter((y) => y.fed).length;
  const score = Math.max(0, Math.round(s.coins + 8 * saved + 4 * fedYears));
  const kept = saved >= 8;
  const rich = s.coins >= RICH;
  const ending: Ending = s.over === "debt" ? "debt" : kept && rich ? "both" : kept ? "water" : rich ? "money" : "neither";
  return { water, saved, fedYears, score, ending };
}
