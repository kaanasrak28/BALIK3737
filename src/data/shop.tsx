import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { addDays, monthStart, todayStr } from '../lib/dates';
import { round3 } from '../lib/format';
import { GENEL, normalizeConfig } from './defaults';
import { stockEffects, stockId } from './ops';
import { useCol, useDocSub } from './hooks';
import type { Cond } from './store';
import type { Config, Count, Employee, Expense, Move, Payment, Product, Profile, Sale, StockDoc } from './types';

// Dükkan verilerinin tek kaynağı. Bu ayın başından (ve en az son 14 günden) beri olan
// kayıtlar canlı dinlenir; daha eski aylar raporda istendiğinde ayrıca yüklenir.
// Takvimden eski bir gün açılınca yalnız o gün ve öncesindeki 2 hafta ayrıca dinlenir
// (o günden bugüne kadar her şey indirilmez: aylar biriktikçe yavaşlamasın, okuma kotası dolmasın).

export type ShopData = {
  uid: string;
  email?: string;
  cfg: Config;
  cfgLoading: boolean;
  me: Profile | null;
  meLoading: boolean;
  users: Profile[];
  active: boolean;
  activate: () => void;
  today: string;
  from: string;
  /** Daha eski bir gün açılınca o günün (ve öncesindeki 2 haftanın) kayıtlarını da yükler. */
  loadFrom: (d: string) => void;
  /** Eski günün kayıtları yükleniyor */
  oldLoading: boolean;
  sales: Sale[];
  expenses: Expense[];
  moves: Move[];
  payments: Payment[];
  employees: Employee[];
  stock: StockDoc[];
  /** Bugünkü depo stoğu: ileri tarihli (yarın ve sonrası) girişler o gün gelene kadar sayılmaz. */
  stockNow: StockDoc[];
  /** İleri tarihli depo hareketleri (henüz gelmemiş mal) */
  incoming: Move[];
  counts: Count[];
  loading: boolean;
  denied: boolean;
  depotIds: Set<string>;
  shopName: (id?: string) => string;
  placeName: (id?: string) => string;
  product: (id?: string) => Product | undefined;
  productName: (id?: string) => string;
  unitOf: (id?: string) => string;
  empName: (id?: string) => string;
};

const Ctx = createContext<ShopData | null>(null);

export function ShopProvider({ uid, email, children }: { uid: string; email?: string; children: ReactNode }) {
  const [active, setActive] = useState(false);
  const [today, setToday] = useState(todayStr());
  useEffect(() => {
    const t = setInterval(() => setToday(todayStr()), 60_000);
    return () => clearInterval(t);
  }, []);
  const from = useMemo(() => {
    const a = monthStart(today);
    const b = addDays(today, -13);
    return a < b ? a : b;
  }, [today]);
  // Takvimden seçilen eski gün: [gün − 14, gün] aralığı (canlı aralıkla çakışmadan) ayrıca dinlenir
  const [old, setOld] = useState<string | null>(null);
  const win = useMemo<[string, string] | null>(() => {
    if (!old) return null;
    const lo = addDays(old, -14);
    if (lo >= from) return null;
    return [lo, old < from ? old : addDays(from, -1)];
  }, [old, from]);

  const cfgDoc = useDocSub<Partial<Config>>('meta', 'config');
  const users = useCol<Profile>('users');
  const range: Cond[] = [['date', '>=', from]];
  const sales = useCol<Sale>('sales', range, active);
  const expenses = useCol<Expense>('expenses', range, active);
  const moves = useCol<Move>('moves', range, active);
  const payments = useCol<Payment>('payments', range, active);
  const employees = useCol<Employee>('employees', [], active);
  const stock = useCol<StockDoc>('stock', [], active);
  const counts = useCol<Count>('counts', range, active);
  const wr: Cond[] = win ? [['date', '>=', win[0]], ['date', '<=', win[1]]] : [];
  const on = active && !!win;
  const oSales = useCol<Sale>('sales', wr, on);
  const oExpenses = useCol<Expense>('expenses', wr, on);
  const oMoves = useCol<Move>('moves', wr, on);
  const oPayments = useCol<Payment>('payments', wr, on);
  const oCounts = useCol<Count>('counts', wr, on);

  const cfg = useMemo(() => normalizeConfig(cfgDoc.doc), [cfgDoc.doc]);

  const value = useMemo<ShopData>(() => {
    // Eski günün kayıtları canlı olanlara eklenir (aralıklar çakışmaz; yine de aynı kayıt iki kez girmesin)
    const join = <T extends { id: string; date: string }>(live: T[], o: T[]) => {
      if (!win || !o.length) return live;
      const ids = new Set(live.map((x) => x.id));
      return [...o.filter((x) => x.date >= win[0] && x.date <= win[1] && !ids.has(x.id)), ...live];
    };
    const allMoves = join(moves.docs, oMoves.docs);
    const depotIds = new Set(cfg.depots.map((d) => d.id));
    const product = (id?: string) => cfg.products.find((p) => p.id === id);
    const me = users.docs.find((u) => u.id === uid) ?? null;
    // Kayıtlı stok tüm hareketleri içerir; ileri tarihli olanlar bugünden çıkarılır
    const incoming = moves.docs.filter((m) => m.date > today && stockEffects(m, depotIds).length > 0);
    const fut = new Map<string, number>();
    for (const m of incoming)
      for (const [d, q] of stockEffects(m, depotIds)) fut.set(stockId(d, m.productId), (fut.get(stockId(d, m.productId)) ?? 0) + q);
    const stockNow = fut.size ? stock.docs.map((x) => (fut.has(x.id) ? { ...x, qty: round3(x.qty - fut.get(x.id)!) } : x)) : stock.docs;
    return {
      uid,
      email,
      cfg,
      cfgLoading: cfgDoc.loading,
      me,
      meLoading: users.loading,
      users: users.docs,
      active,
      activate: () => setActive(true),
      today,
      from,
      loadFrom: (d) => setOld(d),
      oldLoading: on && (oSales.loading || oMoves.loading || oCounts.loading),
      sales: join(sales.docs, oSales.docs),
      expenses: join(expenses.docs, oExpenses.docs),
      moves: allMoves,
      payments: join(payments.docs, oPayments.docs),
      employees: employees.docs,
      stock: stock.docs,
      stockNow,
      incoming,
      counts: join(counts.docs, oCounts.docs),
      loading: active && (sales.loading || expenses.loading || moves.loading || payments.loading || stock.loading),
      denied: [cfgDoc.denied, users.denied, sales.denied, expenses.denied, moves.denied, payments.denied].some(Boolean),
      depotIds,
      shopName: (id) =>
        id === GENEL ? 'Genel' : (cfg.shops.find((s) => s.id === id)?.name ?? '(silinmiş dükkan)'),
      placeName: (id) =>
        cfg.shops.find((s) => s.id === id)?.name ?? cfg.depots.find((d) => d.id === id)?.name ?? '(silinmiş yer)',
      product,
      productName: (id) => product(id)?.name ?? '(silinmiş ürün)',
      unitOf: (id) => product(id)?.unit ?? 'kg',
      empName: (id) => employees.docs.find((e) => e.id === id)?.name ?? '(silinmiş çalışan)',
    };
  }, [uid, email, cfg, cfgDoc.loading, cfgDoc.denied, users, active, today, from, win, on, sales, expenses, moves, payments, employees, stock, counts, oSales, oExpenses, oMoves, oPayments, oCounts]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useShop() {
  const v = useContext(Ctx);
  if (!v) throw new Error('ShopProvider eksik');
  return v;
}

/** Takvimden açılan eski günün kayıtları henüz gelmediyse true (boş görünmesin, mükerrer kayıt girilmesin). */
export function useOldWait(day: string) {
  const s = useShop();
  return s.oldLoading && day < s.from;
}

/** Dükkan verisini kullanan ekranlar bunu çağırır; dinleme ilk ihtiyaçta başlar. */
export function useShopData() {
  const s = useShop();
  useEffect(() => {
    if (!s.active) s.activate();
  }, [s.active]);
  return s;
}
