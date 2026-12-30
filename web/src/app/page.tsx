import Link from "next/link";
import { CrossSection } from "@/components/CrossSection";
import { T } from "@/components/Lang";
import { PlayTeaser } from "@/components/PlayTeaser";
import { UnderTeaser } from "@/components/UnderTeaser";
import { WaterFilm } from "@/components/WaterFilm";
import { WaterMap } from "@/components/WaterMap";
import { gameDistricts } from "@/lib/play";
import { direction, districts, lastMonth, signed } from "@/lib/data";

export default function Home() {
  const ranked = [...districts].sort((a, b) => a.all.per_year - b.all.per_year);
  const falling = districts.filter((d) => direction(d.all) === "falling").length;
  const lastYear = Math.max(...districts[0].yearly.map(([y]) => y));
  const worst = ranked[0];
  return (
    <>
      <section className="bg-paper">
        <div className="wrap grid items-end gap-6 pt-8 pb-8 md:grid-cols-[1.7fr_1fr] md:pt-10 md:pb-10">
          <h1><T en="The water under Punjab is going down" ur="پنجاب کے نیچے پانی کم ہو رہا ہے" /></h1>
          <div className="grid gap-5">
            <p className="text-lg text-soft">
              <T
                en="Satellites weigh the water from space. Farmers measure it in their own wells. Move the years to see each Punjab district change."
                ur="سیٹلائٹ خلا سے پانی کا وزن کرتے ہیں۔ کسان اپنے کنویں میں اسے ناپتے ہیں۔ سال بدل کر پنجاب کے ہر ضلع کی تبدیلی دیکھیں۔"
              />
            </p>
            <div className="flex flex-wrap gap-3">
              <Link href="/play" className="btn"><T en="Play: ten years, one well" ur="کھیلیں: دس سال، ایک کنواں" /></Link>
              <Link href="/my" className="btn btn-quiet"><T en="Add your well" ur="اپنا کنواں شامل کریں" /></Link>
            </div>
          </div>
        </div>
      </section>
      <CrossSection districts={districts} lastYear={lastYear} />

      <section className="wrap grid gap-8 py-16 md:grid-cols-[1fr_1.4fr] md:gap-14">
        <h2>
          <T en={`${falling} of ${districts.length} districts are clearly losing water`} ur={`${districts.length} میں سے ${falling} اضلاع میں پانی واضح طور پر کم ہو رہا ہے`} />
        </h2>
        <div className="grid gap-4 text-lg">
          <p>
            <T
              en={<>The fastest is <Link className="font-semibold text-water underline" href={`/district/${worst.slug}`}>{worst.name}</Link>, at {signed(worst.all.per_year)} cm of water a year since 2002. A centimetre here means a layer 1 cm deep over the whole district.</>}
              ur={<>سب سے تیز کمی <Link className="text-water underline" href={`/district/${worst.slug}`}>{worst.ur}</Link> میں ہے: 2002 سے ہر سال {signed(worst.all.per_year)} سینٹی میٹر پانی۔ ایک سینٹی میٹر کا مطلب پورے ضلع پر ایک سینٹی میٹر گہری تہہ ہے۔</>}
            />
          </p>
          <p className="text-soft">
            <T
              en={`The satellite sees all water together: groundwater, soil, rivers and snow. It also blurs areas about 300 km wide, so neighbouring districts look alike. It is not the depth of your well. Data runs to ${new Date(lastMonth).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" })}.`}
              ur="سیٹلائٹ سارا پانی اکٹھا دیکھتا ہے: زیر زمین پانی، مٹی، دریا اور برف۔ یہ تقریباً 300 کلومیٹر کے علاقے کو ملا کر دکھاتا ہے، اس لیے قریبی اضلاع ایک جیسے نظر آتے ہیں۔ یہ آپ کے کنویں کی گہرائی نہیں ہے۔"
            />
          </p>
        </div>
      </section>

      <PlayTeaser d={gameDistricts.find((d) => d.slug === "okara") ?? gameDistricts[0]} count={gameDistricts.length} />
      <UnderTeaser />
      <WaterFilm names={Object.fromEntries(districts.map((d) => [d.slug, [d.name, d.ur]]))} />
      <WaterMap />

      <section className="wrap pt-16">
        <h2><T en="Every district" ur="تمام اضلاع" /></h2>
        <p className="mt-3 max-w-2xl text-soft"><T en="Change in stored water per year since 2002, in centimetres. “Unclear” means the error range includes zero." ur="2002 سے ہر سال ذخیرہ شدہ پانی میں تبدیلی، سینٹی میٹر میں۔ ”غیر واضح“ کا مطلب ہے کہ غلطی کی حد میں صفر شامل ہے۔" /></p>
        <ul className="mt-7 grid gap-x-10 sm:grid-cols-2 lg:grid-cols-3">
          {ranked.map((d) => {
            const way = direction(d.all);
            return (
              <li key={d.slug} className="border-b border-line">
                <Link href={`/district/${d.slug}`} className="flex items-center justify-between gap-3 py-2.5 hover:text-water">
                  <T en={d.name} ur={d.ur} />
                  <span dir="ltr" className={`tabular-nums ${way === "falling" ? "font-semibold text-clay" : way === "rising" ? "font-semibold text-water" : "text-soft"}`}>
                    {way === "unclear" ? <T en="unclear" ur="غیر واضح" /> : signed(d.all.per_year)}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>
    </>
  );
}
