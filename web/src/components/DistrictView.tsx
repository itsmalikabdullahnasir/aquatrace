"use client";
import { useEffect, useState } from "react";
import type { District } from "@/lib/data";
import { direction, signed } from "@/lib/data";
import { useLang } from "./Lang";
import { DistrictFilm } from "./DistrictFilm";
import Link from "next/link";

const Range = ({ a, b, to }: { a: number; b: number; to: string }) => <span>(<bdi dir="ltr">{signed(a)}</bdi> {to} <bdi dir="ltr">{signed(b)}</bdi>)</span>;

export function DistrictView({ d, months, rain, playable }: { d: District; months: [number, number][]; rain: [number, number][]; playable: boolean }) {
  const { t } = useLang();
  const [crowd, setCrowd] = useState<{ wells: number; ft_per_year: number } | null | undefined>();
  useEffect(() => {
    fetch("/api/public").then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((x) => setCrowd(x.districts.find((c: { district: string }) => c.district === d.slug) ?? null)).catch(() => setCrowd(null));
  }, [d.slug]);
  const way = direction(d.all);
  const mid = (months[0][0] + months[months.length - 1][0]) / 2;
  const mean = months.reduce((a, [, v]) => a + v, 0) / months.length;
  const maxRain = Math.max(...rain.map(([, v]) => v));
  const headline =
    way === "falling" ? t(`${d.name} is losing water`, `${d.ur} میں پانی کم ہو رہا ہے`)
      : way === "rising" ? t(`${d.name} has gained water`, `${d.ur} میں پانی بڑھا ہے`)
        : t(`${d.name} shows no clear change`, `${d.ur} میں کوئی واضح تبدیلی نہیں`);
  return (
    <>
      <section className="bg-paper">
        <div className="wrap grid gap-8 py-12 md:grid-cols-[1.5fr_1fr] md:items-end">
          <div>
            <p className="mb-2 text-soft">{d.province === "Punjab" ? t("Punjab", "پنجاب") : t("Khyber Pakhtunkhwa", "خیبر پختونخوا")}</p>
            <h1>{headline}</h1>
            {playable && <Link href={`/play?d=${d.slug}`} className="btn mt-6">{t(`Farm ${d.name} for ten years`, `${d.ur} میں دس سال کھیتی کریں`)}</Link>}
          </div>
          <dl className="grid grid-cols-2 gap-6">
            <div>
              <dd dir="ltr" className="font-head text-4xl font-bold tabular-nums">{signed(d.all.per_year)} cm</dd>
              <dt className="mt-1 text-[.95rem] text-soft">{t("a year since 2002", "ہر سال، 2002 سے")}<br /><Range a={d.all.low} b={d.all.high} to={t("to", "تا")} /></dt>
            </div>
            <div>
              <dd dir="ltr" className="font-head text-4xl font-bold tabular-nums">{signed(d.since2015.per_year)} cm</dd>
              <dt className="mt-1 text-[.95rem] text-soft">{t("a year since 2015", "ہر سال، 2015 سے")}<br /><Range a={d.since2015.low} b={d.since2015.high} to={t("to", "تا")} /></dt>
            </div>
          </dl>
        </div>
      </section>
      <section className="wrap py-14">
        <h2>{t("Stored water, month by month", "ذخیرہ شدہ پانی، ماہ بہ ماہ")}</h2>
        <p className="mt-2 mb-6 max-w-2xl text-soft">{t("Centimetres of water compared with the 2004–2009 average. The dashed line is the trend. The satellites were not flying from mid-2017 to mid-2018, so the line jumps that gap.", "2004 تا 2009 کی اوسط کے مقابلے میں پانی، سینٹی میٹر میں۔ ٹوٹی لکیر رجحان ہے۔ 2017 کے وسط سے 2018 کے وسط تک سیٹلائٹ موجود نہیں تھے۔")}</p>
        <DistrictFilm d={d} months={months} trend={{ slope: d.all.per_year, at: [mid, mean] }} />
      </section>
      <section className="wrap grid gap-12 lg:grid-cols-[1.4fr_1fr]">
        <div>
          <h2>{t("Rain each year", "ہر سال بارش")}</h2>
          <p className="mt-2 text-soft">{t("Millimetres at the middle of the district, from NASA POWER.", "ضلع کے وسط میں بارش، ملی میٹر میں، ناسا پاور سے۔")}{" "}{t("The figures jump in 2020 in every district at once, so do not compare years before and after it.", "2020 میں ہر ضلع کے اعداد ایک ساتھ بڑھ جاتے ہیں، اس لیے اس سے پہلے اور بعد کے سالوں کا موازنہ نہ کریں۔")}</p>
          <div dir="ltr" className="mt-6 flex h-52 items-end gap-[3px]">
            {rain.map(([y, v]) => (
              <div key={y} className="group relative flex h-full flex-1 items-end" tabIndex={0} aria-label={`${y}: ${v} mm`}>
                <div className="w-full rounded-t bg-[#4c78d8] group-hover:bg-ink group-focus:bg-ink" style={{ height: `${(v / maxRain) * 100}%` }} />
                <span className="pointer-events-none absolute -top-7 left-1/2 z-10 hidden -translate-x-1/2 rounded bg-ink px-2 py-0.5 text-sm whitespace-nowrap text-white group-hover:block group-focus:block">{y}: {v} mm</span>
              </div>
            ))}
          </div>
          <div dir="ltr" className="mt-1.5 flex justify-between text-sm text-soft"><span>{rain[0][0]}</span><span>{rain[rain.length - 1][0]}</span></div>
        </div>
        <div className="rounded-2xl bg-clay p-7 text-white">
          <h2 className="text-[1.7rem]">{t("What farmers measure here", "یہاں کسان کیا ناپتے ہیں")}</h2>
          <p className="mt-4 text-lg">
            {crowd === undefined ? t("Loading…", "لوڈ ہو رہا ہے…")
              : crowd ? t(`Half of ${crowd.wells} wells change by more than ${signed(crowd.ft_per_year)} ft of depth a year.`, `${crowd.wells} کنوؤں کی درمیانی تبدیلی: ہر سال ${signed(crowd.ft_per_year)} فٹ۔`)
                : t("Not enough readings yet. A district figure needs three wells, each measured over most of a year.", "ابھی کافی پیمائشیں نہیں ہیں۔ ضلع کے عدد کے لیے تین کنویں چاہئیں، ہر ایک تقریباً ایک سال ناپا گیا ہو۔")}
          </p>
          <a href="/my" className="btn btn-quiet mt-6">{t("Add your well", "اپنا کنواں شامل کریں")}</a>
        </div>
      </section>
    </>
  );
}
