import type { Metadata } from "next";
import { T } from "@/components/Lang";
import { UnderGame } from "@/components/UnderGame";

export const metadata: Metadata = { title: "Under the village", description: "Cut the ground open and play with the water in it. Drill wells, line the canal, dig a pit, and see the water move." };

const TABLE = "https://www.aqtesolv.com/aquifer-tests/aquifer_properties.htm", LINING = "https://doi.org/10.18488/ijsar.v11i3.3890";

export default function Page() {
  return (
    <>
      <UnderGame />
      <section id="how" className="wrap prose-page scroll-mt-4 pt-14">
        <h2 className="!mt-0"><T en="How the ground counts" ur="زمین کا حساب" /></h2>
        <T
          en={
            <ul>
              <li><b>The water is computed.</b> The ground is a grid of 3,520 cells. Every two days of the game we solve Darcy&rsquo;s law for all of them together, and the white specks ride on the result. Thin lines join places where the pull is equal. Tests check that no water is made or lost, that still water stays still, and that a single well agrees with the Theis and Dupuit formulas to within 6%.</li>
              <li><b>Sand and clay.</b> Water can move through our sand at 1 m a day, through coarse sand at 12 and through clay at 0.0004. When the water sinks, 30% of the sand&rsquo;s volume drains out, but only 6% of the clay&rsquo;s. All of these lie inside <a href={TABLE}>published values</a> (Domenico and Schwartz 1990, Morris and Johnson 1967).</li>
              <li><b>The canal.</b> Its leaks before and after lining, 6.29 and 1.25 cubic feet a second for each million square feet, are averages from <a href={LINING}>14 canals in Punjab</a>. The same study says that lining saves water for crops and takes it from the ground.</li>
              <li><b>Crops.</b> Their water comes from FAO, <a href="/play#rules">counted as in the other game</a>, with 350 mm of rain. One unit on the pump is a thousand litres a day.</li>
              <li><b>Simplified.</b> Time runs fast: a year takes about seven seconds. The slice is 400 m wide and 60 m deep, and its depth is stretched. It is flat, so each well stands for a row of wells 100 m apart, and right beside a well the dip is drawn with a formula. The salty water is 2% heavier than fresh. Water that clay stops is counted as lost.</li>
              <li><b>Made up for play.</b> The villages and their layers, the wells, coins and drilling limits, how much rain soaks in (a fifth), and what a pit catches (half the rain on 4 hectares). Do not use this to choose where to drill.</li>
            </ul>
          }
          ur={
            <ul>
              <li><b>پانی کا حساب اصل ہے۔</b> زمین 3,520 خانوں میں بٹی ہے۔ کھیل کے ہر دو دن بعد ہم سب خانوں کے لیے ڈارسی کا قانون اکٹھا حل کرتے ہیں، اور سفید ذرے اسی کے ساتھ چلتے ہیں۔ باریک لکیریں برابر کھنچاؤ والی جگہوں کو ملاتی ہیں۔ ٹیسٹ دیکھتے ہیں کہ پانی نہ بنے نہ گم ہو، ٹھہرا پانی ٹھہرا رہے، اور ایک کنواں تھائس اور ڈوپیوئی کے فارمولوں سے 6 فیصد کے اندر ملے۔</li>
              <li><b>ریت اور چکنی مٹی۔</b> ہماری ریت میں پانی روزانہ 1 میٹر، موٹی ریت میں 12 میٹر اور چکنی مٹی میں 0.0004 میٹر کی رفتار سے گزر سکتا ہے۔ پانی نیچے جائے تو ریت کے حجم کا 30 فیصد پانی نکلتا ہے، چکنی مٹی کا صرف 6 فیصد۔ یہ سب <a href={TABLE}>شائع شدہ اعداد</a> کی حد میں ہیں۔</li>
              <li><b>نہر۔</b> پکی کرنے سے پہلے اور بعد کا رساؤ <a href={LINING}>پنجاب کی 14 نہروں</a> کی اوسط ہے: ہر دس لاکھ مربع فٹ پر 6.29 اور 1.25 مکعب فٹ فی سیکنڈ۔ اسی تحقیق کے مطابق پکی نہر فصل کے لیے پانی بچاتی ہے مگر زمین کو کم دیتی ہے۔</li>
              <li><b>فصلیں۔</b> ان کا پانی ایف اے او کے مطابق ہے، <a href="/play#rules">دوسرے کھیل کی طرح</a>، 350 ملی میٹر بارش کے ساتھ۔ پمپ کا ایک عدد روزانہ ایک ہزار لیٹر ہے۔</li>
              <li><b>آسان کیا گیا۔</b> وقت تیز چلتا ہے: ایک سال تقریباً سات سیکنڈ میں۔ یہ ٹکڑا 400 میٹر چوڑا اور 60 میٹر گہرا ہے، اور گہرائی بڑھا کر دکھائی گئی ہے۔ تصویر چپٹی ہے، اس لیے ہر کنواں 100 میٹر کے فاصلے پر کنوؤں کی قطار کے برابر ہے، اور کنویں کے بالکل پاس جھکاؤ فارمولے سے بنایا گیا ہے۔ کھارا پانی میٹھے سے 2 فیصد بھاری ہے۔ جو پانی چکنی مٹی روک لے، وہ ضائع گنا جاتا ہے۔</li>
              <li><b>کھیل کے لیے فرضی۔</b> گاؤں اور ان کی تہیں، کنویں، سکے، بورنگ کی حد، کتنی بارش جذب ہوتی ہے (پانچواں حصہ)، اور گڑھا کتنا پانی لیتا ہے (4 ہیکٹر کی آدھی بارش)۔ اسے دیکھ کر اصل بور کی جگہ نہ چنیں۔</li>
            </ul>
          }
        />
      </section>
    </>
  );
}
