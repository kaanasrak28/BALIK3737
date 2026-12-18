import type { Hour } from './openmeteo';

// Rüzgâr ve dalgadan "tekneler denize çıkar mı?" tahmini.

export type Level = 0 | 1 | 2;
export type Limits = {
  waveWarn: number;
  waveBad: number;
  windWarn: number;
  windBad: number;
  gustWarn: number;
  gustBad: number;
};
export type PresetId = 'kucuk' | 'orta' | 'buyuk';

// Beaufort eşikleri (km/sa): 4 = 20, 5 = 29, 6 = 39, 7 = 50, 8 = 62, 9 = 75, 10 = 89
export const PRESETS: Record<PresetId, { label: string; hint: string; limits: Limits }> = {
  kucuk: {
    label: 'Küçük tekne',
    hint: 'Sandal, küçük balıkçı (dikkat: 0,8 m / 4 kuvvet)',
    limits: { waveWarn: 0.8, waveBad: 1.5, windWarn: 20, windBad: 39, gustWarn: 39, gustBad: 62 },
  },
  orta: {
    label: 'Orta tekne',
    hint: 'Gırgır, trol (dikkat: 1,5 m / 5 kuvvet)',
    limits: { waveWarn: 1.5, waveBad: 2.5, windWarn: 29, windBad: 50, gustWarn: 50, gustBad: 75 },
  },
  buyuk: {
    label: 'Büyük tekne',
    hint: 'Büyük gırgırlar (dikkat: 2,5 m / 6 kuvvet)',
    limits: { waveWarn: 2.5, waveBad: 3.5, windWarn: 39, windBad: 62, gustWarn: 62, gustBad: 89 },
  },
};

export const LEVELS = [
  { cls: 'good', label: 'Uygun', icon: '✓', long: 'Deniz uygun – tekneler büyük ihtimalle ava çıkar' },
  { cls: 'warn', label: 'Dikkat', icon: '!', long: 'Küçük tekneler çıkmayabilir' },
  { cls: 'bad', label: 'Kötü', icon: '✕', long: 'Tekneler büyük ihtimalle limanda kalır' },
] as const;

const BFT = [1, 6, 12, 20, 29, 39, 50, 62, 75, 89, 103, 118];
export function beaufort(kmh: number | null) {
  if (kmh == null) return null;
  let b = 0;
  while (b < 12 && kmh >= BFT[b]) b++;
  return b;
}
export const BFT_NAMES = [
  'Sakin',
  'Esinti',
  'Hafif rüzgâr',
  'Tatlı rüzgâr',
  'Mutedil rüzgâr',
  'Sert rüzgâr',
  'Kuvvetli rüzgâr',
  'Fırtınamsı rüzgâr',
  'Fırtına',
  'Kuvvetli fırtına',
  'Tam fırtına',
  'Şiddetli fırtına',
  'Kasırga',
];

const WINDS = ['Yıldız', 'Poyraz', 'Gündoğusu', 'Keşişleme', 'Kıble', 'Lodos', 'Günbatısı', 'Karayel'];
const WIND_DIR = ['kuzey', 'kuzeydoğu', 'doğu', 'güneydoğu', 'güney', 'güneybatı', 'batı', 'kuzeybatı'];
const sector = (deg: number) => Math.round((((deg % 360) + 360) % 360) / 45) % 8;
/** Rüzgârın geldiği yöne göre yerel adı: 30° -> "Poyraz" */
export const windName = (deg: number | null) => (deg == null ? '—' : WINDS[sector(deg)]);
export const windFrom = (deg: number | null) => (deg == null ? '' : WIND_DIR[sector(deg)]);

export function seaState(m: number | null) {
  if (m == null) return 'Dalga verisi yok';
  if (m < 0.1) return 'Çarşaf gibi';
  if (m < 0.5) return 'Sakin';
  if (m < 1.25) return 'Hafif dalgalı';
  if (m < 2.5) return 'Dalgalı';
  if (m < 4) return 'Çok dalgalı';
  return 'Fırtınalı';
}

export function levelOf(x: { wave: number | null; wind: number | null; gust: number | null }, L: Limits): Level {
  const one = (v: number | null, w: number, b: number): Level => (v == null ? 0 : v >= b ? 2 : v >= w ? 1 : 0);
  return Math.max(one(x.wave, L.waveWarn, L.waveBad), one(x.wind, L.windWarn, L.windBad), one(x.gust, L.gustWarn, L.gustBad)) as Level;
}

const maxOf = (xs: (number | null)[]) => {
  const v = xs.filter((x): x is number => x != null);
  return v.length ? Math.max(...v) : null;
};
const minOf = (xs: (number | null)[]) => {
  const v = xs.filter((x): x is number => x != null);
  return v.length ? Math.min(...v) : null;
};

export type Block = {
  date: string;
  hour: number; // 0, 3, 6 ... 21
  wave: number | null;
  wavePer: number | null;
  swell: number | null;
  wind: number | null;
  windDir: number | null;
  gust: number | null;
  temp: number | null;
  precip: number;
  code: number | null;
  sst: number | null;
  vis: number | null;
  level: Level;
};

/** Saatlik veriyi 3 saatlik dilimlere böler. */
export function toBlocks(hours: Hour[], L: Limits): Block[] {
  const groups = new Map<string, Hour[]>();
  for (const h of hours) {
    const date = h.t.slice(0, 10);
    const hour = Math.floor(Number(h.t.slice(11, 13)) / 3) * 3;
    const k = `${date}|${hour}`;
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k)!.push(h);
  }
  return [...groups.entries()].map(([k, hs]) => {
    const [date, hour] = k.split('|');
    const wind = maxOf(hs.map((h) => h.wind));
    const strongest = hs.find((h) => h.wind === wind) ?? hs[0];
    const wave = maxOf(hs.map((h) => h.wave));
    const atWave = hs.find((h) => h.wave === wave) ?? hs[0];
    const b = {
      date,
      hour: Number(hour),
      wave,
      wavePer: atWave.wavePer,
      swell: maxOf(hs.map((h) => h.swell)),
      wind,
      windDir: strongest.windDir,
      gust: maxOf(hs.map((h) => h.gust)),
      temp: hs[0].temp,
      precip: hs.reduce((a, h) => a + (h.precip || 0), 0),
      code: maxOf(hs.map((h) => h.code)),
      sst: hs.find((h) => h.sst != null)?.sst ?? null,
      vis: minOf(hs.map((h) => h.vis)),
    };
    return { ...b, level: levelOf(b, L) };
  });
}

export type Day = {
  date: string;
  blocks: Block[]; // bugünse yalnızca şu andan sonraki dilimler
  level: Level;
  maxWave: number | null;
  maxWind: number | null;
  maxGust: number | null;
  windDir: number | null;
  tMin: number | null;
  tMax: number | null;
  precip: number;
  code: number | null;
  minVis: number | null;
  sst: number | null;
  goodHours: string; // "03–12, 21–24" / "Gün boyu" / "Yok"
  worst: Block | null;
};

const hh = (h: number) => String(h).padStart(2, '0');

function goodRanges(blocks: Block[]) {
  if (!blocks.length) return 'Yok';
  if (blocks.every((b) => b.level === 0)) return 'Gün boyu';
  const out: string[] = [];
  let start: number | null = null;
  let end = 0;
  for (const b of blocks) {
    if (b.level === 0) {
      if (start === null) start = b.hour;
      end = b.hour + 3;
    } else if (start !== null) {
      out.push(`${hh(start)}–${hh(end)}`);
      start = null;
    }
  }
  if (start !== null) out.push(`${hh(start)}–${hh(end)}`);
  return out.length ? out.join(', ') : 'Yok';
}

/** Günlük özetler. Bugün için geçmiş saatler hesaba katılmaz. */
export function toDays(hours: Hour[], L: Limits, now = new Date()): Day[] {
  const today = `${now.getFullYear()}-${hh(now.getMonth() + 1)}-${hh(now.getDate())}`;
  const nowH = now.getHours();
  const all = toBlocks(hours, L);
  const dates = [...new Set(all.map((b) => b.date))].filter((d) => d >= today);
  return dates.map((date) => {
    let blocks = all.filter((b) => b.date === date);
    if (date === today) blocks = blocks.filter((b) => b.hour + 3 > nowH);
    const level = (blocks.length ? Math.max(...blocks.map((b) => b.level)) : 0) as Level;
    const maxWind = maxOf(blocks.map((b) => b.wind));
    const worst = blocks.length
      ? blocks.reduce((w, b) =>
          b.level > w.level || (b.level === w.level && (b.wave ?? 0) + (b.wind ?? 0) / 20 > (w.wave ?? 0) + (w.wind ?? 0) / 20) ? b : w,
        )
      : null;
    return {
      date,
      blocks,
      level,
      maxWave: maxOf(blocks.map((b) => b.wave)),
      maxWind,
      maxGust: maxOf(blocks.map((b) => b.gust)),
      windDir: blocks.find((b) => b.wind === maxWind)?.windDir ?? null,
      tMin: minOf(blocks.map((b) => b.temp)),
      tMax: maxOf(blocks.map((b) => b.temp)),
      precip: blocks.reduce((a, b) => a + b.precip, 0),
      code: maxOf(blocks.map((b) => b.code)),
      minVis: minOf(blocks.map((b) => b.vis)),
      sst: blocks.find((b) => b.sst != null)?.sst ?? null,
      goodHours: goodRanges(blocks),
      worst,
    };
  });
}

/** Şu anki saatin verisi */
export function currentHour(hours: Hour[], now = new Date()) {
  const key = `${now.getFullYear()}-${hh(now.getMonth() + 1)}-${hh(now.getDate())}T${hh(now.getHours())}:00`;
  return hours.find((h) => h.t === key) ?? hours.find((h) => h.t > key) ?? null;
}

// WMO hava kodu -> açıklama ve simge
export function wmo(code: number | null): { text: string; icon: string } {
  if (code == null) return { text: '', icon: '' };
  if (code === 0) return { text: 'Açık', icon: '☀️' };
  if (code === 1) return { text: 'Az bulutlu', icon: '🌤️' };
  if (code === 2) return { text: 'Parçalı bulutlu', icon: '⛅' };
  if (code === 3) return { text: 'Kapalı', icon: '☁️' };
  if (code === 45 || code === 48) return { text: 'Sis', icon: '🌫️' };
  if (code >= 51 && code <= 57) return { text: 'Çisenti', icon: '🌦️' };
  if (code === 61) return { text: 'Hafif yağmur', icon: '🌦️' };
  if (code === 63) return { text: 'Yağmur', icon: '🌧️' };
  if (code === 65) return { text: 'Kuvvetli yağmur', icon: '🌧️' };
  if (code === 66 || code === 67) return { text: 'Donan yağmur', icon: '🌧️' };
  if (code === 71) return { text: 'Hafif kar', icon: '🌨️' };
  if (code === 73) return { text: 'Kar', icon: '🌨️' };
  if (code === 75) return { text: 'Yoğun kar', icon: '❄️' };
  if (code === 77) return { text: 'Kar taneleri', icon: '🌨️' };
  if (code === 80) return { text: 'Hafif sağanak', icon: '🌦️' };
  if (code === 81) return { text: 'Sağanak', icon: '🌧️' };
  if (code === 82) return { text: 'Şiddetli sağanak', icon: '⛈️' };
  if (code === 85 || code === 86) return { text: 'Kar sağanağı', icon: '🌨️' };
  if (code === 95) return { text: 'Gök gürültülü fırtına', icon: '⛈️' };
  if (code >= 96) return { text: 'Dolulu fırtına', icon: '⛈️' };
  return { text: '', icon: '' };
}

export const fmtWave = (m: number | null) => (m == null ? '–' : `${m.toFixed(1).replace('.', ',')} m`);
export const fmtKmh = (k: number | null) => (k == null ? '–' : `${Math.round(k)} km/sa`);
export const fmtDeg = (c: number | null) => (c == null ? '–' : `${Math.round(c)}°`);
