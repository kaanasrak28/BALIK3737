export type Unit = 'kg' | 'kasa' | 'adet';
/** photo: küçük resim (data URL); cam: dükkan kamerasını açan bağlantı; pazar: haftalık pazar yeri */
export type Place = { id: string; name: string; photo?: string; cam?: string; pazar?: boolean };
/** photo: balığın küçük resmi (data URL), yoksa çizim gösterilir */
export type Product = { id: string; name: string; unit: Unit; hidden?: boolean; photo?: string };

/** Tüm telefonlarda ortak ayarlar (Firestore: meta/config) */
export type Config = {
  shops: Place[];
  depots: Place[];
  products: Product[];
  expenseCats: string[];
  sources: string[];
  /** WhatsApp kanalının bağlantısı (whatsapp.com/channel/...) */
  kanal?: string;
};

export type Profile = { id: string; name: string; shopId?: string; email?: string };

/** Her kayıtta: kim, ne zaman girdi. _pending: henüz buluta gönderilmedi. */
export type Meta = {
  id: string;
  by?: string;
  byUid?: string;
  createdAt?: number;
  updatedAt?: number;
  updatedBy?: string;
  _pending?: boolean;
};

export type SaleLine = { productId: string; qty: number; amount: number };
export type Sale = Meta & {
  date: string;
  shopId: string;
  cash: number;
  card: number;
  transfer: number;
  credit: number;
  total: number;
  lines?: SaleLine[];
  note?: string;
  /** Dükkan o gün kapalıydı (hatırlatmada “Kapalıydı” denince, tutar 0) */
  closed?: boolean;
};

export type Expense = Meta & { date: string; shopId: string; cat: string; amount: number; note?: string };

/**
 * Stok hareketleri:
 *  alim     – Hal'den alım (to: depo ya da dükkan, source: nereden alındı)
 *  sevk     – Dükkana / pazara gönderim (from: depo ya da başka dükkan, to: dükkan)
 *  transfer – Depolar arası (from, to: depo)
 *  fire     – Fire / bozulan, çöpe atılan mal (from: depo ya da dükkan)
 *  toptan   – Depodan toptan satış (from: depo, total: alınan para)
 *  sayim    – Sayım düzeltmesi (to: depo, qty: fark, counted: sayılan)
 */
export type MoveType = 'alim' | 'sevk' | 'transfer' | 'fire' | 'toptan' | 'sayim';
export type Move = Meta & {
  date: string;
  type: MoveType;
  productId: string;
  qty: number;
  from?: string;
  to?: string;
  source?: string;
  price?: number;
  total?: number;
  counted?: number;
  note?: string;
};

export type Employee = Meta & {
  name: string;
  shopId?: string;
  salary: number;
  phone?: string;
  start?: string;
  active: boolean;
  note?: string;
};

export type PayKind = 'maas' | 'avans' | 'prim' | 'sgk' | 'yemek' | 'diger';
export type Payment = Meta & { date: string; empId: string; kind: PayKind; amount: number; note?: string };

/** Dükkanın soğuk hava deposunda akşam kalan mal (gün sonu sayımı). id: dükkan_tarih. items: balık → kasa/adet */
export type Count = Meta & { date: string; shopId: string; items: Record<string, number> };

export type StockDoc = { id: string; depotId: string; productId: string; qty: number; updatedAt?: number };

export const PAY_KINDS: { id: PayKind; label: string }[] = [
  { id: 'maas', label: 'Maaş' },
  { id: 'avans', label: 'Avans' },
  { id: 'prim', label: 'Prim / İkramiye' },
  { id: 'sgk', label: 'SGK / Sigorta' },
  { id: 'yemek', label: 'Yemek / Yol' },
  { id: 'diger', label: 'Diğer' },
];

export const MOVE_TYPES: { id: MoveType; label: string; short: string }[] = [
  { id: 'alim', label: "Mal alımı (Hal'den)", short: 'Alım' },
  { id: 'sevk', label: 'Gönderim (dükkan / pazar)', short: 'Gönderim' },
  { id: 'transfer', label: 'Depolar arası', short: 'Transfer' },
  { id: 'fire', label: 'Fire / çöpe atılan', short: 'Fire' },
  { id: 'toptan', label: 'Depodan toptan satış', short: 'Toptan' },
  { id: 'sayim', label: 'Sayım düzeltmesi', short: 'Sayım' },
];
