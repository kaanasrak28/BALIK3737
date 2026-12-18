import { createWorker, type Worker } from 'tesseract.js';

// Fotoğraftaki yazıyı telefonun kendisinde okur; fotoğraf hiçbir yere gönderilmez.
// Okuyucu dosyaları (yaklaşık 6 MB) ilk kullanımda uygulamanın kendi adresinden indirilir,
// sonra telefonda saklanır.

type Report = (p: number, label: string) => void;
let report: Report = () => {};
let workerP: Promise<Worker> | null = null;

const LABELS: Record<string, string> = {
  'loading tesseract core': 'Okuyucu indiriliyor',
  'initializing tesseract': 'Okuyucu hazırlanıyor',
  'loading language traineddata': 'Türkçe harfler yükleniyor',
  'loaded language traineddata': 'Türkçe harfler yüklendi',
  'initializing api': 'Hazırlanıyor',
  'initialized api': 'Hazırlanıyor',
  'recognizing text': 'Yazı okunuyor',
};

function getWorker() {
  if (!workerP) {
    const base = new URL('ocr', document.baseURI).href;
    workerP = createWorker('tur', 1, {
      workerPath: `${base}/worker.min.js`,
      corePath: base,
      langPath: base,
      logger: (m) => report(typeof m.progress === 'number' ? m.progress : 0, LABELS[m.status] ?? 'Hazırlanıyor'),
    }).catch((e) => {
      workerP = null;
      throw e;
    });
  }
  return workerP;
}

/** Fotoğrafı küçültür (ya da küçükse büyütür), griye çevirir ve kontrastını açar. */
async function prepare(file: Blob): Promise<HTMLCanvasElement> {
  let bmp: ImageBitmap;
  try {
    bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    bmp = await createImageBitmap(file);
  }
  const k = Math.min(2, 1800 / Math.max(bmp.width, bmp.height));
  const w = Math.max(1, Math.round(bmp.width * k));
  const h = Math.max(1, Math.round(bmp.height * k));
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.drawImage(bmp, 0, 0, w, h);
  bmp.close();
  const img = g.getImageData(0, 0, w, h);
  const a = img.data;
  const hist = new Uint32Array(256);
  for (let i = 0; i < a.length; i += 4) {
    const v = (a[i] * 77 + a[i + 1] * 150 + a[i + 2] * 29) >> 8;
    a[i] = v;
    hist[v]++;
  }
  const n = w * h;
  let lo = 0;
  let hi = 255;
  for (let v = 0, acc = 0; v < 256; v++) if ((acc += hist[v]) > n * 0.01) { lo = v; break; }
  for (let v = 255, acc = 0; v >= 0; v--) if ((acc += hist[v]) > n * 0.01) { hi = v; break; }
  const span = Math.max(1, hi - lo);
  for (let i = 0; i < a.length; i += 4) {
    const v = Math.min(255, Math.max(0, ((a[i] - lo) * 255) / span));
    a[i] = a[i + 1] = a[i + 2] = v;
  }
  g.putImageData(img, 0, 0);
  return c;
}

export async function readText(file: Blob, onProgress: Report): Promise<string> {
  report = onProgress;
  onProgress(0, 'Fotoğraf hazırlanıyor');
  const img = await prepare(file);
  const w = await getWorker();
  const { data } = await w.recognize(img);
  return data.text ?? '';
}
