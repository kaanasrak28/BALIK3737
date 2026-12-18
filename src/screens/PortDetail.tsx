import { useMemo } from 'react';
import { dayLabel } from '../lib/dates';
import { Empty, LevelBadge } from '../ui/bits';
import { IconBoat, WindArrow } from '../ui/Icons';
import { Sheet } from '../ui/Sheet';
import { beaufort, BFT_NAMES, fmtDeg, fmtWave, LEVELS, toDays, windName, wmo, type Day, type Limits } from '../weather/assess';
import type { PortWx } from '../weather/openmeteo';
import { marineTrafficUrl, type Port } from '../weather/ports';

const hh = (h: number) => String(h).padStart(2, '0');

export function PortDetail({ port, wx, limits, onClose }: { port: Port; wx?: PortWx; limits: Limits; onClose: () => void }) {
  const days = useMemo(() => (wx ? toDays(wx.hours, limits) : []), [wx, limits]);
  return (
    <Sheet
      title={port.name}
      onClose={onClose}
      footer={
        <a className="btn primary" href={marineTrafficUrl(port)} target="_blank" rel="noopener noreferrer">
          <IconBoat /> Bu bölgeyi MarineTraffic'te aç
        </a>
      }
    >
      <div className="small muted">{port.region} · 3 saatlik tahmin</div>
      {!wx && <Empty>Tahmin henüz alınmadı.</Empty>}
      {wx && !wx.hasMarine && (
        <div className="card warnbox small" style={{ margin: '10px 0' }}>
          Bu nokta için dalga verisi yok; yalnızca rüzgâr ve hava gösteriliyor.
        </div>
      )}
      {days.map((d) => (
        <DaySection key={d.date} d={d} />
      ))}
    </Sheet>
  );
}

function DaySection({ d }: { d: Day }) {
  const bft = beaufort(d.maxWind);
  return (
    <section style={{ marginTop: 18 }}>
      <div className="row between">
        <h3>{dayLabel(d.date)}</h3>
        <LevelBadge level={d.level} />
      </div>
      <div className="small" style={{ margin: '4px 0 8px' }}>
        <div>{LEVELS[d.level].long}.</div>
        <div className="muted">
          En kuvvetli rüzgâr: {windName(d.windDir)} {bft ?? '–'} kuvvet ({bft != null ? BFT_NAMES[bft].toLowerCase() : '–'}) · en yüksek dalga{' '}
          {fmtWave(d.maxWave)}
        </div>
        <div className="muted">
          Uygun saatler: <b>{d.goodHours}</b>
        </div>
        {d.minVis != null && d.minVis < 1000 && <div className="neg">Sis uyarısı: görüş {Math.round(d.minVis)} m'ye kadar düşüyor.</div>}
      </div>
      <table className="wx-table">
        <thead>
          <tr>
            <th>Saat</th>
            <th>Hava</th>
            <th>Rüzgâr</th>
            <th>Dalga</th>
          </tr>
        </thead>
        <tbody>
          {d.blocks.map((b) => (
            <tr key={b.hour} className={LEVELS[b.level].cls}>
              <td>{hh(b.hour)}:00</td>
              <td>
                {wmo(b.code).icon} {fmtDeg(b.temp)}
              </td>
              <td>
                <WindArrow deg={b.windDir} /> {windName(b.windDir)} <b>{beaufort(b.wind) ?? '–'}</b>
              </td>
              <td>
                <b>{fmtWave(b.wave)}</b>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
