import assert from "node:assert/strict";
import { test } from "node:test";
import * as g from "../src/lib/game.ts";

const okara = { slug: "okara", name: "Okara", ur: "", rain: [354, 387, 300, 314, 365, 405, 274, 285, 310, 376], real: [-6.7, -11.8, -3.3, -8.7, -9.3, -9.3, -8.3, -15.6, null, null, -32.5] };
const wet = { ...okara, real: [0, 0, 0, 0, 0, 0, 0, 0, null, null, -1] };
const play = (d, each) => { let s = g.start(d); while (!s.over) s = g.runYear(each(s, d), d); return s; };
const need = (s, d) => g.hoursNeeded(s.plots, d.rain[s.turn], s);
const usual = (s, d) => {
  if (s.bore - s.level < 8) s = g.build(s, "bore");
  return { ...s, hours: need(s, d) };
};
const careful = (s, d) => {
  for (const item of ["deal", "laser", "pit", "drip"]) if (s.coins - g.price(s, item) > 15) s = g.build(s, item);
  if (s.bore - s.level < 6) s = g.build(s, "bore");
  s = { ...s, plots: s.drip ? ["wheat", "maize", "cotton", "maize"] : ["wheat", "maize", "pulses", "wheat"] };
  return { ...s, hours: Math.min(g.limitHours(d), need(s, d)) };
};
const greedy = (s) => { if (s.bore - s.level < 8) s = g.build(s, "bore"); return { ...s, plots: ["cane", "cane", "rice", "rice"], hours: 16 }; };

test("farming as usual ends where the satellite says the district ended", () => {
  for (const d of [okara, wet]) assert.ok(Math.abs(g.waterChange(play(d, usual)) - g.realChange(d)) < 2);
});
test("a careful village keeps far more water than a greedy one", () => {
  const a = g.result(play(okara, careful), okara), b = g.result(play(okara, greedy), okara), c = g.result(play(okara, usual), okara);
  console.log({ careful: a, greedy: b, usual: c });
  assert.ok(a.saved > 12 && b.saved < 0 && a.score > c.score && c.score > b.score);
});
test("saving water alone helps less than saving it together", () => {
  const alone = play(okara, (s, d) => ({ ...careful({ ...s, coins: s.coins }, d), deal: false, joined: 0 }));
  assert.ok(g.waterChange(play(okara, careful)) - g.waterChange(alone) > 6);
});
test("breaking the limit ends the agreement", () => {
  let s = g.build(g.start(okara), "deal");
  s = g.runYear({ ...s, hours: 3 }, okara);
  assert.equal(s.joined, 2);
  s = g.runYear({ ...s, hours: 16 }, okara);
  assert.equal(s.deal, false);
  assert.equal(g.canBuild(s, "deal"), "wait");
});
test("a dry well gives no harvest, and debt ends the game", () => {
  const s = play(okara, (x) => ({ ...x, bore: 20 }));
  assert.equal(s.log[0].earned, 0);
  assert.equal(s.over, "debt");
});
test("drip and laser cut the hours, and never help wheat with drip", () => {
  assert.ok(g.fieldNeed("cotton", 300, { drip: true, laser: false }) < g.fieldNeed("cotton", 300, { drip: false, laser: false }));
  assert.equal(g.fieldNeed("wheat", 300, { drip: true, laser: false }), g.fieldNeed("wheat", 300, { drip: false, laser: false }));
});
