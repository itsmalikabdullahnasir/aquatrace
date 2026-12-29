"use client";
import { useEffect, useState } from "react";
import { loadFilm, moment, type Film } from "@/lib/film";
import { useLang } from "./Lang";

const EN = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const UR = ["جنوری", "فروری", "مارچ", "اپریل", "مئی", "جون", "جولائی", "اگست", "ستمبر", "اکتوبر", "نومبر", "دسمبر"];
export const monthOf = (time: number, ur: boolean) => `${(ur ? UR : EN)[Math.min(11, Math.floor((time % 1) * 12 + 0.02))]} ${Math.floor(time + 0.001)}`;
const YEARS_A_SECOND = 0.75;

/** Loads the film when `box` comes near, and runs its clock. */
export function useFilm(box: React.RefObject<HTMLElement | null>) {
  const [film, setFilm] = useState<Film | null>(null);
  const [failed, setFailed] = useState(false);
  const [time, setTime] = useState(2026);
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    const look = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      look.disconnect();
      loadFilm().then((f) => { setFilm(f); setTime(f.times[f.times.length - 1]); }).catch(() => setFailed(true));
    }, { rootMargin: "500px" });
    look.observe(box.current!);
    return () => look.disconnect();
  }, [box]);
  useEffect(() => {
    if (!playing || !film) return;
    const end = film.times[film.times.length - 1];
    let frame = 0, before = 0;
    const step = (now: number) => {
      const passed = before ? Math.min(80, now - before) / 1000 : 0; // a hidden tab gets no frames, so the film waits
      before = now;
      setTime((t) => Math.min(end, t + passed * YEARS_A_SECOND));
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [playing, film]);
  const last = film ? film.times[film.times.length - 1] : 0;
  const running = playing && time < last;
  const toggle = () => {
    if (!film) return;
    if (!running && time >= last) setTime(film.times[0]);
    setPlaying(!running);
  };
  const seek = (t: number) => { setPlaying(false); setTime(t); };
  return { film, failed, time, running, toggle, seek };
}

/** Play button and scrubber. The hill behind the line is the water itself. */
export function FilmBar({ film, series, bare, time, running, toggle, seek }: { film: Film | null; series: number[] | null; bare?: boolean; time: number; running: boolean; toggle: () => void; seek: (t: number) => void }) {
  const { t, lang } = useLang();
  const first = film?.times[0] ?? 2002, last = film?.times[film.times.length - 1] ?? 2027;
  const W = 1000, H = 90;
  const X = (y: number) => ((y - first) / (last - first)) * W;
  const lo = series ? Math.min(...series, -10) : -10, hi = series ? Math.max(...series, 5) : 5;
  const Y = (v: number) => 6 + ((hi - v) / (hi - lo)) * (H - 10);
  const line = film && series ? series.map((v, i) => `${X(film.times[i]).toFixed(1)} ${Y(v).toFixed(1)}`) : null;
  const gaps = film ? film.times.flatMap((x, i) => (i && x - film.times[i - 1] > 0.5 ? [[X(film.times[i - 1]), X(x)]] : [])) : [];
  return (
    <div dir="ltr" className={`flex gap-4 ${bare ? "items-center" : "items-end"}`}>
      <button onClick={toggle} disabled={!film} className="grid size-15 shrink-0 cursor-pointer place-items-center rounded-full bg-deep text-white hover:bg-loam disabled:opacity-50" aria-label={running ? t("Pause", "روکیں") : t("Play the months", "مہینے چلائیں")}>
        <svg width="20" height="20" viewBox="0 0 18 18" fill="currentColor" aria-hidden>{running ? <path d="M3 2h4v14H3zM11 2h4v14h-4z" /> : <path d="M4 1.5v15L16 9z" />}</svg>
      </button>
      <div className="relative min-w-0 grow">
        {!bare && <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="block h-20 w-full overflow-visible" aria-hidden>
          {line && (
            <>
              <path d={`M0 ${H}L${line.join("L")}L${W} ${H}Z`} fill="#8a4225" fillOpacity=".3" />
              <svg x="0" y="0" width={X(time)} height={H} viewBox={`0 0 ${Math.max(0.1, X(time))} ${H}`} preserveAspectRatio="none"><path d={`M0 ${H}L${line.join("L")}L${W} ${H}Z`} fill="#1746d1" /></svg>
              {gaps.map(([a, b]) => <rect key={a} x={a} y="0" width={b - a} height={H} fill="#e2a550" fillOpacity=".78" />)}
              <line x1="0" x2={W} y1={Y(0)} y2={Y(0)} stroke="#3a1c14" strokeOpacity=".55" strokeDasharray="6 6" vectorEffect="non-scaling-stroke" />
            </>
          )}
        </svg>}
        <input
          type="range" className="film" min={first} max={last} step={1 / 24} value={time} disabled={!film} aria-label={t("Month", "مہینہ")}
          aria-valuetext={monthOf(time, lang === "ur")} onChange={(e) => seek(Number(e.target.value))}
        />
        {!bare && <div className="relative h-6 text-sm font-medium" aria-hidden>
          {[2003, 2010, 2017, 2024].map((y) => <span key={y} className="absolute -translate-x-1/2" style={{ left: `${(X(y + 0.5) / W) * 100}%` }}>{y}</span>)}
        </div>}
      </div>
    </div>
  );
}
export const isGap = (film: Film | null, time: number) => !!film && moment(film, time).gap;
