// MGM "3 Günlük Haritalı Deniz Tahmin Bülteni"nin yazılı kısmını alıp uygulamanın okuyacağı
// mgm.json dosyasına yazar. (MGM sayfası tarayıcıdan doğrudan okunamadığı için bu işi
// GitHub her birkaç saatte bir yapar.) Kullanım: node scripts/fetch-mgm.mjs dist/mgm.json
import { mkdirSync, writeFileSync } from 'node:fs';

const URL = 'https://pirireis.mgm.gov.tr/tahmin-raporlari/ucgunluk-tahmin';
const out = process.argv[2] || 'dist/mgm.json';
const iso = (s) => (s ? s.split('.').reverse().join('-') : '');

try {
  const html = await (await fetch(URL, { headers: { 'User-Agent': 'Mozilla/5.0 (balikci-defteri)' } })).text();
  const m = html.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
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
  // Harita resimleri de buraya kopyalanır: telefon MGM'nin sitesine ulaşamasa bile
  // uygulama haritayı kendi sitesinden gösterir (olmazsa MGM'den dener).
  const dir = out.replace(/mgm\.json$/, 'mgm');
  mkdirSync(dir, { recursive: true });
  const maps = [];
  for (const n of [1, 2, 3]) {
    try {
      const r = await fetch(`https://www.mgm.gov.tr/FTPDATA/analiz/deniz/3gun/gun${n}buyuk.png`, { headers: { 'User-Agent': 'Mozilla/5.0 (balikci-defteri)' } });
      const b = Buffer.from(await r.arrayBuffer());
      if (!r.ok || b.length < 5000 || b.readUInt32BE(0) !== 0x89504e47) throw new Error(`HTTP ${r.status}, ${b.length} bayt`);
      writeFileSync(`${dir}/gun${n}.png`, b);
      maps.push(n);
    } catch (e) {
      console.warn(`MGM haritası ${n} alınamadı:`, e.message);
    }
  }
  writeFileSync(out, JSON.stringify({ fetchedAt: Date.now(), tarih: iso(d.Tarih), yayinNo: d.YayinNo, days, maps }));
  console.log('MGM bülteni yazıldı →', out, d.Tarih, 'yayın', d.YayinNo, 'haritalar', maps.join(',') || 'yok');
} catch (e) {
  // Bülten alınamazsa uygulama yine çalışır (harita resimleri o zaman doğrudan MGM'den gösterilir).
  console.warn('MGM bülteni alınamadı:', e.message);
}

// Kastamonu (Merkez) günlük tahmini: MGM'nin il/ilçe tahmin servisi. → dist/hava.json
const havaOut = out.replace(/mgm\.json$/, 'hava.json');
try {
  const r = await fetch('https://servis.mgm.gov.tr/web/tahminler/gunluk?istno=93701', {
    headers: { Origin: 'https://www.mgm.gov.tr', 'User-Agent': 'Mozilla/5.0 (balikci-defteri)' },
  });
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
  writeFileSync(havaOut, JSON.stringify({ fetchedAt: Date.now(), yer: 'Kastamonu', days }));
  console.log('Kastamonu tahmini yazıldı →', havaOut, days[0].date);
} catch (e) {
  console.warn('Kastamonu tahmini alınamadı:', e.message);
}
