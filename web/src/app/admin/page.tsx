import type { Metadata } from "next";
import { AdminReports } from "@/components/AdminReports";

export const metadata: Metadata = { title: "Lab reports", robots: { index: false } };
export default function Page() {
  return <AdminReports />;
}
