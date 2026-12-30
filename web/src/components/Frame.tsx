"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLang } from "./Lang";

export function Header() {
  const { t, lang, set } = useLang();
  const path = usePathname();
  const links = [
    ["/#map", t("Map", "نقشہ")],
    ["/play", t("Play", "کھیلیں")],
    ["/blocks", t("3D", "تھری ڈی")],
    ["/under", t("Ground", "زمین")],
    ["/tips", t("Save water", "پانی بچائیں")],
    ["/about", t("How it works", "طریقہ کار")],
  ];
  return (
    <header className="bg-paper">
      <div className="wrap flex flex-wrap items-center gap-x-3 sm:gap-x-6 gap-y-1 py-3">
        <Link href="/" className="flex items-center gap-2.5 font-head text-xl font-bold tracking-tight" dir="ltr">
          <svg width="22" height="30" viewBox="0 0 22 30" aria-hidden>
            <rect width="22" height="30" rx="4" fill="#a9572a" />
            <rect x="6" width="10" height="26" fill="#f3f7fc" />
            <rect x="6" y="14" width="10" height="12" fill="#1746d1" />
          </svg>
          AquaTrace
        </Link>
        <nav className="order-3 flex w-full justify-between gap-1 text-[.92rem] sm:order-none sm:w-auto sm:gap-5 sm:text-[.98rem]">
          {links.map(([href, label]) => (
            <Link key={href} href={href} className={`py-1.5 hover:text-water ${path === href ? "font-semibold text-water" : ""}`}>
              {label}
            </Link>
          ))}
        </nav>
        <div className="ms-auto flex items-center gap-1 sm:gap-2">
          <button onClick={() => set(lang === "ur" ? "en" : "ur")} className="min-h-11 px-2 font-semibold sm:px-3 hover:text-water" lang={lang === "ur" ? "en" : "ur"}>
            {lang === "ur" ? "English" : "اردو"}
          </button>
          <Link href="/my" className="btn">{t("My wells", "میرے کنویں")}</Link>
        </div>
      </div>
    </header>
  );
}

export function Footer() {
  const { t } = useLang();
  return (
    <footer className="mt-24 bg-deep py-12 text-[#f1dccb]">
      <div className="wrap grid gap-8 md:grid-cols-[1.4fr_1fr]">
        <p className="max-w-xl">
          {t(
            "AquaTrace is a student research project. It is not a medical or official water-safety service. Get drinking water tested by PCRWR or another laboratory.",
            "ایکوا ٹریس ایک طالب علم کا تحقیقی منصوبہ ہے۔ یہ طبی یا سرکاری خدمت نہیں ہے۔ پینے کا پانی پی سی آر ڈبلیو آر یا کسی لیبارٹری سے ٹیسٹ کروائیں۔",
          )}
        </p>
        <p className="text-sm md:text-end">
          {t("Water storage: NASA GSFC GRACE and GRACE-FO. Rain: NASA POWER. Districts: geoBoundaries.", "پانی کا ذخیرہ: ناسا گریس۔ بارش: ناسا پاور۔ اضلاع: جیو باؤنڈریز۔")}{" "}
          <a className="underline" href="https://github.com/itsmalikabdullahnasir/aquatrace">{t("Code and data", "کوڈ اور ڈیٹا")}</a>
        </p>
      </div>
    </footer>
  );
}
