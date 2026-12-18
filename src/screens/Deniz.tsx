import { useMemo, useRef, useState } from 'react';
import { addDays, ago, dayShort, longDate, shortDate, timeHM, todayStr } from '../lib/dates';
import { seasonInfo } from '../lib/season';
import { Empty, LevelBadge } from '../ui/bits';
import { IconBoat, IconChevron, IconExternal, IconRefresh } from '../ui/Icons';
import { beaufort, fmtWave, PRESETS, toDays, windName, wmo, type Day } from '../weather/assess';
import { marineTrafficUrl, MGM_LINKS } from '../weather/ports';
import { useSeaSettings, useWeather } from '../weather/useWeather';
import { PortDetail } from './PortDetail';
import { barb, SeaMap, type MapPoint, type View } from './SeaMap';

/** Günün rüzgâr kuvveti aralığı (bofor): "3-5" */
function bftRange(d: Day | null) {
  if (!d) return '';
  const b = d.blocks.map((x) => beaufort(x.wind)).filter((x): x is number => x != null);
  if (!b.length) return '';
  const lo = Math.min(...b);
  const hi = Math.max(...b);
  return lo === hi ? `${hi}` : `${lo}-${hi}`;
}

export function Deniz() {
  const sea = useSeaSettings();
  const { data, loading, error, refresh } = useWeather(sea.ports);
  const today = todayStr();
  const dates = useMemo(() => [0, 1, 2, 3].map((i) => addDays(today, i)), [today]);
  const [day, setDay] = useState(0);
  const [open, setOpen] = useState<string | null>(null);
  const view = useRef<View>({ lat: 41.6, lon: 32, zoom: 6 });
  const date = dates[day];

  const byPort = useMemo(() => {
    const out: Record<string, Day[]> = {};
    for (const p of sea.ports) {
      const wx = data?.ports[p.id];
      out[p.id] = wx ? toDays(wx.hours, sea.limits) : [];
    }
    return out;
  }, [data, sea.ports, sea.limits]);

  const rows = useMemo(
    () =>
      sea.ports.map((port) => {
        const d = byPort[port.id]?.find((x) => x.date === date) ?? null;
        return { port, d: d && d.blocks.length ? d : null };
      }),
    [sea.ports, byPort, date],
  );
  const points = useMemo<MapPoint[]>(
    () =>
      rows.map(({ port, d }) => ({
        id: port.id,
        name: port.short ?? port.name,
        lat: port.lat,
        lon: port.lon,
        lbl: port.lbl,
        level: d ? d.level : null,
        range: bftRange(d),
        wind: d?.maxWind ?? null,
        dir: d?.windDir ?? null,
        wave: d?.maxWave ?? null,
        icon: d ? wmo(d.code).icon : '',
      })),
    [rows],
  );
  const warns = rows
    .map(({ port, d }) => ({ port, b: d ? beaufort(d.maxWind) : null }))
    .filter((x): x is { port: (typeof rows)[number]['port']; b: number } => x.b != null && x.b >= 6);
  const storm = warns.filter((x) => x.b >= 8);
  const strong = warns.filter((x) => x.b < 8);
  const openPort = sea.ports.find((p) => p.id === open);
  const season = seasonInfo(today);

  return (
    <div>
      <div className="daytabs" role="tablist">
        {dates.map((d, i) => (
          <button key={d} type="button" role="tab" aria-selected={i === day} className={i === day ? 'on' : ''} onClick={() => setDay(i)}>
            <b>{dayShort(d, today)}</b>
            <span>{shortDate(d)}</span>
          </button>
        ))}
      </div>

      <div className="mapbox">
        <div className="mapdate">
          {longDate(date)}
          <small>{day === 0 ? 'kalan saatler' : '00–24'}</small>
        </div>
        <SeaMap points={points} onPick={setOpen} onView={(v) => (view.current = v)} />
      </div>
      <div className="legend">
        <span className="lg good">Uygun</span>
        <span className="lg warn">Dikkat</span>
        <span className="lg bad">Kötü</span>
        <span className="muted">
          <span className="key" dangerouslySetInnerHTML={{ __html: barb(30, 0, 18) }} /> rüzgârın geldiği yön · <b>3-5</b> rüzgâr kuvveti · m dalga
        </span>
      </div>

      {(storm.length > 0 || strong.length > 0) && (
        <div className="card warnbox small">
          {storm.length > 0 && (
            <div>
              <b>Fırtına:</b> {storm.map((x) => x.port.name).join(', ')} — {Math.max(...storm.map((x) => x.b))} kuvvet bekleniyor.
            </div>
          )}
          {strong.length > 0 && (
            <div>
              <b>Kuvvetli rüzgâr:</b> {strong.map((x) => `${x.port.short ?? x.port.name} ${x.b}`).join(', ')} kuvvet.
            </div>
          )}
        </div>
      )}

      <div className="row between" style={{ margin: '6px 12px 0 16px' }}>
        <span className="small muted">
          {data ? `Tahmin: ${timeHM(data.fetchedAt)} (${ago(data.fetchedAt)})` : loading ? 'Tahmin alınıyor…' : ''}
        </span>
        <button className="btn small ghost" onClick={refresh} disabled={loading}>
          <IconRefresh /> {loading ? 'Yenileniyor' : 'Yenile'}
        </button>
      </div>
      {error && <div className="card warnbox small">{error}</div>}
      {data?.marineError && !error && <div className="card warnbox small">Dalga verisi şu an alınamadı; rüzgâr bilgisi gösteriliyor.</div>}
      {sea.ports.length === 0 && <Empty>Hiç liman seçili değil. Ayarlar → Deniz bölümünden seçebilirsiniz.</Empty>}

      {sea.ports.length > 0 && (
        <div className="card" style={{ paddingTop: 4, paddingBottom: 4 }}>
          <ul className="list">
            {rows.map(({ port, d }) => (
              <li key={port.id} className="tap" onClick={() => setOpen(port.id)}>
                <div className="grow">
                  <div className="b">{port.name}</div>
                  <div className="small muted">
                    {d
                      ? `${windName(d.windDir)} ${bftRange(d)} kuvvet · dalga ${fmtWave(d.maxWave)}${d.level > 0 && d.goodHours !== 'Yok' ? ` · uygun: ${d.goodHours}` : ''}`
                      : data
                        ? 'Bu gün için veri yok'
                        : 'Tahmin bekleniyor…'}
                  </div>
                </div>
                {d && <LevelBadge level={d.level} />}
                <IconChevron width={18} height={18} style={{ flex: 'none', color: 'var(--muted)' }} />
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="card">
        <button
          className="btn primary block"
          onClick={() =>
            window.open(marineTrafficUrl({ lat: view.current.lat, lon: view.current.lon, zoom: Math.round(view.current.zoom) }), '_blank', 'noopener')
          }
        >
          <IconBoat /> Teknelere bak (MarineTraffic)
        </button>
        <p className="tiny muted" style={{ margin: '8px 2px 4px' }}>
          Haritada baktığınız bölge açılır. Orada “Fishing” filtresini seçerseniz yalnızca balıkçı tekneleri görünür.
        </p>
        <a className="mt-link" href={MGM_LINKS[0].url} target="_blank" rel="noopener noreferrer">
          <IconExternal />
          <span className="grow">MGM resmi deniz tahmini</span>
        </a>
      </div>
      <p className="tiny muted" style={{ margin: '0 16px 16px' }}>
        {season.open ? '🎣' : '⛔'} {season.title}: {season.text}
        <br />
        Renkler {(PRESETS[sea.preset]?.label ?? 'Orta tekne').toLowerCase()} için hesaplanır (Ayarlar'dan değişir). Veri: Open-Meteo.com. Denize çıkış
        kararı kaptanındır.
      </p>

      {openPort && <PortDetail port={openPort} wx={data?.ports[openPort.id]} limits={sea.limits} onClose={() => setOpen(null)} />}
    </div>
  );
}
