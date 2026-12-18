const money0 = new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY', maximumFractionDigits: 0 });
const money2 = new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY', minimumFractionDigits: 2, maximumFractionDigits: 2 });
const numFmt = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 2 });
const compactFmt = new Intl.NumberFormat('tr-TR', { notation: 'compact', maximumFractionDigits: 1 });

export const round2 = (n: number) => Math.round((n || 0) * 100) / 100;
export const round3 = (n: number) => Math.round((n || 0) * 1000) / 1000;

/** 12500 -> "₺12.500", 12750.5 -> "₺12.750,50" */
export const tl = (n: number) => {
  const r = round2(n);
  return Number.isInteger(r) ? money0.format(r) : money2.format(r);
};
/** 12.5 -> "12,5" */
export const num = (n: number) => numFmt.format(round3(n));
/** 12500 -> "12,5 B" (eksen etiketleri için) */
export const compact = (n: number) => compactFmt.format(n);

/**
 * Türkçe yazılmış sayıyı çözer: "1.250,50" -> 1250.5, "1250,5" -> 1250.5,
 * "12.500" -> 12500 (binlik ayırıcı), "2.5" -> 2.5, "₺ 300" -> 300.
 * Boş girişte 0, anlaşılmayan girişte NaN döner.
 */
export function parseNum(input: string | number | null | undefined): number {
  if (typeof input === 'number') return Number.isFinite(input) ? input : NaN;
  if (input == null) return 0;
  let s = String(input).trim().replace(/₺|tl/gi, '').replace(/\s/g, '');
  if (!s) return 0;
  const neg = s.startsWith('-');
  if (neg) s = s.slice(1);
  const commas = s.split(',').length - 1;
  const dots = s.split('.').length - 1;
  if (commas && dots) {
    if (s.lastIndexOf(',') > s.lastIndexOf('.')) s = s.replace(/\./g, '').replace(',', '.');
    else s = s.replace(/,/g, '');
  } else if (commas > 1) {
    s = s.replace(/,/g, '');
  } else if (commas === 1) {
    s = s.replace(',', '.');
  } else if (dots > 1) {
    s = s.replace(/\./g, '');
  } else if (dots === 1) {
    const [before, after] = s.split('.');
    // "12.500" Türkçede on iki bin beş yüz demektir; "0.125" ise küsuratlıdır.
    if (after.length === 3 && before !== '' && before !== '0') s = s.replace('.', '');
  }
  if (!/^\d*\.?\d+$|^\d+\.?$/.test(s)) return NaN;
  const n = Number(s);
  return Number.isFinite(n) ? (neg ? -n : n) : NaN;
}

/** Sayı -> form alanında gösterilecek metin (1250.5 -> "1250,5") */
export const toInput = (n: number | null | undefined) =>
  n == null || n === 0 || !Number.isFinite(n) ? '' : String(round3(n)).replace('.', ',');

export const sum = <T>(arr: T[], f: (x: T) => number) => arr.reduce((a, x) => a + (f(x) || 0), 0);

export function groupSum<T>(arr: T[], key: (x: T) => string, val: (x: T) => number) {
  const m = new Map<string, number>();
  for (const x of arr) m.set(key(x), (m.get(key(x)) || 0) + (val(x) || 0));
  return m;
}
