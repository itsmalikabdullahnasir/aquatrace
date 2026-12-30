import { PLANTS } from "./cropart";
import { CROPS, type Crop } from "./game";

/** Everything one frame of the cut-open farm needs. Depths are in feet below the ground. */
export type View = {
  time: number; // ms, for waves and drops
  t: number | null; // progress through the year, 0 to 1, or null while planning
  level: number;
  real: number | null;
  bore: number;
  power: number;
  hours: number;
  plots: Crop[];
  share: number;
  rain: number; // this year's rain against the usual, about 0.5 to 1.5
  drip: boolean;
  laser: boolean;
  pit: boolean;
  joined: number;
  neighbourBore: number[];
  still: boolean;
  words: { you: string; real: string; dry: string; rtl: boolean };
};

export const DEPTH = 118;
const SPOTS = { n: [0.09, 0.855, 0.955], farm: [0.17, 0.715], house: 0.775 };
export const surface = (h: number) => Math.round(h * 0.43);
export const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const ease = (v: number) => { const x = clamp(v); return x * x * (3 - 2 * x); };
export const hash = (i: number) => { const x = Math.sin(i * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
export const mix = (a: string, b: string, k: number) => {
  const p = (c: string, i: number) => parseInt(c.slice(1 + i * 2, 3 + i * 2), 16);
  return `rgb(${[0, 1, 2].map((i) => Math.round(p(a, i) + (p(b, i) - p(a, i)) * clamp(k))).join(",")})`;
};

/** Where the four fields sit, so taps on the drawing can find them. */
export function fields(w: number) {
  const [a, b] = SPOTS.farm.map((v) => v * w);
  const well = Math.max(26, (b - a) * 0.09);
  const one = (b - a - well) / 4;
  return { well: (a + b) / 2, size: one, x: [a, a + one, a + one * 2 + well, a + one * 3 + well] };
}

/** How rainy this moment of the year is: a little in winter, most of it in the monsoon. */
export const rainNow = (t: number | null) =>
  t === null ? 0 : Math.max(0.3 * Math.exp(-(((t - 0.1) / 0.05) ** 2)), Math.exp(-(((t - 0.61) / 0.1) ** 2)));

/** The level through a year: pumped down before the monsoon, back up with it, ending at next year's level. */
export const levelAt = (before: number, after: number, t: number, hours: number) =>
  before + (after - before) * ease(t) + (1.5 + hours * 0.45) * Math.sin(Math.PI * clamp(t / 0.7)) * (t < 0.7 ? 1 : 0);

const season = (crop: Crop): [number, number] => (crop === "wheat" || crop === "pulses" ? [0, 0.42] : crop === "cane" ? [0, 0.95] : [0.3, 0.93]);

export type Paper = CanvasRenderingContext2D;
const sprites = new Map<string, HTMLCanvasElement>();
export const BOX = 46, TALL = 54, FOOT = 50;
export function sprite(crop: Crop, wilted: boolean, px: number) {
  const key = `${crop}${wilted}${px}`;
  let c = sprites.get(key);
  if (!c) {
    c = document.createElement("canvas");
    c.width = BOX * px;
    c.height = TALL * px;
    const g = c.getContext("2d")!;
    g.scale(px, px);
    g.translate(11, FOOT);
    g.lineCap = "round";
    for (const m of PLANTS[crop].marks) {
      const p = new Path2D(m.d);
      if (m.fill) { g.fillStyle = wilted ? "#b08a4c" : m.fill; g.fill(p); }
      if (m.stroke) { g.strokeStyle = wilted ? "#94713c" : m.stroke; g.lineWidth = m.w ?? 1; g.stroke(p); }
    }
    sprites.set(key, c);
  }
  return c;
}

const waves = (y: number, a: number, k: number, phase: number) => (x: number, w: number) => y + Math.sin((x / Math.max(w, 700)) * k + phase) * a;

function soil(g: Paper, w: number, h: number, top: number) {
  const deep = h - top;
  const bands: [number, string][] = [[0, "#e2a550"], [0.09, "#c0733a"], [0.24, "#a9572a"], [0.5, "#8a4225"], [0.76, "#6b3520"]];
  bands.forEach(([at, color], i) => {
    const y = i ? waves(top + deep * at, 5 + i, 9 + i * 2, i * 1.7) : () => top;
    g.fillStyle = color;
    g.beginPath();
    g.moveTo(0, h);
    for (let x = 0; x <= w + 12; x += 12) g.lineTo(x, y(x, w));
    g.lineTo(w + 12, h);
    g.fill();
  });
  const n = Math.round((w * deep) / 3400);
  for (let i = 0; i < n; i++) {
    const y = top + 14 + hash(i + 500) * (deep - 18);
    g.fillStyle = i % 3 ? "#ffffff1f" : "#2a120c33";
    g.beginPath();
    g.ellipse(hash(i) * w, y, 2 + hash(i + 90) * 6, 1.4 + hash(i + 170) * 3, hash(i + 40) - 0.5, 0, 7);
    g.fill();
  }
}
let soilCache: { key: string; canvas: HTMLCanvasElement } | null = null;

export function pill(g: Paper, text: string, x: number, y: number, fill: string, ink: string, font: string, size: number, rtl: boolean, align: "left" | "right", w: number) {
  g.font = `600 ${size}px ${font}`;
  g.direction = rtl ? "rtl" : "ltr";
  const tw = g.measureText(text).width + 14;
  const box = clamp(align === "left" ? x : x - tw, 4, w - tw - 4);
  g.fillStyle = fill;
  g.beginPath();
  g.roundRect(box, y - size * 0.85, tw, size * 1.7, 5);
  g.fill();
  g.fillStyle = ink;
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(text, box + tw / 2, y + (rtl ? -1 : 0.5));
  g.direction = "ltr";
}

export function house(g: Paper, x: number, y: number, s: number, wall: string) {
  g.fillStyle = wall;
  g.fillRect(x, y - 24 * s, 34 * s, 24 * s);
  g.fillStyle = "#00000022";
  g.fillRect(x + 25 * s, y - 24 * s, 9 * s, 24 * s);
  g.fillStyle = "#f4e3cd";
  g.fillRect(x - 1.5 * s, y - 27 * s, 37 * s, 4 * s);
  g.fillStyle = "#1746d1";
  g.fillRect(x + 6 * s, y - 14 * s, 7 * s, 14 * s);
  g.fillStyle = "#3a1c14";
  g.fillRect(x + 17 * s, y - 16 * s, 6 * s, 6 * s);
}
export function tree(g: Paper, x: number, y: number, s: number, lean: number) {
  g.strokeStyle = "#5a3a22";
  g.lineWidth = 3 * s;
  g.beginPath();
  g.moveTo(x, y);
  g.quadraticCurveTo(x + 1, y - 12 * s, x + lean, y - 22 * s);
  g.stroke();
  g.fillStyle = "#4b7a3a";
  for (const [dx, dy, r] of [[-8, -26, 9], [7, -27, 10], [0, -36, 10]]) {
    g.beginPath();
    g.arc(x + dx * s + lean, y + dy * s, r * s, 0, 7);
    g.fill();
  }
}

export function draw(g: Paper, w: number, h: number, ratio: number, v: View, font: string) {
  const top = surface(h);
  const ft = (h - top) / DEPTH;
  const Y = (depth: number) => top + depth * ft;
  const s = clamp(w / 900, 0.66, 1.5);
  const now = v.still ? 0 : v.time;
  const wet = rainNow(v.t) * clamp(v.rain, 0.35, 1.8);
  const f = fields(w);
  const running = v.t !== null;
  const pumping = running && v.t! < 0.94 ? v.power * clamp(v.hours / 8, 0, 2) : 0;

  // Sky, sun and clouds.
  g.fillStyle = mix("#dce9fb", "#92a7c6", wet * 0.8);
  g.fillRect(0, 0, w, top);
  const sun = running ? v.t! : 0.3;
  g.fillStyle = "#f3bf62";
  g.globalAlpha = clamp(1 - wet * 1.2);
  g.beginPath();
  g.arc(w * (0.08 + sun * 0.84), top * (0.62 - Math.sin(sun * Math.PI) * 0.42), 17 * s + 4, 0, 7);
  g.fill();
  g.globalAlpha = 1;
  g.fillStyle = mix("#ffffff", "#5f718f", wet);
  for (let i = 0; i < 5; i++) {
    const x = ((hash(i + 3) + now * 0.000008 * (1 + hash(i))) % 1.3) * w - w * 0.12;
    const y = top * (0.14 + hash(i + 9) * 0.26);
    const r = (9 + hash(i + 5) * 8) * s * (1 + wet * 0.9);
    g.beginPath();
    g.ellipse(x, y, r * 2.6, r * 0.7, 0, 0, 7);
    g.ellipse(x - r * 0.7, y - r * 0.5, r * 1.1, r * 0.8, 0, 0, 7);
    g.ellipse(x + r * 0.7, y - r * 0.35, r * 0.9, r * 0.65, 0, 0, 7);
    g.fill();
  }

  // Far fields, then the strip of land we farm.
  const band = Math.round(top * 0.42);
  const horizon = top - band;
  g.fillStyle = "#8fa565";
  for (let i = 0; i < 46; i++) {
    const r = (3 + hash(i + 60) * 6) * s;
    g.beginPath();
    g.arc((i / 45) * w + hash(i) * 14, horizon - r * 0.3, r, 0, 7);
    g.fill();
  }
  g.fillStyle = "#d9b566";
  g.fillRect(0, horizon, w, band + 1);
  g.fillStyle = "#c79f52";
  g.fillRect(0, top - 4, w, 4);

  // Fields.
  const px = Math.min(3, Math.ceil(ratio * s * 1.2));
  v.plots.forEach((crop, i) => {
    const x = f.x[i], fw = f.size - 6 * s, lean = 8 * s;
    const paddy = crop === "rice" && v.power > 0.3;
    g.fillStyle = paddy ? "#7fa3df" : v.laser ? "#a8703a" : "#b27c42";
    g.beginPath();
    g.moveTo(x + 3 * s + lean, horizon + 4 * s);
    g.lineTo(x + 3 * s + fw - lean * 0.2, horizon + 4 * s);
    g.lineTo(x + 3 * s + fw, top - 5);
    g.lineTo(x + 3 * s, top - 5);
    g.fill();
    if (v.drip && CROPS[crop].drip) {
      g.strokeStyle = "#1b1f3b";
      g.lineWidth = 1.4;
      g.beginPath();
      for (let r = 0; r < 3; r++) { const y = horizon + (band - 6) * (0.38 + r * 0.29); g.moveTo(x + 6 * s, y); g.lineTo(x + fw - 2, y); }
      g.stroke();
    }
    const [from, to] = season(crop);
    const grow = running ? ease((v.t! - from) / ((to - from) * 0.75)) * clamp((to - v.t!) / 0.03) : 0.8;
    const wilted = running && v.share < 0.55 && v.t! > from + (to - from) * 0.45;
    const strength = running ? 0.45 + 0.55 * v.share : 1;
    if (grow <= 0.02) return;
    const img = sprite(crop, wilted, px);
    const step = 14 * s;
    for (let r = 0; r < 3; r++) {
      const size = s * (0.62 + r * 0.17) * (running ? 1 : 0.92);
      const y = horizon + (band - 7) * (0.34 + r * 0.32);
      const count = Math.max(2, Math.floor((fw - 8 * s) / step));
      for (let c = 0; c < count; c++) {
        const seed = i * 97 + r * 31 + c;
        const cx = x + 9 * s + ((c + (r % 2 ? 0.55 : 0.15)) * (fw - 12 * s)) / count + hash(seed) * 3;
        const sway = v.still ? 0 : Math.sin(now * 0.0016 + cx * 0.02) * (0.05 + wet * 0.16);
        const tall = grow * strength * (0.9 + hash(seed + 7) * 0.2);
        g.save();
        g.transform(size, 0, -sway * 1.2, size * tall, cx, y);
        g.drawImage(img, -23, -FOOT, BOX, TALL);
        g.restore();
      }
    }
  });

  // Homes and trees.
  tree(g, w * 0.028, top - 5, 0.85 * s, 1);
  house(g, w * SPOTS.house - 4 * s, top - 5, 1.05 * s, "#b9683a");
  tree(g, w * SPOTS.house + 42 * s, top - 6, s, v.still ? 0 : Math.sin(now * 0.001) * (0.8 + wet * 3));
  SPOTS.n.forEach((n, i) => { if (w > 700 || i !== 1) house(g, n * w + (i ? -40 : 10) * s, horizon + band * 0.6, 0.62 * s, "#a87a55"); });

  // The ground, cut open.
  const key = `${w}x${h}@${ratio}`;
  if (soilCache?.key !== key) {
    const canvas = document.createElement("canvas");
    canvas.width = w * ratio;
    canvas.height = h * ratio;
    const c = canvas.getContext("2d")!;
    c.scale(ratio, ratio);
    soil(c, w, h, top);
    soilCache = { key, canvas };
  }
  g.drawImage(soilCache.canvas, 0, top * ratio, w * ratio, (h - top) * ratio, 0, top, w, h - top);

  // The water, dipping towards every well that is pumping.
  const cones = [
    { x: f.well, deep: (2 + v.hours * 0.55) * (running ? clamp(pumping, 0, 1) : 0.35), wide: 0.1 * w + 26 },
    ...SPOTS.n.map((n, i) => ({ x: n * w, deep: (v.level >= v.neighbourBore[i] ? 0 : i < v.joined ? 2 : 5) * (running ? 1 : 0.4), wide: 0.05 * w + 16 })),
  ];
  const table = (x: number) => {
    let y = Y(v.level) + Math.sin(x * 0.017 + now * 0.0013) * 1.6 + Math.sin(x * 0.041 - now * 0.0009);
    for (const c of cones) y += c.deep * ft * Math.exp(-(((x - c.x) / c.wide) ** 2));
    return y;
  };
  const outline = () => { g.moveTo(0, table(0)); for (let x = 8; x <= w + 8; x += 8) g.lineTo(x, table(x)); };
  g.beginPath();
  outline();
  g.lineTo(w + 8, h);
  g.lineTo(0, h);
  const deep = g.createLinearGradient(0, Y(v.level), 0, h);
  deep.addColorStop(0, "#1c51e6e6");
  deep.addColorStop(0.45, "#1746d1c4");
  deep.addColorStop(1, "#0f2f9a94");
  g.fillStyle = deep;
  g.fill();
  g.beginPath();
  outline();
  g.strokeStyle = "#cfe0ff";
  g.lineWidth = 3;
  g.stroke();

  // Specks of water drawn to the wells.
  if (!v.still) {
    g.fillStyle = "#ffffff";
    const n = Math.round(w / 12);
    for (let i = 0; i < n; i++) {
      const c = cones[i % 2 ? 0 : 1 + (i % 3)];
      const p = (now * 0.00022 * (0.6 + hash(i)) * (running ? 1 : 0.25) + hash(i + 70)) % 1;
      const side = hash(i + 20) < 0.5 ? -1 : 1;
      const x = c.x + side * (1 - p) * (0.12 + hash(i + 33) * 0.2) * w;
      const y = Y(v.level) + 10 + hash(i + 44) * (h - Y(v.level)) * 0.8 * (1 - p * 0.5);
      if (y < table(x) + 3 || y > h) continue;
      g.globalAlpha = 0.5 * Math.sin(p * Math.PI);
      g.beginPath();
      g.arc(x, y, 1.6 * s, 0, 7);
      g.fill();
    }
    g.globalAlpha = 1;
  }

  // Rain, and the part of it that sinks in.
  if (wet > 0.05 && !v.still) {
    g.strokeStyle = "#ffffffcc";
    g.lineWidth = 1.4;
    g.beginPath();
    const n = Math.round((w / 7) * wet);
    for (let i = 0; i < n; i++) {
      const p = (now * 0.0017 * (0.8 + hash(i) * 0.5) + hash(i + 8)) % 1;
      const x = hash(i + 21) * (w + 40) - p * 16, y = p * (top - 4);
      g.moveTo(x, y);
      g.lineTo(x - 2.4, y + 11 * s);
    }
    g.stroke();
  }
  const sink = running && v.t! > 0.5 && v.t! < 0.95 ? clamp(v.rain, 0.3, 1.8) * Math.sin(((v.t! - 0.5) / 0.45) * Math.PI) : 0;
  const pitX = f.x[3] + f.size + 3 * s;
  if (sink > 0 && !v.still) {
    g.fillStyle = "#bcd3ff";
    const n = Math.round((w / 16) * sink) + (v.pit ? 26 : 0);
    for (let i = 0; i < n; i++) {
      const p = (now * 0.0005 * (0.7 + hash(i) * 0.6) + hash(i + 81)) % 1;
      const x = v.pit && i < 26 ? pitX + (hash(i + 13) - 0.5) * 22 * s * (0.4 + p) : hash(i + 55) * w;
      const y = top + 4 + p * (table(x) - top - 4);
      g.beginPath();
      g.moveTo(x, y - 5);
      g.quadraticCurveTo(x + 3.4, y + 1, x, y + 2.6);
      g.quadraticCurveTo(x - 3.4, y + 1, x, y - 5);
      g.fill();
    }
  }
  if (v.pit) {
    const r = 11 * s;
    g.fillStyle = "#3a1c14";
    g.beginPath();
    g.moveTo(pitX - r, top - 2);
    g.lineTo(pitX + r, top - 2);
    g.lineTo(pitX + r * 0.6, top + 20 * s);
    g.lineTo(pitX - r * 0.6, top + 20 * s);
    g.fill();
    g.fillStyle = "#d5ddea";
    for (let i = 0; i < 9; i++) { g.beginPath(); g.arc(pitX - r * 0.5 + (i % 3) * r * 0.5, top + (8 + Math.floor(i / 3) * 5) * s, 2.6 * s, 0, 7); g.fill(); }
  }

  // Bores.
  const tube = (x: number, bore: number, wide: number, mine: boolean) => {
    const water = table(x), end = Y(bore);
    g.fillStyle = "#f3f7fc";
    g.fillRect(x - wide / 2 - 2, top - 3, wide + 4, end - top + 5);
    g.fillStyle = "#2a120c";
    g.fillRect(x - wide / 2, top - 3, wide, end - top + 3);
    if (water < end) { g.fillStyle = mine ? "#6f9bff" : "#4c78d8"; g.fillRect(x - wide / 2, water, wide, end - water); }
    const flow = mine ? pumping : running ? 0.5 : 0;
    if (flow > 0.05 && water < end && !v.still) {
      g.strokeStyle = "#cfe0ff";
      g.lineWidth = wide * 0.42;
      g.setLineDash([7, 6]);
      g.lineDashOffset = now * 0.05;
      g.beginPath();
      g.moveTo(x, end - 3);
      g.lineTo(x, top - 3);
      g.stroke();
      g.setLineDash([]);
    }
    return water >= end - 1;
  };
  SPOTS.n.forEach((n, i) => {
    const x = n * w;
    const dry = tube(x, v.neighbourBore[i], 5 * s + 1, false);
    g.fillStyle = "#565c7a";
    g.fillRect(x - 6 * s, top - 13 * s, 12 * s, 11 * s);
    if (i < v.joined) {
      const wave = v.still ? 0 : Math.sin(now * 0.004 + i) * 1.5;
      g.fillStyle = "#3a1c14";
      g.fillRect(x - 1, top - 40 * s, 2, 28 * s);
      g.fillStyle = "#1746d1";
      g.beginPath();
      g.moveTo(x + 1, top - 40 * s);
      g.lineTo(x + 19 * s, top - (35 + wave) * s);
      g.lineTo(x + 1, top - 29 * s);
      g.fill();
    }
    if (dry) pill(g, v.words.dry, x + (i ? 14 : -14), Y(v.neighbourBore[i]) + 14, "#f5c400", "#1b1f3b", font, 12, v.words.rtl, i ? "right" : "left", w);
  });
  const wide = 9 * s + 2;
  const empty = tube(f.well, v.bore, wide, true);

  // Pump house and the tank the water falls into.
  const pw = 20 * s;
  g.fillStyle = "#1b1f3b";
  g.fillRect(f.well - pw / 2, top - 27 * s, pw, 24 * s);
  g.fillStyle = "#e2a550";
  g.fillRect(f.well - pw / 2 - 3, top - 30 * s, pw + 6, 4 * s);
  g.fillStyle = "#d5ddea";
  g.fillRect(f.well + pw / 2, top - 20 * s, 9 * s, 4 * s);
  if (pumping > 0.05) {
    g.strokeStyle = "#1746d1";
    g.lineWidth = 2 + 3.5 * s * clamp(pumping, 0, 1.4);
    g.beginPath();
    g.moveTo(f.well + pw / 2 + 8 * s, top - 18 * s);
    g.quadraticCurveTo(f.well + pw / 2 + 15 * s, top - 17 * s, f.well + pw / 2 + (15 + Math.sin(now * 0.02)) * s, top - 5);
    g.stroke();
  }

  // Depth marks.
  g.font = `500 ${Math.round(11 + s)}px ${font}`;
  g.textBaseline = "middle";
  g.textAlign = "left";
  for (let d = 25; d < DEPTH - 5; d += 25) {
    g.fillStyle = "#ffffff99";
    g.fillRect(0, Y(d), 8, 1.5);
    g.fillStyle = "#ffffffd9";
    g.fillText(w < 600 ? `${d}` : `${d} ft`, 11, Y(d) + 0.5);
  }

  // Where this district really was, from the satellites.
  const size = w < 600 ? 12 : 14;
  const mine = table(f.well + wide + 60 * s);
  if (v.real !== null) {
    const y = Y(v.real);
    g.strokeStyle = "#ffffff";
    g.lineWidth = 2;
    g.setLineDash([9, 7]);
    g.beginPath();
    g.moveTo(w < 600 ? 28 : 50, y);
    g.lineTo(w, y);
    g.stroke();
    g.setLineDash([]);
    pill(g, v.words.real, f.well - 24 * s, y, "#ffffff", "#1b1f3b", font, size, v.words.rtl, "right", w);
  }
  if (empty) pill(g, v.words.dry, f.well - 14 * s, Y(v.bore) + 14, "#f5c400", "#1b1f3b", font, size, v.words.rtl, "right", w);
  pill(g, v.words.you, f.well + 20 * s, Math.min(mine, h - 14), "#cfe0ff", "#1b1f3b", font, size, v.words.rtl, "left", w);
}
