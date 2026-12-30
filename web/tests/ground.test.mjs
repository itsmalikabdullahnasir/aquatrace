import assert from "node:assert/strict";
import { test } from "node:test";
import { CLAY, COARSE, Ground, SAND, SOILS } from "../src/lib/ground.ts";

const plain = (nx, nz, soil = SAND) => new Uint8Array(nx * nz).fill(soil);
const none = (nx) => new Float64Array(nx);
const share = (a, b) => Math.abs(a - b) / Math.abs(b);

test("a still table stays still, with clay, coarse sand and salty water at depth", () => {
  const nx = 60, nz = 40, soil = plain(nx, nz);
  for (let i = 10; i < 40; i++) for (let k = 20; k < 24; k++) soil[i * nz + k] = i < 25 ? CLAY : COARSE;
  const g = new Ground({ nx, nz, dx: 4, dz: 1.25, width: 100, soil, level: 38.3, saltBelow: 12, far: { level: 38.3, away: 200 } });
  const salt = Float64Array.from(g.salt);
  for (let n = 0; n < 400; n++) g.step(2, none(nx));
  for (const h of g.table) assert.ok(Math.abs(h - 38.3) < 1e-4, `${h}`);
  assert.ok(g.salt.every((c, n) => Math.abs(c - salt[n]) < 2e-3));
});

test("water is conserved: what came in, less what went out, is what is stored", () => {
  const nx = 100, nz = 50, soil = plain(nx, nz);
  for (let i = 20; i < 70; i++) for (let k = 33; k < 36; k++) soil[i * nz + k] = CLAY;
  const g = new Ground({ nx, nz, dx: 4, dz: 1.2, width: 100, soil, level: 50, saltBelow: 15, far: { level: 48, away: 300 } });
  const first = g.stored(), rain = none(nx);
  for (let n = 0; n < 900; n++) {
    for (let i = 0; i < nx; i++) rain[i] = n % 180 < 40 ? 1.2 : 0;
    rain[80] += 40;
    g.step(2, rain, [{ col: 40, bottom: 12, screen: 8, rate: n < 500 ? 220 : 0 }, { col: 74, bottom: 38, screen: 4, rate: 30 }]);
  }
  const s = g.sum, change = g.stored() - first;
  assert.ok(s.wells > 60000 && s.in > 50000 && Math.abs(s.ends) > 100);
  assert.ok(Math.abs(s.in + s.ends - s.wells - s.air - change) < 1e-6 * s.in, `${s.in + s.ends - s.wells - s.air} ${change}`);
  assert.ok(g.salt.every((c) => c >= -1e-9 && c <= 1 + 1e-9));
});

test("a pumped trench between two canals matches the Dupuit formula", () => {
  // K (H² - h²) = q x for steady flow to a full depth drain, each side carrying half the water.
  const nx = 101, nz = 40, dx = 4, W = 100, H = 36, Q = 80, K = SOILS[SAND].kh;
  const g = new Ground({ nx, nz, dx, dz: 1, width: W, soil: plain(nx, nz), level: H, far: { level: H, away: 0 } });
  for (let n = 0; n < 1500; n++) g.step(5, none(nx), [{ col: 50, bottom: 0, screen: 40, rate: Q }]);
  const reach = 50.5 * dx;
  for (const i of [5, 20, 35, 45, 48]) {
    const x = reach - (50 - i) * dx, h = Math.sqrt(H * H - (Q / W / 2 / K) * 2 * (reach - Math.abs(50 - i) * dx));
    assert.ok(x > 0 && share(H - g.table[i], H - h) < 0.05, `column ${i}: ${(H - g.table[i]).toFixed(3)} against ${(H - h).toFixed(3)}`);
  }
});

test("one round well matches the Theis solution", () => {
  // Rings around a well instead of a straight slice. Drawdown stays small, as the formula assumes.
  const nx = 500, nz = 20, dx = 2, dz = 2, K = 10, S = 0.2, Q = 300, start = 37;
  const width = Float64Array.from({ length: nx + 1 }, (_, i) => 2 * Math.PI * i * dx);
  const g = new Ground({ nx, nz, dx, dz, width, soil: plain(nx, nz), soils: [{ kh: K, kv: K, sy: S }], level: start });
  const days = 60;
  for (let n = 0; n < days * 4; n++) g.step(0.25, none(nx), [{ col: 0, bottom: 0, screen: 40, rate: Q }]);
  const W = (u) => { let s = -0.5772156649 - Math.log(u), term = 1; for (let n = 1; n < 40; n++) { term *= -u / n; s -= term / n; } return s; };
  for (const i of [5, 10, 25, 50, 75]) {
    const r = (i + 0.5) * dx, T = K * start, s = (Q / (4 * Math.PI * T)) * W((r * r * S) / (4 * T * days)), mine = start - g.table[i];
    assert.ok(share(mine, s) < 0.06, `${r} m: ${mine.toFixed(4)} against ${s.toFixed(4)}`);
  }
});

test("clay holds water back: the table above it barely feels a well below it", () => {
  const nx = 100, nz = 50, layers = (kind) => { const s = plain(nx, nz); for (let i = 0; i < nx; i++) for (let k = 24; k < 27; k++) s[i * nz + k] = kind; return s; };
  const fall = (kind) => {
    const g = new Ground({ nx, nz, dx: 4, dz: 1.2, width: 100, soil: layers(kind), level: 50, far: { level: 50, away: 200 } });
    for (let n = 0; n < 180; n++) g.step(2, none(nx), [{ col: 50, bottom: 8, screen: 8, rate: 100 }]);
    return 50 - g.table[50];
  };
  assert.ok(fall(SAND) > 1.5 && fall(CLAY) < fall(SAND) / 4, `${fall(SAND)} ${fall(CLAY)}`);
});

test("salty water rises under a strong well, and less under a gentle one", () => {
  const run = (rate) => {
    const nx = 100, nz = 50, g = new Ground({ nx, nz, dx: 4, dz: 1.2, width: 100, soil: plain(nx, nz), level: 50, saltBelow: 20, far: { level: 50, away: 200 } });
    let last; for (let n = 0; n < 365; n++) last = g.step(2, none(nx), [{ col: 50, bottom: 27, screen: 8, rate }])[0];
    return last.salt;
  };
  const strong = run(200), gentle = run(30);
  assert.ok(strong > 0.25 && gentle < strong / 3, `${strong} ${gentle}`);
});

test("after the pump stops the table comes back, slower than it fell", () => {
  const nx = 100, nz = 50, g = new Ground({ nx, nz, dx: 4, dz: 1.2, width: 100, soil: plain(nx, nz), level: 50, far: { level: 50, away: 200 } });
  const go = (days, rate) => { for (let n = 0; n < days / 2; n++) g.step(2, none(nx), [{ col: 50, bottom: 10, screen: 10, rate }]); return 50 - g.table[50]; };
  const low = go(200, 150), half = go(200, 0), late = go(2000, 0);
  assert.ok(low > 2 && half > low * 0.15 && half < low && late < 0.1 * low, `${low} ${half} ${late}`);
});
