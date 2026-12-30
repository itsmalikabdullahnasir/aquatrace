import assert from "node:assert/strict";
import { test } from "node:test";
import * as u from "../src/lib/under.ts";
import { OPEN, PUZZLES, daily, score, seeded } from "../src/lib/villages.ts";

const FT = 0.3048, [both, neighbour, back, salt, dry] = PUZZLES;
/** wells: [x, feet, rate], pits: [x, feet]. Built with the same moves a player has. */
const plan = (place, { wells, pits = [], lined = place.start.lined, crops = place.start.crops }) => {
  let p = { ...u.begin(place), wells: [], pits: [], spent: 0, lined, crops };
  for (const [x, ft, rate] of wells) { p = u.addHole(p, place, "wells", x, ft * FT); p = u.setRate(p, p.wells.at(-1).id, rate); }
  for (const [x, ft] of pits) p = u.addHole(p, place, "pits", x, ft * FT);
  assert.equal(p.wells.length + p.pits.length, wells.length + pits.length);
  assert.ok(p.spent <= place.budget + 1e-6);
  return p;
};
const need = (p) => p.crops.reduce((s, c) => s + u.thirst(c), 0);
const even = (p) => ({ ...p, wells: p.wells.map((w) => ({ ...w, rate: Math.ceil((need(p) + 2) / p.wells.length) })) });
const drops = (place, p) => { const r = u.runOut(place, p); return r.v.drops(r.plan); };
/** The first plan with the pump set to what the fields ask for. */
const lazy = (place) => even(u.begin(place));
/** Holes anywhere, crops at random, but the pumps set to what the fields ask for. */
const random = (place, r) => {
  let p = u.begin(place);
  const lock = place.locked;
  if (!lock.crops) p = { ...p, crops: p.crops.map(() => u.PLANTS[Math.floor(r() * 4)]) };
  if (!lock.canal && place.canal) p = { ...p, lined: r() < 0.5 };
  if (r() < 0.5) p = u.addHole(p, place, "wells", r() * 400, 8 + r() * 25);
  if (!lock.pits && r() < 0.5) p = u.addHole(p, place, "pits", r() * 400, 5 + r() * 11);
  for (const w of [...p.wells]) p = u.moveHole(p, place, "wells", w.id, r() * 400, 8 + r() * 45, false);
  return even(p);
};
const GOOD = [
  [both, { wells: [[342, 130, 80]] }],
  [neighbour, { wells: [[57, 95, 50]] }],
  [back, { wells: [[82, 95, 32]], pits: [[242, 36]], lined: false, crops: ["wheat", "pulses"] }],
  [salt, { wells: [[62, 60, 40], [232, 60, 40]] }],
  [dry, { wells: [[332, 80, 50]], pits: [[212, 36]] }],
];

test("the year's rain adds up, and most of it falls in the monsoon", () => {
  let all = 0, late = 0;
  for (let d = 0; d < 365; d++) { all += u.wetness(d); if (d > 180 && d < 275) late += u.wetness(d); }
  assert.ok(Math.abs(all - 1) < 0.01 && late > 0.7);
});
test("every puzzle can be solved, and not by leaving things as they are", () => {
  for (const [place, how] of GOOD) {
    const good = drops(place, plan(place, how)), idle = drops(place, lazy(place));
    console.log(place.id, "sensible", good, "lazy", idle);
    assert.ok(good >= 1, place.id); assert.equal(idle, 0, place.id);
  }
});
test("a village keeps its water balance", () => {
  const v = new u.Village(salt), first = v.ground.stored(), p = plan(salt, GOOD[3][1]);
  let arrived = 0;
  for (let n = 0; n < 300; n++) v.step(p);
  const s = v.ground.sum;
  arrived = s.in + s.ends - s.wells - s.air;
  assert.ok(s.in > 10000 && Math.abs(arrived - (v.ground.stored() - first)) < 1e-5 * s.in);
});
test("the same plan gives the same end, and the same day the same village", () => {
  const a = u.runOut(neighbour, lazy(neighbour)).v, b = u.runOut(neighbour, lazy(neighbour)).v;
  assert.equal(a.harvest, b.harvest); assert.deepEqual(a.marks, b.marks);
  assert.deepEqual(daily(20000), daily(20000)); assert.notDeepEqual(daily(20000).lenses, daily(20001).lenses);
});
test("drilling is paid for, and moving after the start means a new hole", () => {
  const p = u.begin(both), id = p.wells[0].id, spent = p.spent;
  const moved = u.moveHole(p, both, "wells", id, 300, 20, false);
  assert.ok(Math.abs(moved.spent - 20 / FT) < 1.5 && moved.wells[0].x !== p.wells[0].x);
  const later = u.moveHole(p, both, "wells", id, 300, 14, true);
  assert.ok(Math.abs(later.spent - spent - 14 / FT) < 1.5);
  assert.equal(u.moveHole(p, both, "wells", id, p.wells[0].x, 5, true), p); // no way back up
  assert.ok(u.moveHole(p, both, "wells", id, 300, 500, false).spent <= both.budget);
  assert.equal(u.moveHole(p, both, "wells", id, both.hands[0].x, 14, false).wells[0].x, p.wells[0].x); // not on top of the hand pump
});
test("a strong pump beside the hand pump dries it, the same water from further away does not", () => {
  const near = u.runOut(both, plan(both, { wells: [[162, 150, 82]] })).v, far = u.runOut(both, plan(both, { wells: [[342, 130, 82]] })).v;
  assert.ok(near.dryDays > 60 && far.dryDays <= 20, `${near.dryDays} ${far.dryDays}`);
});
test("a lined canal leaves the ground lower", () => {
  const run = (lined) => u.runOut({ ...OPEN, years: 2 }, { ...u.begin(OPEN), lined }).v.deep;
  assert.ok(run(true) > run(false) + 0.4);
});
test("in the village of the day a sensible plan beats a lazy and a greedy one", () => {
  let good = 0, idle = 0, greedy = 0;
  for (const seed of [3, 7, 11]) {
    const place = daily(seed), left = place.canal.x < 200, x = (m) => (left ? m : 400 - m);
    good += score(u.runOut(place, even(plan(place, { wells: [[x(92), 85, 1], [x(142), 85, 1]], pits: [[x(232), 38]], lined: false, crops: ["rice", "wheat"] }))).v).total;
    idle += score(u.runOut(place, lazy(place)).v).total;
    greedy += score(u.runOut(place, even(plan(place, { wells: [[252, 170, 1]], crops: ["cane", "cane"] }))).v).total;
  }
  console.log("village of the day, three days together:", { good, idle, greedy });
  assert.ok(good > idle && good > greedy);
});
if (process.env.BALANCE) test("how often random plans win", () => {
  for (const place of PUZZLES) { const r = seeded(5), n = [0, 0, 0, 0]; for (let i = 0; i < 40; i++) n[drops(place, random(place, r))]++; console.log(place.id, "random plans with 0, 1, 2, 3 drops:", n.join(" ")); }
});
