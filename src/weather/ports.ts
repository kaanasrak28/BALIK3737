// Hava ve deniz tahmini alınan noktalar. Koordinatlar kıyının hemen açığındadır
// (dalga verisi denizde hesaplanır). MarineTraffic düğmesi de aynı bölgeyi açar.
export type Port = {
  id: string;
  name: string;
  region: string;
  lat: number;
  lon: number;
  zoom?: number;
  custom?: boolean;
  /** Haritadaki kısa ad */
  short?: string;
  /** Haritada yazının noktaya göre yeri (n: üst, s: alt, e: sağ, w: sol) */
  lbl?: 'n' | 's' | 'e' | 'w';
};

export const DEFAULT_PORTS: Port[] = [
  { id: 'inebolu', name: 'İnebolu', region: 'Kastamonu kıyısı', lat: 42.0, lon: 33.76, lbl: 's' },
  { id: 'sinop', name: 'Sinop', region: 'Sinop açıkları', lat: 42.06, lon: 35.2 },
  { id: 'samsun', name: 'Samsun', region: 'Samsun açıkları', lat: 41.36, lon: 36.36, lbl: 's' },
  { id: 'eregli', name: 'Karadeniz Ereğli', region: 'Zonguldak', lat: 41.32, lon: 31.37, short: 'Ereğli' },
  { id: 'bogaz', name: 'İstanbul Boğazı', region: 'Rumelifeneri – Karadeniz girişi', lat: 41.27, lon: 29.13, short: 'Boğaz', lbl: 'w' },
  { id: 'gurpinar', name: 'İstanbul Gürpınar', region: 'Marmara (Gürpınar Su Ürünleri Hali)', lat: 40.94, lon: 28.6, short: 'Gürpınar', lbl: 's' },
  { id: 'golcuk', name: 'Gölcük', region: 'İzmit Körfezi', lat: 40.735, lon: 29.82, zoom: 11, lbl: 'e' },
  // Varsayılan olarak kapalı olanlar (Ayarlar > Deniz bölümünden açılabilir)
  { id: 'zonguldak', name: 'Zonguldak', region: 'Zonguldak açıkları', lat: 41.48, lon: 31.78, lbl: 'e' },
  { id: 'amasra', name: 'Amasra', region: 'Bartın', lat: 41.77, lon: 32.4 },
  { id: 'cide', name: 'Cide', region: 'Kastamonu kıyısı', lat: 41.92, lon: 33.0 },
  { id: 'sile', name: 'Şile', region: 'İstanbul – Karadeniz', lat: 41.2, lon: 29.62, lbl: 'e' },
  { id: 'ordu', name: 'Ordu', region: 'Ordu açıkları', lat: 41.03, lon: 37.88 },
  { id: 'trabzon', name: 'Trabzon', region: 'Trabzon açıkları', lat: 41.03, lon: 39.73 },
  { id: 'tekirdag', name: 'Tekirdağ', region: 'Marmara', lat: 40.95, lon: 27.52, lbl: 'w' },
];

export const DEFAULT_ON = ['inebolu', 'sinop', 'samsun', 'eregli', 'bogaz', 'gurpinar', 'golcuk'];

export const marineTrafficUrl = (p: Pick<Port, 'lat' | 'lon' | 'zoom'>) =>
  `https://www.marinetraffic.com/en/ais/home/centerx:${p.lon.toFixed(3)}/centery:${p.lat.toFixed(3)}/zoom:${p.zoom ?? 10}`;

/** Bölgesel genel görünümler (MarineTraffic) */
export const OVERVIEWS = [
  { id: 'karadeniz-bati', name: 'Batı Karadeniz (İstanbul – Sinop)', lat: 41.8, lon: 31.8, zoom: 7 },
  { id: 'karadeniz-orta', name: 'Orta Karadeniz (Sinop – Ordu)', lat: 41.7, lon: 36.0, zoom: 7 },
  { id: 'marmara', name: 'Marmara Denizi', lat: 40.75, lon: 28.6, zoom: 8 },
];

/** MGM (Meteoroloji Genel Müdürlüğü) bağlantıları */
export const MGM_LINKS = [
  { label: 'MGM Denizcilik (denizler için tahmin)', url: 'https://www.mgm.gov.tr/denizcilik/' },
  { label: 'MGM ana sayfa ve uyarılar', url: 'https://www.mgm.gov.tr/' },
];

export const portsKey = (ports: Port[]) => ports.map((p) => `${p.id}:${p.lat},${p.lon}`).join('|');
