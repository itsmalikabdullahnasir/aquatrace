import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { centre, FULL, heightOf, inside, lookFrom, matrixOf, meshOf, noteOf, readBlocks, sight, strike, toScreen } from "../src/lib/blocks.ts";

const film = JSON.parse(readFileSync(new URL("../public/film.json", import.meta.url)));
const blocks = readBlocks(film.outlines);

test("every district becomes one block that covers its own shape", () => {
  assert.equal(blocks.length, Object.keys(film.values).length);
  const { data, index } = meshOf(blocks);
  const shape = (r) => Math.abs(r.reduce((s, [ax, ay], i) => { const [bx, by] = r[(i + 1) % r.length]; return s + ax * by - bx * ay; }, 0) / 2);
  const top = new Array(blocks.length).fill(0);
  for (let i = 0; i < index.length; i += 3) {
    const p = [0, 1, 2].map((k) => index[i + k] * 7);
    if (p.every((q) => data[q + 4] === 1)) top[data[p[0] + 6]] += Math.abs((data[p[1]] - data[p[0]]) * (data[p[2] + 1] - data[p[0] + 1]) - (data[p[2]] - data[p[0]]) * (data[p[1] + 1] - data[p[0] + 1])) / 2;
  }
  blocks.forEach((b, i) => assert.ok(Math.abs(top[i] / shape(b.ring) - 0.976) < 0.01, `${b.slug} ${top[i] / shape(b.ring)}`));
});
test("sides face outwards", () => {
  const { data } = meshOf([{ slug: "a", ring: [[0, 0], [1, 0], [1, 1], [0, 1]], middle: [0.5, 0.5] }]);
  for (let i = 0; i < data.length; i += 7) if (!data[i + 4]) assert.ok((data[i] - 0.5) * data[i + 3] + (data[i + 1] - 0.5) * data[i + 5] > 0);
});
test("less water is a lower block and a lower note", () => {
  assert.equal(heightOf(0), FULL);
  assert.ok(heightOf(-65) > 0.02 && heightOf(-65) < heightOf(-10));
  let last = 0;
  for (let cm = -60; cm <= 30; cm += 2) { assert.ok(noteOf(cm) >= last); last = noteOf(cm); }
  assert.ok(noteOf(-40) < noteOf(0));
});
test("the matrix and the sight line agree, and a touch finds the block under it", () => {
  const eye = lookFrom(0.6, 0.7, 4.6, [0, 0.3, 0], 1.6), m = matrixOf(eye);
  let found = 0;
  blocks.forEach((b, i) => {
    const p = [b.middle[0], heightOf(-10), b.middle[1]], [x, y] = toScreen(eye, p);
    const w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15];
    assert.ok(Math.abs((m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12]) / w - x) < 1e-4);
    assert.ok(Math.abs((m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13]) / w - y) < 1e-4);
    if (inside(b.ring, ...centre(b.ring)) && strike(blocks, () => heightOf(-10), eye.at, sight(eye, x, y)) === i) found++;
  });
  assert.ok(found >= blocks.length - 3, `${found}`);
});
