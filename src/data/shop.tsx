import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { addDays, monthStart, todayStr } from '../lib/dates';
import { round3 } from '../lib/format';
import { GENEL, normalizeConfig } from './defaults';
import { stockEffects, stockId } from './ops';
import { useCol, useDocSub } from './hooks';
import type { Config, Count, Employee, Expense, Move, Payment, Product, Profile, Sale, StockDoc } from './types';

// Dükkan verilerinin tek kaynağı. Bu ayın başından (ve en az son 14 günden) beri olan
// kayıtlar canlı dinlenir; daha eski aylar raporda istendiğinde ayrıca yüklenir.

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
  const [early, setEarly] = useState<string | null>(null);
  const from = useMemo(() => {
    const a = monthStart(today);
    const b = addDays(today, -13);
    const f = a < b ? a : b;
    return early && early < f ? early : f;
  }, [today, early]);

  const cfgDoc = useDocSub<Partial<Config>>('meta', 'config');
  const users = useCol<Profile>('users');
  const range: [string, '>=', string][] = [['date', '>=', from]];
  const sales = useCol<Sale>('sales', range, active);
  const expenses = useCol<Expense>('expenses', range, active);
  const moves = useCol<Move>('moves', range, active);
  const payments = useCol<Payment>('payments', range, active);
  const employees = useCol<Employee>('employees', [], active);
  const stock = useCol<StockDoc>('stock', [], active);
  const counts = useCol<Count>('counts', range, active);

  const cfg = useMemo(() => normalizeConfig(cfgDoc.doc), [cfgDoc.doc]);

  const value = useMemo<ShopData>(() => {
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
      loadFrom: (d) => {
        const e = addDays(d, -14);
        if (e < from) setEarly(e);
      },
      sales: sales.docs,
      expenses: expenses.docs,
      moves: moves.docs,
      payments: payments.docs,
      employees: employees.docs,
      stock: stock.docs,
      stockNow,
      incoming,
      counts: counts.docs,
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
  }, [uid, email, cfg, cfgDoc.loading, cfgDoc.denied, users, active, today, from, sales, expenses, moves, payments, employees, stock, counts]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useShop() {
  const v = useContext(Ctx);
  if (!v) throw new Error('ShopProvider eksik');
  return v;
}

/** Dükkan verisini kullanan ekranlar bunu çağırır; dinleme ilk ihtiyaçta başlar. */
export function useShopData() {
  const s = useShop();
  useEffect(() => {
    if (!s.active) s.activate();
  }, [s.active]);
  return s;
}
