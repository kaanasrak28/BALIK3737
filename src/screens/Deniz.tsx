import { useMemo, useState } from 'react';
import { addDays, dayShort, longDate, shortDate, timeHM, todayStr, ago } from '../lib/dates';
import { seasonInfo } from '../lib/season';
import { Empty } from '../ui/bits';
import { IconExternal } from '../ui/Icons';
import { LEVELS } from '../weather/assess';
import { MGM_PAGE, mgmMap, portCast, useMgm, zoneName, zoneOf } from '../weather/mgm';
import { useSeaSettings, useWeather } from '../weather/useWeather';
import { PortDetail } from './PortDetail';

export function Deniz() {
  const sea = useSeaSettings();
  const { data: mgm, failed } = useMgm();
  const wx = useWeather(sea.ports); // limana dokununca saatlik ayrıntı için
  const today = todayStr();
  const [sel, setSel] = useState(0);
  const [open, setOpen] = useState<string | null>(null);

  // MGM'nin 3 günü (geçmiş gün atlanır). Bülten yoksa bugünden 3 gün varsayılır.
  const days = useMemo(() => {
    if (mgm?.days?.length) return mgm.days.map((d, i) => ({ date: d.date, n: i + 1, d })).filter((x) => x.date >= today);
    return [0, 1, 2].map((i) => ({ date: addDays(today, i), n: i + 1, d: null }));
  }, [mgm, today]);
  const cur = days[Math.min(sel, days.length - 1)];
  const v = mgm?.tarih ?? today;

  const rows = sea.ports.map((p) => {
    const z = zoneOf(p);
    return { p, z, casts: days.map((x) => (x.d ? portCast(x.d, z, sea.limits) : null)) };
  });
  const seas = cur?.d?.seas ?? [];
  const main = seas.filter((s) => s.bolge === 'Karadeniz' || s.bolge === 'Marmara');
  const other = seas.filter((s) => !main.includes(s));
  const openPort = sea.ports.find((p) => p.id === open);
  const season = seasonInfo(today);

  return (
    <div>
      <div className="daytabs" role="tablist" style={{ gridTemplateColumns: `repeat(${days.length}, 1fr)` }}>
        {days.map((x, i) => (
          <button key={x.date} type="button" role="tab" aria-selected={x === cur} className={x === cur ? 'on' : ''} onClick={() => setSel(i)}>
            <b>{dayShort(x.date, today)}</b>
            <span>{shortDate(x.date)}</span>
          </button>
        ))}
      </div>

      {cur && (
        <a className="mgmmap" href={mgmMap(cur.n, v)} target="_blank" rel="noopener noreferrer" aria-label="Haritayı büyüt">
          <div className="mapdate">{longDate(cur.date)}</div>
          <img src={mgmMap(cur.n, v)} alt={`MGM deniz tahmin haritası, ${longDate(cur.date)}`} />
        </a>
      )}
      <div className="legend muted">Harita: MGM · rakamlar rüzgâr kuvveti (bofor). Büyütmek için dokunun.</div>

      {cur?.d?.firtina && (
        <div className="card badbox">
          <b>⚠️ Fırtına</b>
          <div>{cur.d.firtina}</div>
        </div>
      )}
      {failed && !mgm && <div className="card warnbox small">MGM'nin yazılı tahmini şu an alınamadı; harita gösteriliyor.</div>}

      {mgm && (
        <div className="card" style={{ padding: '6px 0' }}>
          <div className="ptable-h">
            <span className="grow">En yüksek rüzgâr (bofor)</span>
            {days.map((x) => (
              <span key={x.date} className="dcol">
                {dayShort(x.date, today)}
              </span>
            ))}
          </div>
          {rows.length === 0 && <Empty>Liman seçili değil (Ayarlar).</Empty>}
          {rows.map(({ p, z, casts }) => (
            <button key={p.id} type="button" className="ptable-r" onClick={() => setOpen(p.id)}>
              <span className="grow">
                <b>{p.name}</b>
                <small>{zoneName(z)}</small>
              </span>
              {casts.map((c, i) => (
                <span key={i} className="dcol">
                  <span className={`bft ${c ? LEVELS[c.level].cls : ''}`}>{c?.max ?? '–'}</span>
                </span>
              ))}
            </button>
          ))}
        </div>
      )}

      {main.map((s) => (
        <SeaCard key={s.bolge} s={s} />
      ))}
      {other.length > 0 && (
        <details className="card">
          <summary className="b">Diğer denizler ({other.map((s) => s.bolge).join(', ')})</summary>
          {other.map((s) => (
            <SeaCard key={s.bolge} s={s} flat />
          ))}
        </details>
      )}

      <p className="tiny muted" style={{ margin: '4px 16px 16px' }}>
        Kaynak: MGM 3 Günlük Haritalı Deniz Tahmin Bülteni
        {mgm ? ` · yayın ${mgm.yayinNo}, ${shortDate(mgm.tarih)} · alındı ${timeHM(mgm.fetchedAt)} (${ago(mgm.fetchedAt)})` : ''}.{' '}
        <a href={MGM_PAGE} target="_blank" rel="noopener noreferrer">
          MGM'de aç <IconExternal width={12} height={12} />
        </a>
        <br />
        Renkler {sea.preset === 'kucuk' ? 'küçük' : sea.preset === 'buyuk' ? 'büyük' : 'orta'} tekneye göre (Ayarlar'dan değişir). Limana dokununca saatlik
        tahmin açılır. {season.open ? '🎣' : '⛔'} {season.title}: {season.text}
      </p>

      {openPort && <PortDetail port={openPort} wx={wx.data?.ports[openPort.id]} limits={sea.limits} onClose={() => setOpen(null)} />}
    </div>
  );
}

function SeaCard({ s, flat }: { s: { bolge: string; hava: string; ruzgar: string; dalga: string; gorus: string }; flat?: boolean }) {
  return (
    <div className={flat ? 'seacard flat' : 'card seacard'}>
      <h2>{s.bolge}</h2>
      <dl>
        <dt>Rüzgâr</dt>
        <dd>{s.ruzgar}</dd>
        <dt>Dalga</dt>
        <dd>{s.dalga}</dd>
        <dt>Hava</dt>
        <dd>{s.hava}</dd>
        <dt>Görüş</dt>
        <dd>{s.gorus}</dd>
      </dl>
    </div>
  );
}
