import type { Metadata } from "next";
import { T } from "@/components/Lang";
import { lastMonth } from "@/lib/data";

export const metadata: Metadata = { title: "How it works", description: "Where AquaTrace's numbers come from and what they cannot tell you." };

export default function Page() {
  return (
    <article className="wrap prose-page py-14">
      <h1><T en="How it works" ur="طریقہ کار" /></h1>
      <div className="mt-6 text-lg"><T
        en={<p>AquaTrace joins two views of water: satellites that see a whole region, and farmers who know one well.</p>}
        ur={<p>ایکوا ٹریس پانی کو دو طرح سے دیکھتا ہے: سیٹلائٹ جو پورا علاقہ دیکھتے ہیں، اور کسان جو اپنا کنواں جانتے ہیں۔</p>} /></div>
      <div dir="ltr" lang="en" style={{ fontFamily: "var(--font-instrument)", lineHeight: 1.6 }}>
        <h2 id="satellite">The satellite numbers</h2>
        <p>NASA&rsquo;s GRACE and GRACE-FO satellites measure tiny changes in gravity. When a region loses water it weighs less. We use the <a href="https://earth.gsfc.nasa.gov/geo/data/grace-mascons">GSFC RL06 v2.0 mascon</a> data, from April 2002 to {new Date(lastMonth).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" })}, averaged over each district.</p>
        <p>The trend is a straight line fitted together with the normal yearly cycle. The range in brackets is a 95% range, widened because neighbouring months are alike. We call a district falling or rising only when the whole range agrees.</p>
        <h2>What they cannot tell you</h2>
        <ul>
          <li>They count all water together: groundwater, soil moisture, rivers and snow. In the plains most long-term loss is groundwater, but we have not separated it.</li>
          <li>The true detail is about 300 km. Next-door districts share most of their signal, so do not rank them closely.</li>
          <li>They say nothing about how deep the water is in your well, or whether it is safe.</li>
        </ul>
        <h2>The farmers&rsquo; numbers</h2>
        <p>Anyone can add a well and its water levels. A level more than 50 ft away from the nearest reading is marked and left out until it is corrected. A district figure appears only with three wells, each measured over at least 300 days. Example wells never count.</p>
        <p>Water tests are shown as &ldquo;reported, not verified&rdquo; unless an admin has compared them with a lab report. Yellow dots mark arsenic above 10 ppb, the World Health Organization guideline. Pakistan&rsquo;s own limit is 50 ppb. Both are described in <a href="https://www.pcrwr.gov.pk/wp-content/uploads/2023/09/National-Threat-of-Arsenic-in-Groundwater-2023.pdf">PCRWR&rsquo;s 2023 arsenic report</a>.</p>
        <h2>Your privacy</h2>
        <p>Your name, email, well name and exact location are visible only to you, except that an admin can see them when checking a lab report. The public point is moved 0.5 to 1 km in a random direction when you add the well. In an area with few wells, a neighbour may still guess whose it is.</p>
        <h2>Sources</h2>
        <ul>
          <li>Water storage: NASA GSFC mascons, RL06 v2.0.</li>
          <li>Rain: <a href="https://power.larc.nasa.gov/">NASA POWER</a>, yearly totals at the middle of each district.</li>
          <li>District shapes: Runfola et al. (2020), <a href="https://doi.org/10.1371/journal.pone.0231866">geoBoundaries</a>, public domain, 2019 boundaries. Districts created later are not shown.</li>
        </ul>
        <p className="mt-6">The Urdu text has not yet been checked by a professional translator. Please <a href="https://github.com/itsmalikabdullahnasir/aquatrace/issues">report mistakes</a>.</p>
      </div>
    </article>
  );
}
