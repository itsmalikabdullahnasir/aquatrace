"use client";
import { useMemo, useState } from "react";
import { useNarrow } from "./narrow";

type Point = [number, number]; // decimal year, value
type Props = { points: Point[]; unit: string; label: string; trend?: { slope: number; at: Point }; until?: number; down?: boolean; dots?: boolean; digits?: number; cursor?: number; name: (x: number) => string };


const nice = (lo: number, hi: number) => {
  const raw = (hi - lo || 1) / 4;
  const p = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 5, 10].map((m) => m * p).find((s) => s >= raw)!;
  const out = [];
  for (let v = Math.ceil(lo / step) * step; v <= hi + 1e-9; v += step) out.push(Math.round(v * 100) / 100);
  return out;
};

export function LineChart({ points, unit, label, trend, until, down, dots, digits = 1, cursor, name }: Props) {
  const narrow = useNarrow();
  const [W, H, L, R, T, B] = narrow ? [440, 300, 40, 8, 14, 30] : [900, 340, 52, 16, 18, 34];
  const [at, setAt] = useState<number | null>(null);
  const g = useMemo(() => {
    const xs = points.map((p) => p[0]);
    const x0 = xs[0], x1 = until ?? xs[xs.length - 1];
    const line = trend ? ([x0, x1].map((x) => [x, trend.at[1] + trend.slope * (x - trend.at[0])]) as Point[]) : [];
    const ys = [...points, ...line].map((p) => p[1]);
    const pad = (Math.max(...ys) - Math.min(...ys) || 2) * 0.08;
    const lo = Math.min(...ys) - pad, hi = Math.max(...ys) + pad;
    const X = (x: number) => L + ((x - x0) / (x1 - x0 || 1)) * (W - L - R);
    const Y = (y: number) => (down ? T + ((y - lo) / (hi - lo)) * (H - T - B) : H - B - ((y - lo) / (hi - lo)) * (H - T - B));
    const span = x1 - x0;
    const every = span > 12 ? (narrow ? 6 : 4) : span > 5 ? 2 : 1;
    const years = Array.from({ length: Math.floor(x1) - Math.ceil(x0) + 1 }, (_, i) => Math.ceil(x0) + i).filter((y) => y % every === 0);
    return { X, Y, line, years, ticks: nice(lo, hi) };
  }, [points, trend, until, down, narrow, W, H, L, R, T, B]);

  const move = (e: React.PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * W;
    let best = 0;
    points.forEach((p, i) => { if (Math.abs(g.X(p[0]) - x) < Math.abs(g.X(points[best][0]) - x)) best = i; });
    setAt(best);
  };
  const near = useMemo(() => (cursor === undefined ? null : points.reduce((best, q) => (Math.abs(q[0] - cursor) < Math.abs(best[0] - cursor) ? q : best))), [points, cursor]);
  const p = at === null ? near : points[at];
  return (
    <figure dir="ltr" className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full touch-pan-y" role="img" aria-label={label} onPointerMove={move} onPointerLeave={() => setAt(null)}>
        {g.ticks.map((v) => (
          <g key={v}>
            <line x1={L} x2={W - R} y1={g.Y(v)} y2={g.Y(v)} stroke={v === 0 ? "#8b93ad" : "#dfe5ef"} />
            <text x={L - 8} y={g.Y(v) + 5} textAnchor="end" fontSize="15" fill="#565c7a">{v}</text>
          </g>
        ))}
        {g.years.map((y) => <text key={y} x={g.X(y)} y={H - 8} textAnchor="middle" fontSize="15" fill="#565c7a">{y}</text>)}
        {cursor !== undefined && <rect x={L} y={T} width={Math.max(0, Math.min(g.X(cursor), W - R) - L)} height={H - T - B} fill="#1746d1" fillOpacity=".07" />}
        <path d={points.map((q, i) => `${i ? "L" : "M"}${g.X(q[0]).toFixed(1)} ${g.Y(q[1]).toFixed(1)}`).join("")} fill="none" stroke="#1746d1" strokeWidth="2" strokeLinejoin="round" />
        {dots && points.map((q) => <circle key={q[0]} cx={g.X(q[0])} cy={g.Y(q[1])} r="5" fill="#1746d1" stroke="#fff" strokeWidth="2" />)}
        {g.line.length > 0 && <line x1={g.X(g.line[0][0])} y1={g.Y(g.line[0][1])} x2={g.X(g.line[1][0])} y2={g.Y(g.line[1][1])} stroke="#a9572a" strokeWidth="2.5" strokeDasharray="7 6" />}
        {p && <><line x1={g.X(p[0])} x2={g.X(p[0])} y1={T} y2={H - B} stroke="#1b1f3b" strokeOpacity=".35" /><circle cx={g.X(p[0])} cy={g.Y(p[1])} r="6" fill="#1746d1" stroke="#fff" strokeWidth="2" /></>}
      </svg>
      {p && at !== null && (
        <div className="pointer-events-none absolute top-0 rounded-lg bg-ink px-3 py-1.5 text-sm whitespace-nowrap text-white" style={{ left: `${(g.X(p[0]) / W) * 100}%`, transform: `translateX(${g.X(p[0]) > W * 0.7 ? "-108%" : "8%"})` }}>
          <b className="tabular-nums">{p[1].toFixed(digits)} {unit}</b> · {name(p[0])}
        </div>
      )}
    </figure>
  );
}
