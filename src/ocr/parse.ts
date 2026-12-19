import type { Product } from '../data/types';
import { addDays } from '../lib/dates';
import { parseNum } from '../lib/format';
import { fold, lev, titleCase } from '../lib/text';

// Kağıttan (hal fişi, el yazısı not) okunan yazıyı balık satırlarına çevirir.
// Örnek: "10 hamsi 850", "Hamsi 10 kasa 850 8.500", "İstavrit 5 ks x 700 = 3500"

export type ScanRow = { name: string; qty: number | null; price: number | null; sure: boolean; line: string };
export type ScanResult = { rows: ScanRow[]; date: string | null; source: string | null };

// Ürün listesinde olmasa da kağıtta görülebilecek balıklar (kaydedilince listeye eklenir)
const EXTRA = [
  'Zargana', 'Kırlangıç', 'İskorpit', 'Sarıgöz', 'Karagöz', 'Mercan', 'Lahos', 'Minakop', 'Dil Balığı', 'Pisi',
  'Gelincik', 'İzmarit', 'Torik', 'Sinarit', 'Trança', 'Akya', 'Eşkina', 'Kupez', 'Mırmır', 'İstrongilos',
  'Lipsoz', 'Ahtapot', 'Sübye', 'Yengeç', 'Istakoz', 'Orkinos', 'Kaya Balığı', 'Kofana', 'Sarpan',
];

// Bu kelimeler geçen satırlar balık satırı değildir
const SKIP =
  /\b(toplam|genel|kdv|tarih|tel|gsm|fatura|makbuz|fis|irsaliye|adres|vergi|vd|imza|iban|hesap|nakit|kredi|odeme|rusum|komisyon|navlun|hamaliye|nakliye|stopaj|bagkur|borc|alacak|bakiye|devir|sayin|musteri|sira|seri|kunye|plaka|mah|sok|cad)\b/;
// Balık adı aranırken atlanan kelimeler
const STOP = new Set(['kasa', 'kasasi', 'adet', 'kilo', 'fiyat', 'fiyati', 'tutar', 'tutari', 'birim', 'miktar', 'hal', 'hali', 'balik', 'baligi', 'kutu', 'net', 'brut', 'dara', 'lira', 'kurus', 'alis', 'satis', 'mal', 'cinsi', 'urun']);
const DATE_RE = /(\d{1,2})[./-](\d{1,2})[./-](\d{2,4})/;
const DATE_RE_G = /\d{1,2}[./-]\d{1,2}[./-]\d{2,4}/g;
const TIME_RE_G = /\b\d{1,2}:\d{2}\b/g;

type Cand = { name: string; first: string; product: boolean };
type Hit = { c: Cand; score: number };

function candidates(products: Product[]): Cand[] {
  const seen = new Set<string>();
  const out: Cand[] = [];
  const add = (name: string, product: boolean) => {
    const f = fold(name);
    if (!f || seen.has(f)) return;
    seen.add(f);
    out.push({ name, first: f.split(' ')[0], product });
  };
  products.forEach((p) => add(p.name, true));
  EXTRA.forEach((n) => add(n, false));
  return out;
}

const better = (best: Hit | null, c: Cand, score: number): Hit =>
  !best || score > best.score || (score === best.score && c.product && !best.c.product) ? { c, score } : best;

function matchFish(words: string[], cands: Cand[]): Hit | null {
  let best: Hit | null = null;
  for (const w of words)
    for (const c of cands) {
      const t = c.first;
      if (w === t) best = better(best, c, 3);
      else if (w.length >= 4 && t.length >= 4 && (t.startsWith(w) || w.startsWith(t))) best = better(best, c, 2);
      else if (w.length >= 4 && lev(w, t) <= (t.length >= 6 ? 2 : 1)) best = better(best, c, 1);
    }
  return best;
}

/** El yazısı için gevşek eşleşme: ilk harf aynı ve harflerin yarıdan fazlası tutuyorsa (kontrol istenir). */
function looseFish(words: string[], cands: Cand[]): Hit | null {
  let best: { c: Cand; r: number } | null = null;
  for (const w of words)
    for (const c of cands) {
      const t = c.first;
      if (w.length < 4 || t.length < 4 || w[0] !== t[0]) continue;
      const r = lev(w, t) / Math.max(w.length, t.length);
      if (r <= 0.6 && (!best || r < best.r || (r === best.r && c.product && !best.c.product))) best = { c, r };
    }
  return best ? { c: best.c, score: 0 } : null;
}

/** Satırdaki sayılar. OCR'ın sık karıştırdığı O→0, l/I→1 düzeltilir; tarih ve saatler atlanır. */
function numbersOf(line: string) {
  let s = line.replace(DATE_RE_G, ' ').replace(TIME_RE_G, ' ');
  for (let i = 0; i < 3; i++)
    s = s
      .replace(/(\d)[oO]/g, (_, d) => `${d}0`)
      .replace(/[oO](\d)/g, (_, d) => `0${d}`)
      .replace(/(\d)[lI|]/g, (_, d) => `${d}1`)
      .replace(/[lI|](\d)/g, (_, d) => `1${d}`);
  const out: { v: number; kasa: boolean }[] = [];
  const re = /\d[\d.,]*/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(s))) {
    const v = parseNum(m[0].replace(/[.,]+$/, ''));
    if (!Number.isFinite(v) || v <= 0) continue;
    const after = fold(s.slice(m.index + m[0].length, m.index + m[0].length + 7)).trim();
    out.push({ v, kasa: /^(kasa|ksa|ks\b|k\b|kutu|adet)/.test(after) });
  }
  return out;
}

function isoDate(m: RegExpMatchArray, today: string) {
  const d = Number(m[1]);
  const mo = Number(m[2]);
  let y = Number(m[3]);
  if (y < 100) y += 2000;
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  const iso = `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  return iso <= addDays(today, 1) && iso >= addDays(today, -60) ? iso : null;
}

function findSource(text: string, sources: string[]) {
  let best: { s: string; i: number } | null = null;
  for (const s of sources)
    for (const k of fold(s).split(/\s+/)) {
      if (k.length < 4 || k === 'hali' || k === 'diger') continue;
      const i = text.indexOf(k);
      if (i >= 0 && (!best || i < best.i)) best = { s, i };
    }
  return best ? best.s : null;
}

export function parseReceipt(text: string, products: Product[], sources: string[], today: string): ScanResult {
  const cands = candidates(products);
  const rows: ScanRow[] = [];
  let date: string | null = null;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(/\s+/g, ' ').trim();
    if (line.length < 3) continue;
    const dm = line.match(DATE_RE);
    if (dm && !date) date = isoDate(dm, today);
    const f = fold(line);
    if (SKIP.test(f)) continue;
    // Boy aralığı (ör. "4-6") balığın adına aittir, kasa ya da fiyat değildir
    const size = line.match(/(?:^|\s)(\d)\s?-\s?(\d)(?=\s|$)/);
    const lineNoSize = size ? line.replace(size[0], ' ') : line;
    // Harflerin arasına karışan rakamlar: 5→s, 0→o, 1→l
    const fl = fold(lineNoSize).replace(/rn/g, 'm').replace(/([a-z])[5]|[5]([a-z])/g, (m) => m.replace('5', 's')).replace(/([a-z])0|0([a-z])/g, (m) => m.replace('0', 'o')).replace(/([a-z])1|1([a-z])/g, (m) => m.replace('1', 'l'));
    const words = (fl.match(/[a-z]+/g) ?? []).filter((w) => w.length >= 3 && !STOP.has(w));
    // Harfe yapışık rakam (ör. "HPom5") kelimenin parçasıdır, sayı değildir
    const nums = numbersOf(lineNoSize.replace(/([A-Za-zÇĞİÖŞÜçğıöşü])\d+(?![\d.,]*\s*(kasa|ks|adet))/g, '$1'));
    if (!nums.length) continue;
    const hit = matchFish(words, cands) ?? looseFish(words, cands);
    if (!hit && (nums.length < 2 || !words.length)) continue;
    let name = hit ? hit.c.name : titleCase(words.slice(0, 2).join(' '));
    if (hit && size) {
      // "Levrek 4-6" gibi boylu ürün varsa onu seç
      const want = fold(`${hit.c.first} ${size[1]}-${size[2]}`);
      const sized = products.find((p) => fold(p.name).replace(/\s+/g, ' ') === want);
      if (sized) name = sized.name;
    }

    let qty: number | null;
    let rest: number[];
    if (nums.length === 1 && nums[0].v > 300 && !nums[0].kasa) {
      qty = null; // tek ve büyük sayı: büyük ihtimalle fiyat
      rest = [nums[0].v];
    } else {
      const qi = Math.max(0, nums.findIndex((n) => n.kasa));
      qty = nums[qi].v;
      rest = nums.filter((_, i) => i !== qi).map((n) => n.v);
    }
    let price: number | null = null;
    if (qty && rest.length >= 2) {
      // kasa × fiyat = tutar olan ikiliyi bul
      outer: for (let i = 0; i < rest.length; i++)
        for (let j = 0; j < rest.length; j++)
          if (i !== j && Math.abs(qty * rest[i] - rest[j]) <= Math.max(1, rest[j] * 0.02)) {
            price = rest[i];
            break outer;
          }
      price ??= rest[0];
    } else if (rest.length) {
      price = qty && /=|tutar|top/.test(f) ? Math.round((rest[0] / qty) * 100) / 100 : rest[0];
    }
    const sure = !!hit && hit.score >= 2 && qty != null && Number.isInteger(qty) && qty > 0 && qty < 500;
    rows.push({ name, qty: qty != null && qty < 5000 ? qty : null, price, sure, line });
  }
  return { rows, date, source: findSource(fold(text), sources) };
}
