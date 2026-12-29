import raw from "@/generated/paths.json";
import rain from "@/generated/rain.json";
import { districts } from "./data";
import { FIRST_YEAR, YEARS, type GameDistrict } from "./game";

/** Plains of KP where tube wells water the fields. The hill districts are left out of the game. */
const KP = ["peshawar", "mardan", "charsadda", "nowshera", "swabi", "bannu", "lakki-marwat", "dera-ismail-khan", "tank"];

/**
 * 2010 to 2019. The NASA POWER rain figures jump in 2020 in every district at once,
 * which looks like a change in their sources and not in the weather, so later years are left out.
 */
export const gameDistricts: GameDistrict[] = districts
  .filter((d) => d.province === "Punjab" || KP.includes(d.slug))
  .map((d) => {
    const mm = new Map((rain as unknown as Record<string, [number, number][]>)[d.slug]);
    const water = new Map(d.yearly);
    return {
      slug: d.slug, name: d.name, ur: d.ur,
      rain: Array.from({ length: YEARS }, (_, i) => mm.get(FIRST_YEAR + i)!),
      real: Array.from({ length: YEARS + 1 }, (_, i) => water.get(FIRST_YEAR - 1 + i) ?? null),
    };
  })
  .filter((d) => d.real[0] !== null && d.real[YEARS] !== null && d.rain.every((r) => r > 0));

export const outlines = raw as { slug: string; d: string }[];
