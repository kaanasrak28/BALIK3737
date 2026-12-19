import { round3 } from '../lib/format';
import { toast } from '../ui/toast';
import { inc, store, type Op } from './store';
import type { Config, Count, Employee, Expense, Move, Payment, Profile, Sale } from './types';

// Kayıt ekleme / düzenleme / silme. Hepsi tek seferde (atomik) yazılır.

type Who = Pick<Profile, 'id' | 'name'>;
type Prev = { by?: string; byUid?: string; createdAt?: number } | null | undefined;

function meta(me: Who, prev: Prev) {
  return prev
    ? { by: prev.by, byUid: prev.byUid, createdAt: prev.createdAt, updatedAt: Date.now(), updatedBy: me.name }
    : { by: me.name, byUid: me.id, createdAt: Date.now() };
}

// ---------- Stok ----------
export const stockId = (depotId: string, productId: string) => `${depotId}__${productId}`;

/** Bir hareketin depo stoklarına etkisi: [depoId, miktar değişimi]. Dükkanların stoğu tutulmaz. */
export function stockEffects(m: Pick<Move, 'type' | 'qty' | 'from' | 'to'>, depotIds: Set<string>): [string, number][] {
  const out: [string, number][] = [];
  const add = (loc: string | undefined, q: number) => {
    if (loc && depotIds.has(loc) && q) out.push([loc, q]);
  };
  switch (m.type) {
    case 'alim':
      add(m.to, m.qty);
      break;
    case 'sevk':
    case 'fire':
    case 'toptan':
      add(m.from, -m.qty);
      break;
    case 'transfer':
      add(m.from, -m.qty);
      add(m.to, m.qty);
      break;
    case 'sayim':
      add(m.to, m.qty);
      break;
  }
  return out;
}

function stockOps(productId: string, effects: [string, number][], sign: 1 | -1): Op[] {
  const sums = new Map<string, number>();
  for (const [depot, q] of effects) sums.set(depot, (sums.get(depot) || 0) + q * sign);
  const ops: Op[] = [];
  for (const [depotId, d] of sums) {
    if (Math.abs(d) < 1e-9) continue;
    ops.push({
      t: 'set',
      col: 'stock',
      id: stockId(depotId, productId),
      merge: true,
      data: { depotId, productId, qty: inc(round3(d)), updatedAt: Date.now() },
    });
  }
  return ops;
}

export type MoveInput = Omit<Move, 'id' | 'by' | 'byUid' | 'createdAt' | 'updatedAt' | 'updatedBy' | '_pending'>;

export function addMove(me: Who, m: MoveInput, depotIds: Set<string>) {
  const id = store.newId();
  store.commit([
    { t: 'set', col: 'moves', id, data: { ...clean(m), ...meta(me, null) } },
    ...stockOps(m.productId, stockEffects(m, depotIds), 1),
  ]);
}

/** Birden çok hareketi (ör. bir hal fişindeki tüm balıklar) tek seferde kaydeder. */
export function addMoves(me: Who, list: MoveInput[], depotIds: Set<string>) {
  const ops: Op[] = [];
  const effects = new Map<string, [string, number][]>();
  for (const m of list) {
    ops.push({ t: 'set', col: 'moves', id: store.newId(), data: { ...clean(m), ...meta(me, null) } });
    effects.set(m.productId, [...(effects.get(m.productId) ?? []), ...stockEffects(m, depotIds)]);
  }
  for (const [productId, eff] of effects) ops.push(...stockOps(productId, eff, 1));
  if (ops.length) store.commit(ops);
}

/** Girilmiş bir hareketi düzeltir: eski etkisi geri alınır, yenisi uygulanır. */
export function updateMove(me: Who, prev: Move, next: MoveInput, depotIds: Set<string>) {
  const undo = stockEffects(prev, depotIds).map(([d, q]) => [d, -q] as [string, number]);
  const redo = stockEffects(next, depotIds);
  const ops: Op[] = [{ t: 'set', col: 'moves', id: prev.id, data: { ...clean(next), ...meta(me, prev) } }];
  if (prev.productId === next.productId) ops.push(...stockOps(next.productId, [...undo, ...redo], 1));
  else ops.push(...stockOps(prev.productId, undo, 1), ...stockOps(next.productId, redo, 1));
  store.commit(ops);
}

export function deleteMove(m: Move, depotIds: Set<string>) {
  store.commit([{ t: 'del', col: 'moves', id: m.id }, ...stockOps(m.productId, stockEffects(m, depotIds), -1)]);
}

// ---------- Satış, masraf, personel ----------
export type SaleInput = Omit<Sale, 'id' | 'by' | 'byUid' | 'createdAt' | 'updatedAt' | 'updatedBy' | '_pending'>;
export function saveSale(me: Who, prev: Sale | null, s: SaleInput) {
  store.commit([{ t: 'set', col: 'sales', id: prev?.id ?? store.newId(), data: { ...clean(s), ...meta(me, prev) } }]);
}

export type ExpenseInput = Omit<Expense, 'id' | 'by' | 'byUid' | 'createdAt' | 'updatedAt' | 'updatedBy' | '_pending'>;
export function saveExpense(me: Who, prev: Expense | null, e: ExpenseInput) {
  store.commit([{ t: 'set', col: 'expenses', id: prev?.id ?? store.newId(), data: { ...clean(e), ...meta(me, prev) } }]);
}

export type EmployeeInput = Omit<Employee, 'id' | 'by' | 'byUid' | 'createdAt' | 'updatedAt' | 'updatedBy' | '_pending'>;
export function saveEmployee(me: Who, prev: Employee | null, e: EmployeeInput) {
  store.commit([{ t: 'set', col: 'employees', id: prev?.id ?? store.newId(), data: { ...clean(e), ...meta(me, prev) } }]);
}

export type PaymentInput = Omit<Payment, 'id' | 'by' | 'byUid' | 'createdAt' | 'updatedAt' | 'updatedBy' | '_pending'>;
export function savePayment(me: Who, prev: Payment | null, p: PaymentInput) {
  store.commit([{ t: 'set', col: 'payments', id: prev?.id ?? store.newId(), data: { ...clean(p), ...meta(me, prev) } }]);
}

/** Dükkan deposunun gün sonu sayımı (o gün için tek kayıt). */
export function saveCount(me: Who, prev: Count | null, shopId: string, date: string, items: Record<string, number>) {
  const id = prev?.id ?? `${shopId}_${date}`;
  store.commit([{ t: 'set', col: 'counts', id, data: { date, shopId, items, ...meta(me, prev) } }]);
}

export function removeDoc(col: 'sales' | 'expenses' | 'payments' | 'employees' | 'counts', id: string) {
  store.commit([{ t: 'del', col, id }]);
}

// ---------- Ayarlar ve profil ----------
/**
 * Ortak ayarları kaydeder. Ayar belgesi en fazla 1 MB olabilir (Firebase sınırı); dükkan fotoğrafları
 * da içinde durduğu için sınıra yaklaşılırsa kaydetmez ve false döner.
 */
export function saveConfig(cfg: Config): boolean {
  const data = { ...cfg, updatedAt: Date.now() };
  if (JSON.stringify(data).length > 900_000) {
    toast('Kaydedilemedi: ayarlar çok büyüdü (dükkan fotoğrafları). Ayarlar’dan bir fotoğrafı kaldırın.', 'err');
    return false;
  }
  store.commit([{ t: 'set', col: 'meta', id: 'config', data }]);
  return true;
}

export function saveProfile(uid: string, p: Omit<Profile, 'id'>) {
  store.commit([{ t: 'set', col: 'users', id: uid, merge: true, data: { ...clean(p), updatedAt: Date.now() } }]);
}

/** Boş metinleri ve tanımsız alanları atar; id ve _pending gibi alanları yazmaz. */
function clean<T extends object>(o: T): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(o)) {
    if (k === 'id' || k === '_pending' || v === undefined) continue;
    if (typeof v === 'string' && v.trim() === '' && k !== 'date') continue;
    out[k] = typeof v === 'string' ? v.trim() : v;
  }
  return out;
}
