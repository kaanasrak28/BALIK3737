// Kağıttan tarama (yazı okuma) dosyalarını uygulamanın kendi klasörüne kopyalar.
// Böylece okuyucu başka bir siteye bağlı kalmadan, uygulamanın adresinden indirilir.
import { cpSync, mkdirSync } from 'node:fs';

const out = 'public/ocr';
mkdirSync(out, { recursive: true });
const files = [
  ['node_modules/tesseract.js/dist/worker.min.js', 'worker.min.js'],
  ['node_modules/tesseract.js-core/tesseract-core-lstm.wasm.js', 'tesseract-core-lstm.wasm.js'],
  ['node_modules/tesseract.js-core/tesseract-core-simd-lstm.wasm.js', 'tesseract-core-simd-lstm.wasm.js'],
  ['node_modules/tesseract.js-core/tesseract-core-relaxedsimd-lstm.wasm.js', 'tesseract-core-relaxedsimd-lstm.wasm.js'],
  ['node_modules/@tesseract.js-data/tur/4.0.0_best_int/tur.traineddata.gz', 'tur.traineddata.gz'],
];
for (const [src, name] of files) cpSync(src, `${out}/${name}`);
console.log('OCR dosyaları kopyalandı →', out);
