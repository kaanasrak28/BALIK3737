import { useEffect, useState } from 'react';
import { monthEnd } from '../lib/dates';
import { useShop } from './shop';
import { store, type Cond } from './store';
import type { Expense, Move, Payment, Sale } from './types';

export type MonthData = { sales: Sale[]; expenses: Expense[]; moves: Move[]; payments: Payment[] };
const cache = new Map<string, MonthData>();

/**
 * Bir ayın kayıtları. Canlı dinlenen aralıktaysa oradan, daha eski bir aysa
 * bir kez sunucudan yüklenir (gereksiz okuma yapılmaz).
 */
export function useMonthData(ym: string) {
  const s = useShop();
  const start = `${ym}-01`;
  const end = monthEnd(ym);
  const live = start >= s.from;
  const [st, setSt] = useState<{ loading: boolean; data: MonthData | null; error: string | null }>({
    loading: false,
    data: null,
    error: null,
  });

  useEffect(() => {
    if (live) return;
    let cancel = false;
    setSt({ loading: !cache.has(ym), data: cache.get(ym) ?? null, error: null });
    const conds: Cond[] = [
      ['date', '>=', start],
      ['date', '<=', end],
    ];
    Promise.all(['sales', 'expenses', 'moves', 'payments'].map((c) => store.fetch(c, conds)))
      .then(([sales, expenses, moves, payments]) => {
        const d = { sales, expenses, moves, payments } as unknown as MonthData;
        cache.set(ym, d);
        if (!cancel) setSt({ loading: false, data: d, error: null });
      })
      .catch((e) => {
        if (!cancel) setSt((p) => ({ ...p, loading: false, error: e instanceof Error ? e.message : String(e) }));
      });
    return () => {
      cancel = true;
    };
  }, [ym, live, start, end]);

  if (live) {
    return {
      start,
      end,
      loading: s.loading,
      error: null,
      data: { sales: s.sales, expenses: s.expenses, moves: s.moves, payments: s.payments } as MonthData,
    };
  }
  return { start, end, ...st };
}
