"use client";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { noteOf } from "@/lib/blocks";
import {
  DEEPEST, FOOT, LEAK, LEAK_LINED, MOST, PIT_DEEPEST, PLANTS, SHALLOWEST, STEP, TALL, TOO_SALTY, Village, WIDE, YEAR, addHole, begin, feet, moveHole, removeHole, setCrop, setRate, thirst,
  type Place, type Plan,
} from "@/lib/under";
import { OPEN, PUZZLES, daily, score } from "@/lib/villages";
import { useLang } from "./Lang";
import { MotionSwitch, useMotion } from "./Motion";
import { Plant } from "./Plant";
import { Drops, UnderEnd } from "./UnderEnd";
import { UnderCanvas } from "./UnderCanvas";
import { skyOf } from "./under-draw";
import { CROP_WORDS, STORIES, TITLES, goalWords } from "./under-words";
import { WaterSound } from "./water-sound";

type Chosen = { what: "wells" | "pits" | "field" | "canal"; id: number };
type Reading = ReturnType<typeof read>;
type Best = { drops?: Record<string, number>; daily?: Record<string, number> };
const KEY = "aquatrace-under", DAYS_A_SECOND = 50;
const listeners = new Set<() => void>();
const watch = (fn: () => void) => { listeners.add(fn); return () => void listeners.delete(fn); };
const stored = () => { try { return localStorage.getItem(KEY) ?? "{}"; } catch { return "{}"; } };
const keep = (next: Best) => { try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* private window: play on without saving */ } listeners.forEach((fn) => fn()); };
const today = () => Math.floor((Date.now() + 5 * 3600e3) / 864e5); // the day in Pakistan

function read(v: Village) {
  return {
    day: v.day, share: Math.min(1, ...v.shares), dryDays: v.dryDays, harvest: v.harvest, deep: v.deep, saltDays: v.saltDays, fell: v.fell, given: v.given, wanted: v.wanted, salty: v.salty,
    handDry: v.hands.some((h) => h.dry), handLeft: v.marks.length ? v.marks[v.marks.length - 1].hand : 99, wells: v.mine.map((m) => ({ rate: m.rate, dry: m.dry, salt: m.salt })), raining: v.raining,
    others: v.place.others.map((o) => v.day - o.from), canal: v.canalFlows(), leaking: v.leaking, reached: v.place.goals.map((g) => v.reached(g)),
  };
}
const small = "shrink-0 whitespace-nowrap min-h-11 min-w-11 cursor-pointer rounded-full bg-white px-3.5 sm:px-4 font-semibold text-ink shadow-[inset_0_0_0_1.5px_var(--color-line)] enabled:hover:bg-[#e9eff9] disabled:cursor-default disabled:text-[#6b718c] aria-pressed:bg-deep aria-pressed:text-white";

/** A slice of ground to play with: the water in it follows the equations in lib/ground.ts. */
export function UnderGame() {
  const { t, lang } = useLang(), motion = useMotion();
  const [place, setPlace] = useState<Place>(PUZZLES[0]);
  const [plan, setPlan] = useState<Plan>(() => begin(PUZZLES[0]));
  const [v, setV] = useState(() => new Village(PUZZLES[0]));
  const [stage, setStage] = useState<"plan" | "run" | "pause" | "end">("plan");
  const [fast, setFast] = useState(false), [heard, setHeard] = useState(false), [touched, setTouched] = useState(false);
  const [chosen, setChosen] = useState<Chosen | null>({ what: "wells", id: 1 });
  const [now, setNow] = useState<Reading>(() => read(v));
  const [ghost, setGhost] = useState<number | null>(null), [short, setShort] = useState(false);
  const [box, setBox] = useState({ w: 0, h: 0 });
  const list = useRef<HTMLDialogElement>(null), end = useRef<HTMLDialogElement>(null), sound = useRef<WaterSound | null>(null);
  const held = useRef<{ x: number; y: number; plan: Plan; what: "wells" | "pits"; id: number; tip: boolean; to: number } | null>(null);
  const best = useSyncExternalStore(watch, stored, () => "{}");
  const record = useMemo(() => JSON.parse(best) as Best, [best]);
  const open = place.id === "open", running = stage === "run", begun = stage !== "plan", rtl = lang === "ur";
  const say = (p: [string, string]) => t(p[0], p[1]);

  const aim = place.goals.find((g) => g.kind === "table"), aimAt = aim?.kind === "table" ? aim.deep : null;
  const words = {
    dry: t("dry", "خشک"), salty: t("salty", "کھارا"), clay: t("clay", "چکنی مٹی"), coarse: t("coarse sand", "موٹی ریت"), before: t("water at the start", "شروع کا پانی"),
    goal: aimAt ? t(`goal ${Math.round(feet(aimAt))} ft`, `ہدف ${Math.round(feet(aimAt))} فٹ`) : "", canal: t("canal", "نہر"), rtl,
  };
  const done = (from: Village, by: Plan) => {
    setStage("end"); setNow(read(from));
    const old = JSON.parse(stored()) as Best;
    if (place.id === "daily") { const day = String(today()), s = score(from).total; keep({ ...old, daily: { [day]: Math.max(s, old.daily?.[day] ?? -9999) } }); }
    else { const d = from.drops(by); if (d) keep({ ...old, drops: { ...old.drops, [place.id]: Math.max(d, old.drops?.[place.id] ?? 0) } }); }
    end.current?.showModal();
  };
  const live = useRef({ v, plan, place, running, fast, motion, chosen, ghost, aimAt, words, heard, done });
  useEffect(() => { live.current = { v, plan, place, running, fast, motion, chosen, ghost, aimAt, words, heard, done }; });

  const clock = useRef({ owed: 0, told: 0, drop: 0, of: v });
  const frame = (dt: number, time: number) => {
    const l = live.current, c = clock.current;
    let went = 0;
    if (c.of !== l.v) { c.of = l.v; c.owed = 0; }
    if (l.running && !l.v.over) {
      c.owed = Math.min(c.owed + dt * DAYS_A_SECOND * (l.fast ? 3 : 1), STEP * 5);
      while (c.owed >= STEP && !l.v.over) { l.v.step(l.plan); c.owed -= STEP; went += STEP; }
      const beat = Math.floor(l.v.day / 60);
      if (l.heard && beat !== c.drop) { c.drop = beat; sound.current?.drop(noteOf(-feet(l.v.fell) * 1.4), 0.9); }
      if (l.v.over) l.done(l.v, l.plan);
      else if (time - c.told > 160) { c.told = time; setNow(read(l.v)); }
    }
    return { went, look: { v: l.v, plan: l.plan, place: l.place, still: !l.motion, running: l.running, chosen: l.chosen, ghost: l.ghost, grips: true, goal: l.aimAt, words: l.words } };
  };
  useEffect(() => () => sound.current?.close(), []);

  /** Puts the clock back to the first day. */
  const rewind = (to: Place, by: Plan, stageNow: "plan" | "run") => {
    const next = new Village(to), cost = [...by.wells, ...by.pits].reduce((s, w) => s + feet(w.deep), 0);
    setPlace(to); setPlan({ ...by, spent: cost }); setV(next); setNow(read(next)); setStage(stageNow); setGhost(null); setShort(false);
    end.current?.close(); list.current?.close();
  };
  const enter = (to: Place) => { rewind(to, begin(to), to.id === "open" ? "run" : "plan"); setChosen({ what: "wells", id: to.start.wells[0].id }); };
  const change = (next: Plan) => { setTouched(true); setShort(false); setPlan(next); };
  /** Holes cost drilling, so a refused one says why. */
  const dig = (next: Plan, from: Plan) => { if (next !== from) change(next); else setShort(!open); };

  useEffect(() => { if (!short) return; const timer = setTimeout(() => setShort(false), 2600); return () => clearTimeout(timer); }, [short]);

  const inPlace = { x: (m: number) => `${(m / WIDE) * 100}%`, y: (d: number) => skyOf(box.h) + (d / TALL) * (box.h - skyOf(box.h)) };
  const press = (e: React.PointerEvent, what: "wells" | "pits", id: number, tip: boolean) => {
    if (stage === "end") return;
    e.currentTarget.setPointerCapture(e.pointerId); setChosen({ what, id });
    held.current = { x: e.clientX, y: e.clientY, plan, what, id, tip, to: plan[what].find((q) => q.id === id)!.x };
  };
  const drag = (e: React.PointerEvent) => {
    const from = held.current;
    if (!from) return;
    const hole = from.plan[from.what].find((q) => q.id === from.id)!, dx = ((e.clientX - from.x) / box.w) * WIDE, dy = ((e.clientY - from.y) / (box.h - skyOf(box.h))) * TALL;
    if (Math.hypot(e.clientX - from.x, e.clientY - from.y) < 4) return;
    if (begun && !open) {
      // Once the clock runs, moving means a whole new bore, so it is drilled when the finger lifts.
      if (from.tip) { const next = moveHole(plan, place, from.what, from.id, hole.x, hole.deep + dy, true); if (next !== plan) change(next); }
      else { from.to = Math.min(WIDE - 8, Math.max(8, hole.x + dx)); setGhost(Math.abs(dx) > 6 ? from.to : null); }
    } else { const next = moveHole(from.plan, place, from.what, from.id, hole.x + dx, from.tip ? hole.deep + dy : hole.deep, false); change(next); }
  };
  const drop = () => {
    const from = held.current;
    held.current = null;
    if (from && ghost !== null) { const hole = plan[from.what].find((q) => q.id === from.id); if (hole) dig(moveHole(plan, place, from.what, from.id, ghost, hole.deep, true), plan); }
    setGhost(null);
  };
  const nudge = (what: "wells" | "pits", id: number, dx: number, dy: number) => {
    const hole = plan[what].find((q) => q.id === id);
    if (!hole || stage === "end") return;
    let next = plan;
    // Skip over whatever stands in the way.
    for (let n = 1; n < 12 && next === plan; n++) { next = moveHole(plan, place, what, id, hole.x + dx * n, hole.deep + dy, begun && !open); if (!dx) break; if (next !== plan && next[what].find((q) => q.id === id)!.x === hole.x) next = plan; }
    dig(next, plan);
  };
  const keys = (e: React.KeyboardEvent, what: "wells" | "pits", id: number) => {
    const by = ({ ArrowLeft: [-5, 0], ArrowRight: [5, 0], ArrowUp: [0, -5 * FOOT], ArrowDown: [0, 5 * FOOT] } as Record<string, [number, number]>)[e.key];
    if (by) { e.preventDefault(); setChosen({ what, id }); nudge(what, id, ...by); }
  };
  const add = (what: "wells" | "pits") => {
    const spots = [100, 300, 200, 60, 340], next = addHole(plan, place, what, spots[(plan.wells.length + plan.pits.length) % 5], what === "wells" ? Math.min(DEEPEST, place.level + 9) : 6);
    if (next !== plan) setChosen({ what, id: next[what][next[what].length - 1].id });
    dig(next, plan);
  };
  const listen = () => { if (!heard && !sound.current) { try { sound.current = new WaterSound(); } catch { return; } } setHeard(!heard); };
  const go = () => { if (stage === "end") return end.current?.showModal(); setStage(running ? "pause" : "run"); setTouched(true); };

  const well = chosen?.what === "wells" ? plan.wells.find((w) => w.id === chosen.id) : undefined, pit = chosen?.what === "pits" ? plan.pits.find((w) => w.id === chosen.id) : undefined;
  const need = plan.crops.reduce((s, c) => s + thirst(c), 0), set = plan.wells.reduce((s, w) => s + w.rate, 0) + (plan.lined && now.canal ? ((LEAK - LEAK_LINED) * 400) / 3 : 0);
  const gives = well ? now.wells[plan.wells.indexOf(well)] : undefined, left = place.budget - plan.spent, index = PUZZLES.findIndex((p) => p.id === place.id);
  const news = (): string => {
    if (now.others.some((d) => d >= 0 && d < 70)) return t("The neighbour's tubewell is running now.", "پڑوسی کا ٹیوب ویل اب چل رہا ہے۔");
    if (now.handDry) return t("The hand pump is dry. The family has no water.", "نلکا خشک ہے۔ گھر والوں کے پاس پانی نہیں۔");
    if (now.given > 1 && now.salty > TOO_SALTY) return t("Salty water has come up. Pump less, spread it out, or stay higher.", "کھارا پانی اوپر آ گیا۔ کم پمپ کریں، کنویں پھیلائیں، یا کم گہرائی رکھیں۔");
    if (now.wells.some((w, i) => w.dry && plan.wells[i]?.rate > 0)) return t("A well has run dry. Drill deeper or move it.", "ایک کنواں خشک ہو گیا۔ گہرا کریں یا جگہ بدلیں۔");
    if (now.wanted > 1 && now.given < now.wanted * 0.9) return t(`The fields are thirsty. They need ${Math.round(now.wanted)} and get ${Math.round(now.given)}.`, `کھیت پیاسے ہیں۔ ضرورت ${Math.round(now.wanted)}، مل رہا ہے ${Math.round(now.given)}۔`);
    if (place.canal && !now.canal && now.day < (place.canal.dryFrom ?? 0) + 150) return t("The canal is empty. Everyone lives from the ground now.", "نہر خالی ہے۔ اب سب زمین کے پانی پر ہیں۔");
    if (now.handLeft < 0.8 && place.hands.length) return t("The water is close to the end of the hand pump.", "پانی نلکے کے سرے کے قریب ہے۔");
    if (now.raining > 2) return t("The monsoon is here. Watch what sinks in.", "برسات ہے۔ دیکھیں کتنا پانی نیچے جاتا ہے۔");
    return t("The fields have water. Watch the dip around each well.", "کھیتوں کو پانی مل رہا ہے۔ ہر کنویں کے گرد جھکاؤ دیکھیں۔");
  };
  const holeName = (what: "wells" | "pits", id: number) => what === "wells" ? t(`Well ${plan.wells.findIndex((w) => w.id === id) + 1}`, `کنواں ${plan.wells.findIndex((w) => w.id === id) + 1}`) : t("Recharge pit", "ریچارج گڑھا");
  const year = Math.min(place.years, Math.floor(now.day / YEAR) + 1), ticks = Math.min(1, now.day / (place.years * YEAR));

  return (
    <section className={`flex ${rtl ? "h-[calc(100svh-7.6rem)]" : "h-[calc(100svh-6.9rem)]"} min-h-[610px] flex-col bg-paper sm:h-[calc(100svh-4.4rem)] sm:min-h-[600px]`}>
      <div className="wrap flex flex-wrap items-center gap-x-3 pt-1 sm:gap-x-5 sm:pt-2">
        <h1 className="sr-only">{t("Under the village", "گاؤں کے نیچے")}</h1>
        <button className="-ms-2 flex min-h-11 cursor-pointer items-center gap-2 rounded-lg px-2 hover:bg-sky" onClick={() => list.current?.showModal()} aria-haspopup="dialog">
          <span className="font-word font-head text-[1.12rem] font-bold sm:text-[1.6rem]">{say(TITLES[place.id])}</span>
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden><path d="M3 5.5l5 5 5-5" /></svg>
        </button>
        <p className="ms-auto font-semibold tabular-nums">{open ? t(`Year ${Math.floor(now.day / YEAR) + 1}`, `سال ${Math.floor(now.day / YEAR) + 1}`) : t(`Year ${year} of ${place.years}`, `سال ${year}/${place.years}`)}</p>
      </div>
      <p role="status" className="wrap flex min-h-[4.2em] items-center text-[.95rem] leading-snug sm:min-h-[2.2em] sm:text-base" style={rtl ? { lineHeight: 1.9 } : undefined}>{short ? t("There is not enough drilling left for that.", "اتنی گہرائی کے لیے بورنگ باقی نہیں۔") : begun && stage !== "end" ? news() : say(STORIES[place.id])}</p>

      <div className="relative min-h-0 flex-1 overflow-hidden bg-clay" dir="ltr">
        <UnderCanvas frame={frame} onSize={(w, h) => setBox({ w, h })} label={t(`The ground under the village cut open. Water stands ${Math.round(feet(now.deep))} feet down on average.`, `گاؤں کے نیچے کی زمین، کٹی ہوئی۔ پانی اوسطاً ${Math.round(feet(now.deep))} فٹ نیچے ہے۔`)} />
        {!open && <div className="absolute inset-x-0 top-0 h-1.5 bg-white/50" aria-hidden><div className="h-full bg-water" style={{ width: `${ticks * 100}%` }} /></div>}
        <button className={`${small} absolute top-3.5 right-3 z-20 sm:right-5`} aria-pressed={fast} onClick={() => setFast(!fast)} aria-label={t("Three times faster", "تین گنا تیز")}>3×</button>
        {box.h > 0 && (
          <>
            {place.fields.map(([a, b], i) => (
              <button key={i} className="absolute cursor-pointer" style={{ left: inPlace.x(a), width: inPlace.x(b - a), top: skyOf(box.h) - 52, height: 52 }} onClick={() => setChosen({ what: "field", id: i })} aria-label={t(`Field ${i + 1}: ${CROP_WORDS[plan.crops[i] ?? "none"][0]}`, `کھیت ${i + 1}: ${CROP_WORDS[plan.crops[i] ?? "none"][1]}`)} />
            ))}
            {place.canal && <button className="absolute h-14 w-12 -translate-x-1/2 cursor-pointer" style={{ left: inPlace.x(place.canal.x), top: skyOf(box.h) - 24 }} onClick={() => setChosen({ what: "canal", id: 0 })} aria-label={t("Canal", "نہر")} />}
            {(["wells", "pits"] as const).flatMap((what) => plan[what].flatMap((p) => {
              const on = chosen?.what === what && chosen.id === p.id, tip = inPlace.y(p.deep), shared = { onPointerMove: drag, onPointerUp: drop, onPointerCancel: drop, onKeyDown: (e: React.KeyboardEvent) => keys(e, what, p.id), onClick: () => setChosen({ what, id: p.id }) };
              return [
                <button key={`${what}${p.id}a`} {...shared} onPointerDown={(e) => press(e, what, p.id, false)} className={`absolute h-12 w-11 -translate-x-1/2 cursor-ew-resize touch-none ${on ? "z-20" : "z-10"}`} style={{ left: inPlace.x(p.x), top: skyOf(box.h) - 40 }} aria-label={t(`${holeName(what, p.id)}: move left or right`, `${holeName(what, p.id)}: دائیں بائیں لے جائیں`)} />,
                <button key={`${what}${p.id}b`} {...shared} onPointerDown={(e) => press(e, what, p.id, true)} className={`absolute size-12 -translate-x-1/2 cursor-grab touch-none active:cursor-grabbing ${on ? "z-20" : "z-10"}`} style={{ left: inPlace.x(p.x), top: tip - (what === "wells" ? 14 : 34) }} aria-label={t(`${holeName(what, p.id)}: ${Math.round(feet(p.deep))} feet deep. Arrow keys move and deepen it.`, `${holeName(what, p.id)}: ${Math.round(feet(p.deep))} فٹ گہرا۔ تیر والے بٹن سے جگہ اور گہرائی بدلیں۔`)} />,
              ];
            }))}
            {!touched && well && (
              <p dir={rtl ? "rtl" : "ltr"} className="pointer-events-none absolute z-20 whitespace-nowrap rounded-lg bg-white px-3 py-1.5 text-[.95rem] font-semibold shadow-md motion-safe:animate-bounce" style={{ [well.x > 230 ? "right" : "left"]: `calc(${inPlace.x(well.x > 230 ? WIDE - well.x : well.x)} + 26px)`, top: inPlace.y(well.deep) + 4 }}>{t("Drag me down", "مجھے نیچے کھینچیں")}</p>
            )}
          </>
        )}
      </div>

      <div className="wrap grid gap-x-10 gap-y-1.5 py-2 md:grid-cols-[1.25fr_1fr] md:py-3">
        <div className="flex min-h-[112px] flex-col justify-center">
          {well ? (
            <>
              <div className="flex items-center gap-2">
                <p className="min-w-0 grow leading-snug"><b>{holeName("wells", well.id)}</b>{t(", ", "، ")}{t(`${Math.round(feet(well.deep))} ft deep`, `${Math.round(feet(well.deep))} فٹ گہرا`)}</p>
                <button className={small} aria-label={t("Shallower", "کم گہرا")} disabled={(begun && !open) || well.deep <= SHALLOWEST} onClick={() => nudge("wells", well.id, 0, -10 * FOOT)}>−</button>
                <button className={small} aria-label={t("Deeper", "گہرا کریں")} disabled={well.deep >= DEEPEST || stage === "end"} onClick={() => nudge("wells", well.id, 0, 10 * FOOT)}>+</button>
                {plan.wells.length > 1 && <button className={small} onClick={() => { change(removeHole(plan, "wells", well.id, begun && !open)); setChosen(null); }}>{t("Remove", "ہٹائیں")}</button>}
              </div>
              <label className="mt-1 flex justify-between gap-3 text-[.95rem] leading-snug" htmlFor="pump">
                <span>{t("Pump", "پمپ")} <b className="tabular-nums">{well.rate}</b>{running && gives && well.rate - gives.rate > 1 && <span className="font-semibold text-clay"> {t(`(only ${Math.round(gives.rate)} comes up)`, `(صرف ${Math.round(gives.rate)} آ رہا ہے)`)}</span>}</span>
                <span className={set < need - 0.5 ? "font-semibold text-clay" : "text-soft"}>{t(`Fields need ${Math.ceil(need)}, set ${Math.floor(set)}`, `ضرورت ${Math.ceil(need)}، مقرر ${Math.floor(set)}`)}</span>
              </label>
              <div dir="ltr"><input id="pump" className="hours" type="range" min={0} max={open ? MOST : 160} step={1} value={well.rate} disabled={stage === "end"} aria-valuetext={t(`${well.rate} thousand litres a day`, `روزانہ ${well.rate} ہزار لیٹر`)} onChange={(e) => change(setRate(plan, well.id, Number(e.target.value)))} /></div>
            </>
          ) : pit ? (
            <div className="flex items-center gap-2">
              <p className="min-w-0 grow leading-snug"><b>{holeName("pits", pit.id)}</b>{t(", ", "، ")}{t(`${Math.round(feet(pit.deep))} ft deep. It lets monsoon water in, if it gets through the clay and stays above the water.`, `${Math.round(feet(pit.deep))} فٹ گہرا۔ برسات کا پانی نیچے لے جاتا ہے، اگر چکنی مٹی کے پار ہو اور پانی سے اوپر رہے۔`)}</p>
              <button className={small} aria-label={t("Shallower", "کم گہرا")} disabled={(begun && !open) || pit.deep <= SHALLOWEST} onClick={() => nudge("pits", pit.id, 0, -5 * FOOT)}>−</button>
              <button className={small} aria-label={t("Deeper", "گہرا کریں")} disabled={pit.deep >= PIT_DEEPEST || stage === "end"} onClick={() => nudge("pits", pit.id, 0, 5 * FOOT)}>+</button>
              <button className={small} onClick={() => { change(removeHole(plan, "pits", pit.id, begun && !open)); setChosen(null); }}>{t("Remove", "ہٹائیں")}</button>
            </div>
          ) : chosen?.what === "field" ? (
            <>
              <p className="leading-snug"><b>{t(`Field ${chosen.id + 1}`, `کھیت ${chosen.id + 1}`)}</b>{place.locked.crops ? t(`: ${CROP_WORDS[plan.crops[chosen.id] ?? "none"][0].toLowerCase()} this time.`, `: اس بار ${CROP_WORDS[plan.crops[chosen.id] ?? "none"][1]}۔`) : t(": pick a crop. The number is its water.", ": فصل چنیں۔ عدد اس کا پانی ہے۔")}</p>
              <div className="mt-1.5 grid grid-cols-5 gap-1.5">
                {[null, ...PLANTS].map((c) => (
                  <button key={c ?? "none"} aria-pressed={plan.crops[chosen.id] === c} disabled={place.locked.crops || stage === "end"} onClick={() => change(setCrop(plan, chosen.id, c))} className="flex min-h-[76px] cursor-pointer flex-col items-center justify-end rounded-xl bg-sky pb-1 text-[.85rem] leading-tight font-semibold enabled:hover:bg-[#e2ebf9] disabled:cursor-default aria-pressed:bg-water aria-pressed:text-white sm:text-[.95rem]" style={rtl ? { lineHeight: 1.5 } : undefined}>
                    {c && <Plant crop={c} className="h-9" />}<span>{say(CROP_WORDS[c ?? "none"])}</span><span className="tabular-nums">{Math.round(thirst(c))}</span>
                  </button>
                ))}
              </div>
            </>
          ) : chosen?.what === "canal" ? (
            <div className="flex items-center gap-3">
              <p className="min-w-0 grow leading-snug">{plan.lined ? t("Lined. Little leaks out, so your fields get more and the ground gets less.", "پکی نہر۔ کم رستا ہے، اس لیے کھیتوں کو زیادہ اور زمین کو کم پانی ملتا ہے۔") : t("Not lined. It leaks, and that water sinks into the ground.", "کچی نہر۔ پانی رستا ہے اور زمین میں چلا جاتا ہے۔")} {now.day > 0 && t(`It leaks ${Math.round(now.leaking)} now.`, `اس وقت رساؤ ${Math.round(now.leaking)}۔`)}</p>
              <button className={`${small} shrink-0`} disabled={place.locked.canal || stage === "end"} onClick={() => change({ ...plan, lined: !plan.lined })}>{plan.lined ? t("Take it off", "پکا پن ہٹائیں") : t("Line it", "پکی کریں")}</button>
            </div>
          ) : <p>{t("Touch a well, a field, the canal or a pit.", "کسی کنویں، کھیت، نہر یا گڑھے کو چھوئیں۔")}</p>}
        </div>
        <div className="flex flex-col justify-center gap-2">
          {place.goals.length > 0 && (
            <ul className="grid gap-x-4 text-[.92rem] leading-snug" style={rtl ? { lineHeight: 1.8 } : undefined}>
              {place.goals.map((g, i) => { const w = goalWords(g, now), ok = now.reached[i]; return (
                <li key={g.kind} className="flex items-center gap-2">
                  <svg width="16" height="16" viewBox="0 0 16 16" aria-label={ok ? t("met so far", "اب تک پورا") : t("not met yet", "ابھی پورا نہیں")} role="img"><circle cx="8" cy="8" r="7" fill={ok ? "#1746d1" : "none"} stroke={ok ? "#1746d1" : "#6b718c"} strokeWidth="1.8" />{ok && <path d="M4.5 8.3l2.4 2.4 4.6-5" fill="none" stroke="#fff" strokeWidth="1.8" />}</svg>
                  <span>{say(w.text)}</span>{begun && <b className={`ms-auto tabular-nums ${ok ? "" : "text-clay"}`}>{say(w.now)}</b>}
                </li>
              ); })}
            </ul>
          )}
          {place.id === "daily" && <p className="text-[.95rem] leading-snug tabular-nums">{t(`Coins ${Math.floor(now.harvest)}. Water ${now.fell > 0 ? "down" : "up"} ${Math.abs(feet(now.fell)).toFixed(1)} ft. Hand pump dry ${now.dryDays} days.`, `سکے ${Math.floor(now.harvest)}۔ پانی ${Math.abs(feet(now.fell)).toFixed(1)} فٹ ${now.fell > 0 ? "نیچے" : "اوپر"}۔ نلکا ${now.dryDays} دن خشک۔`)}</p>}
          <div className="flex flex-wrap items-center gap-2">
            <button className="btn min-w-24 px-4 sm:min-w-28" onClick={go}>{stage === "end" ? t("Result", "نتیجہ") : running ? t("Pause", "روکیں") : begun ? t("Go on", "چلائیں") : t("Start", "شروع")}</button>
            <button className={small} disabled={stage === "end" || plan.wells.length >= 5} onClick={() => add("wells")}>{t("+ Well", "+ کنواں")}</button>
            {!place.locked.pits && <button className={small} disabled={stage === "end" || plan.pits.length >= 3} onClick={() => add("pits")}>{t("+ Pit", "+ گڑھا")}</button>}
            {begun && <button className={small} onClick={() => (open ? enter(place) : rewind(place, plan, "plan"))}>{t("Reset", "واپس")}</button>}
          </div>
          {!open && <p className="text-[.92rem] leading-snug text-soft tabular-nums">{t(`Drilled ${Math.round(plan.spent)} of ${place.budget} ft`, `بورنگ ${place.budget} میں سے ${Math.round(plan.spent)} فٹ`)}{left < 17 ? t(". None left.", "۔ اور باقی نہیں۔") : "."}</p>}
        </div>
      </div>

      <dialog ref={list} onClick={(e) => { if (e.target === e.currentTarget) e.currentTarget.close(); }} aria-labelledby="under-list" className="m-auto w-[min(640px,100%-1.5rem)] rounded-2xl bg-paper p-5 text-ink backdrop:bg-deep/60 sm:p-7">
        <h2 id="under-list" className="!text-2xl">{t("Choose a village", "گاؤں چنیں")}</h2>
        <ul className="mt-3 grid gap-1.5">
          {[...PUZZLES.map((p) => p.id), "daily", "open"].map((id) => {
            const daySeed = id === "daily" ? record.daily : undefined, days = daySeed ? Object.values(daySeed)[0] : undefined;
            return (
              <li key={id}><button aria-current={place.id === id} onClick={() => enter(id === "daily" ? daily(today()) : id === "open" ? OPEN : PUZZLES.find((p) => p.id === id)!)} className={`flex min-h-12 w-full cursor-pointer items-center justify-between gap-3 rounded-xl px-4 py-1.5 text-start font-semibold ${place.id === id ? "bg-[#fbeeda]" : "bg-sky hover:bg-[#e2ebf9]"}`}>
                <span>{say(TITLES[id])}</span>{id === "open" ? null : id === "daily" ? days !== undefined && <span className="tabular-nums" dir="ltr">{days}</span> : <Drops n={record.drops?.[id] ?? 0} />}
              </button></li>
            );
          })}
        </ul>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <form method="dialog"><button className="btn btn-quiet">{t("Close", "بند کریں")}</button></form>
          <button className={small} aria-pressed={heard} onClick={listen}>{heard ? t("Sound is on", "آواز چل رہی ہے") : t("Hear the water", "پانی کو سنیں")}</button>
          <MotionSwitch />
        </div>
      </dialog>
      <dialog ref={end} onClick={(e) => { if (e.target === e.currentTarget) e.currentTarget.close(); }} aria-labelledby="end-title" className="m-auto max-h-[94svh] w-[min(600px,100%-1.5rem)] overflow-y-auto rounded-2xl bg-paper p-5 text-ink backdrop:bg-deep/60 sm:p-7">
        {stage === "end" && (
          <UnderEnd
            v={v} plan={plan} best={record.daily ? Object.values(record.daily)[0] ?? null : null} next={index >= 0 ? () => enter(PUZZLES[index + 1] ?? daily(today())) : undefined}
            again={() => rewind(place, plan, "plan")} fresh={() => enter(place)} close={() => end.current?.close()}
          />
        )}
      </dialog>
    </section>
  );
}
