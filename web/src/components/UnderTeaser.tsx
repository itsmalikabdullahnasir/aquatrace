"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { STEP, Village, begin, setRate } from "@/lib/under";
import { OPEN } from "@/lib/villages";
import { useLang } from "./Lang";
import { useMotion } from "./Motion";
import { UnderCanvas } from "./UnderCanvas";

const ON = setRate(begin(OPEN), 1, 200), OFF = setRate(ON, 1, 0);

/** One strong well over salty water, with a switch, to show what waits on the next page. */
export function UnderTeaser() {
  const { t, lang } = useLang(), motion = useMotion();
  const [on, setOn] = useState(true), [v] = useState(() => new Village(OPEN));
  const words = { dry: t("dry", "خشک"), salty: t("salty", "کھارا"), clay: t("clay", "چکنی مٹی"), coarse: t("coarse sand", "موٹی ریت"), before: t("water at the start", "شروع کا پانی"), goal: "", canal: t("canal", "نہر"), rtl: lang === "ur" };
  const live = useRef({ v, on, motion, words }), owed = useRef(0), rest = useRef(500);
  useEffect(() => { live.current = { v, on, motion, words }; });
  const frame = (dt: number) => {
    const l = live.current, plan = l.on ? ON : OFF;
    let went = 0;
    owed.current = Math.min(owed.current + dt * 36, STEP * 3);
    // With motion turned off it moves on only for a while after each press.
    while (owed.current >= STEP && (l.motion || l.v.day < rest.current)) { l.v.step(plan); owed.current -= STEP; went += STEP; }
    if (l.v.marks.length > 400) l.v.marks.splice(0, 200);
    return { went, look: { v: l.v, plan, place: OPEN, still: !l.motion, running: true, chosen: null, ghost: null, grips: false, goal: null, words: l.words } };
  };
  return (
    <section className="bg-paper pt-14">
      <div className="wrap grid gap-x-14 gap-y-5 pb-8 md:grid-cols-[1.3fr_1fr] md:items-end">
        <h2 className="!text-[clamp(2rem,4.4vw,3.5rem)]">{t("One strong pump, and the neighbours run dry", "ایک تیز پمپ، اور پڑوسیوں کا نلکا خشک")}</h2>
        <div className="grid gap-4">
          <p className="text-lg text-soft">{t("Cut the ground open and play with the water in it. Drill, pump, line the canal, dig a pit. Five puzzles, and a new village every day.", "زمین کو کاٹ کر دیکھیں اور اس کے پانی سے کھیلیں۔ بور کریں، پمپ چلائیں، نہر پکی کریں، گڑھا کھودیں۔ پانچ پہیلیاں، اور ہر روز ایک نیا گاؤں۔")}</p>
          <div className="flex flex-wrap gap-3">
            <Link href="/under" className="btn px-7 text-lg">{t("Go underground", "زمین کے نیچے جائیں")}</Link>
            <button className="btn btn-quiet" onClick={() => { rest.current = v.day + 400; setOn(!on); }}>{on ? t("Stop this pump", "یہ پمپ بند کریں") : t("Start this pump", "یہ پمپ چلائیں")}</button>
          </div>
        </div>
      </div>
      <div dir="ltr" className="relative h-[340px] overflow-hidden bg-clay sm:h-[460px]">
        <UnderCanvas frame={frame} label={t("The ground cut open. A strong well bends the water down around it. Simplified for play.", "کٹی ہوئی زمین۔ ایک تیز کنواں اپنے گرد پانی کو نیچے جھکا دیتا ہے۔ کھیل کے لیے آسان کیا گیا۔")} />
      </div>
    </section>
  );
}
