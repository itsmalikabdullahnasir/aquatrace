/** Shrink a photo on the phone so it can be sent over a weak signal. */
export async function shrink(file: File): Promise<string> {
  const image = await createImageBitmap(file);
  for (const [size, quality] of [[1400, 0.7], [1100, 0.6], [800, 0.5]]) {
    const k = Math.min(1, size / Math.max(image.width, image.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(image.width * k);
    canvas.height = Math.round(image.height * k);
    canvas.getContext("2d")!.drawImage(image, 0, 0, canvas.width, canvas.height);
    const url = canvas.toDataURL("image/jpeg", quality);
    if (url.length < 390_000) return url;
  }
  throw new Error("That photo is too large. Try another one.");
}
