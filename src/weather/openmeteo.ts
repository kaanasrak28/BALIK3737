import { portsKey, type Port } from './ports';

// Open-Meteo: ücretsiz, anahtarsız hava ve deniz (dalga) tahmini. https://open-meteo.com
// Rüzgâr/hava ve dalga ayrı servislerden gelir; dalga servisi yanıt vermezse rüzgâr yine gösterilir.

export type Hour = {
  t: string; // "2026-12-18T15:00" (İstanbul saati)
  temp: number | null;
  precip: number | null;
  code: number | null;
  wind: number | null; // km/sa
  windDir: number | null; // rüzgârın estiği yön (derece)
  gust: number | null;
  vis: number | null; // metre
  wave: number | null; // metre (belirgin dalga yüksekliği)
  waveDir: number | null;
  wavePer: number | null; // saniye
  swell: number | null; // ölü dalga (metre)
  swellPer: number | null;
  sst: number | null; // deniz suyu sıcaklığı
};
export type PortWx = { id: string; hours: Hour[]; hasMarine: boolean };
export type WxBundle = { key: string; fetchedAt: number; ports: Record<string, PortWx>; marineError?: string };

const FC = 'https://api.open-meteo.com/v1/forecast';
const MR = 'https://marine-api.open-meteo.com/v1/marine';
const F_VARS = 'temperature_2m,precipitation,weather_code,wind_speed_10m,wind_direction_10m,wind_gusts_10m,visibility';
const M_FULL = 'wave_height,wave_direction,wave_period,swell_wave_height,swell_wave_period,sea_surface_temperature';
const M_MIN = 'wave_height,wave_direction,wave_period';

class HttpError extends Error {
  constructor(
    msg: string,
    public status: number,
  ) {
    super(msg);
  }
}

async function getJson(url: string) {
  const r = await fetch(url);
  let j: any = null;
  try {
    j = await r.json();
  } catch {
    /* boş */
  }
  if (!r.ok || j?.error) throw new HttpError(j?.reason || `HTTP ${r.status}`, r.status);
  return j;
}

/** Sırayla dener; yalnızca "hatalı parametre" (400) durumunda bir sonraki adrese geçer. */
async function firstOk(urls: string[]) {
  let last: unknown;
  for (const u of urls) {
    try {
      return await getJson(u);
    } catch (e) {
      last = e;
      if (!(e instanceof HttpError && e.status === 400)) throw e;
    }
  }
  throw last;
}

export async function fetchWx(ports: Port[]): Promise<WxBundle> {
  const lat = ports.map((p) => p.lat.toFixed(3)).join(',');
  const lon = ports.map((p) => p.lon.toFixed(3)).join(',');
  const q = `latitude=${lat}&longitude=${lon}&timezone=Europe%2FIstanbul&forecast_days=4`;
  const fUrls = [
    `${FC}?${q}&hourly=${F_VARS}&wind_speed_unit=kmh&cell_selection=sea`,
    `${FC}?${q}&hourly=${F_VARS}&wind_speed_unit=kmh`,
  ];
  const mUrls = [
    `${MR}?${q}&hourly=${M_FULL}&cell_selection=sea`,
    `${MR}?${q}&hourly=${M_FULL}`,
    `${MR}?${q}&hourly=${M_MIN}`,
  ];
  let marineError: string | undefined;
  const [f, m] = await Promise.all([
    firstOk(fUrls),
    firstOk(mUrls).catch((e) => {
      marineError = e instanceof Error ? e.message : String(e);
      return null;
    }),
  ]);
  const fa: any[] = Array.isArray(f) ? f : [f];
  const ma: any[] | null = m ? (Array.isArray(m) ? m : [m]) : null;
  const out: Record<string, PortWx> = {};
  ports.forEach((p, i) => {
    const fh = fa[i]?.hourly ?? {};
    const mh = ma?.[i]?.hourly ?? {};
    const times: string[] = fh.time ?? [];
    const mIdx = new Map<string, number>();
    (mh.time ?? []).forEach((t: string, j: number) => mIdx.set(t, j));
    const g = (arr: unknown, j: number | undefined): number | null => {
      if (!Array.isArray(arr) || j === undefined) return null;
      const v = arr[j];
      return v === null || v === undefined || Number.isNaN(Number(v)) ? null : Number(v);
    };
    const hours: Hour[] = times.map((t, j) => {
      const k = mIdx.get(t);
      return {
        t,
        temp: g(fh.temperature_2m, j),
        precip: g(fh.precipitation, j),
        code: g(fh.weather_code, j),
        wind: g(fh.wind_speed_10m, j),
        windDir: g(fh.wind_direction_10m, j),
        gust: g(fh.wind_gusts_10m, j),
        vis: g(fh.visibility, j),
        wave: g(mh.wave_height, k),
        waveDir: g(mh.wave_direction, k),
        wavePer: g(mh.wave_period, k),
        swell: g(mh.swell_wave_height, k),
        swellPer: g(mh.swell_wave_period, k),
        sst: g(mh.sea_surface_temperature, k),
      };
    });
    out[p.id] = { id: p.id, hours, hasMarine: hours.some((h) => h.wave !== null) };
  });
  return { key: portsKey(ports), fetchedAt: Date.now(), ports: out, marineError };
}

export type GeoResult = { id: number; name: string; lat: number; lon: number; area: string };

/** Yer adıyla arama (Ayarlar'da yeni liman eklemek için) */
export async function searchPlace(name: string): Promise<GeoResult[]> {
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(name)}&count=8&language=tr&format=json`;
  const j = await getJson(url);
  return (j?.results ?? []).map((r: any) => ({
    id: r.id,
    name: r.name,
    lat: r.latitude,
    lon: r.longitude,
    area: [r.admin2, r.admin1, r.country_code !== 'TR' ? r.country : null].filter(Boolean).join(', '),
  }));
}
