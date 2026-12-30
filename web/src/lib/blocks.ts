/** The districts as solid blocks: their shapes on the ground, cut into triangles, and simple 3D sums. */
import earcut from "earcut";

export type Vec = [number, number, number];
export type Block = { slug: string; ring: [number, number][]; middle: [number, number] };
export type Mesh = { data: Float32Array; index: Uint32Array; lines: Float32Array };

/** cm of water to height. The land is about 2.4 wide, so this stretches the change many thousand times. */
export const PER_CM = 0.0098;
export const FULL = 0.72; // the height of a block at its 2004–2009 average
export const heightOf = (cm: number) => Math.max(0.02, FULL + cm * PER_CM);

/** Reads the outlines and centres them on a square that runs from about -1.2 to 1.2. */
export function readBlocks(outlines: { slug: string; d: string }[]): Block[] {
  const rings = outlines.map(({ slug, d }) => ({ slug, ring: [...d.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map((m) => [+m[1], +m[2]] as [number, number]) }));
  const all = rings.flatMap((r) => r.ring);
  const [x0, x1] = [Math.min(...all.map((p) => p[0])), Math.max(...all.map((p) => p[0]))];
  const [y0, y1] = [Math.min(...all.map((p) => p[1])), Math.max(...all.map((p) => p[1]))];
  const k = 2.4 / Math.max(x1 - x0, y1 - y0);
  return rings.map(({ slug, ring }) => {
    const r = ring.map(([x, y]) => [(x - (x0 + x1) / 2) * k, (y - (y0 + y1) / 2) * k] as [number, number]);
    const [a, b] = r[0], [c, d] = r[r.length - 1];
    if (r.length > 3 && Math.hypot(a - c, b - d) < 1e-6) r.pop();
    return { slug, ring: r, middle: centre(r) };
  });
}

/** The middle of a shape by area. */
export function centre(ring: [number, number][]): [number, number] {
  let area = 0, x = 0, y = 0;
  ring.forEach(([ax, ay], i) => { const [bx, by] = ring[(i + 1) % ring.length], c = ax * by - bx * ay; area += c; x += (ax + bx) * c; y += (ay + by) * c; });
  return [x / (3 * area), y / (3 * area)];
}
const areaOf = (r: [number, number][]) => r.reduce((s, [ax, ay], i) => { const [bx, by] = r[(i + 1) % r.length]; return s + ax * by - bx * ay; }, 0) / 2;

/** Seven numbers a corner: x, z, whether it moves with the water, normal x, y, z, and the district. */
export function meshOf(blocks: Block[]): Mesh {
  const data: number[] = [], index: number[] = [], lines: number[] = [];
  blocks.forEach(({ ring: whole, middle }, id) => {
    // A hair's breadth between neighbours, so that each block has its own edge.
    const ring = whole.map(([x, z]) => [x + (middle[0] - x) * 0.012, z + (middle[1] - z) * 0.012] as [number, number]);
    const way = Math.sign(areaOf(ring)) || 1;
    let base = data.length / 7;
    for (const [x, z] of ring) data.push(x, z, 1, 0, 1, 0, id);
    for (const i of earcut(ring.flat())) index.push(base + i);
    ring.forEach(([ax, az], i) => {
      const [bx, bz] = ring[(i + 1) % ring.length], long = Math.hypot(bx - ax, bz - az) || 1;
      const nx = (way * (bz - az)) / long, nz = (-way * (bx - ax)) / long;
      base = data.length / 7;
      data.push(ax, az, 0, nx, 0, nz, id, bx, bz, 0, nx, 0, nz, id, bx, bz, 1, nx, 0, nz, id, ax, az, 1, nx, 0, nz, id);
      index.push(base, base + 1, base + 2, base, base + 2, base + 3);
      lines.push(ax, az, id, bx, bz, id);
    });
  });
  return { data: new Float32Array(data), index: new Uint32Array(index), lines: new Float32Array(lines) };
}

export function inside(ring: [number, number][], x: number, z: number): boolean {
  let yes = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ax, az] = ring[i], [bx, bz] = ring[j];
    if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) yes = !yes;
  }
  return yes;
}

/** Which block a line of sight meets first. Goes down the line in small steps. */
export function strike(blocks: Block[], tall: (id: number) => number, eye: Vec, way: Vec): number {
  const most = Math.max(...blocks.map((_, i) => tall(i)));
  if (way[1] >= -1e-4) return -1;
  const start = Math.max(0, (most - eye[1]) / way[1]), end = -eye[1] / way[1], steps = 260;
  for (let k = 0; k <= steps; k++) {
    const t = start + ((end - start) * k) / steps, [x, y, z] = [eye[0] + way[0] * t, eye[1] + way[1] * t, eye[2] + way[2] * t];
    for (let i = 0; i < blocks.length; i++) if (y <= tall(i) && inside(blocks[i].ring, x, z)) return i;
  }
  return -1;
}

const unit = (a: Vec): Vec => { const n = Math.hypot(...a) || 1; return [a[0] / n, a[1] / n, a[2] / n]; };
const cross = (a: Vec, b: Vec): Vec => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export type Eye = { at: Vec; right: Vec; up: Vec; ahead: Vec; zoom: number; aspect: number };

export function lookFrom(yaw: number, pitch: number, distance: number, aim: Vec, aspect: number, fov = 0.6): Eye {
  const flat = Math.cos(pitch) * distance;
  const at: Vec = [aim[0] + Math.sin(yaw) * flat, aim[1] + Math.sin(pitch) * distance, aim[2] + Math.cos(yaw) * flat];
  const ahead = unit([aim[0] - at[0], aim[1] - at[1], aim[2] - at[2]]), right = unit(cross(ahead, [0, 1, 0]));
  return { at, ahead, right, up: cross(right, ahead), zoom: 1 / Math.tan(fov / 2), aspect };
}
/** From the world to the screen, -1 to 1. */
export function toScreen(e: Eye, p: Vec): [number, number] | null {
  const d: Vec = [p[0] - e.at[0], p[1] - e.at[1], p[2] - e.at[2]], deep = dot(d, e.ahead);
  return deep <= 0.01 ? null : [(dot(d, e.right) * e.zoom) / e.aspect / deep, (dot(d, e.up) * e.zoom) / deep];
}
/** The line of sight through a point of the screen. */
export const sight = (e: Eye, x: number, y: number): Vec =>
  unit([0, 1, 2].map((i) => e.ahead[i] + (e.right[i] * x * e.aspect) / e.zoom + (e.up[i] * y) / e.zoom) as Vec);

/** The matrix for the graphics card, column by column. */
export function matrixOf(e: Eye, near = 0.05, far = 30): Float32Array {
  const { right: r, up: u, ahead: f, at } = e, zx = e.zoom / e.aspect, zy = e.zoom, a = (far + near) / (near - far), b = (2 * far * near) / (near - far);
  const tz = dot(f, at);
  // prettier-ignore
  return new Float32Array([
    r[0] * zx, u[0] * zy, -f[0] * a, f[0], r[1] * zx, u[1] * zy, -f[1] * a, f[1], r[2] * zx, u[2] * zy, -f[2] * a, f[2],
    -dot(r, at) * zx, -dot(u, at) * zy, tz * a + b, -tz,
  ]);
}

/** Notes without wrong neighbours: the lower the water, the lower the note. */
const SCALE = [0, 2, 4, 7, 9];
export function noteOf(cm: number): number {
  const step = Math.max(0, Math.min(16, Math.round((cm + 45) / 4))), midi = 41 + Math.floor(step / 5) * 12 + SCALE[step % 5];
  return 440 * 2 ** ((midi - 69) / 12);
}
