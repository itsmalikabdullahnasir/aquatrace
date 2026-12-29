import type { Metadata } from "next";
import { MyWells } from "@/components/MyWells";

export const metadata: Metadata = { title: "My wells", robots: { index: false } };
export default function Page() {
  return <MyWells />;
}
