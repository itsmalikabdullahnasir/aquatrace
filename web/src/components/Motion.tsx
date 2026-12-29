"use client";
import { useSyncExternalStore } from "react";
import { useLang } from "./Lang";

const KEY = "aquatrace-motion";
const listeners = new Set<() => void>();
let choice: string | null | undefined;
const query = () => matchMedia("(prefers-reduced-motion: reduce)");
const read = () => {
  if (choice === undefined) try { choice = localStorage.getItem(KEY); } catch { choice = null; }
  return choice ? choice === "on" : !query().matches;
};
const subscribe = (fn: () => void) => {
  const q = query();
  listeners.add(fn);
  q.addEventListener("change", fn);
  return () => { listeners.delete(fn); q.removeEventListener("change", fn); };
};

/** Moving pictures: what the device asks for, unless the visitor chose with the switch. */
export const useMotion = () => useSyncExternalStore(subscribe, read, () => true);

export function MotionSwitch({ className }: { className?: string }) {
  const { t } = useLang();
  const on = useMotion();
  return (
    <button
      className={`min-h-11 cursor-pointer px-2 text-[.95rem] underline decoration-1 ${className ?? ""}`}
      onClick={() => { choice = on ? "off" : "on"; try { localStorage.setItem(KEY, choice); } catch { /* keeps for this visit */ } listeners.forEach((fn) => fn()); }}
    >
      {on ? t("Turn motion off", "حرکت بند کریں") : t("Turn motion on", "حرکت چلائیں")}
    </button>
  );
}
