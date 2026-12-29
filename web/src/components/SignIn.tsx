"use client";
import { createAuthClient, isAuthError } from "@neon/auth/next";
import { useState } from "react";
import { useLang } from "./Lang";

export const authClient = createAuthClient();

export function SignIn({ onDone }: { onDone: () => void }) {
  const { t } = useLang();
  const [fresh, setFresh] = useState(true);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const email = String(f.get("email"));
    const password = String(f.get("password"));
    setBusy(true);
    setMessage("");
    try {
      if (fresh) await authClient.signUp.email({ email, password, name: String(f.get("name")) });
      else await authClient.signIn.email({ email, password });
      onDone();
    } catch (error) {
      const code = isAuthError(error) ? error.code : "";
      setMessage(
        code === "invalid_credentials" ? t("Wrong email or password.", "ای میل یا پاس ورڈ غلط ہے۔")
          : code === "user_already_exists" ? t("This email already has an account. Sign in instead.", "اس ای میل کا اکاؤنٹ موجود ہے۔ سائن ان کریں۔")
            : !navigator.onLine ? t("No signal. Connect and try again.", "سگنل نہیں ہے۔ کنیکٹ کر کے دوبارہ کوشش کریں۔")
              : t("That did not work. Check your details and try again.", "کام نہیں ہوا۔ تفصیل دیکھ کر دوبارہ کوشش کریں۔"),
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="wrap grid gap-10 py-14 md:grid-cols-[1.2fr_1fr] md:items-start">
      <div>
        <h1 className="!text-[clamp(2.2rem,5vw,3.8rem)]">{t("Keep a record of your well", "اپنے کنویں کا ریکارڈ رکھیں")}</h1>
        <p className="mt-5 max-w-lg text-lg text-soft">{t("Write down the water level a few times a year. You see whether it is falling, and your district gets a clearer picture.", "سال میں چند بار پانی کی سطح لکھیں۔ آپ کو پتہ چلے گا کہ پانی گر رہا ہے یا نہیں، اور آپ کے ضلع کی تصویر واضح ہوگی۔")}</p>
        <p className="mt-4 max-w-lg text-soft">{t("Your name, email and exact location stay private. The map shows a point moved by up to 1 km.", "آپ کا نام، ای میل اور اصل جگہ نجی رہتی ہے۔ نقشے پر نقطہ ایک کلومیٹر تک ہٹا کر دکھایا جاتا ہے۔")}</p>
      </div>
      <form onSubmit={submit} className="grid gap-4 rounded-2xl border border-line bg-paper p-7">
        <h2 className="!text-2xl">{fresh ? t("Create an account", "اکاؤنٹ بنائیں") : t("Sign in", "سائن ان")}</h2>
        {fresh && <label><span className="label">{t("Name", "نام")}</span><input className="field" name="name" required maxLength={60} autoComplete="name" /></label>}
        <label><span className="label">{t("Email", "ای میل")}</span><input dir="ltr" className="field" name="email" type="email" required autoComplete="email" /></label>
        <label><span className="label">{t("Password (at least 8 characters)", "پاس ورڈ (کم از کم 8 حروف)")}</span><input dir="ltr" className="field" name="password" type="password" minLength={8} required autoComplete={fresh ? "new-password" : "current-password"} /></label>
        <button className="btn" disabled={busy}>{fresh ? t("Create account", "اکاؤنٹ بنائیں") : t("Sign in", "سائن ان")}</button>
        {message && <p role="alert" className="font-medium text-[#a11d1d]">{message}</p>}
        <button type="button" className="min-h-11 cursor-pointer text-water underline" onClick={() => { setFresh(!fresh); setMessage(""); }}>
          {fresh ? t("I already have an account", "میرا اکاؤنٹ موجود ہے") : t("I need an account", "مجھے اکاؤنٹ چاہیے")}
        </button>
      </form>
    </div>
  );
}
