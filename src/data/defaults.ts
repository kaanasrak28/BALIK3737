import type { Config, Product } from './types';

// Balık kasa hesabıyla alınıp satılıyor.
const P = (id: string, name: string, unit: Product['unit'] = 'kasa'): Product => ({ id, name, unit });

// Kimlikler (id) sabit: ayarlar hiç kaydedilmemiş olsa bile her telefon aynı listeyi görür.
export const DEFAULT_CONFIG: Config = {
  shops: [
    { id: 'd1', name: 'Sanayi', cam: 'tuya' },
    { id: 'd2', name: 'Cadde' },
    { id: 'd3', name: 'Pazarlar' },
  ],
  depots: [{ id: 'p1', name: 'Ana Depo' }],
  products: [
    // Sıra: ailenin en çok aldığı balıklar başta. Kalkan adetle alınır.
    P('hamsi', 'Hamsi'),
    P('hamsi-sok', 'Hamsi (Şoklu)'),
    P('mezgit', 'Mezgit (İri)'),
    P('mezgit-ince', 'Mezgit (İnce)'),
    P('kolyoz', 'Kolyoz'),
    P('istavrit', 'İstavrit'),
    P('azman-istavrit', 'Azman İstavrit'),
    P('palamut', 'Palamut'),
    P('cinekop', 'Çinekop'),
    P('sarikanat', 'Sarıkanat'),
    P('lufer', 'Lüfer'),
    P('torik', 'Torik'),
    P('sardalya', 'Sardalya'),
    P('kalkan', 'Kalkan', 'adet'),
    P('barbunya', 'Barbun (İri)'),
    P('barbun-ince', 'Barbun (İnce)'),
    P('uskumru', 'Uskumru'),
    P('levrek', 'Levrek 3-4'),
    P('levrek-46', 'Levrek 4-6'),
    P('kaya-levregi', 'Kaya Levreği'),
    P('cipura', 'Çupra 3-4'),
    P('cipura-46', 'Çupra 4-6'),
    P('somon', 'Türk Somonu'),
    P('norvec-somonu', 'Norveç Somonu'),
    P('alabalik', 'Alabalık'),
    P('kefal', 'Kefal'),
    P('tirsi', 'Tirsi'),
    P('zargana', 'Zargana'),
  ],
  expenseCats: [
    'Kira',
    'Personel',
    'Elektrik',
    'Su',
    'Isınma',
    'Buz',
    'Ambalaj / Poşet',
    'Yakıt (Mazot)',
    'Yol / Köprü / Otoyol',
    'Nakliye',
    'Araç bakım',
    'Tamir / Bakım',
    'Vergi / Muhasebe',
    'Hal komisyonu',
    'Diğer',
  ],
  sources: ['Samsun Hali', 'Ereğli Hali', 'İstanbul Gürpınar Hali', 'Sinop', 'İnebolu', 'Gölcük', 'Köy', 'Diğer'],
};

/** Buluttaki ayar belgesini eksik alanlara varsayılanları koyarak tamamlar. */
export function normalizeConfig(doc: Partial<Config> | null | undefined): Config {
  const d = doc || {};
  const arr = <T,>(v: T[] | undefined, def: T[]) => (Array.isArray(v) && v.length ? v : def);
  return {
    shops: withPazar(
      arr(d.shops, DEFAULT_CONFIG.shops).map((x) =>
        // Eski varsayılan adlar: 1. Dükkan → Sanayi (kameralı), 2. Dükkan → Cadde
        x.name === '1. Dükkan' ? { ...x, name: 'Sanayi', cam: x.cam ?? 'tuya' } : x.name === '2. Dükkan' ? { ...x, name: 'Cadde' } : x,
      ),
    ),
    depots: arr(d.depots, DEFAULT_CONFIG.depots),
    products: withSok(arr(d.products, DEFAULT_CONFIG.products)),
    expenseCats: ((c) => (c.includes('Personel') ? c : [c[0], 'Personel', ...c.slice(1)]))(arr(d.expenseCats, DEFAULT_CONFIG.expenseCats)),
    sources: ((c) => (c.includes('Köy') ? c : [...c.filter((x) => x !== 'Diğer'), 'Köy', ...c.filter((x) => x === 'Diğer')]))(arr(d.sources, DEFAULT_CONFIG.sources)),
    ...(d.kanal ? { kanal: d.kanal } : {}),
  };
}

export const GENEL = 'genel'; // masraf herhangi bir dükkana ait değilse

/** Eski varsayılan adlar → yeni adlar (yalnızca kullanıcı adı değiştirmediyse) */
const RENAMED: Record<string, [string, string]> = {
  mezgit: ['Mezgit', 'Mezgit (İri)'],
  barbunya: ['Barbunya', 'Barbun (İri)'],
  levrek: ['Levrek', 'Levrek 3-4'],
  cipura: ['Çipura', 'Çupra 3-4'],
  somon: ['Somon', 'Türk Somonu'],
};
/**
 * Kayıtlı ürün listesini günceller: yeni balıklar eklenir, eski varsayılan adlar yenilenir,
 * kalkan adetle sayılır, sıra varsayılan listeye göre olur (sonradan eklenenler en sonda).
 */
/** Haftalık pazarlar (Kuzeykent, Taşköprü, Germeç, Araç, İhsangazi) tek yer olarak eklenir. */
function withPazar(shops: Config['shops']) {
  return shops.some((x) => x.id === 'd3' || x.name === 'Pazarlar') ? shops : [...shops, { id: 'd3', name: 'Pazarlar' }];
}
const DROPPED = ['tekir', 'karides', 'kalamar', 'midye'];
function withSok(ps: Config['products']) {
  const list = ps.map((p) => {
    const r = RENAMED[p.id];
    let q = r && p.name === r[0] ? { ...p, name: r[1] } : p;
    if (q.id === 'kalkan' && q.unit === 'kasa') q = { ...q, unit: 'adet' };
    // Satılmayan çeşitler listeden kaldırıldı (eski kayıtlarda adı görünmeye devam eder)
    if (DROPPED.includes(q.id)) q = { ...q, hidden: true };
    return q;
  });
  for (const d of DEFAULT_CONFIG.products) if (!list.some((p) => p.id === d.id)) list.push(d);
  const order = DEFAULT_CONFIG.products.map((p) => p.id);
  const rank = (id: string) => (order.includes(id) ? order.indexOf(id) : order.length);
  return list.map((p, i) => ({ p, i })).sort((a, b) => rank(a.p.id) - rank(b.p.id) || a.i - b.i).map((x) => x.p);
}
