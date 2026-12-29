import type { Metadata } from "next";
import { T } from "@/components/Lang";
import { WellGame } from "@/components/WellGame";
import { gameDistricts, outlines } from "@/lib/play";

export const metadata: Metadata = { title: "Ten years, one well", description: "Farm a real district of Pakistan for ten years, with its real rain, and try to keep the well from running dry." };

export default function Page() {
  return (
    <>
      <WellGame districts={gameDistricts} outlines={outlines} />
      <section id="rules" className="wrap prose-page scroll-mt-4 pt-14">
        <h2 className="!mt-0"><T en="How the game counts" ur="کھیل کا حساب" /></h2>
        <T
          en={
            <ul>
              <li><b>Real rain.</b> Each year uses that district&rsquo;s own yearly rain from <a href="https://power.larc.nasa.gov/">NASA POWER</a>, 2010 to 2019. We stop there because the figures jump in 2020 in every district at once, which looks like a change in the source and not in the weather.</li>
              <li><b>Real water.</b> The dashed line is the yearly average of stored water from the <a href="https://earth.gsfc.nasa.gov/geo/data/grace-mascons">GRACE satellites</a>, compared with 2009. The game is set so that farming as usual ends at the same place in 2019.</li>
              <li><b>Crop water.</b> The low end of <a href="https://www.fao.org/4/s2022e/s2022e02.htm">FAO&rsquo;s range</a> for each crop. Rice also gets <a href="https://www.fao.org/4/s2022e/s2022e08.htm">FAO&rsquo;s water for the paddy</a>: 200 mm to wet the soil and 6 mm a day seeping down, counted for 100 days.</li>
              <li><b>Watering.</b> <a href="https://www.fao.org/4/T7202E/t7202e08.htm">FAO counts</a> 60% of flood water and 90% of drip water as reaching the crop. Laser levelling saves what <a href="https://ageconsearch.umn.edu/bitstream/126045/2/8-B-Kaur.pdf">one survey of 80 farms</a> found: 28% on rice and 12% on wheat. We use 12% for the other crops too.</li>
              <li><b>Simplified for play.</b> Coins, prices, starting depth, bore depths, how rain feeds each crop, what neighbours do, what the pit adds, and one crop a year in each field are made up. So is the scale: 1 cm of stored water moves the drawing 1 ft. Half of the water that seeps past the roots is counted as returning to the ground.</li>
              <li><b>Score.</b> Coins, plus 8 for every centimetre of water kept above the real 2019 level, plus 4 for each year the farm fed the home. Scores stay on your device.</li>
            </ul>
          }
          ur={
            <ul>
              <li><b>اصل بارش۔</b> ہر سال اسی ضلع کی اصل سالانہ بارش ہے، <a href="https://power.larc.nasa.gov/">ناسا پاور</a> سے، 2010 تا 2019۔ 2020 میں ہر ضلع کے اعداد ایک ساتھ بڑھ جاتے ہیں، جو موسم کے بجائے ماخذ کی تبدیلی لگتی ہے، اس لیے ہم 2019 پر رکتے ہیں۔</li>
              <li><b>اصل پانی۔</b> ٹوٹی لکیر <a href="https://earth.gsfc.nasa.gov/geo/data/grace-mascons">گریس سیٹلائٹ</a> کی سالانہ اوسط ہے، 2009 کے مقابلے میں۔ عام طریقے سے کھیتی کریں تو کھیل بھی 2019 میں وہیں ختم ہوتا ہے۔</li>
              <li><b>فصل کا پانی۔</b> ہر فصل کے لیے <a href="https://www.fao.org/4/s2022e/s2022e02.htm">ایف اے او</a> کی حد کا کم والا عدد۔ دھان میں <a href="https://www.fao.org/4/s2022e/s2022e08.htm">کھیت بھرنے کا پانی</a> بھی شامل ہے: 200 ملی میٹر مٹی گیلی کرنے کے لیے اور 100 دن تک روزانہ 6 ملی میٹر رساؤ۔</li>
              <li><b>آبپاشی۔</b> <a href="https://www.fao.org/4/T7202E/t7202e08.htm">ایف اے او</a> کے مطابق کھلے پانی کا 60 فیصد اور ڈرپ کا 90 فیصد فصل تک پہنچتا ہے۔ لیزر سے بچت <a href="https://ageconsearch.umn.edu/bitstream/126045/2/8-B-Kaur.pdf">80 کھیتوں کے سروے</a> سے ہے: دھان 28 فیصد، گندم 12 فیصد۔ باقی فصلوں پر بھی ہم نے 12 فیصد رکھا ہے۔</li>
              <li><b>کھیل کے لیے آسان کیا گیا۔</b> سکے، قیمتیں، شروع کی گہرائی، بور، بارش کا فصل تک پہنچنا، پڑوسیوں کا رویہ، گڑھے کا فائدہ اور سال میں ایک فصل فرضی ہیں۔ پیمانہ بھی: 1 سینٹی میٹر پانی سے تصویر میں سطح 1 فٹ بدلتی ہے۔ جڑوں سے نیچے جانے والے پانی کا آدھا زمین میں واپس گنا جاتا ہے۔</li>
              <li><b>اسکور۔</b> سکے، جمع 2019 کی اصل سطح سے اوپر ہر سینٹی میٹر پانی کے 8، جمع ہر اس سال کے 4 جب کھیت نے گھر کا پیٹ بھرا۔ اسکور صرف آپ کی ڈیوائس میں رہتا ہے۔</li>
            </ul>
          }
        />
      </section>
    </>
  );
}
