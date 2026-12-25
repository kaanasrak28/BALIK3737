// MGM "3 Günlük Haritalı Deniz Tahmin Bülteni"nin yazılı kısmını ve haritalarını, bir de Kastamonu
// günlük tahminini alıp uygulamanın okuyacağı dosyalara yazar: mgm.json, mgm/gunN.png, hava.json.
// (MGM sayfaları tarayıcıdan doğrudan okunamadığı için bu işi GitHub 3 saatte bir yapar.)
// MGM'ye o an ulaşılamazsa yayındaki son iyi kopya korunur (SITE_URL); Kastamonu tahmininde
// MGM'nin vermediği bilgiler Open-Meteo'dan tamamlanır.
// Kullanım: node scripts/fetch-mgm.mjs dist/mgm.json  (GitHub dışında son kopya için SITE_URL=https://.../)
import { mkdirSync, writeFileSync } from 'node:fs';

const URL = 'https://pirireis.mgm.gov.tr/tahmin-raporlari/ucgunluk-tahmin';
const out = process.argv[2] || 'dist/mgm.json';
const dir = out.replace(/mgm\.json$/, 'mgm');
const havaOut = out.replace(/mgm\.json$/, 'hava.json');
// Yayındaki site: GitHub'da kendiliğinden bulunur (kullanici.github.io/depo/)
const [owner, repo] = (process.env.GITHUB_REPOSITORY || '').split('/');
const SITE = (process.env.SITE_URL || (repo ? `https://${owner.toLowerCase()}.github.io/${repo}/` : '')).replace(/\/?$/, '/').replace(/^\/$/, '');
const UA = { 'User-Agent': 'Mozilla/5.0 (balikci-defteri)' };
const iso = (s) => (s ? s.split('.').reverse().join('-') : '');

async function png(url, meta) {
  const r = await fetch(url, { headers: UA });
  const b = Buffer.from(await r.arrayBuffer());
  if (!r.ok || b.length < 5000 || b.readUInt32BE(0) !== 0x89504e47) throw new Error(`HTTP ${r.status}, ${b.length} bayt`);
  if (meta) meta.modified = r.headers.get('last-modified');
  return b;
}
const trDate = (d) => new Date(d).toLocaleDateString('sv-SE', { timeZone: 'Europe/Istanbul' });
const plusDays = (iso, n) => new Date(Date.parse(`${iso}T12:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
const mgmPng = (n) => `https://www.mgm.gov.tr/FTPDATA/analiz/deniz/3gun/gun${n}buyuk.png`;
/** Yayındaki sitede şu an duran dosya (MGM'ye ulaşılamadığında son iyi kopya) */
async function previous(name) {
  if (!SITE) throw new Error('SITE_URL yok');
  const r = await fetch(`${SITE}${name}?t=${Date.now()}`, { headers: UA });
  if (!r.ok) throw new Error(`yayındaki ${name}: HTTP ${r.status}`);
  return r.json();
}

// ---------------- Deniz bülteni ve haritaları ----------------
mkdirSync(dir, { recursive: true });
let bulten = null;
try {
  const r = await fetch(URL, { headers: UA });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const m = (await r.text()).match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
  if (!m) throw new Error('MGM sayfasında veri bulunamadı');
  const d = JSON.parse(m[1]).props.pageProps.data[0];
  const days = [1, 2, 3].map((n) => ({
    date: iso(d[`GunTarih${n}`]),
    firtina: (d[`GunFirtina${n}`] || '').trim(),
    seas: d.ucGunluk
      .filter((x) => x.Gun === `Gun${n}`)
      .map((x) => ({ bolge: x.DenizBolge, hava: x.HavaDurumu, ruzgar: x.Ruzgar, dalga: x.Dalga, gorus: x.Gorus })),
  }));
  if (!days[0].date || !days[0].seas.length) throw new Error('MGM verisi eksik');
  bulten = { fetchedAt: Date.now(), tarih: iso(d.Tarih), yayinNo: d.YayinNo, days, maps: [] };
} catch (e) {
  console.warn('MGM bülteni alınamadı:', e.message);
}
if (bulten) {
  // Haritalar da kopyalanır: telefon MGM'ye ulaşamasa bile uygulama haritayı kendi sitesinden gösterir
  for (const n of [1, 2, 3]) {
    try {
      writeFileSync(`${dir}/gun${n}.png`, await png(mgmPng(n)));
      bulten.maps.push(n);
    } catch (e) {
      console.warn(`MGM haritası ${n} alınamadı:`, e.message);
    }
  }
  writeFileSync(out, JSON.stringify(bulten));
  console.log('MGM bülteni yazıldı →', out, bulten.tarih, 'yayın', bulten.yayinNo, 'haritalar', bulten.maps.join(',') || 'yok');
} else {
  // Yazılı bülten yok ama haritalar geliyorsa: güncel haritalar gösterilir. Günleri haritanın
  // yüklenme gününden çıkar: MGM bülteni öğlen çıkar ve ertesi günden başlar (1. harita = ertesi gün;
  // haritanın üstünde de bu tarih yazar). Yazılı uyarılar o arada gösterilemez (metinYok).
  try {
    const meta = {};
    const maps = [];
    writeFileSync(`${dir}/gun1.png`, await png(mgmPng(1), meta));
    maps.push(1);
    if (!meta.modified) throw new Error('haritanın tarihi yok');
    const base = plusDays(trDate(meta.modified), 1);
    for (const n of [2, 3]) {
      try {
        writeFileSync(`${dir}/gun${n}.png`, await png(mgmPng(n)));
        maps.push(n);
      } catch {
        /* o gün uygulamada MGM'den denenir */
      }
    }
    // Haritalar yayındaki son bültenle aynı günden başlıyorsa o bülten hâlâ geçerli: yazısı korunur
    const old = await previous('mgm.json').catch(() => null);
    if (old?.days?.[0]?.date === base && old.days.some((x) => x.seas?.length)) {
      bulten = { ...old, fetchedAt: Date.now(), maps };
      delete bulten.metinYok;
      console.log('Bülten sayfası açılmadı; aynı günlerin son bülteni korundu →', out, base, 'yayın', old.yayinNo, 'haritalar', maps.join(','));
    } else {
      const days = [0, 1, 2].map((i) => ({ date: plusDays(base, i), firtina: '', seas: [] }));
      bulten = { fetchedAt: Date.now(), tarih: base, yayinNo: '', days, maps, metinYok: true };
      console.log('Yazılı bülten yok; güncel haritalar yazıldı →', out, 'ilk gün', base, 'haritalar', maps.join(','));
    }
    writeFileSync(out, JSON.stringify(bulten));
  } catch (e) {
    console.warn('MGM haritaları da alınamadı:', e.message);
  }
}
if (!bulten) {
  // MGM'ye hiç ulaşılamıyor: son bülten ve onun haritaları olduğu gibi kalsın (tarihleri birbirini tutsun)
  try {
    const old = await previous('mgm.json');
    const maps = [];
    for (const n of old.maps ?? []) {
      try {
        writeFileSync(`${dir}/gun${n}.png`, await png(`${SITE}mgm/gun${n}.png?t=${Date.now()}`));
        maps.push(n);
      } catch {
        /* o harita uygulamada MGM'den denenir */
      }
    }
    writeFileSync(out, JSON.stringify({ ...old, maps }));
    console.log('Son bülten korundu →', out, old.tarih, 'yayın', old.yayinNo, 'haritalar', maps.join(',') || 'yok');
  } catch (e) {
    console.warn('Son bülten de alınamadı:', e.message);
  }
}

// ---------------- Kastamonu (Merkez) günlük tahmini → hava.json ----------------
const bad = (v) => typeof v !== 'number' || Number.isNaN(v) || v <= -999;
const OM = { max: 'temperature_2m_max', min: 'temperature_2m_min', ruzgar: 'wind_speed_10m_mean', yon: 'wind_direction_10m_dominant', nemMin: 'relative_humidity_2m_min', nemMax: 'relative_humidity_2m_max' };
const GROUP = { max: 'sicaklik', min: 'sicaklik', ruzgar: 'ruzgar', yon: 'ruzgar', nemMin: 'nem', nemMax: 'nem' };
// Open-Meteo hava kodu → MGM hadise kodu (yalnızca MGM hiç cevap vermezse kullanılır)
const WMO = (c) =>
  c === 0 ? 'A' : c === 1 ? 'AB' : c === 2 ? 'PB' : c === 3 ? 'CB' : c === 45 || c === 48 ? 'SIS' : c <= 55 ? 'HY' : c <= 57 ? 'KKY'
    : c === 61 ? 'HY' : c === 63 ? 'Y' : c === 65 ? 'KY' : c <= 67 ? 'KKY' : c === 71 ? 'HKY' : c === 73 || c === 77 ? 'K' : c === 75 ? 'YKY'
    : c === 80 ? 'HSY' : c === 81 ? 'SY' : c === 82 ? 'KSY' : c <= 86 ? 'K' : c === 95 ? 'GSY' : c >= 96 ? 'KGSY' : 'PB';
let om = null;
async function openMeteo() {
  if (om) return om;
  const u = `https://api.open-meteo.com/v1/forecast?latitude=41.3887&longitude=33.7827&daily=weather_code,${Object.values(OM).join(',')}&timezone=Europe%2FIstanbul&forecast_days=8`;
  const r = await fetch(u, { headers: UA });
  if (!r.ok) throw new Error(`Open-Meteo HTTP ${r.status}`);
  return (om = (await r.json()).daily);
}

let hava = null;
try {
  const r = await fetch('https://servis.mgm.gov.tr/web/tahminler/gunluk?istno=93701', { headers: { ...UA, Origin: 'https://www.mgm.gov.tr' } });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const g = (await r.json())[0];
  // Gun0 = bugün. Gece yarısından sonra MGM yenilenene kadar Gun0 ile Gun1 aynı tarihi taşır: tekrarı at
  const days = [0, 1, 2, 3, 4, 5]
    .map((n) => ({
      date: (g[`tarihGun${n}`] || '').slice(0, 10),
      hadise: g[`hadiseGun${n}`],
      max: g[`enYuksekGun${n}`],
      min: g[`enDusukGun${n}`],
      ruzgar: g[`ruzgarHizGun${n}`],
      yon: g[`ruzgarYonGun${n}`],
      nemMin: g[`enDusukNemGun${n}`],
      nemMax: g[`enYuksekNemGun${n}`],
    }))
    .filter((x, i, a) => x.date && a.findIndex((y) => y.date === x.date) === i);
  if (!days.length) throw new Error('günlük tahmin boş');
  // MGM bazen rüzgâr / nem / sıcaklık vermez (-9999): eksikler Open-Meteo'dan tamamlanır,
  // tamamlanamayan boş bırakılır (uygulama onu yazmaz)
  if (days.some((d) => !d.hadise || Object.keys(OM).some((k) => bad(d[k])))) {
    const o = await openMeteo().catch((e) => (console.warn('Open-Meteo alınamadı:', e.message), null));
    for (const d of days) {
      const i = o?.time?.indexOf(d.date) ?? -1;
      const yedek = new Set();
      if (!d.hadise && i >= 0 && !bad(o.weather_code?.[i])) {
        d.hadise = WMO(o.weather_code[i]);
        yedek.add('hadise');
      }
      for (const [k, f] of Object.entries(OM)) {
        if (!bad(d[k])) continue;
        const v = i >= 0 ? o[f]?.[i] : null;
        d[k] = bad(v) ? null : Math.round(v);
        if (d[k] !== null) yedek.add(GROUP[k]);
      }
      if (yedek.size) d.yedek = [...yedek];
    }
  }
  hava = { fetchedAt: Date.now(), yer: 'Kastamonu', days };
} catch (e) {
  console.warn('Kastamonu tahmini MGM\'den alınamadı:', e.message);
  // MGM hiç cevap vermiyor: tahmin tümüyle Open-Meteo'dan
  try {
    const o = await openMeteo();
    const days = o.time.slice(0, 6).map((date, i) => ({
      date,
      hadise: WMO(o.weather_code[i]),
      ...Object.fromEntries(Object.entries(OM).map(([k, f]) => [k, bad(o[f][i]) ? null : Math.round(o[f][i])])),
    }));
    hava = { fetchedAt: Date.now(), yer: 'Kastamonu', kaynak: 'Open-Meteo', days };
  } catch (e2) {
    console.warn('Open-Meteo da alınamadı:', e2.message);
    try {
      hava = await previous('hava.json');
      console.log('Son hava tahmini korundu');
    } catch (e3) {
      console.warn('Son hava tahmini de alınamadı:', e3.message);
    }
  }
}
if (hava) {
  writeFileSync(havaOut, JSON.stringify(hava));
  const tam = hava.days.flatMap((d) => d.yedek ?? []);
  console.log('Kastamonu tahmini yazıldı →', havaOut, hava.days[0].date, hava.kaynak ?? 'MGM', tam.length ? `(Open-Meteo ile tamamlanan: ${[...new Set(tam)].join(', ')})` : '');
}
