import type { Metadata, Viewport } from "next";
import { Familjen_Grotesk, Instrument_Sans, Noto_Nastaliq_Urdu } from "next/font/google";
import { Footer, Header } from "@/components/Frame";
import { LangProvider } from "@/components/Lang";
import { Offline } from "@/components/Offline";
import "./globals.css";

const familjen = Familjen_Grotesk({ subsets: ["latin"], variable: "--font-familjen" });
const instrument = Instrument_Sans({ subsets: ["latin"], variable: "--font-instrument" });
const urdu = Noto_Nastaliq_Urdu({ subsets: ["arabic"], variable: "--font-urdu", preload: false });

export const metadata: Metadata = {
  metadataBase: new URL("https://aquatrace-pk.vercel.app"),
  title: { default: "AquaTrace: the water under Punjab and KP", template: "%s | AquaTrace" },
  description: "Satellite water storage and farmers' own well readings for every district of Punjab and Khyber Pakhtunkhwa.",
  manifest: "/manifest.webmanifest",
};
export const viewport: Viewport = { themeColor: "#ffffff" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning className={`${familjen.variable} ${instrument.variable} ${urdu.variable}`}>
      <body>
        <LangProvider>
          <Header />
          <main>{children}</main>
          <Footer />
          <Offline />
        </LangProvider>
      </body>
    </html>
  );
}
