"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { FULL, heightOf, lookFrom, noteOf, readBlocks, sight, strike, toScreen, type Block, type Eye } from "@/lib/blocks";
import { signed } from "@/lib/data";
import { levelOf, moment, type Film } from "@/lib/film";
import { BlocksScene } from "./blocks-scene";
import { FilmBar, monthOf, useFilm } from "./FilmBar";
import { useLang } from "./Lang";
import { useMotion } from "./Motion";
import { WaterSound } from "./water-sound";

const NAMED = ["lahore", "multan", "peshawar", "chitral", "rahim-yar-khan", "rawalpindi", "okara"];
const START = { yaw: 0.62, pitch: 0.5, distance: 3.45 };

/** Every district a block of water. The blocks sink and rise with the months. */
export function BlocksView({ names }: { names: Record<string, [string, string]> }) {
  const { t, lang } = useLang();
  const ur = lang === "ur" ? 1 : 0;
  const box = useRef<HTMLElement>(null), canvas = useRef<HTMLCanvasElement>(null), tags = useRef<HTMLDivElement>(null);
  const reel = useFilm(box);
  const { film, time, running } = reel;
  const motion = useMotion();
  const [chosen, setChosen] = useState<string | null>(null);
  const [turning, setTurning] = useState(true);
  const [heard, setHeard] = useState(false);
  const [broken, setBroken] = useState(false);
  const sound = useRef<WaterSound | null>(null), beat = useRef(-1);
  const goal = useRef({ ...START }), blocks = useRef<Block[]>([]), tall = useRef(new Float32Array(80)), eye = useRef<Eye | null>(null);
  const live = useRef({ time, chosen, spin: false, motion: true, film: null as Film | null });
  useEffect(() => { live.current = { time, chosen, spin: turning && motion, motion, film }; });

  useEffect(() => {
    if (!film) return;
    let frame = 0, before = 0, scene: BlocksScene;
    const shapes = (blocks.current = readBlocks(film.outlines));
    const id = new Map(shapes.map((b, i) => [b.slug, i]));
    // eslint-disable-next-line react-hooks/set-state-in-effect -- only the browser can say whether it draws in 3D
    try { scene = new BlocksScene(canvas.current!, shapes); } catch { setBroken(true); return; }
    tall.current.fill(0);
    const cam = { ...START, distance: 5.5 };
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      const dt = Math.min(0.05, (now - before) / 1000); before = now;
      const l = live.current;
      if (document.hidden) return;
      const m = moment(film, l.time), ease = l.motion ? 1 - Math.exp(-dt * 7) : 1, glide = l.motion ? 1 - Math.exp(-dt * 4) : 1;
      shapes.forEach((b, i) => { tall.current[i] += (heightOf(levelOf(film, b.slug, m)) - tall.current[i]) * ease; });
      if (l.spin) goal.current.yaw += dt * 0.09;
      for (const k of ["yaw", "pitch", "distance"] as const) cam[k] += (goal.current[k] - cam[k]) * glide;
      const aspect = scene.size(), wide = Math.max(1, Math.min(1.85, 1.22 / aspect));
      const e = (eye.current = lookFrom(cam.yaw, cam.pitch, cam.distance * wide, [0, 0.26, 0], aspect));
      const c = l.chosen ? id.get(l.chosen)! : -1;
      scene.draw(e, tall.current, l.motion ? now / 1000 : 0, c, m.gap);
      const { clientWidth: w, clientHeight: h } = canvas.current!;
      const taken: [number, number, number][] = [];
      for (const el of (tags.current?.children ?? []) as Iterable<HTMLElement>) {
        const i = id.get(el.dataset.slug!)!, [x, z] = shapes[i].middle, at = toScreen(e, [x, Math.max(tall.current[i], i === c ? FULL : 0) + 0.02, z]);
        if (!at) continue;
        const px = ((at[0] + 1) / 2) * w, py = ((1 - at[1]) / 2) * h, wide = 14 + (el.textContent?.length ?? 0) * 7.5;
        // A name that would cover another one waits until there is room.
        const free = taken.every(([a, b, r]) => Math.abs(a - px) > (r + wide) / 2 || Math.abs(b - py) > 22);
        if (free) taken.push([px, py, wide]);
        el.style.opacity = free || i === c ? "1" : "0";
        el.style.transform = `translate(${px.toFixed(1)}px, ${py.toFixed(1)}px)`;
      }
    };
    frame = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(frame); scene.destroy(); };
  }, [film]);

  // One drop every three months of the film.
  useEffect(() => {
    if (!film || !heard || !running) return;
    const now = Math.floor(time * 4);
    if (now === beat.current) return;
    beat.current = now;
    const m = moment(film, time);
    if (m.gap) return;
    const all = Object.keys(film.values), cm = chosen ? levelOf(film, chosen, m) : all.reduce((s, k) => s + levelOf(film, k, m), 0) / all.length;
    sound.current?.drop(noteOf(cm), 1);
  }, [film, heard, running, time, chosen]);
  useEffect(() => () => sound.current?.close(), []);

  const listen = () => {
    if (!heard && !sound.current) { try { sound.current = new WaterSound(); } catch { return; } }
    if (!heard && !running) reel.toggle();
    setHeard(!heard);
  };
  const move = (yaw: number, pitch: number, zoom = 1) => {
    const g = goal.current;
    goal.current = { yaw: g.yaw + yaw, pitch: Math.min(1.5, Math.max(0.14, g.pitch + pitch)), distance: Math.min(6, Math.max(1.4, g.distance * zoom)) };
  };
  const fingers = useRef(new Map<number, [number, number]>()), dragged = useRef(0);
  const drag = (e: React.PointerEvent) => {
    const old = fingers.current.get(e.pointerId);
    if (!old) return;
    const other = [...fingers.current].find(([k]) => k !== e.pointerId)?.[1], dx = e.clientX - old[0], dy = e.clientY - old[1];
    dragged.current += Math.abs(dx) + Math.abs(dy);
    if (dragged.current > 6) setTurning(false);
    if (other) move(0, 0, Math.hypot(old[0] - other[0], old[1] - other[1]) / Math.max(20, Math.hypot(e.clientX - other[0], e.clientY - other[1])));
    else move(-dx * 0.006, dy * 0.005);
    fingers.current.set(e.pointerId, [e.clientX, e.clientY]);
  };
  const pick = (e: React.MouseEvent) => {
    if (dragged.current > 6 || !eye.current) return;
    const r = canvas.current!.getBoundingClientRect();
    const i = strike(blocks.current, (k) => tall.current[k], eye.current.at, sight(eye.current, ((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2));
    setChosen(i < 0 ? null : blocks.current[i].slug === chosen ? null : blocks.current[i].slug);
  };
  const keys: Record<string, [number, number, number]> = { ArrowLeft: [-0.14, 0, 1], ArrowRight: [0.14, 0, 1], ArrowUp: [0, 0.09, 1], ArrowDown: [0, -0.09, 1], "+": [0, 0, 0.86], "=": [0, 0, 0.86], "-": [0, 0, 1.16] };

  const m = film ? moment(film, time) : null;
  const slugs = Object.keys(names), low = film && m ? slugs.filter((s) => levelOf(film, s, m) < 0).length : 0;
  const shown = chosen && !NAMED.includes(chosen) ? [...NAMED, chosen] : NAMED;
  const series = film ? (chosen ? film.values[chosen].map((v) => v / 10) : film.mean) : null;
  const small = "min-h-11 cursor-pointer rounded-full px-4 font-semibold shadow-[inset_0_0_0_1.5px_#3a1c1488] hover:bg-[#f0c07a] aria-pressed:bg-deep aria-pressed:text-white";
  return (
    <section ref={box}>
      <div className="relative h-[66svh] min-h-[420px] overflow-hidden bg-[radial-gradient(110%_90%_at_50%_45%,#8a4225_0%,#5b2c1b_48%,#3a1c14_100%)] text-white md:h-[min(74svh,820px)]">
        <canvas
          ref={canvas} tabIndex={0} role="img" className="absolute inset-0 h-full w-full cursor-grab touch-pan-y focus-visible:-outline-offset-4 focus-visible:outline-white active:cursor-grabbing"
          aria-label={t(`Punjab and Khyber Pakhtunkhwa as ${slugs.length} blocks of water in ${monthOf(time, false)}. ${low} are below their average. Arrow keys turn the model, plus and minus zoom.`, `${monthOf(time, true)} میں پنجاب اور خیبر پختونخوا کے ${slugs.length} اضلاع پانی کے بلاکوں کی شکل میں۔ ${low} اوسط سے نیچے ہیں۔`)}
          onPointerDown={(e) => { if (!fingers.current.size) dragged.current = 0; e.currentTarget.setPointerCapture(e.pointerId); fingers.current.set(e.pointerId, [e.clientX, e.clientY]); }}
          onPointerMove={drag} onPointerUp={(e) => fingers.current.delete(e.pointerId)} onPointerCancel={(e) => fingers.current.delete(e.pointerId)} onClick={pick}
          onKeyDown={(e) => { const k = keys[e.key]; if (k) { e.preventDefault(); setTurning(false); move(...k); } }}
        />
        <div ref={tags} dir="ltr" className="pointer-events-none absolute inset-0" aria-hidden>
          {film && !broken && shown.map((s) => (
            <div key={s} data-slug={s} className="absolute top-0 left-0 transition-opacity duration-200">
              <span className={`absolute bottom-0 left-0 flex -translate-x-1/2 flex-col items-center whitespace-nowrap ${s === chosen ? "z-10" : chosen ? "opacity-0" : ""}`}>
                <span className={s === chosen ? "rounded-lg bg-white px-3 py-1 text-lg font-bold text-deep" : "text-sm font-semibold [text-shadow:0_1px_3px_#1b0c07,0_0_8px_#1b0c07]"}>{names[s]?.[ur]}</span>
                <span className={s === chosen ? "h-8 w-0.5 bg-white" : "h-3 w-px bg-white/70"} />
              </span>
            </div>
          ))}
        </div>
        <div className="wrap pointer-events-none absolute inset-x-0 top-0 flex flex-wrap items-start justify-between gap-x-8 pt-5 md:pt-8">
          <h1 className="text-[clamp(1.9rem,4.6vw,3.9rem)]">{t("Blocks of water", "پانی کے بلاک")}</h1>
          <p className="font-word font-head text-[clamp(1.5rem,3.6vw,3rem)] leading-tight font-bold tabular-nums">{film ? monthOf(time, !!ur) : "\u00a0"}</p>
        </div>
        {(broken || reel.failed || !film) && <p className="absolute inset-0 grid place-items-center px-6 text-center text-lg" role="status">{broken ? <span>{t("This browser cannot draw the blocks.", "یہ براؤزر بلاک نہیں بنا سکتا۔")} <Link href="/#film" className="underline">{t("See the flat film", "سادہ فلم دیکھیں")}</Link></span> : reel.failed ? t("The film could not be loaded. Refresh the page to try again.", "فلم لوڈ نہیں ہو سکی۔ صفحہ دوبارہ کھولیں۔") : t("Loading the months…", "مہینے لوڈ ہو رہے ہیں…")}</p>}
      </div>
      <div className="bg-sand py-6 text-deep">
        <div className="wrap grid gap-x-12 gap-y-5 md:grid-cols-[1.15fr_1fr] md:items-end">
          <div>
            <p className="min-h-[3.2em] text-lg" aria-live="polite">
              {!film || !m ? "\u00a0" : m.gap ? t("No satellite was measuring. The blocks wait for the next one.", "اس وقت کوئی سیٹلائٹ ناپ نہیں رہا تھا۔ بلاک اگلے کا انتظار کر رہے ہیں۔")
                : chosen ? <><Link className="font-bold underline" href={`/district/${chosen}`}>{names[chosen][ur]}</Link>: <bdi dir="ltr" className="font-bold tabular-nums">{signed(levelOf(film, chosen, m), 0)} cm</bdi> {t("against its 2004–2009 average", "2004 تا 2009 کی اوسط کے مقابلے میں")}</>
                  : t(`${low} of ${slugs.length} districts are below their 2004–2009 average. Touch one to follow it.`, `${slugs.length} میں سے ${low} اضلاع 2004 تا 2009 کی اوسط سے نیچے ہیں۔ کسی ایک کو چھو کر دیکھیں۔`)}
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <button type="button" className={small} aria-pressed={heard} onClick={listen}>{heard ? t("Sound is on", "آواز چل رہی ہے") : t("Hear the water", "پانی کو سنیں")}</button>
              <button type="button" className={small} onClick={() => { setTurning(false); goal.current = { yaw: Math.round(goal.current.yaw / (2 * Math.PI)) * 2 * Math.PI, pitch: 1.45, distance: 4.1 }; }}>{t("From above", "اوپر سے")}</button>
              <button type="button" className={small} onClick={() => { setTurning(false); goal.current = { ...goal.current, pitch: 0.2, distance: 3.2 }; }}>{t("From the side", "پہلو سے")}</button>
              <span className="flex gap-2"><button type="button" className={small} aria-label={t("Zoom in", "قریب")} onClick={() => move(0, 0, 0.8)}>+</button>
              <button type="button" className={small} aria-label={t("Zoom out", "دور")} onClick={() => move(0, 0, 1.25)}>−</button></span>
            </div>
          </div>
          <FilmBar {...reel} series={series} />
        </div>
      </div>
    </section>
  );
}
