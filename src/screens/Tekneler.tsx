import { useState } from 'react';
import { IconExternal } from '../ui/Icons';
import { marineTrafficUrl, OVERVIEWS } from '../weather/ports';
import { useSeaSettings } from '../weather/useWeather';

/** Balıkçı tekneleri: MarineTraffic'i doğru bölgede açan kısayollar. */
export function Tekneler() {
  const sea = useSeaSettings();
  const views = [{ id: 'all', name: 'Tüm Karadeniz', lat: 42.3, lon: 33.5, zoom: 6 }, ...sea.ports.map((p) => ({ id: p.id, name: p.short ?? p.name, lat: p.lat, lon: p.lon, zoom: 10 }))];
  const [vid, setVid] = useState('all');
  const v = views.find((x) => x.id === vid) ?? views[0];
  const src = `https://www.vesselfinder.com/aismap?zoom=${v.zoom}&lat=${v.lat}&lon=${v.lon}&width=100%25&height=100%25&names=false&track=false&fleet=false&fleet_name=false&fleet_hide_old_positions=false&fil=16&clicktoact=false&store_pos=false&ra=${encodeURIComponent(location.origin)}`;
  const link = (url: string, label: string, sub?: string) => (
    <a key={label} className="mt-link" href={url} target="_blank" rel="noopener noreferrer">
      <span className="grow">
        <b>{label}</b>
        {sub && <div className="tiny muted">{sub}</div>}
      </span>
      <IconExternal />
    </a>
  );
  return (
    <div>
      <div className="chips vfchips">
        {views.map((x) => (
          <button key={x.id} type="button" className={x.id === vid ? "on" : ""} onClick={() => setVid(x.id)}>
            {x.name}
          </button>
        ))}
      </div>
      <div className="vfmap">
        <iframe key={src} src={src} title="Canlı gemi haritası" loading="lazy" allow="fullscreen" />
      </div>
      <p className="tiny muted" style={{ margin: '4px 16px 8px' }}>
        Yalnızca balıkçı tekneleri gösterilir (VesselFinder). Tekneye dokununca adı çıkar. Parmakla kaydırıp büyütebilirsiniz.
      </p>
      <div className="card">
        <h2>MarineTraffic'te balıkçıları süz</h2>
        <p className="small muted" style={{ marginTop: 0 }}>
          MarineTraffic haritası açılır. Sol menüden <b>Fishing</b> (balıkçı) filtresini seçerseniz yalnızca balıkçı tekneleri görünür. Teknelerin
          limanda mı denizde mi olduğundan balık gelip gelmeyeceğini tahmin edebilirsiniz.
        </p>
      </div>
      <div className="section-title">Limanlar</div>
      <div className="card" style={{ paddingTop: 4, paddingBottom: 4 }}>
        {sea.ports.map((p) => link(marineTrafficUrl(p), p.name, p.region))}
      </div>
      <div className="section-title">Bölgeler</div>
      <div className="card" style={{ paddingTop: 4, paddingBottom: 4 }}>
        {OVERVIEWS.map((o) => link(marineTrafficUrl(o), o.name))}
      </div>
      <p className="tiny muted" style={{ margin: '0 16px 16px' }}>
        MarineTraffic'in ayrıntılı verileri ücretli olduğu için uygulamaya gömülemiyor; bağlantılar ücretsiz haritayı açar.
      </p>
    </div>
  );
}
