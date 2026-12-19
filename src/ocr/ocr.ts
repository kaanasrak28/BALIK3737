import { createWorker, PSM, type Worker } from 'tesseract.js';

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

let digitP: Promise<Worker> | null = null;
/** Yalnızca rakam okuyan ikinci okuyucu: el yazısı sayıları daha doğru okur. */
function getDigitWorker() {
  if (!digitP) {
    const base = new URL('ocr', document.baseURI).href;
    digitP = createWorker('tur', 1, { workerPath: `${base}/worker.min.js`, corePath: base, langPath: base })
      .then(async (w) => {
        await w.setParameters({ tessedit_char_whitelist: '0123456789', tessedit_pageseg_mode: PSM.SINGLE_WORD });
        return w;
      })
      .catch((e) => {
        digitP = null;
        throw e;
      });
  }
  return digitP;
}

/**
 * Fotoğrafı okumaya hazırlar:
 *  - Renkli (kırmızı/mavi) kalemle yazıldıysa yalnız mürekkep alınır; kâğıdın çizgileri ve gölge silinir.
 *  - Kurşun / siyah kalemde gölge, çevredeki ortalama aydınlığa göre giderilir.
 *  - Yazının olduğu bölge kesilip okunacak boyuta getirilir (siyah yazı, beyaz zemin).
 */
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
  const a = g.getImageData(0, 0, w, h).data;
  const n = w * h;
  const gray = new Float32Array(n);
  const sat = new Float32Array(n);
  let colored = 0;
  for (let i = 0, j = 0; j < n; i += 4, j++) {
    const r = a[i], gg = a[i + 1], b = a[i + 2];
    gray[j] = (r * 77 + gg * 150 + b * 29) / 256;
    sat[j] = Math.max(r, gg, b) - Math.min(r, gg, b);
    if (sat[j] > 60) colored++;
  }
  const ink = new Float32Array(n);
  if (colored > n * 0.0004) {
    // Renkli kalem: doygunluk = mürekkep
    for (let j = 0; j < n; j++) ink[j] = Math.min(255, Math.max(0, (sat[j] - 35) * 4));
  } else {
    // Koyu kalem / baskı: çevresinden ne kadar koyu?
    const sw = Math.max(1, Math.round(w / 24));
    const sh = Math.max(1, Math.round(h / 24));
    const sm = document.createElement('canvas');
    sm.width = sw;
    sm.height = sh;
    const sg = sm.getContext('2d', { willReadFrequently: true })!;
    sg.filter = 'blur(2px)';
    sg.drawImage(c, 0, 0, sw, sh);
    const bgc = document.createElement('canvas');
    bgc.width = w;
    bgc.height = h;
    const bg2 = bgc.getContext('2d', { willReadFrequently: true })!;
    bg2.imageSmoothingQuality = 'high';
    bg2.drawImage(sm, 0, 0, w, h);
    const bd = bg2.getImageData(0, 0, w, h).data;
    for (let i = 0, j = 0; j < n; i += 4, j++) {
      const bgv = (bd[i] * 77 + bd[i + 1] * 150 + bd[i + 2] * 29) / 256;
      ink[j] = Math.min(255, Math.max(0, (bgv - gray[j] - 18) * 5));
    }
  }
  // Yazının bulunduğu bölge (seyrek noktalar sayılmaz)
  const rows = new Uint32Array(h);
  const cols = new Uint32Array(w);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      if (ink[y * w + x] > 128) {
        rows[y]++;
        cols[x]++;
      }
  const span = (arr: Uint32Array, min: number) => {
    let lo = 0;
    let hi = arr.length - 1;
    while (lo < hi && arr[lo] < min) lo++;
    while (hi > lo && arr[hi] < min) hi--;
    return [lo, hi] as const;
  };
  let [y0, y1] = span(rows, 3);
  let [x0, x1] = span(cols, 3);
  if (y1 - y0 < 10 || x1 - x0 < 10) [x0, y0, x1, y1] = [0, 0, w - 1, h - 1];
  const pad = 30;
  x0 = Math.max(0, x0 - pad);
  y0 = Math.max(0, y0 - pad);
  x1 = Math.min(w - 1, x1 + pad);
  y1 = Math.min(h - 1, y1 + pad);
  const cw = x1 - x0 + 1;
  const ch = y1 - y0 + 1;
  const crop = document.createElement('canvas');
  crop.width = cw;
  crop.height = ch;
  const cg = crop.getContext('2d', { willReadFrequently: true })!;
  const img = cg.createImageData(cw, ch);
  const o = img.data;
  for (let y = 0; y < ch; y++)
    for (let x = 0; x < cw; x++) {
      const v = 255 - ink[(y + y0) * w + (x + x0)];
      const q = (y * cw + x) * 4;
      o[q] = o[q + 1] = o[q + 2] = v;
      o[q + 3] = 255;
    }
  cg.putImageData(img, 0, 0);
  // Okunacak boyut: genişlik 700–1400
  const s2 = Math.min(1400 / cw, Math.max(1, 700 / cw));
  const out = document.createElement('canvas');
  out.width = Math.round(cw * s2) + 60;
  out.height = Math.round(ch * s2) + 60;
  const og = out.getContext('2d')!;
  og.fillStyle = '#fff';
  og.fillRect(0, 0, out.width, out.height);
  og.imageSmoothingQuality = 'high';
  og.drawImage(crop, 30, 30, Math.round(cw * s2), Math.round(ch * s2));
  return out;
}

type Word = { text: string; bbox: { x0: number; y0: number; x1: number; y1: number } };

export async function readText(file: Blob, onProgress: Report): Promise<string> {
  report = onProgress;
  onProgress(0, 'Fotoğraf hazırlanıyor');
  const img = await prepare(file);
  const w = await getWorker();
  const { data } = await w.recognize(img, {}, { blocks: true });
  const lines: Word[][] = (data.blocks ?? []).flatMap((b) => b.paragraphs.flatMap((p) => p.lines.map((l) => l.words as Word[])));
  if (!lines.length) return data.text ?? '';
  // İkinci okuma: satırın başındaki (kasa) ve sonundaki (fiyat) sayılar, ve içinde rakam olan kısa kelimeler
  onProgress(0.9, 'Sayılar okunuyor');
  const d = await getDigitWorker();
  const out: string[] = [];
  for (const ws of lines) {
    const parts: string[] = [];
    for (let i = 0; i < ws.length; i++) {
      const wd = ws[i];
      const edge = i === 0 || i === ws.length - 1;
      let t = wd.text;
      if ((edge || /\d/.test(t)) && t.length <= 8 && !/^\d-\d$/.test(t)) {
        const b = wd.bbox;
        const rect = { left: Math.max(0, b.x0 - 6), top: Math.max(0, b.y0 - 6), width: b.x1 - b.x0 + 12, height: b.y1 - b.y0 + 12 };
        const r = (await d.recognize(img, { rectangle: rect })).data;
        const dg = (r.text ?? '').trim();
        if (dg && r.confidence >= 55 && (/\d/.test(t) || !/[a-zçğıöşü]{2,}/i.test(t))) t = dg;
      }
      parts.push(t);
    }
    out.push(parts.join(' '));
  }
  return out.join('\n');
}
