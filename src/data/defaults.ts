import type { Config, Product } from './types';

// Balık kasa hesabıyla alınıp satılıyor.
const P = (id: string, name: string): Product => ({ id, name, unit: 'kasa' });

// Kimlikler (id) sabit: ayarlar hiç kaydedilmemiş olsa bile her telefon aynı listeyi görür.
export const DEFAULT_CONFIG: Config = {
  shops: [
    { id: 'd1', name: 'Sanayi', cam: 'tuya' },
    { id: 'd2', name: 'Cadde' },
  ],
  depots: [{ id: 'p1', name: 'Ana Depo' }],
  products: [
    P('hamsi', 'Hamsi'),
    P('hamsi-sok', 'Hamsi (Şoklu)'),
    P('istavrit', 'İstavrit'),
    P('palamut', 'Palamut'),
    P('lufer', 'Lüfer'),
    P('cinekop', 'Çinekop'),
    P('sardalya', 'Sardalya'),
    P('mezgit', 'Mezgit'),
    P('kalkan', 'Kalkan'),
    P('barbunya', 'Barbunya'),
    P('tekir', 'Tekir'),
    P('uskumru', 'Uskumru'),
    P('kolyoz', 'Kolyoz'),
    P('levrek', 'Levrek'),
    P('cipura', 'Çipura'),
    P('somon', 'Somon'),
    P('alabalik', 'Alabalık'),
    P('kefal', 'Kefal'),
    P('karides', 'Karides'),
    P('kalamar', 'Kalamar'),
    P('midye', 'Midye'),
  ],
  expenseCats: [
    'Kira',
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
  sources: ['Samsun Hali', 'Ereğli Hali', 'İstanbul Gürpınar Hali', 'Sinop', 'İnebolu', 'Gölcük', 'Diğer'],
};

/** Buluttaki ayar belgesini eksik alanlara varsayılanları koyarak tamamlar. */
export function normalizeConfig(doc: Partial<Config> | null | undefined): Config {
  const d = doc || {};
  const arr = <T,>(v: T[] | undefined, def: T[]) => (Array.isArray(v) && v.length ? v : def);
  return {
    shops: arr(d.shops, DEFAULT_CONFIG.shops).map((x) =>
      // Eski varsayılan adlar: 1. Dükkan → Sanayi (kameralı), 2. Dükkan → Cadde
      x.name === '1. Dükkan' ? { ...x, name: 'Sanayi', cam: x.cam ?? 'tuya' } : x.name === '2. Dükkan' ? { ...x, name: 'Cadde' } : x,
    ),
    depots: arr(d.depots, DEFAULT_CONFIG.depots),
    products: withSok(arr(d.products, DEFAULT_CONFIG.products)),
    expenseCats: arr(d.expenseCats, DEFAULT_CONFIG.expenseCats),
    sources: arr(d.sources, DEFAULT_CONFIG.sources),
  };
}

export const GENEL = 'genel'; // masraf herhangi bir dükkana ait değilse

/** Şoklu hamsi sonradan eklendi: kayıtlı listede yoksa hamsinin hemen arkasına konur. */
function withSok(ps: Config['products']) {
  if (ps.some((p) => p.id === 'hamsi-sok')) return ps;
  const i = ps.findIndex((p) => p.id === 'hamsi');
  const sok = { id: 'hamsi-sok', name: 'Hamsi (Şoklu)', unit: 'kasa' as const };
  return i < 0 ? [...ps, sok] : [...ps.slice(0, i + 1), sok, ...ps.slice(i + 1)];
}
