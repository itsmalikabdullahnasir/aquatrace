"use client";
import { useRef, useSyncExternalStore } from "react";
import { START_LEVEL, YEARS, meanRain, type GameDistrict, type YearLog } from "@/lib/game";
import { useLang } from "./Lang";
import { PlantMarks } from "./Plant";

const watch = (fn: () => void) => { const m = matchMedia("(max-width: 700px)"); m.addEventListener("change", fn); return () => m.removeEventListener("change", fn); };

/** The whole game as one picture: ten columns of ground, with your water and the real water. */
export function TenYears({ log, d, name }: { log: YearLog[]; d: GameDistrict; name: string }) {
  const { t, lang } = useLang();
  const narrow = useSyncExternalStore(watch, () => matchMedia("(max-width: 700px)").matches, () => false);
  const svg = useRef<SVGSVGElement>(null);
  const [W, H, top] = narrow ? [390, 430, 118] : [1440, 540, 170];
  const pad = narrow ? 14 : 130;
  const col = (W - pad * 2) / YEARS;
  const real = d.real.map((v) => (v === null ? null : START_LEVEL - (v - d.real[0]!)));
  const deepest = Math.max(70, ...log.map((l) => Math.max(l.level, l.bore)), ...real.map((v) => v ?? 0)) + 12;
  const Y = (ft: number) => top + (ft / deepest) * (H - top);
  const X = (i: number) => pad + col * i; // edge of a year
  const mine = [log[0].before, ...log.map((l) => l.level)];
  const last = log.length;
  const avg = meanRain(d);
  const line = mine.map((v, i) => `${i ? "L" : "M"}${X(i).toFixed(1)} ${Y(v).toFixed(1)}`).join("");
  const seen = real.flatMap((v, i) => (v === null ? [] : [`${X(i).toFixed(1)} ${Y(v).toFixed(1)}`])).map((p, i) => `${i ? "L" : "M"}${p}`).join("");
  const size = narrow ? 13 : 17;
  const yMine = Y(mine[last]), yReal = Y(real[YEARS]!);
  const apart = Math.abs(yMine - yReal) < size * 1.8 ? (yMine <= yReal ? -1 : 1) * size : 0;

  async function save() {
    const node = svg.current!;
    const copy = node.cloneNode(true) as SVGSVGElement;
    copy.setAttribute("width", String(W * 2));
    copy.setAttribute("height", String(H * 2));
    const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(copy)], { type: "image/svg+xml" }));
    const img = new Image();
    img.src = url;
    await img.decode();
    const canvas = document.createElement("canvas");
    canvas.width = W * 2;
    canvas.height = H * 2;
    canvas.getContext("2d")!.drawImage(img, 0, 0);
    URL.revokeObjectURL(url);
    const a = document.createElement("a");
    a.href = canvas.toDataURL("image/png");
    a.download = `ten-years-${d.slug}.png`;
    a.click();
  }

  const label = (x: number, y: number, text: string, fill: string, ink: string) => {
    const w = text.length * size * (lang === "ur" ? 0.5 : 0.53) + 16;
    const left = Math.min(Math.max(x, 4), W - w - 4);
    return (
      <g key={text}>
        <rect x={left} y={y - size * 0.95} width={w} height={size * 1.9} rx="5" fill={fill} />
        <text x={left + w / 2} y={y + size * 0.34} textAnchor="middle" fontSize={size} fontWeight="600" fill={ink} direction={lang === "ur" ? "rtl" : "ltr"}>{text}</text>
      </g>
    );
  };

  return (
    <figure dir="ltr">
      <svg
        ref={svg} viewBox={`0 0 ${W} ${H}`} className="block w-full" fontFamily="'Instrument Sans', system-ui, sans-serif" role="img"
        aria-label={t(`Ten years of water in ${name}. Yours went from ${START_LEVEL} to ${Math.round(mine[last])} feet deep. The real water, drawn the same way, went to ${Math.round(real[YEARS]!)}.`, `${name} میں دس سال کا پانی۔ آپ کا پانی ${START_LEVEL} سے ${Math.round(mine[last])} فٹ تک گیا۔ اصل پانی ${Math.round(real[YEARS]!)} فٹ تک گیا۔`)}
      >
        <defs>
          <linearGradient id="ten-water" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#1c51e6" stopOpacity=".92" /><stop offset=".55" stopColor="#1746d1" stopOpacity=".8" /><stop offset="1" stopColor="#0f2f9a" stopOpacity=".62" /></linearGradient>
        </defs>
        <rect width={W} height={top} fill="#dce9fb" />
        <rect y={top} width={W} height={H - top} fill="#a9572a" />
        <path d={`M0 ${top}H${W}V${top + 26}Q${W * 0.75} ${top + 12} ${W * 0.5} ${top + 24}T0 ${top + 20}Z`} fill="#e2a550" />
        <path d={`M0 ${top + (H - top) * 0.45}Q${W * 0.3} ${top + (H - top) * 0.37} ${W * 0.6} ${top + (H - top) * 0.46}T${W} ${top + (H - top) * 0.42}V${H}H0Z`} fill="#8a4225" />
        <path d={`M0 ${top + (H - top) * 0.76}Q${W * 0.3} ${top + (H - top) * 0.82} ${W * 0.6} ${top + (H - top) * 0.74}T${W} ${top + (H - top) * 0.79}V${H}H0Z`} fill="#6b3520" />
        <path d={`M0 ${Y(mine[0])}L${line.slice(1)}${last === YEARS ? `H${W}V${H}` : `V${H}`}H0Z`} fill="url(#ten-water)" />
        {log.map((l, i) => {
          const mid = X(i) + col / 2;
          const drops = Math.max(1, Math.round((l.rain / avg) * 5));
          const s = narrow ? 0.62 : 1.02;
          return (
            <g key={l.year} className="ten-col" style={{ animationDelay: `${i * 130}ms` }}>
              <path d={`M-16 6a7 7 0 0 1 1-14a11 11 0 0 1 20-3a9 9 0 0 1 11 9a5 5 0 0 1-2 8Z`} transform={`translate(${mid} ${narrow ? 38 : 52}) scale(${narrow ? 0.62 : 1.25})`} fill={l.rain < avg * 0.9 ? "#ffffff" : "#92a7c6"} />
              {Array.from({ length: drops }, (_, k) => {
                const gapX = narrow ? 4.6 : 11;
                return <path key={k} d="M0-7q6 11 0 13q-6-2 0-13Z" transform={`translate(${mid + (k - (drops - 1) / 2) * gapX} ${narrow ? 50 : 76}) scale(${narrow ? 0.62 : 1.15})`} fill="#1746d1" />;
              })}
              <text x={mid} y={narrow ? 18 : 24} textAnchor="middle" fontSize={narrow ? 11.5 : 17} fontWeight="700" fill="#1b1f3b">{narrow ? `’${String(l.year).slice(2)}` : l.year}</text>
              {l.plots.map((c, k) => {
                const x = narrow ? mid - 15 + (k % 2) * 15 : mid - col * 0.46 + (k * col * 0.92) / 4;
                const y = narrow ? top - 2 - (k < 2 ? 34 : 0) : top - 2;
                return <g key={k} transform={`translate(${x} ${y}) scale(${s} ${s * (0.4 + 0.6 * l.yields[k])})`} opacity={l.yields[k] < 0.35 ? 0.45 : 1}><PlantMarks crop={c} /></g>;
              })}
              <rect x={mid - (narrow ? 4 : 7)} y={top} width={narrow ? 8 : 14} height={Y(l.bore) - top} fill="#f3f7fc" />
              <rect x={mid - (narrow ? 2.5 : 5)} y={top} width={narrow ? 5 : 10} height={Y(l.bore) - top - 2} fill="#2a120c" />
              {Y(l.level) < Y(l.bore) && <rect x={mid - (narrow ? 2.5 : 5)} y={(Y(l.level) + Y(l.before)) / 2} width={narrow ? 5 : 10} height={Math.max(0, Y(l.bore) - (Y(l.level) + Y(l.before)) / 2 - 2)} fill="#6f9bff" />}
              {l.dry && <path d={`M${mid - 8} ${Y(l.bore) + 8}l16 16m0-16l-16 16`} stroke="#f5c400" strokeWidth="4" strokeLinecap="round" />}
              {Array.from({ length: 3 }, (_, k) => <circle key={k} cx={mid + (k - 1) * (narrow ? 8 : 16)} cy={H - (narrow ? 14 : 20)} r={narrow ? 3 : 6} fill={k < l.joined ? "#ffffff" : "none"} stroke="#ffffff" strokeOpacity=".7" strokeWidth="1.5" />)}
            </g>
          );
        })}
        <path d={line} fill="none" stroke="#cfe0ff" strokeWidth={narrow ? 3 : 4} strokeLinejoin="round" />
        <path d={seen} fill="none" stroke="#ffffff" strokeWidth={narrow ? 2.5 : 3.5} strokeDasharray="10 8" strokeLinejoin="round" />
        {label(X(last) - (narrow ? 60 : -8), yMine + apart, t(`You ${Math.round(mine[last])} ft`, `آپ ${Math.round(mine[last])} فٹ`), "#cfe0ff", "#1b1f3b")}
        {label(last === YEARS ? X(YEARS) + (narrow ? -60 : 8) : X(YEARS) - 60, yReal - apart, t(`Real ${Math.round(real[YEARS]!)} ft`, `اصل ${Math.round(real[YEARS]!)} فٹ`), "#ffffff", "#1b1f3b")}
      </svg>
      <figcaption className="wrap mt-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 text-[.95rem] text-soft" dir={lang === "ur" ? "rtl" : "ltr"}>
        <span className="max-w-3xl">
          {t("Drops show each year's real rain. The dashed line is the real water seen by satellite, straight across 2017 and 2018 when there is no yearly figure. White dots are neighbours who kept the limit.", "قطرے ہر سال کی اصل بارش ہیں۔ ٹوٹی لکیر سیٹلائٹ کا اصل پانی ہے۔ 2017 اور 2018 کا سالانہ عدد نہیں، اس لیے وہاں سیدھی لکیر ہے۔ سفید نقطے وہ پڑوسی ہیں جنہوں نے حد مانی۔")}
        </span>
        <button className="btn btn-quiet" onClick={save}>{t("Save the drawing", "تصویر محفوظ کریں")}</button>
      </figcaption>
    </figure>
  );
}
