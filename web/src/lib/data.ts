import raw from "@/generated/districts.json";

export type Trend = { per_year: number; low: number; high: number };
export type District = {
  slug: string;
  name: string;
  ur: string;
  province: string;
  lon: number;
  lat: number;
  all: Trend;
  since2015: Trend;
  latest_cm: number;
  last12_cm: number;
  months: number;
  yearly: [number, number][];
};

export const districts = raw.districts as unknown as District[];
export const firstMonth = raw.first;
export const lastMonth = raw.last;
export const bySlug = new Map(districts.map((d) => [d.slug, d]));

export const signed = (n: number, digits = 1) => `${n > 0 ? "+" : n < 0 ? "−" : ""}${Math.abs(n).toFixed(digits)}`;

/** Only call it a rise or a fall when the whole error range agrees. */
export const direction = (t: Trend) => (t.high < 0 ? "falling" : t.low > 0 ? "rising" : "unclear");
