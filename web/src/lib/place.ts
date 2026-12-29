import shapes from "@/generated/shapes.json";

type Ring = number[][];
const inRing = (x: number, y: number, ring: Ring) => {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
};

export function districtAt(lon: number, lat: number): string | null {
  for (const f of shapes.features) {
    const g = f.geometry as unknown as { type: string; coordinates: Ring[] | Ring[][] };
    const parts = (g.type === "Polygon" ? [g.coordinates] : g.coordinates) as Ring[][];
    if (parts.some(([outer, ...holes]) => inRing(lon, lat, outer) && !holes.some((h) => inRing(lon, lat, h)))) return f.properties.slug;
  }
  return null;
}
