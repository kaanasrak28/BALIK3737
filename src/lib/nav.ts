import { useEffect, useState } from 'react';

// Bir ekrandan başka bir sekmedeki belirli bir yere gitmek için (ör. hatırlatmaya dokununca
// "Cadde → Satış → 18 Aralık" açılsın). İstek bir kez alınır.

export type Sub = 'satis' | 'mal' | 'depo' | 'masraf';
export type NavReq = { tab: 'dukkan' | 'alim'; place?: string; sub?: Sub; day?: string; fish?: string };

let req: NavReq | null = null;
const subs = new Set<() => void>();

export function go(r: NavReq) {
  req = r;
  subs.forEach((f) => f());
}
/** Bekleyen isteğe bakar (almaz). */
export const peek = () => req;
/** Bu sekmeye ait bekleyen isteği alır (yalnız bir kez). */
export function take(tab: NavReq['tab']): NavReq | null {
  if (req?.tab !== tab) return null;
  const r = req;
  req = null;
  return r;
}
/** Yeni istek gelince artan sayaç (effect bağımlılığı için). */
export function useNavTick() {
  const [n, setN] = useState(0);
  useEffect(() => {
    const f = () => setN((x) => x + 1);
    subs.add(f);
    return () => {
      subs.delete(f);
    };
  }, []);
  return n;
}
