"use client";
import { useRef } from "react";
import { signed, type District } from "@/lib/data";
import { levelOf, moment } from "@/lib/film";
import { FilmBar, monthOf, useFilm } from "./FilmBar";
import { FilmMap } from "./FilmMap";
import { useLang } from "./Lang";
import { LineChart } from "./LineChart";

/** One district as a hole in the ground, moving in step with its chart. */
export function DistrictFilm({ d, months, trend }: { d: District; months: [number, number][]; trend: { slope: number; at: [number, number] } }) {
  const { t, lang } = useLang();
  const ur = lang === "ur";
  const box = useRef<HTMLDivElement>(null);
  const reel = useFilm(box);
  const { film, time } = reel;
  const m = film ? moment(film, time) : null;
  const name = ur ? d.ur : d.name;
  return (
    <div ref={box} className="grid gap-6 lg:grid-cols-[360px_1fr] lg:items-stretch">
      <figure className="flex flex-col overflow-hidden rounded-2xl bg-sand text-deep">
        <FilmMap film={film} time={time} focus={d.slug} className="h-[300px]" label={t(`${name} as a hole in the ground, with its water in ${monthOf(time, false)}`, `${monthOf(time, true)} میں ${name} کا پانی`)} />
        <figcaption className="px-5 pb-4">
          <span className="font-word block font-head text-3xl font-bold tabular-nums">{film ? monthOf(time, ur) : "\u00a0"}</span>
          <span className="block min-h-[1.6em]">
            {reel.failed ? t("The film could not be loaded.", "فلم لوڈ نہیں ہو سکی۔") : !film || !m ? "\u00a0" : m.gap ? t("No satellite was measuring", "کوئی سیٹلائٹ ناپ نہیں رہا تھا") : <><bdi dir="ltr">{signed(levelOf(film, d.slug, m), 0)} cm</bdi> {t("against average", "اوسط کے مقابلے میں")}</>}
          </span>
        </figcaption>
      </figure>
      <div className="flex min-w-0 flex-col justify-between gap-3">
        <LineChart points={months} unit="cm" label={t(`${name}: water storage since 2002`, `${name}: 2002 سے ذخیرہ شدہ پانی`)} trend={trend} cursor={film ? time : undefined} name={(x) => monthOf(x, ur)} />
        <FilmBar {...reel} series={null} bare />
      </div>
    </div>
  );
}
