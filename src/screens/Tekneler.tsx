import { useState } from 'react';
import { OVERVIEWS } from '../weather/ports';
import { useSeaSettings } from '../weather/useWeather';

/** Balıkçı tekneleri: uygulamanın içindeki canlı haritada (yalnızca balıkçılar), liman ya da bölge seçilerek. */
export function Tekneler() {
  const sea = useSeaSettings();
  const views = [{ id: 'all', name: 'Tüm Karadeniz', lat: 42.3, lon: 33.5, zoom: 6 }, ...sea.ports.map((p) => ({ id: p.id, name: p.short ?? p.name, lat: p.lat, lon: p.lon, zoom: 10 }))];
  const all = [...views, ...OVERVIEWS];
  const [vid, setVid] = useState('all');
  const v = all.find((x) => x.id === vid) ?? views[0];
  const src = `https://www.vesselfinder.com/aismap?zoom=${v.zoom}&lat=${v.lat}&lon=${v.lon}&width=100%25&height=100%25&names=false&track=false&fleet=false&fleet_name=false&fleet_hide_old_positions=false&fil=16&clicktoact=false&store_pos=false&ra=${encodeURIComponent(location.origin)}`;
  // Liman ya da bölgeye dokununca yukarıdaki haritada orası açılır
  const go = (id: string, label: string, sub?: string) => (
    <button
      key={id}
      type="button"
      className={`mt-link${id === vid ? ' on' : ''}`}
      onClick={() => {
        setVid(id);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }}
    >
      <span className="grow">
        <b>{label}</b>
        {sub && <div className="tiny muted">{sub}</div>}
      </span>
      <span aria-hidden>🗺️</span>
    </button>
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
      <div className="section-title">Limanlar</div>
      <div className="card" style={{ paddingTop: 4, paddingBottom: 4 }}>
        {sea.ports.map((p) => go(p.id, p.name, p.region))}
      </div>
      <div className="section-title">Bölgeler</div>
      <div className="card" style={{ paddingTop: 4, paddingBottom: 4 }}>
        {OVERVIEWS.map((o) => go(o.id, o.name))}
      </div>
    </div>
  );
}
