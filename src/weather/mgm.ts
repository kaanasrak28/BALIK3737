import { useEffect, useState } from 'react';
import { readLocal, writeLocal } from '../lib/local';
import { beaufort, type Level, type Limits } from './assess';
import type { Port } from './ports';

// MGM 3 Günlük Haritalı Deniz Tahmin Bülteni. Yazılı kısmı GitHub 3 saatte bir mgm.json'a yazar;
// harita resimleri doğrudan MGM'den gösterilir.

export type Sea = { bolge: string; hava: string; ruzgar: string; dalga: string; gorus: string };
export type MgmDay = { date: string; firtina: string; seas: Sea[] };
export type Mgm = { fetchedAt: number; tarih: string; yayinNo: string; days: MgmDay[] };

export const MGM_PAGE = 'https://pirireis.mgm.gov.tr/tahmin-raporlari/ucgunluk-tahmin';
export const mgmMap = (n: number, v?: string) => `https://www.mgm.gov.tr/FTPDATA/analiz/deniz/3gun/gun${n}buyuk.png${v ? `?v=${v}` : ''}`;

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

/** Limanın MGM bültenindeki bölgesi */
export type Zone = { sea: string; part?: 'Batı' | 'Doğu' };
const B: Zone = { sea: 'Karadeniz', part: 'Batı' };
const D: Zone = { sea: 'Karadeniz', part: 'Doğu' };
const M: Zone = { sea: 'Marmara' };
const ZONES: Record<string, Zone> = {
  inebolu: B, sinop: B, eregli: B, bogaz: B, zonguldak: B, amasra: B, cide: B, sile: B,
  samsun: D, ordu: D, trabzon: D,
  gurpinar: M, golcuk: M, tekirdag: M,
};
export function zoneOf(p: Port): Zone {
  if (ZONES[p.id]) return ZONES[p.id];
  if (p.lat < 41.15 && p.lon > 26.5 && p.lon < 30.5) return M;
  if (p.lat > 40.9) return p.lon < 35.5 ? B : D;
  return { sea: p.lon < 28.5 ? 'Ege' : 'Akdeniz' };
}
export const zoneName = (z: Zone) => (z.part ? `${z.part} ${z.sea}` : z.sea);

export type PortCast = { range: string; max: number | null; wave: string; level: Level; text: string };

/** Bir limanın o günkü MGM tahmini: rüzgâr kuvveti aralığı, en yüksek kuvvet, dalga ve renk. */
export function portCast(day: MgmDay, z: Zone, L: Limits): PortCast | null {
  const sea = day.seas.find((s) => s.bolge === z.sea);
  if (!sea) return null;
  let seg = sea.ruzgar;
  if (z.part) seg = sea.ruzgar.split(';').find((s) => s.includes(`${z.part} ${z.sea}`))?.trim() ?? seg;
  const nums = [...seg.matchAll(/\b(\d{1,2})\b/g)].map((m) => Number(m[1])).filter((n) => n <= 12);
  const r = seg.match(/(\d{1,2}) ila (\d{1,2})/);
  const max = nums.length ? Math.max(...nums) : null;
  const range = r ? (max != null && max > Number(r[2]) ? `${r[1]}-${r[2]} (yer yer ${max})` : `${r[1]}-${r[2]}`) : max != null ? `${max}` : '–';
  const w = sea.dalga.match(/([\d,]+) ila ([\d,]+)/);
  const waveTop = w ? parseFloat(w[2].replace(',', '.')) : null;
  const warnB = beaufort(L.windWarn) ?? 5;
  const badB = beaufort(L.windBad) ?? 7;
  let level: Level = 0;
  if ((max != null && max >= badB) || (waveTop != null && waveTop >= L.waveBad)) level = 2;
  else if ((max != null && max >= warnB) || (waveTop != null && waveTop >= L.waveWarn)) level = 1;
  return { range, max, wave: sea.dalga.replace(/\.$/, ''), level, text: seg.replace(/\.$/, '') };
}
