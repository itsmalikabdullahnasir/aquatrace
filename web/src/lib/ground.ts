/**
 * Water moving through a slice of ground, by finite differences. No browser, no React.
 *
 * The slice is a grid of cells. Under the water table every cell obeys Darcy's law and what flows in flows out.
 * Each column stores or gives up water only at its water table (specific yield), as in an unconfined aquifer.
 * One time step solves all heads together (implicit), then moves the table by the flows themselves,
 * so no water is made or lost, whatever the solver's small error.
 *
 * Units: metres and days. Heights are measured up from the bottom of the slice.
 */
export type Soil = { kh: number; kv: number; sy: number };
export const SAND = 0, CLAY = 1, COARSE = 2;

/** Inside the published ranges linked on the page. Sand lets water through 4 times easier sideways than down. */
export const SOILS: Soil[] = [
  { kh: 1, kv: 0.25, sy: 0.3 },
  { kh: 4e-4, kv: 4e-4, sy: 0.06 },
  { kh: 12, kv: 3, sy: 0.3 },
];
export const PORES = 0.3; // share of the ground that water moves through
export const HEAVIER = 0.02; // how much heavier the salty water is
const AIR_DEPTH = 2, AIR_RATE = 0.005; // water this near the surface is lost to the air, m and m a day

export type Shape = {
  nx: number; nz: number; dx: number; dz: number;
  /** How far the slice reaches into the page: one number, or one per upright face (nx + 1) to make rings around a well. */
  width: number | Float64Array;
  soil: Uint8Array; soils?: Soil[];
  level: number | Float64Array;
  /** Water beyond the two ends: its height, and how far away it is. null is a wall. */
  far?: { level: number; away: number } | null;
  /** Everything below this height starts salty. */
  saltBelow?: number;
};
/** A well as the ground sees it. rate is what the pump is set to, in m³ a day. */
export type Bore = { col: number; bottom: number; screen: number; rate: number };
export type Drawn = { rate: number; inside: number; salt: number; dry: boolean };

export class Ground {
  readonly nx: number; readonly nz: number; readonly dx: number; readonly dz: number; readonly size: number;
  readonly soil: Uint8Array; readonly soils: Soil[]; readonly area: Float64Array; readonly face: Float64Array;
  /** Height of the water table in each column. */
  readonly table: Float64Array;
  readonly head: Float64Array;
  /** 0 fresh, 1 as salty as the deep water. */
  readonly salt: Float64Array;
  /** m³ a day to the right through the face between i and i + 1, and up between k and k + 1. */
  readonly right: Float64Array; readonly up: Float64Array;
  far: { level: number; away: number } | null;
  /** Everything that has crossed the edge of the ground so far, in m³. */
  readonly sum = { in: 0, wells: 0, air: 0, ends: 0 };
  private top: Int32Array;
  private saltAtEnds: Float64Array;
  private a: Record<"cx" | "cz" | "diag" | "rhs" | "r" | "z" | "p" | "q" | "piv" | "low", Float64Array>;
  private flux: Float64Array;
  private row: Record<"side" | "own" | "load", Float64Array>;

  constructor(s: Shape) {
    const { nx, nz, dx, dz } = s;
    this.nx = nx; this.nz = nz; this.dx = dx; this.dz = dz; this.size = nx * nz;
    this.soil = s.soil; this.soils = s.soils ?? SOILS;
    this.face = typeof s.width === "number" ? new Float64Array(nx + 1).fill(s.width) : s.width;
    this.area = Float64Array.from({ length: nx }, (_, i) => ((this.face[i] + this.face[i + 1]) / 2) * dx);
    this.table = typeof s.level === "number" ? new Float64Array(nx).fill(s.level) : Float64Array.from(s.level);
    this.salt = new Float64Array(this.size); this.saltAtEnds = new Float64Array(nz);
    for (let k = 0; k < nz; k++) {
      const c = Math.min(1, Math.max(0, ((s.saltBelow ?? 0) - k * dz) / dz));
      this.saltAtEnds[k] = c;
      for (let i = 0; i < nx; i++) this.salt[i * nz + k] = c;
    }
    const make = () => new Float64Array(this.size);
    this.head = make(); this.right = make(); this.up = make();
    this.top = new Int32Array(nx); this.flux = new Float64Array(nx); this.row = { side: new Float64Array(nx), own: new Float64Array(nx), load: new Float64Array(nx) }; this.far = s.far ?? null;
    this.a = { cx: make(), cz: make(), diag: make(), rhs: make(), r: make(), z: make(), p: make(), q: make(), piv: make(), low: make() };
    for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) this.head[i * nz + k] = this.table[i];
    this.place();
  }
  /** The cell that holds the water table. A sliver of water counts with the cell below it. */
  private place() {
    for (let i = 0; i < this.nx; i++) this.top[i] = Math.min(this.nz - 1, Math.max(0, Math.floor(this.table[i] / this.dz - 0.5)));
  }
  topOf(i: number) { return this.top[i]; }
  /** Water that would drain out of the ground, in m³. */
  stored() {
    let v = 0;
    for (let i = 0; i < this.nx; i++) for (let k = 0; k < this.nz; k++) v += this.area[i] * this.soils[this.soil[i * this.nz + k]].sy * Math.min(this.dz, Math.max(0, this.table[i] - k * this.dz));
    return v;
  }
  private yieldAt(i: number, h: number) { return this.soils[this.soil[i * this.nz + Math.min(this.nz - 1, Math.max(0, Math.floor(h / this.dz)))]].sy; }
  /** Moves the table of one column by a volume of water, through layers that hold different amounts. */
  private fill(i: number, m3: number) {
    let h = this.table[i], left = m3 / this.area[i];
    const { dz, nz } = this, roof = nz * dz;
    for (let n = 0; n < 4 * nz && Math.abs(left) > 1e-15; n++) {
      if (left > 0) {
        if (h >= roof) break;
        const k = Math.min(nz - 1, Math.floor(h / dz + 1e-9)), sy = this.soils[this.soil[i * nz + k]].sy, room = ((k + 1) * dz - h) * sy, d = Math.min(room, left);
        h = d === room ? (k + 1) * dz : h + d / sy; left -= d;
      } else {
        if (h <= 0) break;
        const k = Math.max(0, Math.ceil(h / dz - 1e-9) - 1), sy = this.soils[this.soil[i * nz + k]].sy, room = (h - k * dz) * sy, d = Math.min(room, -left);
        h = d === room ? k * dz : h - d / sy; left += d;
      }
    }
    this.table[i] = h;
    return left * this.area[i];
  }

  /** One step of dt days. rain is the m³ a day reaching the table of each column. */
  step(dt: number, rain: ArrayLike<number>, wells: readonly Bore[] = []): Drawn[] {
    const { nx, nz, dx, dz, soil, soils, area, face, table, head, salt, right, up, top, flux, far } = this;
    const { cx, cz, diag, rhs } = this.a;
    this.place();
    cx.fill(0); cz.fill(0); diag.fill(0); rhs.fill(0); right.fill(0); up.fill(0);
    const thick = (i: number, k: number) => (k === top[i] ? Math.max(0.25 * dz, table[i] - k * dz) : dz);
    const pass = (i: number, k: number) => {
      const t = thick(i, k), own = soils[soil[i * nz + k]].kh;
      return t <= dz || k + 1 >= nz ? own * Math.min(t, dz) : own * dz + soils[soil[i * nz + k + 1]].kh * (t - dz);
    };
    const heavy = (n: number) => HEAVIER * (salt[n] + salt[n + 1]) / 2;
    for (let i = 0; i < nx; i++) {
      const m = top[i];
      for (let k = 0; k < m; k++) {
        const n = i * nz + k;
        // Down the middle of the lower cell, then through the upper one, up to the table if that is where it sits.
        const rest = k + 1 === m ? Math.max(0.25 * dz, table[i] - m * dz) : dz / 2, own = soils[soil[n + 1]].kv;
        const way = dz / 2 / soils[soil[n]].kv + Math.min(rest, dz) / own + (rest > dz && k + 2 < nz ? (rest - dz) / soils[soil[n + 2]].kv : 0);
        const c = (cz[n] = area[i] / way), w = c * heavy(n) * (dz / 2 + rest);
        diag[n] += c; diag[n + 1] += c; rhs[n] += w; rhs[n + 1] -= w;
      }
      if (i + 1 < nx) for (let k = 0; k <= Math.min(m, top[i + 1]); k++) {
        const n = i * nz + k, a = pass(i, k), b = pass(i + 1, k), c = (cx[n] = (face[i + 1] * 2 * a * b) / (a + b) / dx);
        diag[n] += c; diag[n + nz] += c;
      }
      // The table stores water, and loses some to the air when it is close to the surface.
      const n = i * nz + m, hold = (area[i] * this.yieldAt(i, table[i])) / dt;
      const shallow = 1 - (nz * dz - table[i]) / AIR_DEPTH, air = shallow > 0 ? area[i] * AIR_RATE * Math.min(1, shallow) : 0;
      flux[i] = rain[i] - air;
      this.sum.in += rain[i] * dt; this.sum.air += air * dt;
      diag[n] += hold; rhs[n] += hold * table[i] + flux[i];
    }
    // The land beyond the two ends of the slice, with the same salt at depth.
    const ends: [number, number, number][] = [];
    if (far) for (const i of [0, nx - 1]) {
      let h = far.level;
      for (let k = nz - 1; k >= 0; k--) {
        h += HEAVIER * this.saltAtEnds[k] * (far.level > k * dz ? dz : 0);
        if (k > top[i]) continue;
        const n = i * nz + k, c = (face[i ? nx : 0] * pass(i, k)) / (far.away + dx / 2), level = h - (HEAVIER * this.saltAtEnds[k] * dz) / 2;
        diag[n] += c; rhs[n] += c * level; ends.push([n, c, level]);
      }
    }
    // Wells: the part of the bore with holes in it draws from each cell by how easily water moves there.
    const reach = wells.map((w) => {
      const lo = Math.max(0, w.bottom), hi = lo + w.screen, cells: [number, number][] = [];
      let sum = 0;
      for (let k = Math.max(0, Math.floor(lo / dz)); k <= top[w.col] && k * dz < hi; k++) {
        const roof = k === top[w.col] ? table[w.col] : (k + 1) * dz, t = (Math.min(hi, roof) - Math.max(lo, k * dz)) * soils[soil[w.col * nz + k]].kh;
        if (t > 0) { cells.push([w.col * nz + k, t]); sum += t; }
      }
      const outside = cells.reduce((s, [n, t]) => s + (head[n] * t) / sum, 0);
      // The slice stands for a row of wells one width apart. Water squeezes in towards each one, so inside the bore it stands lower (a textbook result).
      const ease = (2 * Math.PI * sum) / Math.max(1, Math.log(face[w.col] / (2 * Math.PI * 0.1))), least = w.bottom + 1;
      const most = sum ? Math.max(0, ease * (outside - least)) : 0, short = w.rate > most;
      for (const [n, t] of cells) {
        if (short && outside > least) { diag[n] += (ease * t) / sum; rhs[n] += ((ease * t) / sum) * least; }
        else if (!short) rhs[n] -= (w.rate * t) / sum;
      }
      return { cells, sum, ease, least, short, none: !sum || outside <= least };
    });

    this.solve();

    // Read the flows off the heads, then let the flows, and only them, move the table.
    for (let i = 0; i < nx; i++) {
      for (let k = 0; k < top[i]; k++) {
        const n = i * nz + k, rest = k + 1 === top[i] ? Math.max(0.25 * dz, table[i] - top[i] * dz) : dz / 2;
        up[n] = cz[n] * (head[n] - head[n + 1] - heavy(n) * (dz / 2 + rest));
      }
      if (i + 1 < nx) for (let k = 0; k <= Math.min(top[i], top[i + 1]); k++) {
        const n = i * nz + k, q = (right[n] = cx[n] * (head[n] - head[n + nz]));
        flux[i] -= q; flux[i + 1] += q;
      }
    }
    const enter = this.a.q; enter.fill(0);
    for (const [n, c, level] of ends) { const q = c * (level - head[n]); flux[Math.floor(n / nz)] += q; enter[n] = q; this.sum.ends += q * dt; }
    const out = reach.map((w, j): Drawn => {
      let rate = 0, dirt = 0;
      const outside = w.cells.reduce((s, [n, t]) => s + (head[n] * t) / w.sum, 0);
      if (!w.none) for (const [n, t] of w.cells) {
        const q = w.short ? (w.ease * t / w.sum) * (head[n] - w.least) : (wells[j].rate * t) / w.sum;
        rate += q; dirt += q * salt[n];
      }
      flux[wells[j].col] -= rate; this.sum.wells += rate * dt;
      const inside = w.none ? Math.min(outside || table[wells[j].col], w.least) : outside - rate / w.ease;
      return { rate, inside, salt: rate > 1e-9 ? dirt / rate : w.sum ? w.cells.reduce((s, [n, t]) => s + (salt[n] * t) / w.sum, 0) : 0, dry: w.none || (w.short && rate < 0.02 * wells[j].rate) };
    });
    this.carry(dt, enter);
    for (let i = 0; i < nx; i++) {
      const before = top[i], over = this.fill(i, flux[i] * dt);
      if (over > 0) this.sum.air += over; // stands on the fields and dries off
      else if (over < 0) this.sum.wells += over;
      const now = Math.min(nz - 1, Math.max(0, Math.floor(table[i] / dz - 0.5)));
      for (let k = before + 1; k <= now; k++) { salt[i * nz + k] = salt[i * nz + before]; head[i * nz + k] = table[i]; }
      for (let k = now + 1; k < nz; k++) { head[i * nz + k] = table[i]; salt[i * nz + k] = 0; }
    }
    this.place();
    return out;
  }

  /** Conjugate gradients, helped on every turn by solving each column exactly, and the row of columns as a whole. */
  private solve() {
    const { nx, nz, head, top } = this, { cx, cz, diag, rhs, r, z, p, q, piv, low } = this.a, { side, own, load } = this.row;
    for (let i = 0; i < nx; i++) {
      let d = 0, s = 0;
      for (let k = 0, n = i * nz; k <= top[i]; k++, n++) { d += diag[n] - (k < top[i] ? 2 * cz[n] : 0); s += cx[n]; }
      own[i] = d - (i ? (side[i - 1] * side[i - 1]) / own[i - 1] : 0); side[i] = s;
    }
    for (let i = 0; i < nx; i++) for (let k = 0, n = i * nz; k <= top[i]; k++, n++) {
      low[n] = k ? cz[n - 1] / piv[n - 1] : 0;
      piv[n] = diag[n] - (k ? low[n] * cz[n - 1] : 0);
    }
    const times = (x: Float64Array, y: Float64Array) => {
      for (let i = 0; i < nx; i++) for (let k = 0, n = i * nz; k <= top[i]; k++, n++) {
        let v = diag[n] * x[n];
        if (k) v -= cz[n - 1] * x[n - 1];
        if (k < top[i]) v -= cz[n] * x[n + 1];
        if (i) v -= cx[n - nz] * x[n - nz];
        if (i + 1 < nx) v -= cx[n] * x[n + nz];
        y[n] = v;
      }
    };
    const help = () => {
      let s = 0;
      for (let i = 0; i < nx; i++) {
        const at = i * nz, m = top[i];
        load[i] = i ? (load[i - 1] * side[i - 1]) / own[i - 1] : 0;
        for (let k = 0, n = at; k <= m; k++, n++) { z[n] = r[n] + (k ? low[n] * z[n - 1] : 0); load[i] += r[n]; }
        for (let k = m, n = at + m; k >= 0; k--, n--) z[n] = (z[n] + (k < m ? cz[n] * z[n + 1] : 0)) / piv[n];
      }
      for (let i = nx - 1; i >= 0; i--) {
        load[i] = (load[i] + (i + 1 < nx ? side[i] * load[i + 1] : 0)) / own[i];
        for (let k = 0, n = i * nz; k <= top[i]; k++, n++) { z[n] += load[i]; s += z[n] * r[n]; }
      }
      return s;
    };
    times(head, q);
    let big = 0;
    for (let i = 0; i < nx; i++) for (let k = 0, n = i * nz; k <= top[i]; k++, n++) r[n] = rhs[n] - q[n];
    let rz = help();
    for (let i = 0; i < nx; i++) for (let k = 0, n = i * nz; k <= top[i]; k++, n++) p[n] = z[n];
    for (let turn = 0; turn < 160; turn++) {
      times(p, q);
      let pq = 0;
      for (let i = 0; i < nx; i++) for (let k = 0, n = i * nz; k <= top[i]; k++, n++) pq += p[n] * q[n];
      if (!(pq > 0)) return;
      const a = rz / pq;
      big = 0;
      for (let i = 0; i < nx; i++) for (let k = 0, n = i * nz; k <= top[i]; k++, n++) { head[n] += a * p[n]; r[n] -= a * q[n]; big = Math.max(big, Math.abs(r[n])); }
      if (big < 4e-3) return;
      const next = help(), b = next / rz;
      rz = next;
      for (let i = 0; i < nx; i++) for (let k = 0, n = i * nz; k <= top[i]; k++, n++) p[n] = z[n] + b * p[n];
    }
  }

  /** Salt rides with the water, in small steps so that it never jumps a cell. */
  private carry(dt: number, enter: Float64Array) {
    const { nx, nz, dz, area, top, table, salt, right, up } = this, { z: next, r: fill } = this.a;
    let fast = 0, any = false;
    for (let i = 0; i < nx; i++) for (let k = 0, n = i * nz; k <= top[i]; k++, n++) {
      let into = Math.max(0, enter[n]);
      if (k) into += Math.max(0, up[n - 1]);
      if (k < top[i]) into += Math.max(0, -up[n]);
      if (i) into += Math.max(0, right[n - nz]);
      if (i + 1 < nx) into += Math.max(0, -right[n]);
      fill[n] = 1 / (PORES * area[i] * (k === top[i] ? Math.max(0.5 * dz, table[i] - k * dz) : dz));
      fast = Math.max(fast, into * fill[n]);
      if (salt[n] > 0) any = true;
    }
    if (!any) return;
    const turns = Math.min(12, Math.max(1, Math.ceil(fast * dt))), h = Math.min(dt / turns, 1 / Math.max(fast, 1e-9));
    for (let t = 0; t < turns; t++) {
      for (let i = 0; i < nx; i++) for (let k = 0, n = i * nz; k <= top[i]; k++, n++) {
        const c = salt[n];
        let d = Math.max(0, enter[n]) * (this.saltAtEnds[k] - c);
        if (k) d += Math.max(0, up[n - 1]) * (salt[n - 1] - c);
        if (k < top[i]) d += Math.max(0, -up[n]) * (salt[n + 1] - c);
        if (i) d += Math.max(0, right[n - nz]) * (salt[n - nz] - c);
        if (i + 1 < nx) d += Math.max(0, -right[n]) * (salt[n + nz] - c);
        next[n] = c + h * fill[n] * d;
      }
      for (let i = 0; i < nx; i++) for (let k = 0, n = i * nz; k <= top[i]; k++, n++) salt[n] = next[n];
    }
  }
  /** Salt is thinned by fresh water arriving at the table of column i, m³. */
  freshen(i: number, m3: number) {
    const n = i * this.nz + this.top[i], room = PORES * this.area[i] * Math.max(0.5 * this.dz, this.table[i] - this.top[i] * this.dz);
    this.salt[n] *= room / (room + Math.max(0, m3));
  }
  /** Which way and how fast the water itself moves here, m a day. x from the left end, y up from the bottom. */
  flow(x: number, y: number): [number, number] {
    const { nx, nz, dx, dz } = this, i = Math.floor(x / dx);
    if (i < 0 || i >= nx || y < 0 || y > this.table[i]) return [0, 0];
    const k = Math.min(this.top[i], Math.floor(y / dz)), n = i * nz + k, fx = x / dx - i, fy = Math.min(1, y / dz - k);
    const left = i ? this.right[n - nz] : this.right[n], below = k ? this.up[n - 1] : 0, above = k < this.top[i] ? this.up[n] : 0;
    const wide = ((this.face[i] + this.face[i + 1]) / 2) * dz;
    return [(left + (this.right[n] - left) * fx) / wide / PORES, (below + (above - below) * fy) / this.area[i] / PORES];
  }
}
