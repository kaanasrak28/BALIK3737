import { useMemo } from 'react';
import { addDays, dayLabel } from '../lib/dates';
import { num } from '../lib/format';
import type { NavReq } from '../lib/nav';
import { useShop } from './shop';
import { isIn } from './shopstock';

// Eksik ya da hatalı görünen girişler. Yalnız son günlere bakılır; düzeltilince kendiliğinden kaybolur.

export type Reminder = {
  id: string;
  icon: string;
  text: string;
  go: NavReq;
  /** Dükkan o gün kapalıysa satış beklenmez: “Kapalıydı” düğmesi */
  closed?: { shopId: string; day: string };
};

const BACK = 7;

export function useReminders(): Reminder[] {
  const s = useShop();
  const { active, loading, today: t, sales, moves, stockNow, cfg, depotIds } = s;
  return useMemo(() => {
    if (!active || loading) return [];
    const out: Reminder[] = [];
    const start = addDays(t, -BACK);
    const has = new Set(sales.map((x) => `${x.shopId}|${x.date}`));
    const shops = cfg.shops.filter((x) => !x.pazar);
    const pazarlar = cfg.shops.filter((x) => x.pazar);

    // 1) Dükkan: satış girilmeye başlandığı günden beri boş kalan gün (bugün hariç)
    for (const shop of shops) {
      const mine = sales.filter((x) => x.shopId === shop.id);
      if (!mine.length) continue;
      const first = mine.reduce((a, x) => (x.date < a ? x.date : a), mine[0].date);
      for (let d = addDays(t, -1); d >= start && d >= first; d = addDays(d, -1)) {
        if (has.has(`${shop.id}|${d}`)) continue;
        out.push({
          id: `s-${shop.id}-${d}`,
          icon: '💵',
          text: `${shop.name} · ${dayLabel(d, t)}: satış girilmedi`,
          go: { tab: 'dukkan', place: shop.id, sub: 'satis', day: d },
          closed: { shopId: shop.id, day: d },
        });
      }
    }
    // 2) Pazar: o gün pazara mal gittiyse satış da girilmeli
    for (const p of pazarlar) {
      const days = [...new Set(moves.filter((m) => isIn(m, p.id) && m.date >= start && m.date < t).map((m) => m.date))].sort().reverse();
      for (const d of days)
        if (!has.has(`${p.id}|${d}`))
          out.push({
            id: `p-${p.id}-${d}`,
            icon: '🧺',
            text: `${p.name} Pazarı · ${dayLabel(d, t)}: mal gitti, satış girilmedi`,
            go: { tab: 'dukkan', place: p.id, sub: 'satis', day: d },
            closed: { shopId: p.id, day: d },
          });
    }
    // 3) Depoda eksiye düşen balık: alım eksik girilmiş ya da sayım gerekli
    for (const x of stockNow)
      if (x.qty < -0.0005 && depotIds.has(x.depotId)) {
        const p = cfg.products.find((y) => y.id === x.productId);
        out.push({
          id: `n-${x.id}`,
          icon: '📦',
          text: `${cfg.depots.find((d) => d.id === x.depotId)?.name ?? 'Depo'} · ${p?.name ?? x.productId}: ${num(x.qty)} ${p?.unit ?? 'kasa'} görünüyor (sayım gerekli)`,
          go: { tab: 'dukkan', place: 'ana-depo', fish: x.productId },
        });
      }
    // 4) Fiyatı girilmemiş balık alımı: kâr yanlış çıkar
    const noPrice = moves.filter((m) => m.type === 'alim' && !(m.total && m.total > 0) && m.date >= start && m.date <= t);
    for (const d of [...new Set(noPrice.map((m) => m.date))].sort().reverse()) {
      const n = noPrice.filter((m) => m.date === d).length;
      out.push({
        id: `f-${d}`,
        icon: '🐟',
        text: `Balık alımı · ${dayLabel(d, t)}: ${n} balığın fiyatı girilmedi (kâr yanlış çıkar)`,
        go: { tab: 'alim', day: d },
      });
    }
    return out;
  }, [active, loading, t, sales, moves, stockNow, cfg, depotIds]);
}
