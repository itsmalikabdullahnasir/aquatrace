"use client";
/* eslint-disable @next/next/no-img-element */
import { useCallback, useEffect, useState } from "react";

type Report = { id: string; tested_on: string; arsenic: string | null; tds: number | null; photo: string; district: string };

export function AdminReports() {
  const [reports, setReports] = useState<Report[] | null>(null);
  const [message, setMessage] = useState("Loading…");
  const load = useCallback(async () => {
    const reply = await fetch("/api/admin").catch(() => null);
    const data = await reply?.json().catch(() => null);
    if (reply?.ok) setReports(data.reports);
    else setMessage(data?.error ?? "The reports could not be loaded.");
  }, []);
  useEffect(() => { queueMicrotask(load); }, [load]);
  async function approve(id: string) {
    const reply = await fetch("/api/admin", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id }) }).catch(() => null);
    if (reply?.ok) load();
    else setMessage("That did not save. Try again.");
  }
  return (
    <div className="wrap py-12" dir="ltr">
      <h1 className="!text-5xl">Lab reports to check</h1>
      {!reports ? <p className="mt-6" role="status">{message} <a className="text-water underline" href="/my">Go to My wells</a></p>
        : !reports.length ? <p className="mt-6">Nothing is waiting.</p>
          : reports.map((r) => (
            <article key={r.id} className="mt-8 grid gap-6 rounded-2xl border border-line bg-paper p-6 md:grid-cols-2">
              <img src={r.photo} alt="Lab report sent by the well's owner" className="w-full rounded-lg" />
              <div className="grid content-start justify-items-start gap-3">
                <h2 className="!text-2xl capitalize">{r.district.replaceAll("-", " ")}, {r.tested_on}</h2>
                <p>Arsenic: {r.arsenic ? `${r.arsenic} ppb` : "not given"}<br />TDS: {r.tds ?? "not given"}</p>
                <button className="btn" onClick={() => approve(r.id)}>The report matches these values</button>
              </div>
            </article>
          ))}
    </div>
  );
}
