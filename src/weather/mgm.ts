import { useEffect, useState } from 'react';
import { readLocal, writeLocal } from '../lib/local';

// MGM 3 Günlük Haritalı Deniz Tahmin Bülteni. Yazılı kısmı GitHub 3 saatte bir mgm.json'a yazar;
// harita resimlerini de mgm/gunN.png olarak kopyalar (maps). Uygulama önce bu kopyayı, açılmazsa
// MGM'nin kendi resmini gösterir.

export type Sea = { bolge: string; hava: string; ruzgar: string; dalga: string; gorus: string };
export type MgmDay = { date: string; firtina: string; seas: Sea[] };
export type Mgm = { fetchedAt: number; tarih: string; yayinNo: string; days: MgmDay[]; maps?: number[]; metinYok?: boolean };

export const MGM_PAGE = 'https://pirireis.mgm.gov.tr/tahmin-raporlari/ucgunluk-tahmin';
export const mgmMap = (n: number, v?: string) => `https://www.mgm.gov.tr/FTPDATA/analiz/deniz/3gun/gun${n}buyuk.png${v ? `?v=${v}` : ''}`;
/** Günün haritası için denenecek adresler: önce kendi sitemizdeki kopya, sonra MGM. */
export const mgmMapSrcs = (mgm: Mgm | null, n: number, v: string) =>
  [mgm?.maps?.includes(n) ? `mgm/gun${n}.png?v=${mgm.fetchedAt}` : '', mgmMap(n, v)].filter(Boolean);

const KEY = 'mgm:v1';

export function useMgm() {
  const [data, setData] = useState<Mgm | null>(() => readLocal<Mgm | null>(KEY, null));
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let off = false;
    const load = () =>
      fetch(`mgm.json?t=${Date.now()}`, { cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
        .then((d: Mgm) => {
          if (off || !d?.days?.length) return;
          setData(d);
          writeLocal(KEY, d);
          setFailed(false);
        })
        .catch(() => !off && setFailed(true));
    load();
    const t = setInterval(load, 30 * 60 * 1000);
    const vis = () => document.visibilityState === 'visible' && load();
    document.addEventListener('visibilitychange', vis);
    return () => {
      off = true;
      clearInterval(t);
      document.removeEventListener('visibilitychange', vis);
    };
  }, []);
  return { data, failed };
}

