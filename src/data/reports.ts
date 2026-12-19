import { groupSum, sum } from '../lib/format';
import type { Expense, Move, Payment, Sale } from './types';

export type Summary = {
  sales: number;
  wholesale: number;
  revenue: number;
  purchases: number;
  /** Personel dışındaki masraflar */
  expenses: number;
  /** Personel (masraftaki "Personel" türü + eski ödeme kayıtları) */
  staff: number;
  profit: number;
  pay: { cash: number; card: number; transfer: number; credit: number };
  salesByShop: Map<string, number>;
  expByShop: Map<string, number>;
  expByCat: Map<string, number>;
  purchasesBySource: Map<string, number>;
  waste: number; // fire hareket sayısı (miktar birimleri farklı olabilir)
  counts: { sales: number; expenses: number; moves: number; payments: number };
};

/** Verilen tarih aralığının (dahil) özetini çıkarır. */
export function summarize(
  data: { sales: Sale[]; expenses: Expense[]; moves: Move[]; payments: Payment[] },
  from: string,
  to: string,
): Summary {
  const inR = (x: { date: string }) => x.date >= from && x.date <= to;
  const s = data.sales.filter(inR);
  const e = data.expenses.filter(inR);
  const m = data.moves.filter(inR);
  const p = data.payments.filter(inR);
  const buys = m.filter((x) => x.type === 'alim');
  const sales = sum(s, (x) => x.total);
  const wholesale = sum(
    m.filter((x) => x.type === 'toptan'),
    (x) => x.total || 0,
  );
  const purchases = sum(buys, (x) => x.total || 0);
  // Personel: masraflarda "Personel" türüyle girilenler + eski personel ödemesi kayıtları
  const isStaff = (x: Expense) => x.cat === 'Personel';
  const expenses = sum(e.filter((x) => !isStaff(x)), (x) => x.amount);
  const staff = sum(p, (x) => x.amount) + sum(e.filter(isStaff), (x) => x.amount);
  const revenue = sales + wholesale;
  return {
    sales,
    wholesale,
    revenue,
    purchases,
    expenses,
    staff,
    profit: revenue - purchases - expenses - staff,
    pay: {
      cash: sum(s, (x) => x.cash),
      card: sum(s, (x) => x.card),
      transfer: sum(s, (x) => x.transfer),
      credit: sum(s, (x) => x.credit),
    },
    salesByShop: groupSum(s, (x) => x.shopId, (x) => x.total),
    expByShop: groupSum(e, (x) => x.shopId, (x) => x.amount),
    expByCat: groupSum(e, (x) => x.cat, (x) => x.amount),
    purchasesBySource: groupSum(buys, (x) => x.source || 'Diğer', (x) => x.total || 0),
    waste: m.filter((x) => x.type === 'fire').length,
    counts: { sales: s.filter((x) => !x.closed).length, expenses: e.length, moves: m.length, payments: p.length },
  };
}

/** Günlük satış toplamları (dükkan bazında) — grafik için. */
export function dailySales(sales: Sale[], days: string[], shopIds: string[]) {
  return days.map((date) => {
    const byShop = shopIds.map((id) => sum(sales.filter((s) => s.date === date && s.shopId === id), (s) => s.total));
    const other = sum(
      sales.filter((s) => s.date === date && !shopIds.includes(s.shopId)),
      (s) => s.total,
    );
    return { date, byShop, other, total: byShop.reduce((a, b) => a + b, 0) + other };
  });
}
