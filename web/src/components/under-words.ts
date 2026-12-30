import { feet, type Goal, type Village } from "@/lib/under";

export type Pair = [string, string];
const ft = (m: number) => Math.round(feet(m));

export const TITLES: Record<string, Pair> = {
  both: ["Water both fields", "دونوں کھیتوں کو پانی دیں"],
  neighbour: ["The neighbour's tubewell", "پڑوسی کا نیا ٹیوب ویل"],
  back: ["Bring the water back", "پانی واپس لائیں"],
  salt: ["Keep the salt out", "کھارا پانی دور رکھیں"],
  dry: ["One wet year, four dry ones", "ایک سال بارش، چار سال خشکی"],
  daily: ["Village of the day", "آج کا گاؤں"],
  open: ["Free play", "آزاد کھیل"],
};
export const STORIES: Record<string, Pair> = {
  both: ["Grow wheat and sugarcane for two years. The family in the middle drinks from the hand pump. Keep it running too.", "دو سال گندم اور گنا اگائیں۔ بیچ والا گھر نلکے کا پانی پیتا ہے۔ نلکا بھی چلتا رہے۔"],
  neighbour: ["In four months a strong tubewell starts on the right. Where do you move yours, so your fields stay wet?", "چار ماہ بعد دائیں طرف ایک طاقتور ٹیوب ویل چلے گا۔ آپ اپنا کنواں کہاں لے جائیں گے کہ کھیت سوکھیں نہیں؟"],
  back: ["Years of pumping pulled the water down to 52 ft. Lift it to 43 ft in five years, and still earn a living.", "برسوں کی پمپنگ سے پانی 52 فٹ نیچے چلا گیا۔ پانچ سال میں اسے 43 فٹ تک لائیں، اور کمائی بھی جاری رکھیں۔"],
  salt: ["Salty water lies under the fresh water. A strong pump pulls it up. Water both fields without it for three years.", "میٹھے پانی کے نیچے کھارا پانی ہے۔ تیز پمپ اسے اوپر کھینچ لیتا ہے۔ تین سال کھیتوں کو صرف میٹھا پانی دیں۔"],
  dry: ["The first monsoon is big. Then the canal stops and little rain comes. Clay keeps the rain out of the ground. Save some.", "پہلی برسات بڑی ہے۔ پھر نہر بند ہو جائے گی اور بارش کم ہوگی۔ چکنی مٹی بارش کو نیچے نہیں جانے دیتی۔ کچھ پانی بچا لیں۔"],
  daily: ["A new village every day, the same for everyone. Four years. Earn coins, but every foot of lost water costs you.", "ہر روز ایک نیا گاؤں، سب کے لیے ایک جیسا۔ چار سال ہیں۔ سکے کمائیں، مگر پانی کا ہر کم ہوتا فٹ مہنگا پڑے گا۔"],
  open: ["Nothing to win and nothing to pay. Drag the wells, change the crops, and watch the water answer.", "یہاں نہ جیت ہے نہ خرچ۔ کنویں کھینچیں، فصلیں بدلیں، اور دیکھیں پانی کیا کرتا ہے۔"],
};
export const CROP_WORDS: Record<string, Pair> = { none: ["Nothing", "کچھ نہیں"], pulses: ["Pulses", "دالیں"], wheat: ["Wheat", "گندم"], rice: ["Rice", "دھان"], cane: ["Sugarcane", "گنا"] };

/** The goal in a few words, and where the player stands now. */
export function goalWords(g: Goal, r: { share: number; dryDays: number; harvest: number; deep: number; saltDays: number }): { text: Pair; now: Pair } {
  switch (g.kind) {
    case "fields": return { text: [`Fields get ${g.share * 100}% of their water`, `کھیتوں کو ${g.share * 100} فیصد پانی ملے`], now: [`${Math.floor(r.share * 100)}%`, `${Math.floor(r.share * 100)} فیصد`] };
    case "hand": return { text: [`Hand pump dry ${g.days} days at most`, `نلکا ${g.days} دن سے زیادہ خشک نہ رہے`], now: [`${r.dryDays} days`, `${r.dryDays} دن`] };
    case "harvest": return { text: [`Earn ${g.coins} coins`, `${g.coins} سکے کمائیں`], now: [`${Math.floor(r.harvest)}`, `${Math.floor(r.harvest)}`] };
    case "table": return { text: [`Water at ${ft(g.deep)} ft or higher at the end`, `آخر میں پانی ${ft(g.deep)} فٹ یا اوپر ہو`], now: [`${ft(r.deep)} ft`, `${ft(r.deep)} فٹ`] };
    case "fresh": return { text: [`Salty water ${g.days} days at most`, `کھارا پانی ${g.days} دن سے زیادہ نہیں`], now: [`${r.saltDays} days`, `${r.saltDays} دن`] };
  }
}

/** Why it went the way it went, from what the simulation counted. */
export function reasons(v: Village): Pair[] {
  const out: Pair[] = [], share = Math.min(1, ...v.shares), fell = Math.round(feet(v.fell));
  for (const g of v.place.goals) {
    if (v.reached(g)) continue;
    if (g.kind === "fields") out.push(v.saltDays > 60
      ? ["Salty water came up under your pumps and spoiled the crops.", "پمپ کے نیچے سے کھارا پانی اوپر آیا اور فصلیں خراب ہوئیں۔"]
      : [`The fields got only ${Math.floor(share * 100)}% of their water. A bore gives little when the water sinks close to its end.`, `کھیتوں کو صرف ${Math.floor(share * 100)} فیصد پانی ملا۔ پانی بور کے سرے کے قریب آ جائے تو بور کم پانی دیتا ہے۔`]);
    if (g.kind === "hand") out.push([`The hand pump stood dry for ${v.dryDays} days. The dip around a strong well reaches the shallow wells beside it.`, `نلکا ${v.dryDays} دن خشک رہا۔ تیز کنویں کے گرد پانی جھک جاتا ہے اور پاس کے کم گہرے کنویں سوکھ جاتے ہیں۔`]);
    if (g.kind === "harvest") out.push([`The harvest brought ${Math.floor(v.harvest)} coins, not ${g.coins}. Thirstier crops earn more, if they get their water.`, `فصل سے ${Math.floor(v.harvest)} سکے آئے، ${g.coins} نہیں۔ زیادہ پانی والی فصل زیادہ کماتی ہے، اگر اسے پانی ملے۔`]);
    if (g.kind === "table") out.push([`The water ended at ${ft(v.deep)} ft. It rises only when more goes down into the ground than comes out.`, `پانی آخر میں ${ft(v.deep)} فٹ پر رہا۔ سطح تبھی اٹھتی ہے جب زمین میں جانے والا پانی نکلنے والے سے زیادہ ہو۔`]);
    if (g.kind === "fresh") out.push([`Your water was salty for ${v.saltDays} days. Shallow wells that pump gently leave the salt below.`, `آپ کا پانی ${v.saltDays} دن کھارا رہا۔ کم گہرے کنویں آہستہ چلیں تو کھارا پانی نیچے رہتا ہے۔`]);
  }
  if (v.place.id === "daily") {
    if (v.dryDays > 60) out.push([`The hand pump stood dry for ${v.dryDays} days.`, `نلکا ${v.dryDays} دن خشک رہا۔`]);
    if (v.saltDays > 60) out.push([`Salty water came up for ${v.saltDays} days and hurt the crops.`, `${v.saltDays} دن کھارا پانی اوپر آیا اور فصلوں کو نقصان ہوا۔`]);
  }
  if (!out.length || v.place.id === "daily") out.push(fell > 1
    ? [`The water sank ${fell} ft, because more came out than went in.`, `پانی ${fell} فٹ نیچے گیا، کیونکہ جتنا اندر گیا اس سے زیادہ نکلا۔`]
    : fell < -1 ? [`The water rose ${-fell} ft, because more went in than came out.`, `پانی ${-fell} فٹ اوپر آیا، کیونکہ جتنا نکلا اس سے زیادہ اندر گیا۔`]
      : ["The water ended almost where it began. As much went in as came out.", "پانی تقریباً وہیں رہا جہاں شروع میں تھا۔ جتنا نکلا، اتنا ہی اندر گیا۔"]);
  return out;
}
