import type { Metadata } from "next";
import { T } from "@/components/Lang";

export const metadata: Metadata = { title: "Save water", description: "Four ways to use less irrigation water, with the evidence for each." };

const TIPS = [
  {
    big: "15 cm",
    en: ["Let rice fields dry a little", "Push a pipe with holes into the field and watch the water inside it. Flood again only when it drops 15 cm below the soil. Start two weeks after transplanting, and keep the field wet while the rice flowers."],
    ur: ["دھان کے کھیت کو تھوڑا سوکھنے دیں", "کھیت میں سوراخوں والا پائپ لگائیں اور اس میں پانی دیکھیں۔ جب پانی مٹی سے 15 سینٹی میٹر نیچے چلا جائے تب دوبارہ پانی دیں۔ پنیری لگانے کے دو ہفتے بعد شروع کریں، اور پھول آنے پر کھیت گیلا رکھیں۔"],
    proof: ["Saves up to 30% of the water. Field trials measured 8% to 43%.", "30 فیصد تک پانی کی بچت۔ تجربات میں 8 سے 43 فیصد۔"],
    source: ["IRRI, Rice Today", "https://ricetoday.irri.org/?p=32436"],
  },
  {
    big: "28%",
    en: ["Level the land with a laser", "On flat land water reaches every corner without extra flooding. Ask about hiring a leveller rather than buying one."],
    ur: ["لیزر سے زمین ہموار کریں", "ہموار زمین پر پانی زیادہ بھرے بغیر ہر کونے تک پہنچتا ہے۔ مشین خریدنے کے بجائے کرائے پر لیں۔"],
    proof: ["A survey of 80 farms found 28% less water used on rice and 12% less on wheat.", "80 کھیتوں کے سروے میں دھان میں 28 فیصد اور گندم میں 12 فیصد کم پانی لگا۔"],
    source: ["Study on AgEcon Search", "https://ageconsearch.umn.edu/bitstream/126045/2/8-B-Kaur.pdf"],
  },
  {
    big: "22%",
    en: ["Sow wheat without ploughing", "Zero tillage puts wheat straight into the rice stubble, so the first watering soaks in less. It also saves diesel."],
    ur: ["ہل چلائے بغیر گندم بوئیں", "زیرو ٹلیج میں گندم سیدھی دھان کے مڈھوں میں بوئی جاتی ہے، اس لیے پہلا پانی کم لگتا ہے۔ ڈیزل بھی بچتا ہے۔"],
    proof: ["Used 22% less irrigation water than ordinary ploughing in a Pakistani study.", "پاکستانی تحقیق میں عام ہل کے مقابلے میں 22 فیصد کم پانی۔"],
    source: ["Record on FAO AGRIS", "https://agris.fao.org/search/en/records/647239f853aa8c896302e09a"],
  },
  {
    big: "0",
    en: ["Do not spend the saving on more land", "If saved water goes to extra fields, the water table keeps falling. The saving only helps the aquifer when the pump runs for fewer hours."],
    ur: ["بچا ہوا پانی مزید زمین پر نہ لگائیں", "اگر بچا ہوا پانی اضافی کھیتوں میں چلا جائے تو سطح گرتی رہتی ہے۔ فائدہ تب ہے جب پمپ کم گھنٹے چلے۔"],
    proof: ["In Punjab, larger farms often used field savings to grow more crops.", "پنجاب میں بڑے کسان اکثر بچت سے مزید فصل لگاتے ہیں۔"],
    source: ["Ahmad, Masih and Giordano, 2014", "https://agris.fao.org/search/en/records/64724b0308fd68d54600b14b"],
  },
];

export default function Page() {
  return (
    <>
      <section className="bg-paper"><div className="wrap py-14">
        <h1><T en="Pump less, grow the same" ur="پمپ کم، فصل پوری" /></h1>
        <p className="mt-5 max-w-2xl text-lg text-soft"><T en="Three methods with measured results, and one warning. Ask your local agriculture office what suits your soil." ur="تین آزمودہ طریقے اور ایک احتیاط۔ اپنی مٹی کے لیے مقامی محکمہ زراعت سے پوچھیں۔" /></p>
      </div></section>
      <div className="wrap">
        {TIPS.map((tip) => (
          <article key={tip.en[0]} className="grid gap-3 border-b border-line py-10 md:grid-cols-[260px_1fr] md:gap-10">
            <p dir="ltr" className="font-head text-6xl font-bold text-water">{tip.big}</p>
            <div>
              <h2><T en={tip.en[0]} ur={tip.ur[0]} /></h2>
              <p className="mt-3 max-w-2xl text-lg"><T en={tip.en[1]} ur={tip.ur[1]} /></p>
              <p className="mt-3 max-w-2xl text-soft"><T en={tip.proof[0]} ur={tip.proof[1]} /> <a className="text-water underline" dir="ltr" href={tip.source[1]}>{tip.source[0]}</a></p>
            </div>
          </article>
        ))}
      </div>
    </>
  );
}
