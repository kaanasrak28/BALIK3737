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
    // Ailenin en çok aldığı balıklar başta
    P('hamsi', 'Hamsi'),
    P('hamsi-sok', 'Hamsi (Şoklu)'),
    P('mezgit', 'Mezgit (İri)'),
    P('mezgit-ince', 'Mezgit (İnce)'),
    P('kolyoz', 'Kolyoz'),
    P('istavrit', 'İstavrit'),
    P('palamut', 'Palamut'),
    P('cinekop', 'Çinekop'),
    P('sarikanat', 'Sarıkanat'),
    P('lufer', 'Lüfer'),
    P('sardalya', 'Sardalya'),
    P('kalkan', 'Kalkan'),
    P('barbunya', 'Barbunya'),
    P('tekir', 'Tekir'),
    P('uskumru', 'Uskumru'),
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

/**
 * Sonradan eklenen balıklar kayıtlı listede yoksa eklenir; ailenin balıkları başa alınır.
 * Eski "Mezgit" adı "Mezgit (İri)" olur (eski kayıtlar iri sayılır).
 */
const TOP = ['hamsi', 'hamsi-sok', 'mezgit', 'mezgit-ince', 'kolyoz', 'istavrit', 'palamut', 'cinekop', 'sarikanat'];
function withSok(ps: Config['products']) {
  const list = ps.map((p) => (p.id === 'mezgit' && p.name === 'Mezgit' ? { ...p, name: 'Mezgit (İri)' } : p));
  for (const d of DEFAULT_CONFIG.products) if (TOP.includes(d.id) && !list.some((p) => p.id === d.id)) list.push(d);
  const rank = (id: string) => (TOP.includes(id) ? TOP.indexOf(id) : TOP.length);
  return list.map((p, i) => ({ p, i })).sort((a, b) => rank(a.p.id) - rank(b.p.id) || a.i - b.i).map((x) => x.p);
}
