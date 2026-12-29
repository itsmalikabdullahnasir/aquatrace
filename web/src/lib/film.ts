/** Reading and drawing the month-by-month film of stored water. */
export type Film = { dates: string[]; values: Record<string, number[]>; outlines: Outline[]; times: number[]; mean: number[] };
export type Outline = { slug: string; d: string };

let loading: Promise<Film> | null = null;
export function loadFilm(): Promise<Film> {
  loading ??= fetch("/film.json")
    .then((r) => (r.ok ? r.json() : Promise.reject(new Error("film"))))
    .then((raw: Pick<Film, "dates" | "values" | "outlines">) => {
      const all = Object.values(raw.values);
      return { ...raw, times: raw.dates.map(when), mean: raw.dates.map((_, i) => all.reduce((sum, v) => sum + v[i], 0) / all.length / 10) };
    });
  loading.catch(() => { loading = null; });
  return loading;
}

/** A date as a decimal year. */
export const when = (date: string) => {
  const [y, m, d] = date.split("-").map(Number);
  return y + (m - 1 + (d - 1) / 31) / 12;
};
const GAP = 0.35; // years without a picture before we say so

/** Where in the list of pictures a moment falls. Long gaps hold the last picture and are marked. */
export function moment(film: Film, time: number) {
  const { times } = film;
  let lo = 0, hi = times.length - 1;
  while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (times[mid] <= time) lo = mid; else hi = mid - 1; }
  const next = Math.min(lo + 1, times.length - 1);
  const span = times[next] - times[lo];
  const part = span > 0 ? (time - times[lo]) / span : 0;
  const gap = span > GAP && part > 0.04 && part < 0.96;
  return { from: lo, to: next, part: span > GAP ? Math.max(0, (part - 0.94) / 0.06) : part, gap };
}
export const levelOf = (film: Film, slug: string, m: ReturnType<typeof moment>) => {
  const v = film.values[slug];
  return (v[m.from] + (v[m.to] - v[m.from]) * m.part) / 10;
};

const channel = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
const STOPS: [number, number[]][] = [[-45, channel("#0b1f66")], [-20, channel("#123aae")], [0, channel("#2f66ee")], [15, channel("#9cbcff")]];
export function waterColor(cm: number) {
  let i = 0;
  while (i < STOPS.length - 2 && cm > STOPS[i + 1][0]) i++;
  const [a, ca] = STOPS[i], [b, cb] = STOPS[i + 1];
  const k = Math.min(1, Math.max(0, (cm - a) / (b - a)));
  return `rgb(${ca.map((v, j) => Math.round(v + (cb[j] - v) * k)).join(",")})`;
}

export type Shape = { slug: string; path: Path2D; box: [number, number, number, number] };
export const shapesOf = (outlines: Outline[]): Shape[] =>
  outlines.map(({ slug, d }) => {
    const box: [number, number, number, number] = [1e9, 1e9, -1e9, -1e9];
    for (const [, x, y] of d.matchAll(/([-\d.]+) ([-\d.]+)/g)) {
      box[0] = Math.min(box[0], +x); box[1] = Math.min(box[1], +y);
      box[2] = Math.max(box[2], +x); box[3] = Math.max(box[3], +y);
    }
    return { slug, path: new Path2D(d), box };
  });

export type Frame = { scale: number; x: number; y: number };
/** Fit a box into a canvas with some room around it. */
export function fit(box: [number, number, number, number], w: number, h: number, room: number): Frame {
  const scale = Math.min((w - room * 2) / (box[2] - box[0]), (h - room * 2) / (box[3] - box[1]));
  return { scale, x: (w - (box[0] + box[2]) * scale) / 2, y: (h - (box[1] + box[3]) * scale) / 2 };
}

const FULL = 12; // cm above average at which a district is full to the brim
const WALLS: [number, string][] = [[0, "#b9683a"], [6, "#a9572a"], [14, "#8a4225"], [24, "#6b3520"], [36, "#4d2617"]];

/** Every district is a hole in the ground with water in it. The lower the water, the more wall you see. */
export function drawFilm(g: CanvasRenderingContext2D, w: number, h: number, ratio: number, shapes: Shape[], f: Frame, cm: (slug: string) => number, o: { drop: number; hover?: string | null; focus?: string; faded: boolean }) {
  g.setTransform(ratio, 0, 0, ratio, 0, 0);
  g.clearRect(0, 0, w, h);
  g.setTransform(ratio * f.scale, 0, 0, ratio * f.scale, ratio * f.x, ratio * f.y);
  g.lineJoin = "round";
  for (const s of shapes) {
    if ((s.box[2] * f.scale + f.x) < -20 || s.box[0] * f.scale + f.x > w + 20 || s.box[3] * f.scale + f.y < -20 || s.box[1] * f.scale + f.y > h + 20) continue;
    if (o.focus && s.slug !== o.focus) {
      g.fillStyle = "#d3984a";
      g.fill(s.path);
      g.strokeStyle = "#ecc27e";
      g.lineWidth = 1.5 / f.scale;
      g.stroke(s.path);
      continue;
    }
    const level = cm(s.slug);
    const down = Math.max(0, FULL - level) * o.drop;
    g.save();
    g.clip(s.path);
    for (const [at, color] of WALLS) {
      if (at && at * o.drop > down) break;
      g.save();
      g.translate(0, at * o.drop);
      g.fillStyle = color;
      g.fill(s.path);
      g.restore();
    }
    g.translate(0, down);
    g.fillStyle = o.faded ? "#7c86a3" : waterColor(level);
    g.fill(s.path);
    g.strokeStyle = o.faded ? "#c3c9d8" : "#cfe0ff";
    g.lineWidth = 2.2 / f.scale;
    g.stroke(s.path);
    g.restore();
  }
  g.strokeStyle = "#f6dcae";
  g.lineWidth = 1.5 / f.scale;
  for (const s of shapes) if (!o.focus || s.slug === o.focus) g.stroke(s.path);
  const top = shapes.find((s) => s.slug === (o.hover ?? o.focus));
  if (top) {
    g.strokeStyle = o.hover ? "#ffffff" : "#f6dcae";
    g.lineWidth = 3.5 / f.scale;
    g.stroke(top.path);
  }
}
export function hit(g: CanvasRenderingContext2D, shapes: Shape[], f: Frame, x: number, y: number) {
  g.setTransform(1, 0, 0, 1, 0, 0);
  return shapes.find((s) => g.isPointInPath(s.path, (x - f.x) / f.scale, (y - f.y) / f.scale))?.slug ?? null;
}
