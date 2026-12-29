"use client";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import type { District } from "@/lib/data";
import { signed } from "@/lib/data";
import { useLang } from "./Lang";

const FIRST = 2003;
const TOP = 74;
const SCALE = 6.2; // pixels per cm

/** The ground cut open: one shaft per district, its water moving with the year. */
export function CrossSection({ districts, lastYear }: { districts: District[]; lastYear: number }) {
  const { t, lang } = useLang();
  const [year, setYear] = useState(lastYear);
  const [playing, setPlaying] = useState(false);
  const [active, setActive] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setInterval>>(undefined);

  const shafts = useMemo(
    () =>
      districts
        .filter((d) => d.province === "Punjab")
        .sort((a, b) => a.last12_cm - b.last12_cm)
        .map((d) => ({ ...d, by: new Map(d.yearly) })),
    [districts],
  );
  useEffect(() => {
    if (!playing) return;
    timer.current = setInterval(() => {
      setYear((y) => {
        if (y >= lastYear) {
          setPlaying(false);
          return y;
        }
        return y + 1;
      });
    }, 420);
    return () => clearInterval(timer.current);
  }, [playing, lastYear]);

  const level = (d: (typeof shafts)[number]) => {
    for (let y = year; y >= FIRST; y--) if (d.by.has(y)) return d.by.get(y)!;
    return 0;
  };
  const shown = shafts.find((d) => d.slug === active) ?? shafts[0];
  const play = () => {
    if (year >= lastYear) setYear(FIRST);
    setPlaying((p) => !p);
  };

  return (
    <section dir="ltr" className="relative overflow-hidden bg-clay text-white" aria-label={t("Change in stored water by district", "ضلع کے لحاظ سے پانی میں تبدیلی")}>
      <svg className="absolute inset-0 h-full w-full" preserveAspectRatio="none" viewBox="0 0 1000 560" aria-hidden>
        <path d="M0 0H1000V84C860 98 720 66 560 82S210 104 0 78Z" fill="#e2a550" />
        <path d="M0 236C180 214 330 258 520 238S860 214 1000 246V560H0Z" fill="#8a4325" />
        <path d="M0 392C160 412 380 372 560 394S880 420 1000 390V560H0Z" fill="#6b3520" />
        <g fill="#ffffff" opacity=".07">
          {Array.from({ length: 70 }, (_, i) => (
            <ellipse key={i} cx={(i * 137) % 1000} cy={110 + ((i * 83) % 430)} rx={3 + (i % 4) * 1.6} ry={2 + (i % 3) * 1.4} />
          ))}
        </g>
      </svg>

      <div className="wrap relative pt-5 pb-7">
        <div className="flex min-h-[62px] flex-wrap items-baseline gap-x-4 text-deep" aria-live="polite">
          <Link href={`/district/${shown.slug}`} className="font-word font-head text-2xl font-bold underline decoration-2 sm:text-3xl">{lang === "ur" ? shown.ur : shown.name}</Link>
          <span className="text-lg font-medium" dir={lang === "ur" ? "rtl" : "ltr"}>
            <bdi>{signed(level(shown), 0)} cm</bdi> {t(`in ${year}, against the 2004–2009 average`, `${year} میں، 2004 تا 2009 کی اوسط کے مقابلے میں`)}
          </span>
        </div>

        <div className="relative mt-2 h-[340px] sm:h-[400px]" onMouseLeave={() => setActive(null)}>
          <div className="flex h-full items-stretch gap-[2px] sm:gap-1.5">
            {shafts.map((d) => {
              const cm = level(d);
              const on = shown.slug === d.slug;
              return (
                <Link
                  key={d.slug}
                  href={`/district/${d.slug}`}
                  onMouseEnter={() => setActive(d.slug)}
                  onFocus={() => setActive(d.slug)}
                  aria-label={`${lang === "ur" ? d.ur : d.name}: ${signed(cm, 0)} cm`}
                  className="relative flex-1 overflow-hidden rounded-b-md"
                  style={{ background: on ? "#2a120c" : "#3a1c14cc" }}
                >
                  <span
                    className="absolute inset-x-0 bottom-0 transition-[top] duration-400 ease-out"
                    style={{ top: TOP - cm * SCALE, background: on ? "#6f9bff" : "#1746d1", borderTop: "3px solid #cfe0ff" }}
                  />
                </Link>
              );
            })}
          </div>
          <div className="pointer-events-none absolute inset-x-0 border-t-2 border-dashed border-white/80" style={{ top: TOP }} />
          <span dir={lang === "ur" ? "rtl" : "ltr"} className="pointer-events-none absolute left-2 -translate-y-full rounded bg-white px-2 py-0.5 text-sm font-semibold text-ink" style={{ top: TOP - 4 }}>
            {t("2004–2009 average", "2004 تا 2009 کی اوسط")}
          </span>
        </div>

        <div className="mt-5 flex items-center gap-4">
          <button onClick={play} className="grid size-13 shrink-0 cursor-pointer place-items-center rounded-full bg-white text-clay hover:bg-sky" aria-label={playing ? t("Pause", "روکیں") : t("Play the years", "سال چلائیں")}>
            <svg width="18" height="18" viewBox="0 0 18 18" fill="currentColor" aria-hidden>
              {playing ? <path d="M3 2h4v14H3zM11 2h4v14h-4z" /> : <path d="M4 1.5v15L16 9z" />}
            </svg>
          </button>
          <span className="w-20 font-head text-4xl font-bold tabular-nums">{year}</span>
          <input className="years" type="range" min={FIRST} max={lastYear} value={year} aria-label={t("Year", "سال")} onChange={(e) => { setPlaying(false); setYear(Number(e.target.value)); }} />
        </div>
      </div>
    </section>
  );
}
