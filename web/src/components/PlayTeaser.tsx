"use client";
import Link from "next/link";
import { useMemo } from "react";
import { FIRST_YEAR, START_LEVEL, build, limitHours, meanRain, pumpPower, runYear, start, type GameDistrict, type State } from "@/lib/game";
import { levelAt, type View } from "@/lib/scene";
import { useLang } from "./Lang";
import { Scene } from "./Scene";

const YEAR = 4600;

/** The farm from the game, playing itself, to show what is waiting on the next page. */
export function PlayTeaser({ d, count }: { d: GameDistrict; count: number }) {
  const { t, lang } = useLang();
  const years = useMemo(() => {
    const list: State[] = [start(d)];
    for (let i = 0; i < 10; i++) {
      let s = list[i];
      if (i === 4) s = build(s, "deal");
      if (i === 5) s = build(s, "pit");
      if (s.bore - s.level < 7) s = build(s, "bore");
      if (s.deal) s = { ...s, hours: limitHours(d), plots: ["wheat", "maize", "cotton", "wheat"] };
      list[i] = s;
      list.push(runYear(s, d));
    }
    return list;
  }, [d]);
  function view(time: number, still: boolean): View {
    const at = still ? 5.6 : (time / YEAR) % 10;
    const i = Math.floor(at), p = at - i;
    const s = years[i], log = years[i + 1].log[i];
    const level = levelAt(log.before, log.level, p, s.hours);
    const a = d.real[i], b = d.real[i + 1];
    return {
      time, still, t: p, level, real: a !== null && b !== null ? START_LEVEL - (a + (b - a) * p - d.real[0]!) : null, bore: s.bore, power: pumpPower(s.level, s.bore), hours: s.hours, plots: s.plots,
      share: log.share, rain: log.rain / meanRain(d), drip: s.drip, laser: s.laser, pit: s.pit, joined: log.joined, neighbourBore: s.neighbourBore,
      words: { you: t(`Game water ${Math.round(level)} ft`, `کھیل کا پانی ${Math.round(level)} فٹ`), real: t(`Satellites ${FIRST_YEAR + i}`, `سیٹلائٹ ${FIRST_YEAR + i}`), dry: t("dry", "خشک"), rtl: lang === "ur" },
    };
  }
  return (
    <section className="bg-paper pt-14">
      <div className="wrap grid gap-x-14 gap-y-5 pb-8 md:grid-cols-[1.3fr_1fr] md:items-end">
        <h2 className="!text-[clamp(2rem,4.4vw,3.5rem)]">{t("Could you keep this well running for ten years?", "کیا آپ یہ کنواں دس سال چلا سکتے ہیں؟")}</h2>
        <div className="grid gap-4">
          <p className="text-lg text-soft">{t(`Pick one of ${count} districts and farm it through its real rain. It takes about three minutes.`, `${count} میں سے ایک ضلع چنیں اور اس کی اصل بارش میں کھیتی کریں۔ تقریباً تین منٹ لگتے ہیں۔`)}</p>
          <Link href="/play" className="btn justify-self-start px-7 text-lg">{t("Play now", "ابھی کھیلیں")}</Link>
        </div>
      </div>
      <div dir="ltr"><Scene view={view} className="h-[320px] sm:h-[420px]" label={t("A farm above the ground cut open, with wells reaching down to water that rises and falls. Simplified for play.", "کھیت اور اس کے نیچے کٹی ہوئی زمین، جس میں کنویں پانی تک جاتے ہیں۔ کھیل کے لیے آسان کیا گیا۔")} /></div>
    </section>
  );
}
