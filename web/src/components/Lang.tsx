"use client";
import { createContext, useCallback, useContext, useEffect, useSyncExternalStore } from "react";

type Lang = "en" | "ur";
const KEY = "aquatrace-lang";
const listeners = new Set<() => void>();
const read = (): Lang => (localStorage.getItem(KEY) === "ur" ? "ur" : "en");
const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => void listeners.delete(fn);
};
const Context = createContext<Lang>("en");

export function LangProvider({ children }: { children: React.ReactNode }) {
  const lang = useSyncExternalStore(subscribe, read, () => "en" as Lang);
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "ur" ? "rtl" : "ltr";
  }, [lang]);
  return <Context value={lang}>{children}</Context>;
}

export function useLang() {
  const lang = useContext(Context);
  const t = useCallback((en: string, ur: string) => (lang === "ur" ? ur : en), [lang]);
  const set = (next: Lang) => {
    localStorage.setItem(KEY, next);
    listeners.forEach((fn) => fn());
  };
  return { lang, t, set };
}

/** Text in both languages, for use inside server pages. */
export function T({ en, ur }: { en: React.ReactNode; ur: React.ReactNode }) {
  return useContext(Context) === "ur" ? ur : en;
}
