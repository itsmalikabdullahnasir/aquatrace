// Turn ../data into the small JSON files the pages read.
import { copyFileSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";

const read = (name) => readFileSync(new URL(`../../data/${name}`, import.meta.url), "utf8");
const rows = (name) => read(name).trim().split(/\r?\n/).slice(1).map((line) => line.split(","));

const geo = JSON.parse(read("districts.geojson"));
const { first, last, districts: trends } = JSON.parse(read("satellite_trends.json"));
const months = {};
for (const [slug, month, value] of rows("satellite_tws.csv")) (months[slug] ??= []).push([month, Number(value)]);
const rain = {};
for (const [slug, year, mm] of rows("rainfall.csv")) (rain[slug] ??= []).push([Number(year), Number(mm)]);

const urdu = JSON.parse(readFileSync(new URL("./urdu-names.json", import.meta.url), "utf8"));

const yearly = (series) => {
  const by = {};
  for (const [month, value] of series) (by[month.slice(0, 4)] ??= []).push(value);
  return Object.entries(by)
    .filter(([, v]) => v.length >= 6)
    .map(([y, v]) => [Number(y), Math.round((v.reduce((a, b) => a + b) / v.length) * 10) / 10]);
};

const districts = geo.features.map(({ properties: p }) => ({ ...p, ur: urdu[p.slug] ?? p.name, ...trends[p.slug], yearly: yearly(months[p.slug]) }));
mkdirSync(new URL("../src/generated/", import.meta.url), { recursive: true });
const out = (name, value) => writeFileSync(new URL(`../src/generated/${name}`, import.meta.url), JSON.stringify(value));
out("districts.json", { first, last, districts });
out("months.json", months);
out("rain.json", rain);
out("shapes.json", geo);

// District outlines as drawing paths, for the film and the game. North is up, 100 units to a degree of latitude.
const [WEST, NORTH, SQUEEZE] = [69.2, 37.05, Math.cos((32 * Math.PI) / 180)];
const at = ([lon, lat]) => [Math.round((lon - WEST) * SQUEEZE * 1000) / 10, Math.round((NORTH - lat) * 1000) / 10];
const outlines = geo.features.map(({ properties: { slug }, geometry: g }) => {
    const rings = (g.type === "Polygon" ? [g.coordinates] : g.coordinates).flat();
    const d = rings.map((ring) => {
      let from = [0, 0];
      return ring.map((point, i) => {
        const to = at(point);
        if (i && Math.hypot(to[0] - from[0], to[1] - from[1]) < 1.2 && i < ring.length - 1) return "";
        from = to;
        return `${i ? "L" : "M"}${to.join(" ")}`;
      }).join("") + "Z";
    });
    return { slug, d: d.join("") };
});
out("paths.json", outlines);

// Every month of every district, for the film: one list of dates, then whole tenths of a centimetre.
const slugs = Object.keys(months);
const dates = months[slugs[0]].map(([m]) => m);
if (slugs.some((s) => months[s].length !== dates.length)) throw new Error("Districts have different months");
const film = { dates, outlines, values: Object.fromEntries(slugs.map((s) => [s, months[s].map(([, v]) => Math.round(v * 10))])) };
writeFileSync(new URL("../public/film.json", import.meta.url), JSON.stringify(film));

for (const f of geo.features) f.properties.ur = urdu[f.properties.slug] ?? f.properties.name;
for (const f of geo.features) f.properties.per_year = trends[f.properties.slug].all.per_year;
writeFileSync(new URL("../public/districts.geojson", import.meta.url), JSON.stringify(geo));

// MapLibre loads its worker from a separate file.
const dist = new URL("../node_modules/maplibre-gl/dist/", import.meta.url);
mkdirSync(new URL("../public/map/", import.meta.url), { recursive: true });
for (const name of readdirSync(dist))
  if (/^maplibre-gl-(worker|shared)\.mjs$/.test(name)) copyFileSync(new URL(name, dist), new URL(`../public/map/${name}`, import.meta.url));
