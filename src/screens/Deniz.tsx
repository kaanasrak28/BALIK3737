import { useMemo, useState } from 'react';
import { addDays, dayShort, longDate, shortDate, timeHM, todayStr, ago } from '../lib/dates';
import { seasonInfo } from '../lib/season';
import { IconExternal } from '../ui/Icons';
import { MGM_PAGE, mgmMapSrcs, useMgm } from '../weather/mgm';

/** Denizde hava: yalnızca MGM'nin 3 günlük deniz haritası (ve MGM fırtına uyarısı). */
export function Deniz() {
  const { data: mgm } = useMgm();
  const today = todayStr();
  const [sel, setSel] = useState(0);

  // MGM'nin 3 günü (geçmiş gün atlanır). Bülten yoksa bugünden 3 gün varsayılır.
  const days = useMemo(() => {
    if (mgm?.days?.length) {
      const xs = mgm.days.map((d, i) => ({ date: d.date, n: i + 1, firtina: d.firtina })).filter((x) => x.date >= today);
      if (xs.length) return xs;
    }
    return [0, 1, 2].map((i) => ({ date: addDays(today, i), n: i + 1, firtina: '' }));
  }, [mgm, today]);
  const cur = days[Math.min(sel, days.length - 1)];
  // Harita 3 saatte bir yeniden indirilir, böylece hep MGM'nin son haritası görünür.
  const v = `${mgm?.tarih ?? today}-${Math.floor(Date.now() / (3 * 3600e3))}`;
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

      <MgmMap key={`${cur.n}-${v}-${mgm?.fetchedAt ?? 0}`} srcs={mgmMapSrcs(mgm, cur.n, v)} alt={`MGM deniz tahmin haritası, ${longDate(cur.date)}`} />
      <div className="legend muted">Rakamlar rüzgâr kuvveti (bofor). Büyütmek için haritaya dokunun.</div>
      {mgm?.metinYok && (
        <div className="card warnbox small">MGM'nin yazılı bülteni şu an alınamıyor, fırtına uyarısı yazısı gösterilemiyor. Harita günceldir.</div>
      )}

      {cur.firtina && (
        <div className="card badbox">
          <b>⚠️ Fırtına</b>
          <div>{cur.firtina}</div>
        </div>
      )}

      <p className="tiny muted" style={{ margin: '4px 16px 16px' }}>
        Kaynak: MGM 3 Günlük Haritalı Deniz Tahmin Bülteni
        {mgm ? `${mgm.yayinNo ? ` · yayın ${mgm.yayinNo}` : ''} · kontrol ${timeHM(mgm.fetchedAt)} (${ago(mgm.fetchedAt)})` : ''}.{' '}
        <a href={MGM_PAGE} target="_blank" rel="noopener noreferrer">
          MGM'de aç <IconExternal width={12} height={12} />
        </a>
        <br />
        {season.open ? '🎣' : '⛔'} {season.title}: {season.text}
      </p>
    </div>
  );
}

/** Harita resmi: adresler sırayla denenir; hiçbiri açılmazsa kırık resim yerine açıklama ve "Tekrar dene". */
function MgmMap({ srcs, alt }: { srcs: string[]; alt: string }) {
  const [i, setI] = useState(0);
  const [retry, setRetry] = useState(0);
  if (i >= srcs.length)
    return (
      <div className="mgmmap mapfail" role="status">
        <b>🗺️ Harita şu an açılamadı</b>
        <div className="small muted">İnternet bağlantısını kontrol edip tekrar deneyin.</div>
        <button
          type="button"
          className="btn"
          onClick={() => {
            setRetry(retry + 1);
            setI(0);
          }}
        >
          Tekrar dene
        </button>
      </div>
    );
  const src = srcs[i] + (retry ? `&r=${retry}` : '');
  return (
    <a className="mgmmap" href={src} target="_blank" rel="noopener noreferrer" aria-label="Haritayı büyüt">
      <img src={src} alt={alt} width={680} height={337} onError={() => setI(i + 1)} />
    </a>
  );
}
