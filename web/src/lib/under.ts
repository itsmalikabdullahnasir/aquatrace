/**
 * "Under the village": the things people do above the slice of ground in ground.ts. No browser, no React.
 *
 * From sources (linked on the page): crop water, how much a flood watering wastes, what lining saves, sand and clay.
 * Made up for play: the villages, their layers, field sizes, wells, prices in feet, and the pit's catch.
 */
import { CROPS, fieldNeed, type Crop } from "./game.ts";
import { CLAY, Ground, type Bore, type Drawn } from "./ground.ts";

export const NX = 80, NZ = 44, DX = 5, DZ = 1.4, WIDE = NX * DX, TALL = NZ * DZ, THICK = 100;
export const STEP = 2; // days
export const YEAR = 365;
export const FOOT = 0.3048;
export const feet = (m: number) => m / FOOT;
export const DEEPEST = 57, SHALLOWEST = 5, PIT_DEEPEST = 16, MOST = 300, SPACE = 20, CATCHES = 7.5;
export const PLANTS = ["pulses", "wheat", "rice", "cane"] as const satisfies Crop[];
export type Plant = (typeof PLANTS)[number];

/** m³ a day for one field of a hectare, with 350 mm of rain a year, about what Okara gets. */
export const thirst = (c: Plant | null) => (c ? (fieldNeed(c, 350, { laser: false, drip: false }) * 10) / YEAR : 0);
/** Share of a watering that seeps back to the ground: half of what the roots miss, as in the other game. */
const seepsBack = (c: Plant) => (c === "rice" ? 0.32 : 0.2);
// Seepage per wetted area before and after lining, 14 canals in Punjab: 6.29 and 1.25 ft³/s per million ft², here in m a day.
export const LEAK = 6.29 * 0.026335, LEAK_LINED = 1.25 * 0.026335, CANAL = 4;
const SHARED = 1 / 3; // of the water that lining saves, the part your fields get
const RAIN_IN = 0.2, CATCH = 40000, RUNS_OFF = 0.5; // rain that soaks past the roots; land that drains to a pit, m²
export const TOO_SALTY = 0.12;

export type Well = { id: number; x: number; deep: number; rate: number };
export type Pit = { id: number; x: number; deep: number };
export type Plan = { wells: Well[]; pits: Pit[]; lined: boolean; crops: (Plant | null)[]; spent: number };
export type Lens = { kind: 1 | 2; from: number; to: number; deep: number; thick: number; tilt?: number };
export type Goal =
  | { kind: "fields"; share: number }
  | { kind: "hand"; days: number }
  | { kind: "harvest"; coins: number }
  | { kind: "table"; deep: number }
  | { kind: "fresh"; days: number };
export type Place = {
  id: string; years: number; level: number; far: { deep: number; away: number } | null; saltDeep?: number; lenses: Lens[];
  fields: [number, number][]; canal: { x: number; dryFrom?: number } | null; rain: number[];
  hands: { x: number; deep: number }[]; others: { x: number; deep: number; rate: number; from: number }[];
  budget: number; start: Omit<Plan, "spent">; goals: Goal[]; par: { feet: number; fell: number };
  locked: { crops?: boolean; pits?: boolean; canal?: boolean };
};

/** How far below the surface a layer's top and bottom are at x, or null outside it. Its ends taper. */
export function lensAt(l: Lens, x: number): [number, number] | null {
  if (x < l.from || x > l.to) return null;
  const open = 26, a = l.from <= 0 ? 1 : Math.min(1, (x - l.from) / open), b = l.to >= WIDE ? 1 : Math.min(1, (l.to - x) / open);
  const half = (l.thick / 2) * Math.sqrt(Math.min(a, b)), mid = l.deep + l.thick / 2 + (l.tilt ?? 0) * (x - (l.from + l.to) / 2);
  return [mid - half, mid + half];
}
export function soilOf(lenses: Lens[]) {
  const soil = new Uint8Array(NX * NZ);
  for (const l of lenses) for (let i = 0; i < NX; i++) {
    const at = lensAt(l, (i + 0.5) * DX);
    if (at) for (let k = 0; k < NZ; k++) { const d = TALL - (k + 0.5) * DZ; if (d >= at[0] && d <= at[1]) soil[i * NZ + k] = l.kind; }
  }
  return soil;
}

export type Mark = { day: number; table: number; hand: number; fill: number; salt: number };
/** Where the year's rain falls: a little in winter, most in the monsoon (July to September). Adds up to 1 over the year. */
export const wetness = (day: number) => {
  const t = (day % YEAR) / YEAR;
  return (0.25 * Math.exp(-(((t - 0.12) / 0.06) ** 2)) + Math.exp(-(((t - 0.6) / 0.07) ** 2))) / (0.0502 * Math.PI ** 0.5 * 1.6942) / YEAR;
};
const column = (x: number) => Math.min(NX - 1, Math.max(0, Math.floor(x / DX)));

export class Village {
  readonly place: Place; readonly ground: Ground;
  day = 0;
  /** What each well gave in the last step, yours first in the order of the plan. */
  mine: Drawn[] = []; hands: Drawn[] = []; others: Drawn[] = [];
  /** The bores as the ground last saw them, in the same order: yours, hand pumps, others. */
  last: Bore[] = [];
  leaking = 0; caught = 0; stored = 0; raining = 0; gift = 0;
  given = 0; wanted = 0; salty = 0;
  fill: number[]; filled: number[]; harvest = 0; dryDays = 0; saltDays = 0; marks: Mark[] = [];
  readonly wait = new Float64Array(NX); private readonly rain = new Float64Array(NX);
  private firstTable: number;

  constructor(place: Place) {
    this.place = place;
    this.ground = new Ground({
      nx: NX, nz: NZ, dx: DX, dz: DZ, width: THICK, soil: soilOf(place.lenses), level: TALL - place.level,
      far: place.far && { level: TALL - place.far.deep, away: place.far.away }, saltBelow: place.saltDeep ? TALL - place.saltDeep : 0,
    });
    this.firstTable = place.level;
    this.fill = place.fields.map(() => 0); this.filled = place.fields.map(() => 0);
    this.look();
  }
  /** Average depth of the water table, m. */
  get deep() { let s = 0; for (const h of this.ground.table) s += h; return TALL - s / NX; }
  get fell() { return this.deep - this.firstTable; }
  tableAt(x: number) {
    const at = x / DX - 0.5, i = Math.min(NX - 2, Math.max(0, Math.floor(at))), f = Math.min(1, Math.max(0, at - i));
    return TALL - (this.ground.table[i] * (1 - f) + this.ground.table[i + 1] * f);
  }
  /** Clay lies between the table and this bore, so the table above hardly feels it. */
  sealed(b: Bore) {
    for (let k = Math.floor((b.bottom + b.screen) / DZ); k < NZ && k * DZ < this.ground.table[b.col]; k++) if (this.ground.soil[b.col * NZ + k] === CLAY) return true;
    return false;
  }
  get over() { return this.day >= this.place.years * YEAR; }
  canalFlows() { const c = this.place.canal; return !!c && !(c.dryFrom !== undefined && this.day >= c.dryFrom); }
  /** The most water a layer lets down, m a day: clay between here and the table all but stops it. */
  private letsDown(i: number, from: number) {
    const g = this.ground;
    let least = 1;
    for (let k = Math.min(NZ - 1, Math.floor((TALL - from) / DZ)); k >= 0 && (k + 0.5) * DZ > g.table[i]; k--) least = Math.min(least, g.soils[g.soil[i * NZ + k]].kv);
    return least;
  }
  private bore(x: number, deep: number, rate: number): Bore {
    return { col: column(x), bottom: TALL - deep, screen: rate <= 1 ? 3 : Math.min(9, deep * 0.4), rate };
  }

  step(plan: Plan) {
    const { place, ground, rain, wait } = this, year = Math.min(place.rain.length - 1, Math.floor(this.day / YEAR));
    const mm = place.rain[year] * wetness(this.day); // mm a day
    this.raining = mm;
    const land = DX * THICK;
    for (let i = 0; i < NX; i++) wait[i] += Math.min((mm / 1000) * RAIN_IN, this.letsDown(i, 0)) * land * STEP;
    // Canal.
    this.leaking = 0; this.gift = 0;
    if (place.canal && this.canalFlows()) {
      const i = column(place.canal.x), full = Math.min(1, Math.max(0, (TALL - ground.table[i] - 1) / 1.5));
      this.leaking = Math.min((plan.lined ? LEAK_LINED : LEAK) * CANAL * THICK * full, this.letsDown(i, 1) * land);
      wait[i] += this.leaking * STEP;
      if (plan.lined) this.gift = (LEAK - LEAK_LINED) * CANAL * THICK * SHARED;
    }
    // Pits share the water that runs off the village.
    this.caught = 0;
    for (const p of plan.pits) {
      // A pit 15 m wide. It takes nothing more once the table reaches it.
      for (let i = column(p.x) - 1, end = i + 2; i <= end; i++) {
        const room = Math.min(1, Math.max(0, TALL - ground.table[i] - p.deep)), take = Math.min(((mm / 1000) * RUNS_OFF * CATCH) / plan.pits.length / 3, this.letsDown(i, p.deep) * land * room);
        this.caught += take; wait[i] += take * STEP;
      }
    }
    this.stored += this.caught * STEP;
    // Fields: your wells and your share of the canal go to all of them alike.
    const need = plan.crops.map(thirst), all = need.reduce((a, b) => a + b, 0), last = this.given;
    place.fields.forEach(([a, b], f) => {
      const c = plan.crops[f];
      if (!c || !all) return;
      const got = (last * need[f]) / all, from = column(a), to = column(b - 1);
      for (let i = from; i <= to; i++) wait[i] += Math.min((got * seepsBack(c)) / (to - from + 1), this.letsDown(i, 0) * land) * STEP;
    });
    // Water on its way down arrives later the deeper the table.
    for (let i = 0; i < NX; i++) {
      const days = 4 + (TALL - ground.table[i]) * 3, out = Math.min(1, STEP / days) * wait[i];
      wait[i] -= out; rain[i] = out / STEP;
      ground.freshen(i, out);
    }
    const mine = plan.wells, used = place.others.filter((o) => this.day >= o.from);
    this.last = [...mine.map((w) => this.bore(w.x, w.deep, w.rate)), ...place.hands.map((w) => this.bore(w.x, w.deep, 1)), ...used.map((w) => this.bore(w.x, w.deep, w.rate))];
    const out = ground.step(STEP, rain, this.last);
    this.mine = out.slice(0, mine.length); this.hands = out.slice(mine.length, mine.length + place.hands.length); this.others = out.slice(mine.length + place.hands.length);
    this.day += STEP;
    this.water(plan);
    this.fill.forEach((f, i) => { this.filled[i] += f * STEP; const c = plan.crops[i]; if (c) this.harvest += (CROPS[c].pays * f * STEP) / YEAR; });
    if (this.hands.some((h) => h.dry)) this.dryDays += STEP;
    if (this.given > 1 && this.salty > TOO_SALTY) this.saltDays += STEP;
    if (this.day % 10 === 0 || this.over) this.look();
  }
  /** Shares the pumped water out. Salty water harms the crop, so it counts for less. */
  private water(plan: Plan) {
    let give = this.gift, salt = 0;
    for (const m of this.mine) { give += m.rate; salt += m.rate * m.salt; }
    this.given = give; this.salty = give > 0.5 ? salt / give : 0;
    this.wanted = plan.crops.reduce((s, c) => s + thirst(c), 0);
    const good = Math.min(1, Math.max(0, 1 - (this.salty - TOO_SALTY) / 0.25));
    this.fill = plan.crops.map((c) => (c && this.wanted ? Math.min(1, give / this.wanted) * good : 0));
  }
  private look() {
    this.marks.push({ day: this.day, table: this.deep, hand: Math.min(99, ...this.place.hands.map((h) => h.deep - 1 - this.tableAt(h.x))), fill: this.fill.length ? Math.min(...this.fill) : 0, salt: this.salty });
  }
  /** Average share of its water each field has had so far. */
  get shares() { return this.filled.map((f) => (this.day ? f / this.day : 0)); }
  reached(g: Goal) {
    if (g.kind === "fields") return this.day > 0 && this.shares.every((s) => s >= g.share);
    if (g.kind === "hand") return this.dryDays <= g.days;
    if (g.kind === "harvest") return this.harvest >= g.coins;
    if (g.kind === "table") return this.deep <= g.deep;
    return this.saltDays <= g.days;
  }
  /** 0 when a goal was missed, else 1 drop, and one more each for little drilling and for water left. */
  drops(plan: Plan) {
    if (!this.over || !this.place.goals.every((g) => this.reached(g))) return 0;
    return 1 + (plan.spent <= this.place.par.feet ? 1 : 0) + (feet(this.fell) <= this.place.par.fell ? 1 : 0);
  }
}

// ---- What the player may do. Each returns a new plan, or the same one when it is not possible. ----

export const begin = (p: Place): Plan => ({ ...p.start, spent: Math.round(costOf(p.start)) });
const costOf = (p: Omit<Plan, "spent">) => p.wells.reduce((s, w) => s + feet(w.deep), 0) + p.pits.reduce((s, w) => s + feet(w.deep), 0);
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
/** Before the clock starts a plan can be changed freely. Afterwards every new hole costs its full depth. */
export function moveHole(plan: Plan, place: Place, what: "wells" | "pits", id: number, x: number, deep: number, running: boolean): Plan {
  const old = plan[what].find((w) => w.id === id);
  if (!old) return plan;
  let nx = clamp(Math.round(x / DX - 0.5) * DX + DX / 2, DX * 1.5, WIDE - DX * 1.5);
  const taken = [...plan.wells, ...plan.pits].filter((w) => w !== old).map((w) => w.x).concat(place.hands.map((h) => h.x), place.others.map((o) => o.x), place.canal ? [place.canal.x] : []);
  if (nx !== old.x && taken.some((t) => Math.abs(t - nx) < SPACE)) nx = old.x;
  const moved = nx !== old.x, left = place.budget - plan.spent;
  let d = clamp(deep, SHALLOWEST, what === "pits" ? PIT_DEEPEST : DEEPEST);
  if (running && !moved) d = Math.max(d, old.deep);
  const paid = running && moved ? 0 : old.deep;
  d = Math.min(d, paid + left * FOOT);
  if (d < SHALLOWEST || (running && moved && d < old.deep - 0.01 && deep >= old.deep)) return plan;
  if (!moved && Math.abs(d - old.deep) < 0.01) return plan;
  const list = plan[what].map((w) => (w === old ? { ...w, x: nx, deep: d } : w));
  return { ...plan, [what]: list, spent: plan.spent + feet(d - paid) };
}
export function addHole(plan: Plan, place: Place, what: "wells" | "pits", x: number, deep: number): Plan {
  const id = 1 + Math.max(0, ...plan.wells.map((w) => w.id), ...plan.pits.map((w) => w.id));
  const taken = [...plan.wells, ...plan.pits].map((w) => w.x).concat(place.hands.map((h) => h.x), place.others.map((o) => o.x), place.canal ? [place.canal.x] : []);
  // The nearest free spot.
  let best = -1;
  for (let i = 1; i < NX - 1; i++) { const at = (i + 0.5) * DX; if (taken.every((t) => Math.abs(t - at) >= SPACE) && (best < 0 || Math.abs(at - x) < Math.abs(best - x))) best = at; }
  const d = Math.min(clamp(deep, SHALLOWEST, what === "pits" ? PIT_DEEPEST : DEEPEST), (place.budget - plan.spent) * FOOT);
  if (best < 0 || d < SHALLOWEST || plan[what].length >= (what === "pits" ? 3 : 5)) return plan;
  const hole = { id, x: best, deep: d };
  return what === "wells" ? { ...plan, wells: [...plan.wells, { ...hole, rate: 0 }], spent: plan.spent + feet(d) } : { ...plan, pits: [...plan.pits, hole], spent: plan.spent + feet(d) };
}
export function removeHole(plan: Plan, what: "wells" | "pits", id: number, running: boolean): Plan {
  const old = plan[what].find((w) => w.id === id);
  if (!old) return plan;
  return { ...plan, [what]: plan[what].filter((w) => w !== old), spent: running ? plan.spent : plan.spent - feet(old.deep) };
}
export const setRate = (plan: Plan, id: number, rate: number): Plan => ({ ...plan, wells: plan.wells.map((w) => (w.id === id ? { ...w, rate: clamp(Math.round(rate), 0, MOST) } : w)) });
export const setCrop = (plan: Plan, field: number, crop: Plant | null): Plan => ({ ...plan, crops: plan.crops.map((c, i) => (i === field ? crop : c)) });

/** Plays a plan to its end. */
export function runOut(place: Place, plan: Plan, change?: (v: Village, plan: Plan) => Plan) {
  const v = new Village(place);
  while (!v.over) { if (change) plan = change(v, plan); v.step(plan); }
  return { v, plan };
}
