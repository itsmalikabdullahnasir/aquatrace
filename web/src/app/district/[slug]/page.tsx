import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DistrictView } from "@/components/DistrictView";
import months from "@/generated/months.json";
import rain from "@/generated/rain.json";
import { gameDistricts } from "@/lib/play";
import { bySlug, districts } from "@/lib/data";

type Props = { params: Promise<{ slug: string }> };
export const dynamicParams = false;
export const generateStaticParams = () => districts.map(({ slug }) => ({ slug }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const d = bySlug.get((await params).slug);
  return { title: d?.name, description: `Water storage in ${d?.name} since 2002, from NASA satellites.` };
}

export default async function Page({ params }: Props) {
  const d = bySlug.get((await params).slug);
  if (!d) notFound();
  const series = (months as unknown as Record<string, [string, number][]>)[d.slug].map(([m, v]): [number, number] => {
    const [y, mo, day] = m.split("-").map(Number);
    return [Math.round((y + (mo - 1 + (day - 1) / 31) / 12) * 1000) / 1000, v];
  });
  return <DistrictView d={d} months={series} rain={(rain as unknown as Record<string, [number, number][]>)[d.slug]} playable={gameDistricts.some((x) => x.slug === d.slug)} />;
}
