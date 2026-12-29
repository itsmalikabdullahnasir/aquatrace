import type { Crop } from "./game";

/** One plant of each crop as flat shapes. Box: 24 wide, 40 tall, standing on y = 0, up is negative. */
export type Mark = { d: string; fill?: string; stroke?: string; w?: number };

const ear = (x: number, y: number) => `M${x} ${y}c-2.6-1.6-2.6-5 0-10c2.6 5 2.6 8.4 0 10Z`;
export const PLANTS: Record<Crop, { tall: number; marks: Mark[] }> = {
  wheat: {
    tall: 0.72,
    marks: [
      { d: "M4 0Q5-14 3-24M12 0V-28M20 0Q19-14 21-24M8 0Q9-10 8-18M16 0Q15-10 16-18", stroke: "#b9862b", w: 1.6 },
      { d: `${ear(3, -22)}${ear(12, -27)}${ear(21, -22)}${ear(8, -16)}${ear(16, -16)}`, fill: "#f0bd3f" },
    ],
  },
  rice: {
    tall: 0.68,
    marks: [
      { d: "M12 0Q9-18 1-24M12 0Q10-22 6-32M12 0V-34M12 0Q14-22 18-32M12 0Q15-18 23-24", stroke: "#3f8f3a", w: 2 },
      { d: "M6-32q-5 1-6 7M18-32q5 1 6 7M12-34q4 0 5 6", stroke: "#d9c04a", w: 2.4 },
    ],
  },
  maize: {
    tall: 1,
    marks: [
      { d: "M12 0V-36", stroke: "#4c8a34", w: 2.6 },
      { d: "M12-8Q3-20 1-12Q7-12 12-5ZM12-14Q21-27 23-18Q17-18 12-10ZM12-22Q4-34 2-26Q8-26 12-18Z", fill: "#5da03c" },
      { d: "M13-15c4-1 6-5 5-10c-4 1-6 5-5 10Z", fill: "#f2c230" },
      { d: "M12-35l-4-5M12-35v-6M12-35l4-5", stroke: "#d8b25a", w: 1.4 },
    ],
  },
  cotton: {
    tall: 0.66,
    marks: [
      { d: "M12 0V-26M12-8L4-16M12-10L20-18M12-18L6-26M12-19L18-28", stroke: "#6f5a35", w: 1.8 },
      { d: "M3-9a4 3 0 1 0 .1 0ZM19-11a4 3 0 1 0 .1 0ZM12-15a4 3 0 1 0 .1 0Z", fill: "#4f8b3b" },
      { d: "M4-14a3.6 3.6 0 1 0 .1 0ZM20-16a3.6 3.6 0 1 0 .1 0ZM6-24a3.6 3.6 0 1 0 .1 0ZM18-26a3.6 3.6 0 1 0 .1 0ZM12-24a3.6 3.6 0 1 0 .1 0Z", fill: "#ffffff" },
    ],
  },
  cane: {
    tall: 1.18,
    marks: [
      { d: "M5 0Q4-18 6-32M12 0V-34M19 0Q20-18 18-32", stroke: "#8fa53a", w: 3.4 },
      { d: "M3-8h4M3-16h4M4-24h4M10-10h4M10-19h4M10-27h4M17-8h4M17-16h4M16-24h4", stroke: "#5f7424", w: 1 },
      { d: "M6-31Q0-42-3-30M6-31Q8-42 14-37M12-33Q9-44 3-40M12-33Q16-45 21-38M18-31Q20-42 27-30M18-31Q16-40 11-41", stroke: "#4f9338", w: 2 },
    ],
  },
  pulses: {
    tall: 0.5,
    marks: [
      { d: "M12 0Q7-8 4-14M12 0V-20M12 0Q17-8 20-14", stroke: "#4c7d35", w: 1.8 },
      { d: "M4-9a4.4 3.6 0 1 0 .1 0ZM20-9a4.4 3.6 0 1 0 .1 0ZM12-15a5 4 0 1 0 .1 0ZM9-5a3.6 3 0 1 0 .1 0ZM16-5a3.6 3 0 1 0 .1 0Z", fill: "#63a046" },
      { d: "M6-6q3 1 4 5M18-7q-3 1-4 5M13-13q3 1 3 5", stroke: "#c6dc86", w: 2 },
    ],
  },
};
