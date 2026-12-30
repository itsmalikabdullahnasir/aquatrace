"use client";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  BUY_FOOD, CROPS, CROP_IDS, FIRST_YEAR, HOME, MAX_HOURS, START_LEVEL, YEARS, build, canBuild, hoursNeeded, limitHours, meanRain, price, pumpPower,
  realChange, result, runYear, start, type Crop, type GameDistrict, type Item, type State, type YearLog,
} from "@/lib/game";
import { signed } from "@/lib/data";
import { fields, levelAt, type View } from "@/lib/scene";
import { useLang } from "./Lang";
import { MotionSwitch, useMotion } from "./Motion";
import { Plant } from "./Plant";
import { Scene } from "./Scene";
import { TenYears } from "./TenYears";

type Outline = { slug: string; d: string };
const YEAR_MS = 5200;
const KEY = "aquatrace-play";
export const CROP_NAMES: Record<Crop, [string, string]> = {
  pulses: ["Pulses", "دالیں"], wheat: ["Wheat", "گندم"], maize: ["Maize", "مکئی"], cotton: ["Cotton", "کپاس"], rice: ["Rice", "دھان"], cane: ["Sugarcane", "گنا"],
};
const ITEMS: Record<Item, { name: [string, string]; does: [string, string]; icon: string }> = {
  deal: { name: ["Agree a limit", "حد طے کریں"], does: ["Neighbours pump less, one more each year you keep to it", "پڑوسی پانی کم نکالیں گے، ہر سال ایک اور شامل ہوگا"], icon: "M3 21V4l9 3.5L3 11M15 21v-9M20 21v-9M13 12h9" },
  laser: { name: ["Level with a laser", "لیزر سے ہموار"], does: ["28% less water on rice, 12% on the rest", "دھان پر 28 فیصد، باقی پر 12 فیصد کم پانی"], icon: "M2 19h20M5 19v-5h9v5M9 14V5M9 5h12M18 3v4" },
  drip: { name: ["Drip lines", "ڈرپ لائنیں"], does: ["For maize, cotton and sugarcane", "مکئی، کپاس اور گنے کے لیے"], icon: "M2 6h20M6 6v3M12 6v3M18 6v3M6 13c-2 3 2 4 0 0M12 15c-2.5 4 2.5 4 0 0M18 13c-2 3 2 4 0 0" },
  pit: { name: ["Recharge pit", "ریچارج گڑھا"], does: ["Sends monsoon rain back down", "بارش کا پانی واپس زمین میں"], icon: "M2 7h5l2.5 12h5L17 7h5M12 3v10M9 10l3 3 3-3" },
  bore: { name: ["Deeper bore", "گہرا بور"], does: ["16 ft more pipe", "16 فٹ مزید پائپ"], icon: "M9 2v20h6V2M12 6v11M9.5 14.5L12 17l2.5-2.5" },
};
const ORDER: Item[] = ["deal", "laser", "drip", "pit", "bore"];

const nothing = () => () => {};
const readBest = (): Record<string, number> => { try { return JSON.parse(localStorage.getItem(KEY) ?? "{}"); } catch { return {}; } };
const shade = (cm: number) => {
  const k = Math.min(1, Math.max(0, -cm / 30));
  return `color-mix(in srgb, #8c3d17 ${Math.round(k * 100)}%, #ead9cc)`;
};

export function WellGame({ districts, outlines }: { districts: GameDistrict[]; outlines: Outline[] }) {
  const { t, lang } = useLang();
  const motion = useMotion();
  const asked = useSyncExternalStore(nothing, () => new URLSearchParams(location.search).get("d"), () => null);
  const best = useSyncExternalStore(nothing, () => { try { return localStorage.getItem(KEY) ?? "{}"; } catch { return "{}"; } }, () => "{}");
  const [picked, setPicked] = useState<string | null>(null);
  const d = districts.find((x) => x.slug === (picked ?? asked)) ?? districts.find((x) => x.slug === "okara") ?? districts[0];
  const [stage, setStage] = useState<"pick" | "play" | "end">("pick");
  const [state, setState] = useState<State>(() => start(d));
  const [running, setRunning] = useState(false);
  const [field, setField] = useState<number | null>(null);
  const [last, setLast] = useState<{ score: number; best: number } | null>(null);
  const run = useRef<{ from: State; to: State; began: number; ms: number } | null>(null);
  const sheet = useRef<HTMLDialogElement>(null);
  const box = useRef<HTMLElement>(null);
  const say = (p: [string, string]) => t(p[0], p[1]);
  const place = (x: GameDistrict) => (lang === "ur" ? x.ur : x.name);

  useEffect(() => { if (field !== null) sheet.current?.showModal(); }, [field]);

  function begin(next: GameDistrict) {
    setPicked(next.slug);
    setState(start(next));
    run.current = null;
    setRunning(false);
    setLast(null);
    setStage("play");
    requestAnimationFrame(() => { box.current?.scrollIntoView({ block: "start" }); box.current?.focus({ preventScroll: true }); });
  }
  function another() {
    const rest = districts.filter((x) => x.slug !== d.slug);
    begin(rest[Math.floor(Math.random() * rest.length)]);
  }
  function go() {
    if (running || state.over) return;
    const to = runYear(state, d);
    run.current = { from: state, to, began: performance.now(), ms: motion ? YEAR_MS : 900 };
    setRunning(true);
  }
  function finish() {
    const r = run.current;
    if (!r) return;
    run.current = null;
    setRunning(false);
    setState(r.to);
    if (!r.to.over) return;
    const { score } = result(r.to, d);
    const all = readBest();
    const top = Math.max(score, all[d.slug] ?? 0);
    try { localStorage.setItem(KEY, JSON.stringify({ ...all, [d.slug]: top })); } catch { /* private window: play on without saving */ }
    setLast({ score, best: top });
    setStage("end");
    requestAnimationFrame(() => { box.current?.scrollIntoView({ block: "start" }); box.current?.focus({ preventScroll: true }); });
  }
  const done = useRef(finish);
  useEffect(() => { done.current = finish; });
  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => { const r = run.current; if (r && performance.now() - r.began >= r.ms) done.current(); }, 60);
    return () => clearInterval(timer);
  }, [running]);

  const satellite = (turn: number) => (d.real[turn] === null ? null : START_LEVEL - (d.real[turn]! - d.real[0]!));
  function view(time: number, still: boolean): View {
    const r = run.current;
    const p = r ? Math.min(1, (performance.now() - r.began) / r.ms) : null;
    const s = r ? r.from : state;
    const log = r?.to.log.at(-1);
    const level = r && log ? levelAt(log.before, log.level, p!, s.hours) : s.level;
    const a = satellite(s.turn), b = satellite(s.turn + 1);
    const real = r ? (a !== null && b !== null ? a + (b - a) * p! : null) : a;
    const year = FIRST_YEAR - 1 + s.turn + (r ? 1 : 0);
    return {
      time, still, t: p, level, real, bore: s.bore, power: pumpPower(s.level, s.bore), hours: s.hours, plots: s.plots, share: log?.share ?? 1,
      rain: r ? d.rain[s.turn] / meanRain(d) : 1, drip: s.drip, laser: s.laser, pit: s.pit, joined: s.joined, neighbourBore: s.neighbourBore,
      words: { you: t(`Your water ${Math.round(level)} ft`, `آپ کا پانی ${Math.round(level)} فٹ`), real: t(`Satellites ${year}`, `سیٹلائٹ ${year}`), dry: t("dry", "خشک"), rtl: lang === "ur" },
    };
  }

  const need = [hoursNeeded(state.plots, Math.max(...d.rain), state), hoursNeeded(state.plots, Math.min(...d.rain), state)].map((h) => Math.max(1, Math.ceil(h)));
  const limit = limitHours(d);
  const log = state.log.at(-1);
  const power = pumpPower(state.level, state.bore);
  const pumpCost = Math.round(state.hours * 0.9 * (state.level / START_LEVEL) ** 1.3);
  const cropCost = state.plots.reduce((sum, c) => sum + CROPS[c].cost, 0);
  const year = FIRST_YEAR + Math.min(state.turn, YEARS - 1);

  if (stage === "pick") {
    const score = (JSON.parse(best) as Record<string, number>)[d.slug];
    const cm = realChange(d);
    return (
      <section ref={box} className="bg-paper">
        <div className="wrap grid gap-x-14 gap-y-8 pt-10 pb-14 md:grid-cols-[1.25fr_1fr] md:items-center">
          <div>
            <h1>{t("Ten years, one well", "دس سال، ایک کنواں")}</h1>
            <p className="mt-5 max-w-xl text-lg text-soft">
              {t("Farm one real district from 2010 to 2019. Choose your crops, run the pump and keep your family fed. Your neighbours drink from the same ground.", "2010 سے 2019 تک ایک اصل ضلع میں کھیتی کریں۔ فصل چنیں، پمپ چلائیں اور گھر والوں کا پیٹ بھریں۔ پڑوسی بھی اسی زمین کا پانی نکالتے ہیں۔")}
            </p>
            <div className="mt-8 max-w-xl rounded-2xl bg-sky p-5 sm:p-6">
              <label className="label" htmlFor="where">{t("Your district", "آپ کا ضلع")}</label>
              <select id="where" className="field text-lg font-semibold" value={d.slug} onChange={(e) => setPicked(e.target.value)}>
                {districts.map((x) => <option key={x.slug} value={x.slug}>{place(x)}</option>)}
              </select>
              <p className="mt-4 min-h-[5.2em]">
                {cm < -15
                  ? t(`Hard. From 2009 to 2019 the satellites saw ${place(d)} lose ${Math.abs(cm).toFixed(0)} cm of water.`, `مشکل۔ 2009 سے 2019 تک ${place(d)} میں ${Math.abs(cm).toFixed(0)} سینٹی میٹر پانی کم ہوا۔`)
                  : cm < -6
                    ? t(`Fair. From 2009 to 2019 the satellites saw ${place(d)} lose ${Math.abs(cm).toFixed(0)} cm of water.`, `درمیانہ۔ 2009 سے 2019 تک ${place(d)} میں ${Math.abs(cm).toFixed(0)} سینٹی میٹر پانی کم ہوا۔`)
                    : t(`Gentler. From 2009 to 2019 the water under ${place(d)} changed by only ${signed(cm, 0)} cm.`, `آسان۔ 2009 سے 2019 تک ${place(d)} کا پانی صرف ${Math.abs(cm).toFixed(0)} سینٹی میٹر بدلا۔`)}{" "}
                {t(`Rain there is about ${Math.round(meanRain(d))} mm a year.`, `یہاں سال میں تقریباً ${Math.round(meanRain(d))} ملی میٹر بارش ہوتی ہے۔`)}
                {score ? <b className="block">{t(`Your best here: ${score}`, `یہاں آپ کا بہترین اسکور: ${score}`)}</b> : null}
              </p>
              <button className="btn mt-4 w-full text-lg sm:w-auto sm:px-8" onClick={() => begin(d)}>{t("Start farming", "کھیتی شروع کریں")}</button>
            </div>
          </div>
          <figure>
            <svg viewBox="-4 10 540 935" className="mx-auto h-[420px] w-full md:h-[610px]" aria-hidden>
              {outlines.map(({ slug, d: path }) => {
                const own = districts.find((x) => x.slug === slug);
                return (
                  <path
                    key={slug} d={path} strokeWidth={slug === d.slug ? 5 : 1.6} stroke={slug === d.slug ? "#1b1f3b" : "#fff"} strokeLinejoin="round"
                    fill={own ? (slug === d.slug ? "#1746d1" : shade(realChange(own))) : "#edf1f7"}
                    className={own ? "cursor-pointer hover:opacity-80" : ""} onClick={own ? () => setPicked(slug) : undefined}
                  />
                );
              })}
            </svg>
            <figcaption className="mt-3 text-center text-[.95rem] text-soft">{t("Tap a district. Darker lost more water. Hill districts in grey are not in the game.", "ضلع پر ٹیپ کریں۔ گہرا رنگ یعنی زیادہ پانی کم ہوا۔ پہاڑی اضلاع کھیل میں نہیں ہیں۔")}</figcaption>
          </figure>
        </div>
      </section>
    );
  }

  if (stage === "end" && last) {
    return (
      <section ref={box} tabIndex={-1} className="!outline-none">
        <TheEnd state={state} d={d} score={last.score} best={last.best} name={place(d)} again={() => begin(d)} another={another} choose={() => setStage("pick")} />
      </section>
    );
  }

  return (
    <section ref={box} tabIndex={-1} className="bg-paper pb-10 !outline-none">
      <h1 className="sr-only">{t("Ten years, one well", "دس سال، ایک کنواں")}</h1>
      <div className="wrap flex flex-wrap items-center gap-x-7 gap-y-1 py-2.5">
        <p className="flex items-baseline gap-2.5 font-head"><span className="text-3xl font-bold tabular-nums sm:text-4xl">{year}</span><span className="font-word text-lg">{place(d)}</span></p>
        <ol className="hidden gap-1.5 sm:flex" aria-hidden>
          {Array.from({ length: YEARS }, (_, i) => <li key={i} className={`h-2.5 w-5 rounded-full ${i < state.turn ? "bg-water" : i === state.turn ? "bg-sand" : "bg-line"}`} />)}
        </ol>
        <p className="ms-auto flex items-baseline gap-1.5"><b className={`font-head text-3xl tabular-nums ${state.coins < 0 ? "text-clay" : ""}`} dir="ltr">{state.coins < 0 ? `−${-state.coins}` : state.coins}</b> {t("coins", "سکے")}</p>
        <p className="hidden items-baseline gap-1.5 sm:flex"><b className="font-head text-3xl tabular-nums">{state.log.filter((l) => l.fed).length}/{state.turn}</b> {t("years fed from the farm", "سال گھر کا اناج")}</p>
      </div>

      <div className="relative" dir="ltr">
        <Scene
          view={view} className="h-[330px] sm:h-[440px]"
          label={t(`Your farm in ${year}. Water ${Math.round(state.level)} feet down, bore ${state.bore} feet deep.`, `${year} میں آپ کا کھیت۔ پانی ${Math.round(state.level)} فٹ نیچے، بور ${state.bore} فٹ گہرا۔`)}
          onTap={running ? undefined : (x, w) => { const f = fields(w); const i = f.x.findIndex((a) => x >= a && x < a + f.size); if (i >= 0) setField(i); }}
        />
        {motion && !running && log && (
          <div key={state.turn} className="pointer-events-none absolute inset-0" aria-hidden>
            {log.plots.map((c, i) => (
              <b key={i} className="coin-pop absolute top-[12%] grid min-w-9 place-items-center rounded-full bg-sand px-2 font-head text-lg text-deep" style={{ left: `${19 + i * 12.6 + (i > 1 ? 4 : 0)}%`, animationDelay: `${i * 90}ms` }}>+{Math.round(CROPS[c].pays * log.yields[i])}</b>
            ))}
          </div>
        )}
      </div>

      <div className="wrap">
        <p role="status" className="flex min-h-[5.6em] items-center border-b border-line py-3 text-[1.02rem] sm:min-h-[4.4em]">
          <span>{running ? sky(d.rain[state.turn], meanRain(d), t) : log ? <Told log={log} before={state.log.at(-2)} pump={power} t={t} /> : t(`It is ${year}. Tap a field to change its crop, set the pump, then run the year. The dashed line is where the satellites saw the real water.`, `یہ ${year} ہے۔ فصل بدلنے کے لیے کھیت پر ٹیپ کریں، پمپ کے گھنٹے چنیں، پھر سال چلائیں۔ ٹوٹی لکیر اصل پانی دکھاتی ہے جو سیٹلائٹ نے دیکھا۔`)}</span>
        </p>

        <fieldset disabled={running} className="grid min-w-0 gap-x-10 gap-y-6 pt-5 transition-opacity disabled:opacity-60 lg:grid-cols-[1fr_1fr_1.55fr]">
          <legend className="sr-only">{t("Plan the year", "سال کا منصوبہ")}</legend>
          <div>
            <h2 className="!text-xl">{t("Your fields", "آپ کے کھیت")}</h2>
            <div className="mt-3 grid grid-cols-4 gap-2" dir="ltr">
              {state.plots.map((c, i) => (
                <button key={i} onClick={() => setField(i)} aria-label={t(`Field ${i + 1}: ${CROP_NAMES[c][0]}. Change crop`, `کھیت ${i + 1}: ${CROP_NAMES[c][1]}۔ فصل بدلیں`)} className="grid cursor-pointer justify-items-center rounded-xl bg-sky px-1 pt-2 pb-1.5 text-[.95rem] font-semibold hover:bg-[#e2ebf9]">
                  <Plant crop={c} className="h-14" />
                  <span lang={lang}>{say(CROP_NAMES[c])}</span>
                </button>
              ))}
            </div>
            <p className="mt-2 text-[.95rem] text-soft">{t(`Seed and care cost ${cropCost} coins.`, `بیج اور دیکھ بھال: ${cropCost} سکے۔`)}</p>
          </div>

          <div>
            <h2 className="flex items-baseline justify-between gap-3 !text-xl">
              <label htmlFor="hours">{t("Hours of pumping a day", "روزانہ پمپ کے گھنٹے")}</label>
              <span className="text-3xl tabular-nums">{state.hours}</span>
            </h2>
            <div className="relative mt-3" dir="ltr">
              <div className="absolute inset-x-[13px] top-0 h-7" aria-hidden>
                <span className="absolute top-1/2 h-3 -translate-y-1/2 rounded-full bg-water/25" style={{ left: `${(need[0] / MAX_HOURS) * 100}%`, width: `max(12px, ${((Math.min(MAX_HOURS, need[1]) - Math.min(MAX_HOURS, need[0])) / MAX_HOURS) * 100}%)` }} />
                {state.deal && <span className="absolute -top-1 h-9 w-[3px] rounded bg-clay" style={{ left: `${(limit / MAX_HOURS) * 100}%` }} />}
              </div>
              <input id="hours" className="hours relative" type="range" min={0} max={MAX_HOURS} step={1} value={state.hours} onChange={(e) => setState({ ...state, hours: Number(e.target.value) })} />
            </div>
            <p className="mt-1.5 text-[.95rem] text-soft">
              {need[0] === need[1] ? t(`These crops need about ${need[0]} hours.`, `ان فصلوں کو تقریباً ${need[0]} گھنٹے چاہئیں۔`) : t(`These crops need ${need[0]} hours in a wet year and ${need[1]} in a dry one.`, `ان فصلوں کو بارش والے سال ${need[0]} اور خشک سال ${need[1]} گھنٹے چاہئیں۔`)}{" "}
              {t(`Power costs ${pumpCost} coins.`, `بجلی کا خرچ ${pumpCost} سکے۔`)}
            </p>
            {power < 1 && <p className="mt-2 rounded-lg bg-[#f5c400] px-3 py-1.5 font-semibold">{power === 0 ? t("Your well is dry. Dig deeper.", "آپ کا کنواں خشک ہے۔ بور گہرا کریں۔") : t(`The water is near the end of your bore. The pump gives ${Math.round(power * 100)}%.`, `پانی بور کے سرے کے قریب ہے۔ پمپ ${Math.round(power * 100)} فیصد پانی دے رہا ہے۔`)}</p>}
            {state.deal && <p className={`mt-2 rounded-lg px-3 py-1.5 font-semibold ${state.hours > limit ? "bg-clay text-white" : "bg-sky"}`}>{state.hours > limit ? t(`Over the ${limit} hour limit. The neighbours will leave the deal.`, `آپ ${limit} گھنٹے کی حد سے اوپر ہیں۔ پڑوسی معاہدہ چھوڑ دیں گے۔`) : t(`Village limit: ${limit} hours. ${state.joined} of 3 neighbours keep it.`, `گاؤں کی حد: ${limit} گھنٹے۔ 3 میں سے ${state.joined} پڑوسی شامل ہیں۔`)}</p>}
          </div>

          <div>
            <h2 className="!text-xl">{t("Spend on the farm", "کھیت پر خرچ کریں")}</h2>
            <ul className="mt-3 grid gap-2 sm:grid-cols-2">
              {ORDER.map((item) => {
                const can = canBuild(state, item);
                return (
                  <li key={item} className={item === "deal" ? "sm:col-span-2" : ""}>
                    <button
                      onClick={() => setState(build(state, item))} disabled={can !== "ok"}
                      className={`flex h-full w-full items-center gap-3 rounded-xl px-3 py-2 text-start enabled:cursor-pointer enabled:hover:bg-[#e2ebf9] ${can === "have" ? "bg-water text-white" : item === "deal" ? "bg-[#fbeeda] disabled:text-soft" : "bg-sky disabled:text-soft"}`}
                    >
                      <svg viewBox="0 0 24 24" className="size-8 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={ITEMS[item].icon} /></svg>
                      <span className="grow leading-snug">
                        <b className="block">{say(ITEMS[item].name)}</b>
                        <span className="block text-[.9rem]">{can === "wait" ? t("They do not trust you yet. Ask again later.", "ابھی انہیں آپ پر بھروسا نہیں۔ بعد میں پوچھیں۔") : say(ITEMS[item].does)}</span>
                      </span>
                      <b className="font-head text-xl tabular-nums">{can === "have" ? <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="3" aria-label={t("Done", "ہو گیا")}><path d="M3 11l5 5L17 4" /></svg> : can === "deepest" ? "" : price(state, item)}</b>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        </fieldset>

        <div className="sticky bottom-0 z-10 -mx-5 mt-5 flex flex-wrap items-center gap-x-5 gap-y-1 border-t border-line bg-paper px-5 py-3">
          <button className="btn min-w-44 grow text-lg sm:grow-0 sm:px-9" onClick={running ? () => finish() : go}>{running ? t("Skip ahead", "آگے چلیں") : t(`Run ${year}`, `${year} چلائیں`)}</button>
          <p className="text-[.95rem] text-soft">{t(`This year will cost ${cropCost + pumpCost + HOME} coins, with ${HOME} for the home.`, `اس سال کا خرچ ${cropCost + pumpCost + HOME} سکے، جس میں ${HOME} گھر کے ہیں۔`)}</p>
        </div>
        <p className="mt-3 max-w-3xl text-[.92rem] text-soft"><Simplified t={t} /></p>
        <MotionSwitch className="-ms-2 text-soft" />
      </div>

      <dialog ref={sheet} onClose={() => setField(null)} onClick={(e) => { if (e.target === e.currentTarget) e.currentTarget.close(); }} aria-labelledby="crop-title" className="m-auto w-[min(640px,100%-1.5rem)] rounded-2xl bg-paper p-5 text-ink backdrop:bg-deep/60 sm:p-7">
        {field !== null && (
          <>
            <h2 id="crop-title" className="!text-2xl">{t(`What will field ${field + 1} grow?`, `کھیت ${field + 1} میں کیا اگائیں گے؟`)}</h2>
            <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
              {CROP_IDS.map((c) => (
                <button
                  key={c} aria-pressed={state.plots[field] === c}
                  onClick={() => { setState({ ...state, plots: state.plots.map((old, i) => (i === field ? c : old)) }); sheet.current?.close(); }}
                  className={`flex cursor-pointer items-end gap-1.5 rounded-xl p-2.5 text-start ${state.plots[field] === c ? "bg-water text-white" : "bg-sky hover:bg-[#e2ebf9]"}`}
                >
                  <Plant crop={c} className="h-14 shrink-0 sm:h-16" />
                  <span className="leading-snug">
                    <b className="block">{say(CROP_NAMES[c])}</b>
                    <span className="block text-[.9rem] tabular-nums">{t(`${CROPS[c].need} mm water`, `${CROPS[c].need} ملی میٹر پانی`)}</span>
                    <span className="block text-[.9rem] tabular-nums">{t(`+${CROPS[c].pays} coins`, `${CROPS[c].pays} سکے آمدن`)}</span>
                  </span>
                </button>
              ))}
            </div>
            <p className="mt-4 text-[.95rem] text-soft">{t(`Pulses, wheat, maize and rice also feed your home. Without any of them you buy food for ${BUY_FOOD} coins.`, `دالیں، گندم، مکئی اور دھان گھر کا پیٹ بھی بھرتے ہیں۔ ان کے بغیر ${BUY_FOOD} سکے کا اناج خریدنا پڑے گا۔`)}</p>
            <form method="dialog" className="mt-4"><button className="btn btn-quiet">{t("Close", "بند کریں")}</button></form>
          </>
        )}
      </dialog>
    </section>
  );
}

type Say = (en: string, ur: string) => string;
const sky = (rain: number, usual: number, t: Say) =>
  rain < usual * 0.9 ? t(`A dry year: ${rain} mm of rain. Watch the water.`, `خشک سال: ${rain} ملی میٹر بارش۔ پانی کو دیکھیں۔`)
    : rain > usual * 1.1 ? t(`A wet year: ${rain} mm of rain. Watch the water.`, `اچھی بارش کا سال: ${rain} ملی میٹر۔ پانی کو دیکھیں۔`)
      : t(`An ordinary year: ${rain} mm of rain. Watch the water.`, `عام سال: ${rain} ملی میٹر بارش۔ پانی کو دیکھیں۔`);

function Told({ log, before, pump, t }: { log: YearLog; before?: YearLog; pump: number; t: Say }) {
  const fell = log.level - log.before;
  const ft = Math.abs(fell).toFixed(1);
  const news = log.broke
    ? t("You pumped over the limit, so the neighbours left the deal.", "آپ نے حد سے زیادہ پمپ کیا، اس لیے پڑوسیوں نے معاہدہ چھوڑ دیا۔")
    : log.dry
      ? t("Your well ran dry. Dig deeper or the crops will fail again.", "آپ کا کنواں خشک ہو گیا۔ بور گہرا کریں ورنہ فصل پھر خراب ہوگی۔")
      : log.neighbourDry.length
        ? t("A neighbour's well went dry. They are digging deeper.", "ایک پڑوسی کا کنواں خشک ہو گیا۔ وہ گہرا بور کر رہے ہیں۔")
        : !log.fed
          ? t("No food crop came in, so you bought food.", "کھانے کی فصل نہیں ہوئی، اس لیے اناج خریدنا پڑا۔")
          : log.joined > (before?.joined ?? 0)
            ? t(`${log.joined} of 3 neighbours kept the limit with you.`, `حد ماننے والے پڑوسی: 3 میں سے ${log.joined}۔`)
            : pump < 1 ? t("The water is close to the end of your bore.", "پانی آپ کے بور کے سرے کے قریب ہے۔") : "";
  return (
    <>
      <b>{log.year}:</b>{" "}
      {t(`${log.rain} mm of rain. The crops got ${Math.round(log.share * 100)}% of their water. You earned ${log.earned} and spent ${log.spent}. The water ${fell > 0 ? "fell" : "rose"} ${ft} ft.`, `${log.rain} ملی میٹر بارش۔ فصلوں کو ${Math.round(log.share * 100)} فیصد پانی ملا۔ آمدن ${log.earned}، خرچ ${log.spent}۔ پانی ${ft} فٹ ${fell > 0 ? "نیچے گیا" : "اوپر آیا"}۔`)}{" "}
      <b>{news}</b>
    </>
  );
}

function Simplified({ t }: { t: Say }) {
  return (
    <>
      {t("Simplified for play: coins, prices, bore depths, neighbours, one crop a year in each field, and 1 cm of water moving the level 1 ft. Real: the rain and the dashed satellite line. Crop water needs follow", "کھیل کے لیے آسان کیا گیا: سکے، قیمتیں، بور کی گہرائی، پڑوسی، سال میں ایک فصل، اور 1 سینٹی میٹر پانی سے سطح کا 1 فٹ بدلنا۔ اصل: بارش اور سیٹلائٹ کی ٹوٹی لکیر۔ فصلوں کے پانی کی ضرورت")}{" "}
      <a className="text-water underline" href="https://www.fao.org/4/s2022e/s2022e02.htm">FAO</a>{" "}
      {t("figures.", "کے مطابق ہے۔")} <a className="text-water underline" href="#rules">{t("How the game counts", "کھیل کا حساب")}</a>
    </>
  );
}

function TheEnd({ state, d, score, best, name, again, another, choose }: { state: State; d: GameDistrict; score: number; best: number; name: string; again: () => void; another: () => void; choose: () => void }) {
  const { t } = useLang();
  const r = result(state, d);
  const real = realChange(d);
  const cm = (v: number) => Math.abs(v).toFixed(0);
  const title = {
    both: t("The well still runs, and so does the farm", "کنواں بھی چل رہا ہے اور کھیت بھی"),
    water: t("You kept the water, with little to spare", "پانی بچ گیا، پیسے کم رہے"),
    money: t("Full pockets, falling water", "جیب بھری، پانی گرتا ہوا"),
    neither: t("Ten hard years", "دس مشکل سال"),
    debt: t(`The farm was sold in ${state.log.at(-1)!.year}`, `${state.log.at(-1)!.year} میں کھیت بک گیا`),
  }[r.ending];
  const full = state.log.length === YEARS;
  return (
    <div className="bg-paper pb-12">
      <div className="wrap grid gap-x-12 gap-y-6 pt-9 pb-7 md:grid-cols-[1.5fr_1fr] md:items-end">
        <div>
          <h1 className="text-[clamp(2.1rem,4.6vw,3.7rem)]">{title}</h1>
          <p className="mt-4 max-w-2xl text-lg text-soft">
            {full
              ? r.saved >= 1
                ? t(`Farming as usual ends where the satellites saw ${name} end: ${signed(real, 0)} cm of water from 2009 to 2019. You ended at ${signed(r.water, 0)} cm, so your village kept ${cm(r.saved)} cm more.`, `عام طریقے سے ${name} کا پانی 2009 سے 2019 تک ${cm(real)} سینٹی میٹر ${real < 0 ? "کم ہوا" : "بڑھا"}۔ آپ کے گاؤں نے اس سے ${cm(r.saved)} سینٹی میٹر زیادہ پانی بچایا۔`)
                : t(`The satellites saw ${name} change by ${signed(real, 0)} cm of water from 2009 to 2019. Your village ended at ${signed(r.water, 0)} cm. ${r.saved < -1 ? `That is ${cm(r.saved)} cm worse.` : "That is about the same."}`, `2009 سے 2019 تک ${name} کا پانی ${cm(real)} سینٹی میٹر ${real < 0 ? "کم ہوا" : "بڑھا"}۔ آپ کے گاؤں کا پانی ${cm(r.water)} سینٹی میٹر ${r.water < 0 ? "کم ہوا" : "بڑھا"}۔`)
              : t("You owed more than the farm could pay back. A dry well earns nothing, so watch the end of the bore.", "قرض اتنا بڑھا کہ کھیت ادا نہ کر سکا۔ خشک کنواں کچھ نہیں کماتا، اس لیے بور کی گہرائی پر نظر رکھیں۔")}
          </p>
        </div>
        <dl className="grid grid-cols-3 gap-4">
          {([[score, t("score", "اسکور")], [state.coins < 0 ? `−${-state.coins}` : state.coins, t("coins", "سکے")], [`${r.fedYears}/${state.log.length}`, t("years fed", "سال اناج")]] as const).map(([n, label], i) => (
            <div key={label}><dd dir="ltr" className={`font-head text-4xl font-bold tabular-nums ${i ? "" : "text-water"}`}>{n}</dd><dt className="text-[.95rem] text-soft">{label}</dt></div>
          ))}
        </dl>
      </div>
      <TenYears log={state.log} d={d} name={name} />
      <div className="wrap">
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <button className="btn px-7 text-lg" onClick={another}>{t("Play another district", "دوسرا ضلع کھیلیں")}</button>
          <button className="btn btn-quiet" onClick={again}>{t(`Try ${name} again`, `${name} دوبارہ کھیلیں`)}</button>
          <button className="btn btn-quiet" onClick={choose}>{t("Choose on the map", "نقشے سے چنیں")}</button>
          <p className="text-soft">{score >= best ? t("Your best here so far, kept on this device.", "یہاں آپ کا بہترین اسکور، اسی ڈیوائس میں محفوظ۔") : t(`Your best here is ${best}.`, `یہاں آپ کا بہترین اسکور ${best} ہے۔`)}</p>
        </div>
        <p className="mt-6 max-w-3xl text-[.92rem] text-soft"><Simplified t={t} /></p>
      </div>
    </div>
  );
}
