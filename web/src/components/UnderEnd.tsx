"use client";
import { feet, type Plan, type Village } from "@/lib/under";
import { score } from "@/lib/villages";
import { useLang } from "./Lang";
import { reasons } from "./under-words";

export function Drops({ n, className }: { n: number; className?: string }) {
  return (
    <span className={`inline-flex gap-1 ${className ?? ""}`} aria-hidden>
      {[0, 1, 2].map((i) => <svg key={i} viewBox="0 0 20 26" className="h-[1.3em]"><path d="M10 1.5C14 8 18 12.5 18 17a8 8 0 0 1-16 0C2 12.5 6 8 10 1.5Z" fill={i < n ? "#1746d1" : "none"} stroke={i < n ? "#1746d1" : "#8b93ac"} strokeWidth="2" /></svg>)}
    </span>
  );
}

/** What happened, why, and the water over time. */
export function UnderEnd({ v, plan, best, next, again, fresh, close }: { v: Village; plan: Plan; best: number | null; next?: () => void; again: () => void; fresh: () => void; close: () => void }) {
  const { t } = useLang();
  const p = v.place, drops = v.drops(plan), daily = p.id === "daily", s = score(v), won = drops > 0;
  const fell = feet(v.fell), signed = (n: number) => `${n < 0 ? "−" : "+"}${Math.abs(n)}`;
  const deep = v.marks.map((m) => feet(m.table)), hand = p.hands.length ? feet(p.hands[0].deep) : null;
  const near = v.marks.map((m) => hand! - 3.3 - feet(m.hand)), all = [...deep, ...(hand ? near : [])], lo = Math.min(...all) - 3, hi = Math.max(...all, hand ?? 0) + 3;
  const X = (i: number) => 34 + (i / Math.max(1, v.marks.length - 1)) * 360, Y = (d: number) => 8 + ((d - lo) / (hi - lo)) * 104;
  const path = (list: number[]) => list.map((d, i) => `${i ? "L" : "M"}${X(i).toFixed(1)} ${Y(d).toFixed(1)}`).join("");
  return (
    <>
      <div className="flex items-center justify-between gap-4">
        <h2 id="end-title" className="!text-[clamp(1.6rem,4vw,2.2rem)]">
          {daily ? <><bdi dir="ltr">{s.total < 0 ? `−${-s.total}` : s.total}</bdi> {t("points", "پوائنٹ")}</> : won ? t("It worked", "کام بن گیا") : t("Not this time", "اس بار نہیں")}
        </h2>
        {!daily && <Drops n={drops} className="text-2xl" />}
      </div>
      {daily && (
        <dl className="mt-3 grid grid-cols-3 gap-3">
          {([[s.coins, t("harvest", "فصل")], [signed(s.water), t("water", "پانی")], [signed(s.dry), t("hand pump", "نلکا")]] as const).map(([n, label]) => <div key={label}><dd dir="ltr" className="font-head text-2xl font-bold tabular-nums">{n}</dd><dt className="text-[.95rem] text-soft">{label}</dt></div>)}
        </dl>
      )}
      <div className="mt-3 grid gap-2">{reasons(v).map((r) => <p key={r[0]}>{t(...r)}</p>)}</div>
      <svg viewBox="0 0 400 128" className="mt-3 w-full" direction="ltr" role="img" aria-label={t(`The water went from ${Math.round(deep[0])} to ${Math.round(deep.at(-1)!)} feet down.`, `پانی ${Math.round(deep[0])} سے ${Math.round(deep.at(-1)!)} فٹ گہرائی تک گیا۔`)}>
        <rect x="34" y="8" width="360" height="104" rx="4" fill="#fbeeda" />
        {Array.from({ length: p.years - 1 }, (_, i) => <line key={i} x1={34 + ((i + 1) / p.years) * 360} x2={34 + ((i + 1) / p.years) * 360} y1="8" y2="112" stroke="#e2a550" strokeDasharray="2 4" />)}
        <path d={`${path(deep)}L394 112L34 112Z`} fill="#1746d1" opacity=".22" /><path d={path(deep)} fill="none" stroke="#1746d1" strokeWidth="3" strokeLinejoin="round" />
        {hand && <><path d={path(near)} fill="none" stroke="#a9572a" strokeWidth="2" strokeLinejoin="round" /><line x1="34" x2="394" y1={Y(hand - 3.3)} y2={Y(hand - 3.3)} stroke="#a9572a" strokeWidth="1.5" strokeDasharray="6 4" /></>}
        <g fontSize="11" fill="#565c7a" textAnchor="end"><text x="29" y="17">{Math.round(lo)}</text><text x="29" y="112">{Math.round(hi)}</text></g>
        <g fontSize="11" fill="#565c7a">{Array.from({ length: p.years }, (_, i) => <text key={i} x={34 + ((i + 0.5) / p.years) * 360} y="125" textAnchor="middle">{i + 1}</text>)}</g>
      </svg>
      <p className="mt-1 text-[.92rem] text-soft">
        <span className="font-semibold text-water">{t("Blue", "نیلی لکیر")}</span>{t(": average depth of the water, in feet, over the years.", ": سالوں میں پانی کی اوسط گہرائی، فٹ میں۔")}{" "}
        {hand && <><span className="font-semibold text-clay">{t("Brown", "بھوری لکیر")}</span>{t(": water at the hand pump. Below the dashed line the pump is dry.", ": نلکے پر پانی۔ ٹوٹی لکیر سے نیچے نلکا خشک ہے۔")}</>}
      </p>
      {!daily && won && drops < 3 && (
        <p className="mt-3 rounded-lg bg-sky px-3 py-2">
          {plan.spent > p.par.feet ? t(`For another drop, drill ${p.par.feet} ft or less. You drilled ${Math.round(plan.spent)}.`, `ایک اور قطرے کے لیے ${p.par.feet} فٹ یا کم بور کریں۔ آپ نے ${Math.round(plan.spent)} فٹ کیا۔`) : ""}{" "}
          {fell > p.par.fell ? (p.par.fell >= 0 ? t(`For another drop, let the water sink ${p.par.fell} ft at most. It sank ${fell.toFixed(1)}.`, `ایک اور قطرے کے لیے پانی ${p.par.fell} فٹ سے زیادہ نہ گرے۔ یہ ${fell.toFixed(1)} فٹ گرا۔`) : t(`For another drop, lift the water ${-p.par.fell} ft. It rose ${(-fell).toFixed(1)}.`, `ایک اور قطرے کے لیے پانی ${-p.par.fell} فٹ اوپر لائیں۔ یہ ${(-fell).toFixed(1)} فٹ اٹھا۔`)) : ""}
        </p>
      )}
      {daily && best !== null && <p className="mt-3 rounded-lg bg-sky px-3 py-2">{s.total >= best ? t("Your best today, kept on this device.", "آج کا آپ کا بہترین اسکور، اسی ڈیوائس میں محفوظ۔") : t(`Your best today is ${best}.`, `آج آپ کا بہترین اسکور ${best} ہے۔`)}</p>}
      <div className="mt-4 flex flex-wrap gap-2.5">
        {next && won && <button className="btn" onClick={next}>{t("Next puzzle", "اگلی پہیلی")}</button>}
        <button className={next && won ? "btn btn-quiet" : "btn"} onClick={again}>{t("Change my plan", "منصوبہ بدلیں")}</button>
        <button className="btn btn-quiet" onClick={fresh}>{t("Start over", "شروع سے")}</button>
        <button className="btn btn-quiet" onClick={close}>{t("Look at the ground", "زمین دیکھیں")}</button>
      </div>
    </>
  );
}
