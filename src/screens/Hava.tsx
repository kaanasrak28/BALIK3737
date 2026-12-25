import { useEffect, useState } from 'react';
import { ago, dayShort, longDate, todayStr } from '../lib/dates';
import { readLocal, writeLocal } from '../lib/local';
import { IconExternal } from '../ui/Icons';

// Kastamonu (Merkez) günlük tahmin: MGM. GitHub 3 saatte bir hava.json'a yazar; MGM'nin vermediği
// bilgiler (ör. rüzgâr, nem) Open-Meteo'dan tamamlanır (yedek). Boş gelen bilgi yazılmaz.
type N = number | null;
type Day = { date: string; hadise: string; max: N; min: N; ruzgar: N; yon: N; nemMin: N; nemMax: N; yedek?: string[] };
type Hava = { fetchedAt: number; yer: string; days: Day[]; kaynak?: string };
/** MGM boş bilgiyi -9999 olarak verir */
const ok = (v: N | undefined): v is number => typeof v === 'number' && v > -999;
const PARCA: Record<string, string> = { ruzgar: 'rüzgâr', nem: 'nem', sicaklik: 'sıcaklık', hadise: 'gökyüzü' };
const ve = (xs: string[]) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} ve ${xs[xs.length - 1]}` : xs[0] ?? '');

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

/** Telefonda kalmış başka biçimde bir kayıt (eski sürümler) ekrana gelmesin */
const valid = (d: unknown): d is Hava =>
  !!d && Array.isArray((d as Hava).days) && (d as Hava).days.every((x) => typeof x?.date === 'string' && typeof x.hadise === 'string');

export function HavaScreen() {
  const [data, setData] = useState<Hava | null>(() => {
    const d = readLocal<unknown>('hava:v1', null);
    return valid(d) ? d : null;
  });
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let off = false;
    fetch(`hava.json?t=${Date.now()}`, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((d: unknown) => {
        if (off) return;
        if (!valid(d) || !d.days.length) return setFailed(true);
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
  const yedek = ve(Object.keys(PARCA).filter((k) => days.some((d) => d.yedek?.includes(k))).map((k) => PARCA[k]));

  return (
    <div>
      {!data && failed && <div className="card warnbox small">Hava durumu şu an alınamadı. İnternet bağlantısını kontrol edin.</div>}
      {!data && !failed && <div className="small muted" style={{ margin: 16 }}>Yükleniyor…</div>}
      {data && !days.length && (
        <div className="card warnbox small">Güncel tahmin henüz gelmedi. İnternet bağlantısı olunca kendiliğinden yenilenir.</div>
      )}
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
              <span className="hc-max">{ok(d.max) ? `${d.max}°` : '–'}</span>
              <span className="hc-min">/ {ok(d.min) ? `${d.min}°` : '–'}</span>
              <span className="hc-txt">{txt}</span>
            </div>
            {(ok(d.ruzgar) || (ok(d.nemMin) && ok(d.nemMax))) && (
              <div className="hc-bot small">
                {ok(d.ruzgar) && (
                  <span>
                    💨 {ok(d.yon) ? `${yon(d.yon)}, ` : ''}
                    {d.ruzgar} km/sa
                  </span>
                )}
                {ok(d.nemMin) && ok(d.nemMax) && (
                  <span>
                    💧 Nem %{d.nemMin}–{d.nemMax}
                  </span>
                )}
              </div>
            )}
          </div>
        );
      })}
      <p className="tiny muted" style={{ margin: '4px 16px 16px' }}>
        Kastamonu (Merkez) günlük tahmini · Kaynak: {data?.kaynak === 'Open-Meteo' ? "Open-Meteo.com (MGM'ye şu an ulaşılamıyor)" : 'MGM'}
        {yedek && ` · ${yedek[0].toLocaleUpperCase('tr')}${yedek.slice(1)}: Open-Meteo.com (MGM şu an vermiyor)`}
        {data ? ` · kontrol ${ago(data.fetchedAt)}` : ''}.{' '}
        <a href="https://www.mgm.gov.tr/tahmin/il-ve-ilceler.aspx?il=Kastamonu" target="_blank" rel="noopener noreferrer">
          MGM'de aç <IconExternal width={12} height={12} />
        </a>
      </p>
    </div>
  );
}
