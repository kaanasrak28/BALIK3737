import { IconExternal } from '../ui/Icons';
import { marineTrafficUrl, OVERVIEWS } from '../weather/ports';
import { useSeaSettings } from '../weather/useWeather';

/** Balıkçı tekneleri: MarineTraffic'i doğru bölgede açan kısayollar. */
export function Tekneler() {
  const sea = useSeaSettings();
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
      <div className="card">
        <h2>🚢 Tekneler denizde mi?</h2>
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
