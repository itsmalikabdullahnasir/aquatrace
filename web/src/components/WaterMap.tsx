"use client";
import "maplibre-gl/dist/maplibre-gl.css";
import type { Map as MapType, GeoJSONSource, MapLayerMouseEvent } from "maplibre-gl";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { cellToBoundary, latLngToCell } from "h3-js";
import { useLang } from "./Lang";

type Well = { id: string; district: string; lon: number; lat: number; is_example: boolean; level_ft: number | null; arsenic: string | null; tds: number | null; method: string | null; verified: boolean };
type Mode = "real" | "example";
const RISK = ["10-25", "25-50", "50-100", "100-250", "250+"]; // above the WHO guideline of 10 ppb
const SCALE: [number, string][] = [[-2.5, "#8c3d17"], [-1.2, "#cf8a5c"], [0, "#e4e4e6"], [1.2, "#8fabf0"]];

/** Six-sided areas about 17 km across with at least three arsenic tests. */
function hotspots(wells: Well[]) {
  const cells = new Map<string, Well[]>();
  for (const w of wells) if (w.arsenic) {
    const id = latLngToCell(w.lat, w.lon, 5);
    cells.set(id, [...(cells.get(id) ?? []), w]);
  }
  return [...cells].filter(([, group]) => group.length >= 3).map(([id, group]) => ({
    type: "Feature" as const,
    geometry: { type: "Polygon" as const, coordinates: [cellToBoundary(id, true)] },
    properties: { share: group.filter((w) => RISK.includes(w.arsenic!)).length / group.length },
  }));
}

export function WaterMap() {
  const { t } = useLang();
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<MapType | null>(null);
  const router = useRouter();
  const [wells, setWells] = useState<Well[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [mode, setMode] = useState<Mode>("real");
  const [ready, setReady] = useState(false);
  const shown = (wells ?? []).filter((w) => w.is_example === (mode === "example"));

  useEffect(() => {
    fetch("/api/public").then((r) => (r.ok ? r.json() : Promise.reject())).then((d) => setWells(d.wells)).catch(() => setFailed(true));
  }, []);

  useEffect(() => {
    let gone = false;
    let made: MapType | undefined;
    (async () => {
      const gl = await import("maplibre-gl");
      if (gone || !box.current) return;
      gl.setWorkerUrl("/map/maplibre-gl-worker.mjs");
      made = new gl.Map({
        container: box.current,
        style: { version: 8, sources: {}, layers: [{ id: "bg", type: "background", paint: { "background-color": "#f3f7fc" } }] },
        bounds: [[69.2, 27.6], [75.5, 37]],
        fitBoundsOptions: { padding: 24 },
        cooperativeGestures: true,
        attributionControl: false,
      });
      map.current = made;
      made.addControl(new gl.NavigationControl({ showCompass: false }), "top-right");
      const tip = new gl.Popup({ closeButton: false, closeOnClick: false, offset: 10 });
      made.on("load", () => {
        const m = made!;
        m.addSource("districts", { type: "geojson", data: "/districts.geojson" });
        m.addLayer({ id: "fill", type: "fill", source: "districts", paint: { "fill-color": ["interpolate", ["linear"], ["get", "per_year"], ...SCALE.flat()] as never } });
        m.addLayer({ id: "edge", type: "line", source: "districts", paint: { "line-color": "#ffffff", "line-width": 1.2 } });
        m.addSource("cells", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
        m.addLayer({ id: "cells", type: "fill", source: "cells", paint: { "fill-color": "#f5c400", "fill-opacity": ["*", 0.75, ["get", "share"]], "fill-outline-color": "#7a5c00" } });
        m.addSource("wells", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
        m.addLayer({
          id: "wells", type: "circle", source: "wells",
          paint: { "circle-radius": 8, "circle-color": ["case", ["get", "risk"], "#f5c400", "#1b1f3b"], "circle-stroke-color": "#ffffff", "circle-stroke-width": 2 },
        });
        m.on("mousemove", "fill", (e: MapLayerMouseEvent) => {
          m.getCanvas().style.cursor = "pointer";
          const p = e.features![0].properties;
          const near = m.queryRenderedFeatures(e.point, { layers: ["wells"] })[0];
          const el = document.createElement("div");
          const title = document.createElement("strong");
          title.textContent = near ? near.properties.title : document.documentElement.lang === "ur" ? p.ur : p.name;
          const line = document.createElement("div");
          line.textContent = near ? near.properties.text : `${p.per_year > 0 ? "+" : "−"}${Math.abs(p.per_year).toFixed(1)} cm ${document.documentElement.lang === "ur" ? "ہر سال" : "a year"}`;
          el.append(title, line);
          tip.setLngLat(e.lngLat).setDOMContent(el).addTo(m);
        });
        m.on("mouseleave", "fill", () => { m.getCanvas().style.cursor = ""; tip.remove(); });
        m.on("click", "fill", (e: MapLayerMouseEvent) => router.push(`/district/${e.features![0].properties.slug}`));
        setReady(true);
      });
    })();
    return () => { gone = true; made?.remove(); };
  }, [router]);

  useEffect(() => {
    if (!ready || !map.current) return;
    const features = shown.map((w) => ({
      type: "Feature" as const,
      geometry: { type: "Point" as const, coordinates: [w.lon, w.lat] },
      properties: {
        risk: !!w.arsenic && RISK.includes(w.arsenic),
        title: w.is_example ? "Example well (not real)" : "Farmer's well",
        text: [w.level_ft != null && `Water at ${w.level_ft} ft`, w.arsenic && `Arsenic ${w.arsenic} ppb`, w.tds && `TDS ${w.tds}`, (w.arsenic || w.tds) && (w.verified ? "Lab report checked" : "Reported, not verified")].filter(Boolean).join(" · ") || "No readings yet",
      },
    }));
    (map.current.getSource("cells") as GeoJSONSource).setData({ type: "FeatureCollection", features: hotspots(shown) });
    (map.current.getSource("wells") as GeoJSONSource).setData({ type: "FeatureCollection", features });
  }); // cheap, and keeps the dots in step with the switch

  function choose(next: Mode) {
    setMode(next);
    map.current?.fitBounds(next === "example" ? [[72.6, 29.9], [74, 31.1]] : [[69.2, 27.6], [75.5, 37]], { padding: 24 });
  }
  return (
    <section id="map" className="scroll-mt-4 bg-paper py-14">
      <div className="wrap grid gap-8 lg:grid-cols-[340px_1fr]">
        <div className="grid content-start gap-5">
          <h2>{t("From space and from the field", "خلا سے اور کھیت سے")}</h2>
          <p className="text-soft">{t("District colour is the satellite trend. Dots are wells. Each dot is moved by up to 1 km so nobody can find the exact well.", "ضلع کا رنگ سیٹلائٹ کا رجحان ہے۔ نقطے کنویں ہیں۔ ہر نقطہ ایک کلومیٹر تک ہٹایا گیا ہے تاکہ اصل جگہ معلوم نہ ہو۔")}</p>
          <div dir="ltr">
            <div className="h-3.5 rounded-full" style={{ background: "linear-gradient(90deg,#8c3d17,#cf8a5c 35%,#e4e4e6 68%,#8fabf0)" }} />
            <div className="relative mt-1.5 flex justify-between text-sm"><span>−2.5 cm</span><span className="absolute left-[67.6%] -translate-x-1/2">0</span><span>+1.2 cm</span></div>
          </div>
          <ul className="grid gap-2 text-[.97rem]">
            <li className="flex items-center gap-2.5"><i className="size-4 rounded-full border-2 border-white bg-ink shadow-[0_0_0_1px_#b9c4d8]" />{t("A well", "کنواں")}</li>
            <li className="flex items-center gap-2.5"><i className="size-4 rounded-full border-2 border-white bg-[#f5c400] shadow-[0_0_0_1px_#b9c4d8]" />{t("Arsenic above 10 ppb reported", "آرسینک 10 پی پی بی سے زیادہ بتایا گیا")}</li>
            <li className="flex items-center gap-2.5"><i className="h-4 w-4 bg-[#f5c400bb] [clip-path:polygon(25%_0,75%_0,100%_50%,75%_100%,25%_100%,0_50%)]" />{t("Area where many tests are above 10 ppb", "علاقہ جہاں کئی ٹیسٹ 10 پی پی بی سے زیادہ ہیں")}</li>
          </ul>
          <fieldset className="flex rounded-full bg-sky p-1">
            <legend className="sr-only">{t("Wells to show", "دکھائے جانے والے کنویں")}</legend>
            {(["real", "example"] as Mode[]).map((m) => (
              <button key={m} aria-pressed={mode === m} onClick={() => choose(m)} className={`min-h-11 flex-1 cursor-pointer rounded-full px-3 font-semibold ${mode === m ? "bg-ink text-white" : "text-soft"}`}>
                {m === "real" ? t("Real wells", "اصل کنویں") : t("Examples", "مثالیں")}
              </button>
            ))}
          </fieldset>
          <p className="text-[.97rem]" role="status">
            {failed
              ? t("The wells could not be loaded. Refresh the page to try again.", "کنویں لوڈ نہیں ہو سکے۔ صفحہ دوبارہ کھولیں۔")
              : !wells
                ? t("Loading wells…", "کنویں لوڈ ہو رہے ہیں…")
                : mode === "example"
                  ? t("These wells are made up to show how the map looks. They are never counted.", "یہ کنویں فرضی ہیں، صرف نقشہ دکھانے کے لیے۔ انہیں کبھی شمار نہیں کیا جاتا۔")
                  : shown.length
                    ? t(`${shown.length} wells so far.`, `اب تک ${shown.length} کنویں۔`)
                    : t("No farmer has added a well yet. Yours can be the first.", "ابھی تک کسی کسان نے کنواں شامل نہیں کیا۔ آپ پہلے ہو سکتے ہیں۔")}
          </p>
        </div>
        <div ref={box} dir="ltr" className="h-[520px] overflow-hidden rounded-2xl border border-line lg:h-[640px]" />
      </div>
    </section>
  );
}
