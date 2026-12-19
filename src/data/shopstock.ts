import { round3 } from '../lib/format';
import type { Count, Move } from './types';

// Dükkanların (ve pazarların) malı stok olarak tutulmaz; akşam sayımı ile
// aradaki gelen / giden hareketlerden hesaplanır.

/** Bu yere gelen mal: halden alım ya da depodan / başka dükkandan gönderilen */
export const isIn = (m: Move, place: string) => m.to === place && (m.type === 'alim' || m.type === 'sevk' || m.type === 'transfer');
/** Bu yerden çıkan mal: başka dükkana / pazara gönderilen ya da çöpe atılan */
export const isOut = (m: Move, place: string) =>
  m.from === place && (m.type === 'sevk' || m.type === 'transfer' || m.type === 'fire' || m.type === 'toptan');

/**
 * Bir günün akşam sayımı için: önceki sayım, o sayımdan bu yana (yoksa yalnız o gün)
 * gelen ve giden mal, balık başına.
 */
export function shopFlow(moves: Move[], counts: Count[], place: string, day: string) {
  const prev =
    counts
      .filter((c) => c.shopId === place && c.date < day)
      .sort((a, b) => b.date.localeCompare(a.date))[0] ?? null;
  const inWindow = (d: string) => d <= day && (prev ? d > prev.date : d === day);
  const gelen = new Map<string, number>();
  const giden = new Map<string, number>();
  for (const m of moves) {
    if (!inWindow(m.date)) continue;
    if (isIn(m, place)) gelen.set(m.productId, round3((gelen.get(m.productId) ?? 0) + m.qty));
    else if (isOut(m, place)) giden.set(m.productId, round3((giden.get(m.productId) ?? 0) + m.qty));
  }
  return { prev, gelen, giden };
}

/** O gün elde olması beklenen mal: önceki sayım + gelen − giden (yaklaşık) */
export function shopHave(moves: Move[], counts: Count[], place: string, day: string) {
  const { prev, gelen, giden } = shopFlow(moves, counts, place, day);
  const out = new Map<string, number>();
  const ids = new Set([...Object.keys(prev?.items ?? {}), ...gelen.keys(), ...giden.keys()]);
  for (const id of ids) out.set(id, round3((prev?.items[id] ?? 0) + (gelen.get(id) ?? 0) - (giden.get(id) ?? 0)));
  return out;
}

/** Aynı gün, aynı yerden aynı yere aynı balık daha önce girilmiş mi? (iki telefondan çift kayıt olmasın) */
export function sameMoves(moves: Move[], m: Pick<Move, 'type' | 'date' | 'productId' | 'from' | 'to'>) {
  return moves.filter(
    (x) => x.type === m.type && x.date === m.date && x.productId === m.productId && (x.from ?? '') === (m.from ?? '') && (x.to ?? '') === (m.to ?? ''),
  );
}
