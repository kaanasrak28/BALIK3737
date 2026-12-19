/** Dükkan fotoğrafı: tüm telefonlarla ayar belgesinde paylaşıldığı için küçük tutulur (~60–90 KB). */
export const shopPhoto = (f: File) => resizePhoto(f, 760, 0.62);

/** Fotoğrafı küçültüp JPEG data URL yapar (ayar belgesinde saklanır). */
export async function resizePhoto(file: File, max = 320, q = 0.72) {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * k);
  c.height = Math.round(bmp.height * k);
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', q);
}
