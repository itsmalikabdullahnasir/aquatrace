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

const yearly = (series) => {
  const by = {};
  for (const [month, value] of series) (by[month.slice(0, 4)] ??= []).push(value);
  return Object.entries(by)
    .filter(([, v]) => v.length >= 6)
    .map(([y, v]) => [Number(y), Math.round((v.reduce((a, b) => a + b) / v.length) * 10) / 10]);
};

const districts = geo.features.map(({ properties: p }) => ({ ...p, ...trends[p.slug], yearly: yearly(months[p.slug]) }));
mkdirSync(new URL("../src/generated/", import.meta.url), { recursive: true });
const out = (name, value) => writeFileSync(new URL(`../src/generated/${name}`, import.meta.url), JSON.stringify(value));
out("districts.json", { first, last, districts });
out("months.json", months);
out("rain.json", rain);
out("shapes.json", geo);
for (const f of geo.features) f.properties.per_year = trends[f.properties.slug].all.per_year;
writeFileSync(new URL("../public/districts.geojson", import.meta.url), JSON.stringify(geo));

// MapLibre loads its worker from a separate file.
const dist = new URL("../node_modules/maplibre-gl/dist/", import.meta.url);
mkdirSync(new URL("../public/map/", import.meta.url), { recursive: true });
for (const name of readdirSync(dist))
  if (/^maplibre-gl-(worker|shared)\.mjs$/.test(name)) copyFileSync(new URL(name, dist), new URL(`../public/map/${name}`, import.meta.url));
