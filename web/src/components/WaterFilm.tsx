"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { signed } from "@/lib/data";
import { levelOf, moment } from "@/lib/film";
import { FilmBar, monthOf, useFilm } from "./FilmBar";
import { FilmMap } from "./FilmMap";
import { useLang } from "./Lang";
import { useMotion } from "./Motion";

/** Every month since 2002 over all districts, each one a hole in the ground with its water in it. */
export function WaterFilm({ names }: { names: Record<string, [string, string]> }) {
  const { t, lang } = useLang();
  const box = useRef<HTMLElement>(null);
  const router = useRouter();
  const reel = useFilm(box);
  const motion = useMotion();
  const { film, time } = reel;
  const [hover, setHover] = useState<string | null>(null);
  const m = film ? moment(film, time) : null;
  const slugs = Object.keys(names);
  const levels = film && m ? slugs.map((s) => levelOf(film, s, m)) : [];
  const low = levels.filter((v) => v < 0).length;

  // Start by itself the first time it is properly on screen, if moving pictures are welcome.
  const start = useRef(() => {});
  useEffect(() => { start.current = () => { if (motion && !reel.running) reel.toggle(); }; });
  useEffect(() => {
    if (!film) return;
    const look = new IntersectionObserver(([e]) => { if (e.isIntersecting) { look.disconnect(); start.current(); } }, { threshold: 0.6 });
    look.observe(box.current!.querySelector("canvas")!);
    return () => look.disconnect();
  }, [film]);

  const pick = (slug: string) => {
    if (matchMedia("(hover: none)").matches && hover !== slug) setHover(slug);
    else router.push(`/district/${slug}`);
  };
  return (
    <section ref={box} id="film" className="scroll-mt-0 overflow-hidden bg-sand py-12 text-deep md:py-14">
      <div className="wrap grid gap-x-12 gap-y-5 md:grid-cols-[1.15fr_1fr] md:grid-rows-[auto_auto_1fr]">
        <div>
          <h2>{t("Watch the water leave and come back", "پانی کو جاتے اور لوٹتے دیکھیں")}</h2>
          <p className="mt-4 max-w-xl text-lg">
            {t("Each district is a hole in the ground. The more wall you see, the lower its water. The monsoon fills it, the dry months empty it, and over the years the east and the far north fill less.", "ہر ضلع زمین میں ایک گڑھا ہے۔ جتنی دیوار نظر آئے، پانی اتنا نیچے ہے۔ مون سون اسے بھرتا ہے، خشک مہینے خالی کرتے ہیں، اور برسوں میں مشرق اور دور شمال میں پانی کم لوٹتا ہے۔")}
          </p>
          <Link href="/blocks" className="btn mt-5">{t("Turn it in 3D, with sound", "تھری ڈی میں، آواز کے ساتھ دیکھیں")}</Link>
        </div>
        <div className="md:col-start-2 md:row-span-3 md:row-start-1">
          <FilmMap
            film={film} time={time} hover={hover} onHover={setHover} onPick={pick} className="h-[440px] md:h-[740px]"
            label={t(`Map of stored water in ${monthOf(time, false)}. ${low} of ${slugs.length} districts are below their 2004 to 2009 average.`, `${monthOf(time, true)} میں پانی کا نقشہ۔ ${slugs.length} میں سے ${low} اضلاع اوسط سے نیچے ہیں۔`)}
          />
        </div>
        <div className="md:self-end">
          <p className="font-word font-head text-[clamp(2.6rem,6vw,4.8rem)] leading-none font-bold tracking-tight whitespace-nowrap tabular-nums" style={lang === "ur" ? { lineHeight: 1.7, letterSpacing: 0, fontSize: "clamp(2.2rem,5vw,3.8rem)" } : undefined}>{film ? monthOf(time, lang === "ur") : "\u00a0"}</p>
          <p className="mt-3 min-h-[3.4em] text-lg">
            {reel.failed ? t("The film could not be loaded. Refresh the page to try again.", "فلم لوڈ نہیں ہو سکی۔ صفحہ دوبارہ کھولیں۔")
              : !film || !m ? t("Loading the months…", "مہینے لوڈ ہو رہے ہیں…")
                : m.gap ? t("No satellite was measuring. The picture waits for the next one.", "اس وقت کوئی سیٹلائٹ ناپ نہیں رہا تھا۔ تصویر اگلے کا انتظار کر رہی ہے۔")
                  : hover ? <><Link className="font-semibold underline" href={`/district/${hover}`}>{names[hover][lang === "ur" ? 1 : 0]}</Link>: <bdi dir="ltr">{signed(levelOf(film, hover, m), 0)} cm</bdi> {t("against its 2004–2009 average", "2004 تا 2009 کی اوسط کے مقابلے میں")}</>
                    : t(`${low} of ${slugs.length} districts are below their 2004–2009 average.`, `${slugs.length} میں سے ${low} اضلاع اپنی 2004 تا 2009 کی اوسط سے نیچے ہیں۔`)}
          </p>
        </div>
        <div className="md:self-end">
          <FilmBar {...reel} series={film?.mean ?? null} />
          <p className="mt-2 max-w-xl text-[.95rem]">{t("The blue hill is the average of all districts. The dashed line is the 2004–2009 average. Measured by NASA’s GRACE satellites, which count all water together.", "نیلی لکیر تمام اضلاع کی اوسط ہے۔ ٹوٹی لکیر 2004 تا 2009 کی اوسط ہے۔ یہ ناسا کے گریس سیٹلائٹ کی پیمائش ہے، جو سارا پانی اکٹھا گنتے ہیں۔")}</p>
        </div>
      </div>
    </section>
  );
}
