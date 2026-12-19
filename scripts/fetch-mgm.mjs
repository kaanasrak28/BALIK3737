// MGM "3 Günlük Haritalı Deniz Tahmin Bülteni"nin yazılı kısmını alıp uygulamanın okuyacağı
// mgm.json dosyasına yazar. (MGM sayfası tarayıcıdan doğrudan okunamadığı için bu işi
// GitHub her birkaç saatte bir yapar.) Kullanım: node scripts/fetch-mgm.mjs dist/mgm.json
import { writeFileSync } from 'node:fs';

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
  writeFileSync(out, JSON.stringify({ fetchedAt: Date.now(), tarih: iso(d.Tarih), yayinNo: d.YayinNo, days }));
  console.log('MGM bülteni yazıldı →', out, d.Tarih, 'yayın', d.YayinNo);
} catch (e) {
  // Bülten alınamazsa uygulama yine çalışır (MGM harita resimleri doğrudan gösterilir).
  console.warn('MGM bülteni alınamadı:', e.message);
}
