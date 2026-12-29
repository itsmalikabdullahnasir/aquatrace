"use client";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { clearQueue, flush, onQueue, send, waiting } from "@/lib/queue";
import { shrink } from "@/lib/photo";
import { useLang } from "./Lang";
import { LineChart } from "./LineChart";
import { SignIn, authClient } from "./SignIn";

type Well = { id: string; name: string; district: string; depth_ft: number | null; crop: string | null };
type Level = { id: string; well_id: string; measured_on: string; level_ft: number; needs_check: boolean };
type Quality = { id: string; well_id: string; tested_on: string; arsenic: string | null; tds: number | null; method: string; verified: boolean };
type Mine = { wells: Well[]; levels: Level[]; quality: Quality[]; admin: boolean };
const SAVED = "aquatrace-mine";
const today = () => new Date().toLocaleDateString("en-CA");
const decimal = (d: string) => { const [y, m, day] = d.split("-").map(Number); return y + (m - 1 + (day - 1) / 31) / 12; };
const niceDate = (d: string) => new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

function slopeOf(points: [number, number][]) {
  const mx = points.reduce((a, p) => a + p[0], 0) / points.length;
  const my = points.reduce((a, p) => a + p[1], 0) / points.length;
  const slope = points.reduce((a, p) => a + (p[0] - mx) * (p[1] - my), 0) / points.reduce((a, p) => a + (p[0] - mx) ** 2, 0);
  return { slope, at: [mx, my] as [number, number] };
}

export function MyWells() {
  const { t } = useLang();
  const [mine, setMine] = useState<Mine | null>(null);
  const [state, setState] = useState<"loading" | "out" | "in" | "offline" | "error">("loading");
  const queued = useSyncExternalStore(onQueue, waiting, () => 0);

  const load = useCallback(async () => {
    try {
      const reply = await fetch("/api/wells");
      if (reply.status === 401) return setState("out");
      if (!reply.ok) return setState("error");
      const data = await reply.json();
      localStorage.setItem(SAVED, JSON.stringify(data));
      setMine(data);
      setState("in");
    } catch {
      const saved = localStorage.getItem(SAVED);
      if (saved) setMine(JSON.parse(saved));
      setState(saved ? "offline" : "error");
    }
  }, []);
  useEffect(() => {
    const refresh = () => flush().then(load);
    refresh();
    window.addEventListener("online", refresh);
    return () => window.removeEventListener("online", refresh);
  }, [load]);

  async function signOut() {
    if (queued && !confirm(t("Readings waiting to be sent will be lost. Sign out?", "جو پیمائشیں بھیجی نہیں گئیں وہ ضائع ہو جائیں گی۔ سائن آؤٹ کریں؟"))) return;
    await authClient.signOut();
    localStorage.removeItem(SAVED);
    clearQueue();
    setMine(null);
    setState("out");
  }

  if (state === "loading") return <p className="wrap py-24 text-soft" role="status">{t("Loading your wells…", "آپ کے کنویں لوڈ ہو رہے ہیں…")}</p>;
  if (state === "out") return <SignIn onDone={load} />;
  if (state === "error" || !mine) return (
    <div className="wrap grid justify-items-start gap-4 py-24">
      <p>{t("Your wells could not be loaded.", "آپ کے کنویں لوڈ نہیں ہو سکے۔")}</p>
      <button className="btn" onClick={load}>{t("Try again", "دوبارہ کوشش کریں")}</button>
    </div>
  );
  return (
    <div className="wrap py-12">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="!text-[clamp(2.2rem,5vw,3.6rem)]">{t("My wells", "میرے کنویں")}</h1>
        <div className="flex gap-2">
          {mine.admin && <a className="btn btn-quiet" href="/admin">{t("Check lab reports", "لیب رپورٹس دیکھیں")}</a>}
          <button className="btn btn-quiet" onClick={signOut}>{t("Sign out", "سائن آؤٹ")}</button>
        </div>
      </div>
      {(state === "offline" || queued > 0) && (
        <p role="status" className="mt-6 rounded-xl bg-[#ffe9bd] px-5 py-3">
          {state === "offline" && t("No signal. You can still add readings. ", "سگنل نہیں ہے۔ آپ پھر بھی پیمائش لکھ سکتے ہیں۔ ")}
          {queued > 0 && t(`${queued} waiting to be sent.`, `${queued} بھیجے جانے کے منتظر۔`)}
        </p>
      )}
      <div className="mt-9 grid gap-8">
        {mine.wells.map((w) => <WellCard key={w.id} well={w} levels={mine.levels.filter((l) => l.well_id === w.id)} quality={mine.quality.filter((q) => q.well_id === w.id)} reload={load} />)}
      </div>
      <AddWell first={!mine.wells.length} reload={load} />
    </div>
  );
}

function useSave(reload: () => void) {
  const { t } = useLang();
  const [note, setNote] = useState<{ text: string; bad?: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const save = async (url: string, body: Record<string, unknown>, form: HTMLFormElement) => {
    setBusy(true);
    setNote(null);
    try {
      const r = await send(url, { id: crypto.randomUUID(), ...body });
      form.reset();
      setNote({
        text: r.queued ? t("Saved on this phone. It will be sent when there is a signal.", "فون میں محفوظ۔ سگنل آنے پر بھیج دیا جائے گا۔")
          : r.data?.needs_check ? t("Saved. This is more than 50 ft from your last reading, so it is marked for checking and not used in the trend.", "محفوظ۔ یہ پچھلی پیمائش سے 50 فٹ سے زیادہ مختلف ہے، اس لیے رجحان میں شامل نہیں۔")
            : t("Saved.", "محفوظ ہو گیا۔"),
      });
      if (!r.queued) reload();
      return true;
    } catch (error) {
      setNote({ text: (error as Error).message, bad: true });
      return false;
    } finally {
      setBusy(false);
    }
  };
  const Note = note && <p role="status" className={`font-medium ${note.bad ? "text-[#a11d1d]" : "text-[#12643a]"}`}>{note.text}</p>;
  return { save, busy, Note, setNote };
}

function WellCard({ well, levels, quality, reload }: { well: Well; levels: Level[]; quality: Quality[]; reload: () => void }) {
  const { t } = useLang();
  const good = levels.filter((l) => !l.needs_check);
  const points = good.map((l) => [decimal(l.measured_on), l.level_ft] as [number, number]);
  const span = points.length ? points[points.length - 1][0] - points[0][0] : 0;
  const trend = points.length >= 3 && span >= 0.8 ? slopeOf(points) : undefined;
  const next = trend ? trend.at[1] + trend.slope * (points[points.length - 1][0] + 1 - trend.at[0]) : null;
  const level = useSave(reload);
  const test = useSave(reload);
  const [method, setMethod] = useState("kit");

  async function remove() {
    if (!confirm(t(`Delete “${well.name}” and all its readings? This cannot be undone.`, `”${well.name}“ اور اس کی تمام پیمائشیں مٹا دیں؟ یہ واپس نہیں ہو سکتا۔`))) return;
    const reply = await fetch(`/api/wells/${well.id}`, { method: "DELETE" }).catch(() => null);
    if (reply?.ok) reload();
    else level.setNote({ text: t("The well could not be deleted. Try again.", "کنواں مٹایا نہیں جا سکا۔"), bad: true });
  }
  async function addTest(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = Object.fromEntries(new FormData(form)) as Record<string, string | File>;
    try {
      const file = f.photo as File | undefined;
      await test.save("/api/quality", { ...f, photo: file?.size ? await shrink(file) : null, well_id: well.id }, form);
    } catch (error) {
      test.setNote({ text: (error as Error).message, bad: true });
    }
  }
  return (
    <article className="overflow-hidden rounded-2xl border border-line bg-paper">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b-4 border-clay px-6 py-4">
        <div>
          <h2 className="!text-2xl">{well.name}</h2>
          <p className="text-soft"><span dir="ltr" className="capitalize">{well.district.replaceAll("-", " ")}</span>{well.depth_ft && ` · ${t(`${well.depth_ft} ft deep`, `${well.depth_ft} فٹ گہرا`)}`}</p>
        </div>
        <button className="min-h-11 cursor-pointer px-2 text-[#a11d1d] underline" onClick={remove}>{t("Delete well", "کنواں مٹائیں")}</button>
      </div>
      <div className="grid gap-8 p-6 lg:grid-cols-[1.5fr_1fr]">
        <div>
          {points.length > 1 ? (
            <>
              <LineChart points={points} down dots unit="ft" digits={1} label={`${well.name}: depth to water`} trend={trend} until={trend ? points[points.length - 1][0] + 1 : undefined} name={(x) => niceDate(good.find((l) => decimal(l.measured_on) === x)?.measured_on ?? today())} />
              <p className="mt-3 text-lg">
                {trend
                  ? t(`The water is ${trend.slope > 0 ? "falling" : "rising"} by about ${Math.abs(trend.slope).toFixed(1)} ft a year. If nothing changes, it will be near ${next!.toFixed(0)} ft in a year. This is a simple straight-line guess.`, `پانی ہر سال تقریباً ${Math.abs(trend.slope).toFixed(1)} فٹ ${trend.slope > 0 ? "نیچے جا رہا ہے" : "اوپر آ رہا ہے"}۔ یہی رہا تو ایک سال بعد تقریباً ${next!.toFixed(0)} فٹ ہوگا۔ یہ صرف ایک سادہ اندازہ ہے۔`)
                  : t("A trend appears after three readings spread over about ten months.", "تقریباً دس ماہ میں تین پیمائشوں کے بعد رجحان نظر آئے گا۔")}
              </p>
            </>
          ) : (
            <p className="grid min-h-40 place-items-center rounded-xl bg-sky p-6 text-center text-soft">
              {points.length ? t(`First reading: ${points[0][1]} ft. Add another in a month or two.`, `پہلی پیمائش: ${points[0][1]} فٹ۔ ایک دو ماہ بعد دوسری لکھیں۔`) : t("Add your first water level to start the chart.", "چارٹ شروع کرنے کے لیے پہلی پیمائش لکھیں۔")}
            </p>
          )}
          {quality.length > 0 && (
            <ul className="mt-6 grid gap-1.5">
              {quality.map((q) => (
                <li key={q.id}>
                  <b>{niceDate(q.tested_on)}:</b> {[q.arsenic && t(`arsenic ${q.arsenic} ppb`, `آرسینک ${q.arsenic} پی پی بی`), q.tds != null && `TDS ${q.tds}`].filter(Boolean).join(", ")}{" "}
                  <span className="text-soft">({q.verified ? t("lab report checked", "لیب رپورٹ دیکھی گئی") : t("reported, not verified", "تصدیق شدہ نہیں")})</span>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="grid content-start gap-7">
          <form className="grid gap-3" onSubmit={(e) => { e.preventDefault(); level.save("/api/levels", { ...Object.fromEntries(new FormData(e.currentTarget)), well_id: well.id }, e.currentTarget); }}>
            <h3>{t("Add a water level", "پانی کی سطح لکھیں")}</h3>
            <label><span className="label">{t("Depth to water, in feet", "پانی تک گہرائی، فٹ میں")}</span><input dir="ltr" className="field" name="level_ft" type="number" step="0.1" min="0" max="2000" inputMode="decimal" required /></label>
            <label><span className="label">{t("Date", "تاریخ")}</span><input dir="ltr" className="field" name="measured_on" type="date" defaultValue={today()} max={today()} required /></label>
            <button className="btn justify-self-start" disabled={level.busy}>{t("Save level", "محفوظ کریں")}</button>
            {level.Note}
          </form>
          <details className="border-t border-line pt-4">
            <summary className="min-h-11 cursor-pointer font-head text-xl font-bold">{t("Add a water test", "پانی کا ٹیسٹ لکھیں")}</summary>
            <form className="mt-3 grid gap-3" onSubmit={addTest}>
              <label><span className="label">{t("How was it tested?", "ٹیسٹ کیسے ہوا؟")}</span>
                <select className="field" name="method" value={method} onChange={(e) => setMethod(e.target.value)}>
                  <option value="kit">{t("Arsenic colour kit", "آرسینک کٹ")}</option>
                  <option value="meter">{t("TDS meter", "ٹی ڈی ایس میٹر")}</option>
                  <option value="lab">{t("Laboratory", "لیبارٹری")}</option>
                </select>
              </label>
              {method !== "meter" && (
                <label><span className="label">{t("Arsenic, ppb", "آرسینک، پی پی بی")}</span>
                  <select className="field" name="arsenic" defaultValue="" required={method === "kit"}>
                    <option value="">{t("Choose the colour band", "رنگ کا خانہ چنیں")}</option>
                    {["0-10", "10-25", "25-50", "50-100", "100-250", "250+"].map((b) => <option key={b}>{b}</option>)}
                  </select>
                </label>
              )}
              {method !== "kit" && <label><span className="label">{t("TDS, mg/L", "ٹی ڈی ایس")}</span><input dir="ltr" className="field" name="tds" type="number" min="1" max="50000" required={method === "meter"} /></label>}
              <label><span className="label">{t("Date", "تاریخ")}</span><input dir="ltr" className="field" name="tested_on" type="date" defaultValue={today()} max={today()} required /></label>
              {method === "lab" && <label><span className="label">{t("Photo of the report (only an admin sees it)", "رپورٹ کی تصویر (صرف ایڈمن دیکھے گا)")}</span><input className="field" name="photo" type="file" accept="image/*" required /></label>}
              <button className="btn justify-self-start" disabled={test.busy}>{t("Save test", "محفوظ کریں")}</button>
              {test.Note}
            </form>
          </details>
        </div>
      </div>
    </article>
  );
}

function AddWell({ first, reload }: { first: boolean; reload: () => void }) {
  const { t } = useLang();
  const { save, busy, Note, setNote } = useSave(reload);
  const [spot, setSpot] = useState({ lat: "", lon: "" });
  const locate = () =>
    navigator.geolocation.getCurrentPosition(
      (p) => setSpot({ lat: p.coords.latitude.toFixed(5), lon: p.coords.longitude.toFixed(5) }),
      () => setNote({ text: t("Your location could not be read. Type it instead.", "آپ کی جگہ معلوم نہ ہو سکی۔ خود لکھیں۔"), bad: true }),
      { enableHighAccuracy: true, timeout: 15000 },
    );
  return (
    <details open={first} className="mt-10 rounded-2xl border border-line bg-paper p-6">
      <summary className="min-h-11 cursor-pointer font-head text-2xl font-bold">{first ? t("Add your first well", "پہلا کنواں شامل کریں") : t("Add another well", "ایک اور کنواں")}</summary>
      <form
        className="mt-4 grid gap-4 sm:grid-cols-2"
        onSubmit={async (e) => {
          e.preventDefault();
          if (await save("/api/wells", Object.fromEntries(new FormData(e.currentTarget)), e.currentTarget)) setSpot({ lat: "", lon: "" });
        }}
      >
        <label className="sm:col-span-2"><span className="label">{t("A name you will recognise", "کوئی نام جو آپ پہچان لیں")}</span><input className="field" name="name" required maxLength={60} /></label>
        <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
          <button type="button" className="btn btn-quiet" onClick={locate}>{t("Use where I am standing", "میری موجودہ جگہ لیں")}</button>
          <span className="text-soft">{t("or type it:", "یا خود لکھیں:")}</span>
        </div>
        <label><span className="label">{t("Latitude", "عرض بلد")}</span><input dir="ltr" className="field" name="lat" inputMode="decimal" required value={spot.lat} onChange={(e) => setSpot({ ...spot, lat: e.target.value })} placeholder="30.81" /></label>
        <label><span className="label">{t("Longitude", "طول بلد")}</span><input dir="ltr" className="field" name="lon" inputMode="decimal" required value={spot.lon} onChange={(e) => setSpot({ ...spot, lon: e.target.value })} placeholder="73.45" /></label>
        <label><span className="label">{t("Depth of the bore, ft (optional)", "بور کی گہرائی، فٹ (اختیاری)")}</span><input dir="ltr" className="field" name="depth_ft" type="number" min="5" max="2000" /></label>
        <label><span className="label">{t("Pump (optional)", "پمپ (اختیاری)")}</span>
          <select className="field" name="pump" defaultValue="">
            <option value="" />
            <option value="electric">{t("Electric", "بجلی")}</option><option value="diesel">{t("Diesel", "ڈیزل")}</option><option value="solar">{t("Solar", "سولر")}</option><option value="hand">{t("Hand pump", "ہینڈ پمپ")}</option><option value="other">{t("Other", "دیگر")}</option>
          </select>
        </label>
        <label><span className="label">{t("Main crop (optional)", "اہم فصل (اختیاری)")}</span><input className="field" name="crop" maxLength={40} /></label>
        <div className="grid content-end justify-items-start gap-2 sm:col-span-2"><button className="btn" disabled={busy}>{t("Add well", "کنواں شامل کریں")}</button>{Note}</div>
      </form>
    </details>
  );
}
