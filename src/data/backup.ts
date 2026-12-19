import { todayStr } from '../lib/dates';
import type { ShopData } from './shop';
import { store, type Doc } from './store';
import { MOVE_TYPES, PAY_KINDS } from './types';

// Yedek alma: tüm veriler JSON olarak, ya da Excel'de açılacak CSV dosyaları olarak.

export function download(name: string, text: string, type: string) {
  const blob = new Blob([text], { type });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    URL.revokeObjectURL(a.href);
    a.remove();
  }, 2000);
}

const COLS = ['sales', 'expenses', 'moves', 'counts', 'payments', 'employees', 'stock', 'users', 'meta'];

export async function exportJson() {
  const out: Record<string, unknown> = { uygulama: 'Balıkçım', tarih: new Date().toISOString() };
  for (const c of COLS) out[c] = (await store.fetch(c, [])).map(({ _pending, ...d }) => d);
  download(`balikci-yedek-${todayStr()}.json`, JSON.stringify(out, null, 1), 'application/json');
}

const cell = (v: unknown) => {
  const s = v == null ? '' : typeof v === 'number' ? String(Math.round(v * 1000) / 1000).replace('.', ',') : String(v);
  return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
// Türkçe Excel için: noktalı virgül ayırıcı, virgüllü ondalık, UTF-8 BOM
const toCsv = (header: string[], rows: unknown[][]) => '\ufeff' + [header, ...rows].map((r) => r.map(cell).join(';')).join('\r\n');

export type CsvKind = 'sales' | 'expenses' | 'moves' | 'payments';

export async function exportCsv(kind: CsvKind, s: ShopData) {
  const docs = (await store.fetch(kind, [])).sort((a: Doc, b: Doc) => String(a.date).localeCompare(String(b.date)));
  let header: string[] = [];
  let rows: unknown[][] = [];
  if (kind === 'sales') {
    header = ['Tarih', 'Dükkan', 'Nakit', 'Kart', 'Havale', 'Veresiye', 'Toplam', 'Ürünler', 'Not', 'Giren'];
    rows = docs.map((d) => [
      d.date,
      s.shopName(d.shopId),
      d.cash,
      d.card,
      d.transfer,
      d.credit,
      d.total,
      (d.lines ?? []).map((l: { productId: string; qty: number }) => `${s.productName(l.productId)} ${l.qty}`).join(', '),
      d.note,
      d.by,
    ]);
  } else if (kind === 'expenses') {
    header = ['Tarih', 'Dükkan', 'Kategori', 'Tutar', 'Açıklama', 'Giren'];
    rows = docs.map((d) => [d.date, s.shopName(d.shopId), d.cat, d.amount, d.note, d.by]);
  } else if (kind === 'moves') {
    header = ['Tarih', 'İşlem', 'Ürün', 'Miktar', 'Birim', 'Nereden', 'Nereye', 'Birim fiyat', 'Tutar', 'Not', 'Giren'];
    rows = docs.map((d) => [
      d.date,
      MOVE_TYPES.find((t) => t.id === d.type)?.label ?? d.type,
      s.productName(d.productId),
      d.qty,
      s.unitOf(d.productId),
      d.type === 'alim' ? d.source : d.from ? s.placeName(d.from) : '',
      d.to ? s.placeName(d.to) : '',
      d.price,
      d.total,
      d.note,
      d.by,
    ]);
  } else {
    header = ['Tarih', 'Çalışan', 'Tür', 'Tutar', 'Not', 'Giren'];
    rows = docs.map((d) => [d.date, s.empName(d.empId), PAY_KINDS.find((k) => k.id === d.kind)?.label ?? d.kind, d.amount, d.note, d.by]);
  }
  const names: Record<CsvKind, string> = { sales: 'satislar', expenses: 'masraflar', moves: 'stok-hareketleri', payments: 'personel-odemeleri' };
  download(`balikci-${names[kind]}-${todayStr()}.csv`, toCsv(header, rows), 'text/csv;charset=utf-8');
}
