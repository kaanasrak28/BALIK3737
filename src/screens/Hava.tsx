import { useEffect, useState } from 'react';
import { ago, dayShort, longDate, todayStr } from '../lib/dates';
import { readLocal, writeLocal } from '../lib/local';
import { IconExternal } from '../ui/Icons';

// Kastamonu (Merkez) günlük tahmin: MGM. GitHub 3 saatte bir hava.json'a yazar.
type Day = { date: string; hadise: string; max: number; min: number; ruzgar: number; yon: number; nemMin: number; nemMax: number };
type Hava = { fetchedAt: number; yer: string; days: Day[] };

const HADISE: Record<string, [string, string]> = {
  A: ['☀️', 'Açık'],
  AB: ['🌤️', 'Az bulutlu'],
  PB: ['⛅', 'Parçalı bulutlu'],
  CB: ['☁️', 'Çok bulutlu'],
  HY: ['🌦️', 'Hafif yağmurlu'],
  Y: ['🌧️', 'Yağmurlu'],
  KY: ['🌧️', 'Kuvvetli yağmurlu'],
  KKY: ['🌨️', 'Karla karışık yağmurlu'],
  HKY: ['🌨️', 'Hafif kar yağışlı'],
  K: ['❄️', 'Kar yağışlı'],
  YKY: ['❄️', 'Yoğun kar yağışlı'],
  HSY: ['🌦️', 'Hafif sağanak yağışlı'],
  SY: ['🌧️', 'Sağanak yağışlı'],
  KSY: ['⛈️', 'Kuvvetli sağanak'],
  MSY: ['🌦️', 'Yer yer sağanak'],
  DY: ['🌨️', 'Dolu'],
  GSY: ['⛈️', 'Gök gürültülü sağanak'],
  KGSY: ['⛈️', 'Kuvvetli gök gürültülü sağanak'],
  SIS: ['🌫️', 'Sisli'],
  PUS: ['🌫️', 'Puslu'],
  DMN: ['🌫️', 'Dumanlı'],
  KF: ['🌪️', 'Toz / kum fırtınası'],
  R: ['💨', 'Rüzgârlı'],
  GKR: ['💨', 'Güneyli kuvvetli rüzgâr'],
  KKR: ['💨', 'Kuzeyli kuvvetli rüzgâr'],
  SCK: ['🥵', 'Sıcak'],
  SGK: ['🥶', 'Soğuk'],
};
const YON = ['Kuzey', 'Kuzeydoğu', 'Doğu', 'Güneydoğu', 'Güney', 'Güneybatı', 'Batı', 'Kuzeybatı'];
const yon = (deg: number) => YON[Math.round(((deg % 360) + 360) % 360 / 45) % 8];

export function HavaScreen() {
  const [data, setData] = useState<Hava | null>(() => readLocal<Hava | null>('hava:v1', null));
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let off = false;
    fetch(`hava.json?t=${Date.now()}`, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((d: Hava) => {
        if (off || !d?.days?.length) return;
        setData(d);
        writeLocal('hava:v1', d);
      })
      .catch(() => !off && setFailed(true));
    return () => {
      off = true;
    };
  }, []);
  const today = todayStr();
  // Aynı tarih iki kez gelebilir (gece yarısı MGM yenilenmeden): ilkini al
  const days = (data?.days ?? []).filter((d, i, a) => d.date >= today && a.findIndex((y) => y.date === d.date) === i).slice(0, 3);

  return (
    <div>
      {!data && failed && <div className="card warnbox small">Hava durumu şu an alınamadı. İnternet bağlantısını kontrol edin.</div>}
      {!data && !failed && <div className="small muted" style={{ margin: 16 }}>Yükleniyor…</div>}
      {days.map((d, i) => {
        const [ic, txt] = HADISE[d.hadise] ?? ['🌡️', d.hadise];
        return (
          <div key={d.date} className={`card havacard${i === 0 ? ' first' : ''}`}>
            <div className="hc-top">
              <div>
                <div className="hc-day">{dayShort(d.date, today)}</div>
                <div className="small muted">{longDate(d.date)}</div>
              </div>
              <div className="hc-ic" aria-hidden>
                {ic}
              </div>
            </div>
            <div className="hc-mid">
              <span className="hc-max">{d.max}°</span>
              <span className="hc-min">/ {d.min}°</span>
              <span className="hc-txt">{txt}</span>
            </div>
            <div className="hc-bot small">
              <span>💨 {yon(d.yon)}, {d.ruzgar} km/sa</span>
              <span>💧 Nem %{d.nemMin}–{d.nemMax}</span>
            </div>
          </div>
        );
      })}
      <p className="tiny muted" style={{ margin: '4px 16px 16px' }}>
        Kastamonu (Merkez) günlük tahmini · Kaynak: MGM{data ? ` · kontrol ${ago(data.fetchedAt)}` : ''}.{' '}
        <a href="https://www.mgm.gov.tr/tahmin/il-ve-ilceler.aspx?il=Kastamonu" target="_blank" rel="noopener noreferrer">
          MGM'de aç <IconExternal width={12} height={12} />
        </a>
      </p>
    </div>
  );
}
