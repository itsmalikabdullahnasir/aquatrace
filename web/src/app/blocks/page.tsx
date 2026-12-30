import type { Metadata } from "next";
import { BlocksView } from "@/components/BlocksView";
import { T } from "@/components/Lang";
import { districts } from "@/lib/data";

export const metadata: Metadata = { title: "Blocks of water", description: "Punjab and Khyber Pakhtunkhwa as blocks of water in 3D. Turn them, and watch and hear them sink since 2002." };

export default function Page() {
  return (
    <>
      <BlocksView names={Object.fromEntries(districts.map((d) => [d.slug, [d.name, d.ur]]))} />
      <section className="wrap grid gap-x-14 gap-y-10 pt-14 md:grid-cols-2">
        <div>
          <h2><T en="How to read it" ur="اسے کیسے پڑھیں" /></h2>
          <p className="mt-4 text-lg"><T en="The thin line around each block is its average of 2004 to 2009. A block below its line has less water than then. A block above it has more." ur="ہر بلاک کے گرد باریک لکیر 2004 تا 2009 کی اوسط ہے۔ لکیر سے نیچے بلاک میں تب سے کم پانی ہے، اوپر والے میں زیادہ۔" /></p>
          <p className="mt-4 text-lg"><T en="With sound on, you hear one drop for every three months. The lower the note, the lower the water. Touch a district to hear only that one." ur="آواز کے ساتھ ہر تین مہینے پر ایک قطرہ سنائی دیتا ہے۔ سُر جتنا نیچا، پانی اتنا نیچا۔ کسی ضلع کو چھوئیں تو صرف اسی کی آواز آئے گی۔" /></p>
        </div>
        <div>
          <h2><T en="What it does not show" ur="یہ کیا نہیں دکھاتا" /></h2>
          <p className="mt-4 text-lg"><T en="Satellites see how stored water changes, not how much there is. So the bottom of a block is only where the drawing ends. The change is stretched about 400,000 times, or you could not see it." ur="سیٹلائٹ صرف یہ دیکھتے ہیں کہ پانی کتنا بدلا، یہ نہیں کہ کل کتنا ہے۔ اس لیے بلاک کا نچلا سرا صرف تصویر کا کنارہ ہے۔ تبدیلی کو تقریباً 4 لاکھ گنا بڑھا کر دکھایا گیا ہے، ورنہ نظر نہ آتی۔" /></p>
          <p className="mt-4 text-lg"><T en="They count groundwater, soil, rivers and snow together, and blur areas about 300 km wide. Neighbours move alike for that reason." ur="وہ زیر زمین پانی، مٹی، دریا اور برف کو اکٹھا گنتے ہیں اور تقریباً 300 کلومیٹر کے علاقے کو ملا دیتے ہیں۔ اسی لیے پڑوسی اضلاع ایک ساتھ بدلتے ہیں۔" /></p>
        </div>
      </section>
    </>
  );
}
