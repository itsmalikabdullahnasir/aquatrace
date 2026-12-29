import { PLANTS } from "@/lib/cropart";
import type { Crop } from "@/lib/game";

/** One crop, drawn the same way as in the fields. */
export function PlantMarks({ crop }: { crop: Crop }) {
  return PLANTS[crop].marks.map((m) => <path key={m.d} d={m.d} fill={m.fill ?? "none"} stroke={m.stroke} strokeWidth={m.w} strokeLinecap="round" />);
}
export function Plant({ crop, className }: { crop: Crop; className?: string }) {
  return <svg viewBox="-6 -47 36 49" className={className} aria-hidden><PlantMarks crop={crop} /></svg>;
}
