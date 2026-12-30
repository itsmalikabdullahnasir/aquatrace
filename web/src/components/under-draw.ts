import { BOX, FOOT, TALL as PLANT_TALL, clamp, hash, house, mix, pill, sprite, tree, type Paper } from "@/lib/scene";
import { CATCHES, DX, DZ, NX, NZ, TALL, TOO_SALTY, WIDE, feet, lensAt, wetness, type Place, type Plan, type Village } from "@/lib/under";

/** Everything one frame needs. x and depth in metres. */
export type Look = {
  v: Village; plan: Plan; place: Place; specks: Specks; time: number; still: boolean; running: boolean;
  chosen: { what: string; id: number } | null; ghost: number | null; grips: boolean; goal: number | null;
  words: { dry: string; salty: string; clay: string; coarse: string; before: string; goal: string; canal: string; rtl: boolean };
};
export const skyOf = (h: number) => Math.round(clamp(h * 0.24, 92, 190));

/** Specks of water that go where the computed flow takes them. */
export class Specks {
  readonly x: Float32Array; readonly y: Float32Array; readonly age: Float32Array;
  private seed = 7;
  constructor(readonly count: number) { this.x = new Float32Array(count); this.y = new Float32Array(count); this.age = new Float32Array(count).fill(1e9); }
  private roll() { this.seed = (this.seed * 1664525 + 1013904223) >>> 0; return this.seed / 4294967296; }
  /** Moves every speck by some days of the simulation. */
  move(v: Village, days: number) {
    const g = v.ground, ends = [...v.mine.map((m, i) => ({ m, w: v.last[i] })), ...v.others.map((m, i) => ({ m, w: v.last[v.mine.length + v.hands.length + i] }))];
    for (let i = 0; i < this.count; i++) {
      let gone = this.age[i] > 900 + 500 * hash(i);
      if (!gone) {
        const [a, b] = g.flow(this.x[i], this.y[i]), [c, d] = g.flow(this.x[i] + (a * days) / 2, this.y[i] + (b * days) / 2);
        this.x[i] += c * days; this.y[i] += d * days; this.age[i] += days;
        const col = Math.floor(this.x[i] / DX);
        gone = this.x[i] < 0 || this.x[i] >= WIDE || this.y[i] < 0 || this.y[i] > g.table[col] + 0.5
          || ends.some(({ m, w }) => w && m.rate > 1 && Math.abs(this.x[i] - (w.col + 0.5) * DX) < DX * 0.5 && this.y[i] > w.bottom - 0.6 && this.y[i] < w.bottom + w.screen);
      }
      if (gone) {
        const first = this.age[i] > 1e8;
        this.x[i] = this.roll() * WIDE; this.y[i] = this.roll() * g.table[Math.floor(this.x[i] / DX)] * 0.995;
        this.age[i] = first ? this.roll() * 900 : 0;
      }
    }
  }
}

const bands: [number, string][] = [[0, "#e2a550"], [0.05, "#cf8a44"], [0.16, "#bd7238"], [0.42, "#a65f30"], [0.72, "#8a4a28"]];
function soilPicture(g: Paper, w: number, h: number) {
  bands.forEach(([at, color], i) => {
    g.fillStyle = color; g.beginPath(); g.moveTo(0, h);
    for (let x = 0; x <= w + 12; x += 12) g.lineTo(x, i ? h * at + Math.sin((x / Math.max(w, 700)) * (8 + i * 2) + i * 1.7) * 4 : 0);
    g.lineTo(w + 12, h); g.fill();
  });
  const n = Math.round((w * h) / 420);
  for (let i = 0; i < n; i++) { g.fillStyle = i % 3 ? "#ffffff26" : "#2a120c26"; const r = 0.7 + hash(i + 90) * 1.1; g.fillRect(hash(i) * w, hash(i + 500) * h, r, r); }
}
/** Clay and coarse sand, painted over the water so that they stay easy to see. */
function lensPicture(g: Paper, w: number, h: number, place: Place, words: Look["words"], font: string) {
  for (const l of place.lenses) {
    const top: [number, number][] = [], low: [number, number][] = [], a = Math.max(0, l.from), b = Math.min(WIDE, l.to);
    for (let j = 0; j <= 90; j++) { const x = a + ((b - a) * j) / 90, at = lensAt(l, x)!; top.push([(x / WIDE) * w, (at[0] / TALL) * h]); low.push([(x / WIDE) * w, (at[1] / TALL) * h]); }
    g.save(); g.beginPath(); top.forEach((p) => g.lineTo(...p)); low.reverse().forEach((p) => g.lineTo(...p)); g.closePath();
    g.fillStyle = l.kind === 1 ? "#4a241a" : "#f2cf92"; g.fill(); g.clip();
    const x0 = (a / WIDE) * w, x1 = (b / WIDE) * w, y0 = Math.min(...top.map((p) => p[1])), y1 = Math.max(...low.map((p) => p[1]));
    if (l.kind === 1) {
      g.strokeStyle = "#ffffff38"; g.lineWidth = 1.2; g.beginPath();
      for (let y = y0 + 4, r = 0; y < y1; y += 6, r++) for (let x = x0 + (r % 2) * 9; x < x1; x += 18) { g.moveTo(x, y); g.lineTo(x + 9, y); }
      g.stroke();
    } else for (let i = 0, m = ((x1 - x0) * (y1 - y0)) / 60; i < m; i++) {
      g.fillStyle = i % 2 ? "#b87f3f" : "#fff3da"; g.beginPath(); g.ellipse(x0 + hash(i + 7) * (x1 - x0), y0 + hash(i + 61) * (y1 - y0), 1.4 + hash(i + 2) * 2.2, 1.1 + hash(i + 3) * 1.4, hash(i) * 3, 0, 7); g.fill();
    }
    g.restore();
    const mid = Math.min(Math.max((a + b) / 2, 48), WIDE - 48), at = lensAt(l, mid)!;
    label(g, l.kind === 1 ? words.clay : words.coarse, (mid / WIDE) * w, ((at[0] + at[1]) / 2 / TALL) * h, l.kind === 1 ? "#ffffff" : "#3a1c14", l.kind === 1 ? "#4a241a" : "#f2cf92", w < 600 ? 12 : 14, font, words.rtl);
  }
}
function label(g: Paper, text: string, x: number, y: number, ink: string, ground: string, size: number, font: string, rtl: boolean) {
  g.font = `600 ${size}px ${font}`; g.textAlign = "center"; g.textBaseline = "middle"; g.direction = rtl ? "rtl" : "ltr";
  g.lineWidth = 5; g.lineJoin = "round"; g.strokeStyle = ground; g.strokeText(text, x, y); g.fillStyle = ink; g.fillText(text, x, y); g.direction = "ltr";
}
/** Lines of equal pull, one for every foot or so of head, by marching through the cells. */
function contours(g: Paper, v: Village, X: (m: number) => number, Y: (d: number) => number) {
  const { head } = v.ground, gap = 0.6;
  g.strokeStyle = "#ffffff"; g.globalAlpha = 0.2; g.lineWidth = 1; g.beginPath();
  for (let i = 0; i + 1 < NX; i++) for (let k = 0; k < Math.min(v.ground.topOf(i), v.ground.topOf(i + 1)); k++) {
    const n = i * NZ + k, a = head[n], b = head[n + NZ], c = head[n + NZ + 1], d = head[n + 1], lo = Math.min(a, b, c, d), hi = Math.max(a, b, c, d);
    if (hi - lo > 6 * gap) continue;
    for (let l = Math.ceil(lo / gap) * gap; l < hi; l += gap) {
      const p: number[] = [], cut = (u: number, w: number, x0: number, y0: number, x1: number, y1: number) => { if (u < l !== w < l) { const f = (l - u) / (w - u); p.push(x0 + (x1 - x0) * f, y0 + (y1 - y0) * f); } };
      cut(a, b, 0, 0, 1, 0); cut(b, c, 1, 0, 1, 1); cut(c, d, 1, 1, 0, 1); cut(d, a, 0, 1, 0, 0);
      for (let j = 0; j + 3 < p.length; j += 4) { g.moveTo(X((i + 0.5 + p[j]) * DX), Y(TALL - (k + 0.5 + p[j + 1]) * DZ)); g.lineTo(X((i + 0.5 + p[j + 2]) * DX), Y(TALL - (k + 0.5 + p[j + 3]) * DZ)); }
    }
  }
  g.stroke(); g.globalAlpha = 1;
}
let soil: { key: string; canvas: HTMLCanvasElement; lenses: HTMLCanvasElement } | null = null, brine: { c: HTMLCanvasElement; g: Paper; d: ImageData } | null = null;

export function drawUnder(g: Paper, w: number, h: number, ratio: number, o: Look, font: string) {
  const { v, plan, place, words } = o, ground = v.ground;
  const top = skyOf(h), deep = h - top, X = (m: number) => (m / WIDE) * w, Y = (d: number) => top + (d / TALL) * deep;
  const s = clamp(w / 950, 0.62, 1.35), now = o.still ? 0 : o.time, small = w < 600, size = small ? 12 : 14;
  const wet = o.running || v.day ? clamp((place.rain[Math.min(place.rain.length - 1, Math.floor(v.day / 365))] * wetness(v.day)) / 6) : 0;
  // Close to a pumping well the slice is too coarse to show the dip, so it is drawn with the same textbook formula that sets the level inside the bore.
  const dips = o.running || v.day ? [...v.mine.map((d, i) => ({ d, b: v.last[i] })), ...v.others.map((d, i) => ({ d, b: v.last[v.mine.length + v.hands.length + i] }))].filter(({ d, b }) => b && d.rate > 1 && !v.sealed(b))
    .map(({ d, b }) => ({ x: (b.col + 0.5) * DX, fall: Math.max(0, ground.table[b.col] - d.inside) })) : [];
  const level = (x: number) => { let y = v.tableAt(x); for (const c of dips) { const r = Math.max(0.35, Math.abs(x - c.x)); if (r < 15.9) y += (c.fall * Math.log(15.9 / r)) / Math.log(159); } return y; };
  const table = (x: number) => Y(level(x)) + (o.still ? 0 : Math.sin(x * 0.07 + now * 0.0014) * 0.8);

  // Sky.
  g.fillStyle = mix("#dce9fb", "#92a7c6", wet * 0.9); g.fillRect(0, 0, w, top);
  const t = (v.day % 365) / 365;
  g.fillStyle = "#f3bf62"; g.globalAlpha = clamp(1 - wet * 1.3); g.beginPath(); g.arc(w * (0.08 + t * 0.84), top * (0.5 - Math.sin(t * Math.PI) * 0.28), 13 * s + 4, 0, 7); g.fill(); g.globalAlpha = 1;
  g.fillStyle = mix("#ffffff", "#5f718f", wet);
  for (let i = 0; i < 5; i++) {
    const x = ((hash(i + 3) + now * 0.000008 * (1 + hash(i))) % 1.3) * w - w * 0.12, y = top * (0.14 + hash(i + 9) * 0.2), r = (8 + hash(i + 5) * 7) * s * (1 + wet * 0.9);
    g.beginPath(); g.ellipse(x, y, r * 2.6, r * 0.7, 0, 0, 7); g.ellipse(x - r * 0.7, y - r * 0.5, r * 1.1, r * 0.8, 0, 0, 7); g.ellipse(x + r * 0.7, y - r * 0.35, r * 0.9, r * 0.65, 0, 0, 7); g.fill();
  }
  const band = Math.round(top * 0.34), horizon = top - band;
  g.fillStyle = "#8fa565";
  for (let i = 0; i < 46; i++) { const r = (3 + hash(i + 60) * 6) * s; g.beginPath(); g.arc((i / 45) * w + hash(i) * 14, horizon - r * 0.3, r, 0, 7); g.fill(); }
  g.fillStyle = "#d9b566"; g.fillRect(0, horizon, w, band + 1);

  // Fields.
  const px = Math.min(3, Math.ceil(ratio * s * 1.2));
  place.fields.forEach(([a, b], i) => {
    const x = X(a), fw = X(b) - x, crop = plan.crops[i], full = v.day ? v.fill[i] : 1, chosen = o.chosen?.what === "field" && o.chosen.id === i;
    g.fillStyle = crop === "rice" && full > 0.4 ? "#7fa3df" : "#a8703a";
    g.beginPath(); g.moveTo(x + 7 * s, horizon + 3 * s); g.lineTo(x + fw - 7 * s, horizon + 3 * s); g.lineTo(x + fw, top - 3); g.lineTo(x, top - 3); g.closePath(); g.fill();
    if (chosen) { g.strokeStyle = "#1746d1"; g.lineWidth = 3; g.stroke(); }
    if (!crop) return;
    const img = sprite(crop, v.day > 0 && full < 0.55, px), count = Math.max(4, Math.floor(fw / (13 * s)));
    for (let r = 0; r < 2; r++) for (let c = 0; c < count; c++) {
      const cx = x + 7 * s + ((c + (r ? 0.5 : 0.2)) * (fw - 12 * s)) / count, k = s * (0.62 + r * 0.16), y = horizon + (band - 5) * (0.42 + r * 0.45);
      const sway = o.still ? 0 : Math.sin(now * 0.0016 + cx * 0.02) * (0.05 + wet * 0.16);
      g.save(); g.transform(k, 0, -sway * 1.2, k * (0.55 + 0.45 * full), cx, y); g.drawImage(img, -23, -FOOT, BOX, PLANT_TALL); g.restore();
    }
  });
  tree(g, X(10), top - 3, 0.75 * s, 1); tree(g, X(390), top - 3, 0.8 * s, 1);
  for (const p of place.hands) house(g, X(p.x) + 7 * s, top - 4, 0.66 * s, "#b9683a");
  g.fillStyle = "#c79f52"; g.fillRect(0, top - 3, w, 3);

  // The ground, cut open.
  const key = `${w}x${h}@${ratio}${place.id}${place.lenses.map((l) => l.from + l.deep).join()}${words.rtl}`;
  if (soil?.key !== key) {
    const [canvas, lenses] = [soilPicture, lensPicture].map((paint) => {
      const c = document.createElement("canvas"); c.width = w * ratio; c.height = deep * ratio;
      const p = c.getContext("2d")!; p.scale(ratio, ratio); paint(p, w, deep, place, words, font); return c;
    });
    soil = { key, canvas, lenses };
  }
  g.drawImage(soil.canvas, 0, top, w, deep);
  g.drawImage(soil.lenses, 0, top, w, deep);

  // The water in it.
  const line = () => {
    const at = Array.from({ length: NX * 2 + 1 }, (_, i) => (i / 2) * DX);
    for (const c of dips) for (const r of [0.35, 0.9, 1.8, 3.4, 6.2, 9, 12]) at.push(c.x - r, c.x + r);
    at.sort((a, b) => a - b); g.moveTo(-4, table(0)); for (const x of at) g.lineTo(X(x), table(x));
  };
  g.save(); g.beginPath(); line(); g.lineTo(w + 4, h); g.lineTo(-4, h); g.closePath();
  const blue = g.createLinearGradient(0, top, 0, h);
  blue.addColorStop(0.1, "#2a63eecc"); blue.addColorStop(0.5, "#1746d1d0"); blue.addColorStop(1, "#0d2a86dc");
  g.fillStyle = blue; g.fill(); g.clip();
  if (place.saltDeep) {
    if (!brine) { const c = document.createElement("canvas"); c.width = NX; c.height = NZ; const b = c.getContext("2d")!; brine = { c, g: b, d: b.createImageData(NX, NZ) }; }
    const d = brine.d.data;
    for (let i = 0; i < NX; i++) {
      const roof = ground.topOf(i);
      for (let k = 0; k < NZ; k++) { const n = ((NZ - 1 - k) * NX + i) * 4; d[n] = 236; d[n + 1] = 232; d[n + 2] = 190; d[n + 3] = 215 * Math.min(1, ground.salt[i * NZ + Math.min(k, roof)] * 1.15); }
    }
    brine.g.putImageData(brine.d, 0, 0); g.imageSmoothingEnabled = true; g.drawImage(brine.c, 0, top, w, deep);
  }
  g.globalAlpha = 0.72; g.drawImage(soil.lenses, 0, top, w, deep); g.globalAlpha = 1;
  if (v.day) contours(g, v, X, Y);
  // Specks, each with a short tail pointing back along the flow.
  const { specks } = o, long = small ? 9 : 11;
  g.lineCap = "round"; g.lineWidth = small ? 1.5 : 1.9;
  for (const salty of [0, 1]) {
    g.strokeStyle = salty ? "#7a3b10" : "#ffffff";
    for (const strong of [0.55, 0.95]) {
      g.globalAlpha = strong; g.beginPath();
      for (let i = 0; i < specks.count; i++) {
        const mx = specks.x[i], my = specks.y[i], col = clamp(Math.floor(mx / DX), 0, NX - 1), n = col * NZ + clamp(Math.floor(my / DZ), 0, NZ - 1);
        if ((ground.salt[n] > 0.45 ? 1 : 0) !== salty) continue;
        const [a, b] = v.day ? ground.flow(mx, my) : [0, 0], ux = (a / WIDE) * w, uy = (-b / TALL) * deep, fast = Math.hypot(ux, uy);
        if ((fast > 0.12 ? 0.95 : 0.55) !== strong) continue;
        const x = X(mx), y = Y(TALL - my), tail = fast > 1e-9 ? (long * Math.min(1, 0.12 + fast * 2.2)) / fast : 0;
        g.moveTo(x, y); g.lineTo(x - ux * tail + 0.01, y - uy * tail);
      }
      g.stroke();
    }
  }
  g.globalAlpha = 1; g.restore();
  g.beginPath(); line(); g.strokeStyle = "#cfe0ff"; g.lineWidth = 3; g.stroke();

  // Water on its way down from rain, canal, pits and fields.
  if (!o.still) {
    g.fillStyle = "#cfe0ff";
    for (let i = 0; i < NX; i++) {
      const much = v.wait[i] / (DX * 100), n = Math.min(4, much * 55), from = pitAt(plan, i) ?? 0;
      for (let j = 0; j < Math.ceil(n); j++) {
        if (hash(i * 5 + j) > n / Math.ceil(n)) continue;
        const p = (now * 0.0004 * (0.7 + hash(i + j * 31) * 0.6) + hash(i * 3 + j + 81)) % 1, x = X((i + 0.15 + hash(i + j * 17) * 0.7) * DX), a = Y(from) + 5, y = a + p * (table((i + 0.5) * DX) - a);
        g.beginPath(); g.moveTo(x, y - 4.5); g.quadraticCurveTo(x + 3, y + 1, x, y + 2.4); g.quadraticCurveTo(x - 3, y + 1, x, y - 4.5); g.fill();
      }
    }
    if (wet > 0.05) {
      g.strokeStyle = "#ffffffcc"; g.lineWidth = 1.4; g.beginPath();
      for (let i = 0, n = Math.round((w / 7) * wet); i < n; i++) { const p = (now * 0.0017 * (0.8 + hash(i) * 0.5) + hash(i + 8)) % 1, x = hash(i + 21) * (w + 40) - p * 16, y = p * (top - 4); g.moveTo(x, y); g.lineTo(x - 2.4, y + 10 * s); }
      g.stroke();
    }
  }

  // Where the water stood at the start, and the line to reach.
  const dash = (d: number, color: string, text: string, fill: string, ink: string, side: "left" | "right") => {
    g.strokeStyle = color; g.lineWidth = 2; g.setLineDash([9, 7]); g.beginPath(); g.moveTo(0, Y(d)); g.lineTo(w, Y(d)); g.stroke(); g.setLineDash([]);
    pill(g, text, side === "left" ? (small ? 32 : 52) : w - 6, Y(d), fill, ink, font, size, words.rtl, side, w);
  };
  if (o.goal !== null) dash(o.goal, "#f5c400", words.goal, "#f5c400", "#1b1f3b", "right");
  if (v.day && Math.abs(v.deep - place.level) > 0.7) dash(place.level, "#ffffffcc", words.before, "#ffffff", "#1b1f3b", "left");

  // Canal.
  if (place.canal) {
    const x = X(place.canal.x), r = Math.max(13, 17 * s), d = 11 * s + 3, flows = v.canalFlows();
    g.fillStyle = "#6b3520"; g.beginPath(); g.moveTo(x - r, top - 4); g.lineTo(x + r, top - 4); g.lineTo(x + r * 0.6, top + d); g.lineTo(x - r * 0.6, top + d); g.fill();
    if (flows) { g.fillStyle = "#1746d1"; g.beginPath(); g.moveTo(x - r * 0.88, top - 1); g.lineTo(x + r * 0.88, top - 1); g.lineTo(x + r * 0.6, top + d); g.lineTo(x - r * 0.6, top + d); g.fill(); g.fillStyle = "#9db9ff"; g.fillRect(x - r * 0.8 + (o.still ? 0 : Math.sin(now * 0.002) * 2), top, r * 1.2, 2); }
    g.strokeStyle = plan.lined ? "#e6eaf2" : o.chosen?.what === "canal" ? "#1746d1" : "#6b3520"; g.lineWidth = plan.lined ? 5 : 3;
    g.beginPath(); g.moveTo(x - r, top - 4); g.lineTo(x - r * 0.6, top + d); g.lineTo(x + r * 0.6, top + d); g.lineTo(x + r, top - 4); g.stroke();
    if (!flows) pill(g, words.dry, x + 12, top - 16 * s - 4, "#f5c400", "#1b1f3b", font, size, words.rtl, x < w / 2 ? "left" : "right", w);
  }
  // Pits.
  for (const p of plan.pits) {
    const x = X(p.x), r = Math.max(8, X(15) / 2), y = Y(p.deep), on = o.chosen?.what === "pits" && o.chosen.id === p.id;
    g.fillStyle = "#2a120c"; g.beginPath(); g.moveTo(x - r, top - 3); g.lineTo(x + r, top - 3); g.lineTo(x + r * 0.7, y); g.lineTo(x - r * 0.7, y); g.closePath(); g.fill();
    if (on) { g.strokeStyle = "#ffffff"; g.lineWidth = 2.5; g.stroke(); }
    g.fillStyle = "#cdd6e6";
    for (let i = 0; i < 26; i++) { const f = 0.42 + hash(i + 5) * 0.55; g.beginPath(); g.arc(x + (hash(i) - 0.5) * r * 1.25, top + (y - top) * f, 1.8 + hash(i + 9) * 1.8, 0, 7); g.fill(); }
    if (v.caught > 2) { g.fillStyle = "#6f9bff"; g.fillRect(x - r * 0.85, top + (y - top) * 0.16, r * 1.7, (y - top) * 0.24); }
  }

  // Bores.
  const tube = (x: number, d: number, screen: number, wide: number, inside: number | null, flowing: boolean, on: boolean) => {
    const end = Y(d), water = inside === null ? Math.min(table(x), end) : clamp(Y(TALL - inside), top, end), cx = X(x);
    g.fillStyle = on ? "#ffffff" : "#e6eaf2"; g.fillRect(cx - wide / 2 - 2.5, top - 3, wide + 5, end - top + 5.5);
    g.fillStyle = "#2a120c"; g.fillRect(cx - wide / 2, top - 3, wide, end - top + 3);
    if (water < end) { g.fillStyle = "#6f9bff"; g.fillRect(cx - wide / 2, water, wide, end - water); }
    g.strokeStyle = "#1b1f3b"; g.lineWidth = 1.5; g.beginPath();
    for (let y = Y(d - screen) + 3; y < end - 1; y += 5) { g.moveTo(cx - wide / 2 - 2.5, y); g.lineTo(cx - wide / 2, y); g.moveTo(cx + wide / 2, y); g.lineTo(cx + wide / 2 + 2.5, y); }
    g.stroke();
    if (flowing && !o.still) { g.strokeStyle = "#cfe0ff"; g.lineWidth = wide * 0.42; g.setLineDash([7, 6]); g.lineDashOffset = now * 0.05; g.beginPath(); g.moveTo(cx, end - 3); g.lineTo(cx, top - 3); g.stroke(); g.setLineDash([]); }
  };
  const engine = (x: number, body: string, k: number, flowing: number, salty: boolean) => {
    const cx = X(x), b = 17 * k;
    g.fillStyle = body; g.fillRect(cx - b / 2, top - 23 * k, b, 20 * k); g.fillStyle = "#e2a550"; g.fillRect(cx - b / 2 - 2, top - 26 * k, b + 4, 4 * k); g.fillStyle = "#d5ddea"; g.fillRect(cx + b / 2, top - 18 * k, 7 * k, 4 * k);
    if (flowing > 0.5) { g.strokeStyle = salty ? "#b9a65a" : "#1746d1"; g.lineWidth = 1.6 + 5 * k * clamp(flowing / 120); g.beginPath(); g.moveTo(cx + b / 2 + 6 * k, top - 16 * k); g.quadraticCurveTo(cx + b / 2 + 13 * k, top - 15 * k, cx + b / 2 + (13 + (o.still ? 0 : Math.sin(now * 0.02))) * k, top - 3); g.stroke(); }
  };
  place.others.forEach((p, i) => {
    const on = v.day >= p.from, d = v.others[i];
    if (!on) g.globalAlpha = 0.45;
    tube(p.x, p.deep, 9, 8 * s + 2, on && d ? d.inside : null, on && !!d && d.rate > 1, false); engine(p.x, "#7a2f16", 1.25 * s, on && d ? d.rate : 0, false); g.globalAlpha = 1;
  });
  place.hands.forEach((p, i) => {
    const d = v.hands[i], dry = !!d?.dry, x = X(p.x);
    tube(p.x, p.deep, 3, 3 * s + 1.5, d ? d.inside : null, !!d && !dry && o.running, false);
    g.strokeStyle = "#1b1f3b"; g.lineWidth = 3.4 * s; g.beginPath(); g.moveTo(x, top - 2); g.lineTo(x, top - 19 * s); g.moveTo(x, top - 13 * s); g.lineTo(x - 7 * s, top - 13 * s); g.lineTo(x - 7 * s, top - 9 * s); g.stroke();
    const up = o.still || dry || !o.running ? 0 : Math.sin(now * 0.008) * 4 * s;
    g.lineWidth = 2.2 * s; g.beginPath(); g.moveTo(x - 3 * s, top - 20 * s - up * 0.3); g.lineTo(x + 10 * s, top - 16 * s + up); g.stroke();
    if (dry) pill(g, words.dry, x + 12, Y(p.deep) + 2, "#f5c400", "#1b1f3b", font, size, words.rtl, "left", w);
  });
  plan.wells.forEach((p, i) => {
    const d = v.mine[i], on = o.chosen?.what === "wells" && o.chosen.id === p.id, salty = !!d && d.rate > 1 && d.salt > TOO_SALTY;
    tube(p.x, p.deep, Math.min(9, p.deep * 0.4), 6 * s + 2, d ? d.inside : null, o.running && !!d && d.rate > 1, on); engine(p.x, on ? "#1746d1" : "#1b1f3b", 1.05 * s, o.running && d ? d.rate : 0, salty);
    // The grip to drill with.
    const x = X(p.x), y = Y(p.deep) + 4, r = on ? 13 : 9;
    if (o.grips) {
      g.fillStyle = on ? "#1746d1" : "#1b1f3b"; g.beginPath(); g.arc(x, y + r * 0.7, r, 0, 7); g.fill(); g.strokeStyle = "#ffffff"; g.lineWidth = 2; g.stroke();
      g.beginPath(); g.moveTo(x - r * 0.4, y + r * 0.6); g.lineTo(x, y + r * 1.05); g.lineTo(x + r * 0.4, y + r * 0.6); g.stroke();
    }
    if (d && p.rate > 0 && (d.dry || salty)) pill(g, d.dry ? words.dry : words.salty, x + r + 5, y + r * 0.7, "#f5c400", "#1b1f3b", font, size, words.rtl, x > w - 90 ? "right" : "left", w);
  });
  if (o.ghost !== null) { g.strokeStyle = "#ffffff"; g.lineWidth = 3; g.setLineDash([6, 6]); g.beginPath(); g.moveTo(X(o.ghost), top - 24 * s); g.lineTo(X(o.ghost), h - 30); g.stroke(); g.setLineDash([]); }

  // Depth marks.
  g.font = `500 ${small ? 11 : 12.5}px ${font}`; g.textBaseline = "middle"; g.textAlign = "left";
  for (let d = 50; d < feet(TALL) - 4; d += 50) { g.fillStyle = "#ffffff"; g.fillRect(0, Y(d * 0.3048) - 1, 8, 2); g.lineWidth = 3; g.strokeStyle = "#3a1c14aa"; g.strokeText(small ? `${d}` : `${d} ft`, 11, Y(d * 0.3048)); g.fillText(small ? `${d}` : `${d} ft`, 11, Y(d * 0.3048)); }
}
const pitAt = (plan: Plan, i: number) => plan.pits.find((p) => Math.abs(p.x - (i + 0.5) * DX) < CATCHES)?.deep;
