import { useMemo, useState } from 'react';
import { useMonthData } from '../../data/month';
import { camHref } from '../../lib/camera';
import { dailySales, summarize } from '../../data/reports';
import { useShop } from '../../data/shop';
import { MOVE_TYPES, PAY_KINDS } from '../../data/types';
import { addDays, addMonths, dstr, monthKey, monthName, shortDate, timeHM } from '../../lib/dates';
import { num, tl } from '../../lib/format';
import { Empty, PendingTag } from '../../ui/bits';
import { IconBox, IconCash, IconChevron, IconPeople, IconReceipt } from '../../ui/Icons';
import { CatBars, SalesChart } from './charts';

export type FormReq = { kind: 'sale' } | { kind: 'expense' } | { kind: 'alim' } | { kind: 'payment' };

export function Ozet({ open }: { open: (f: FormReq) => void }) {
  const s = useShop();
  const t = s.today;
  const today = useMemo(() => summarize(s, t, t), [s, t]);
  const days = useMemo(() => Array.from({ length: 14 }, (_, i) => addDays(t, i - 13)), [t]);
  const rows = useMemo(() => dailySales(s.sales, days, s.cfg.shops.map((x) => x.id)), [s.sales, days, s.cfg.shops]);

  return (
    <div>
      <div className="shops">
        {s.cfg.shops.map((x) => (
          <div key={x.id} className="shopcard">
            {x.photo ? <img src={x.photo} alt="" /> : <div className="ph">🏪</div>}
            <div className="b">{x.name}</div>
            {x.cam ? (
              <a className="btn small primary" href={camHref(x.cam)} target="_blank" rel="noopener noreferrer">
                📹 Kamera
              </a>
            ) : (
              <span className="tiny muted">Kamera: Ayarlar'dan eklenir</span>
            )}
          </div>
        ))}
      </div>
      <div className="quick">
        <button className="btn" onClick={() => open({ kind: 'sale' })}>
          <IconCash /> Satış gir
        </button>
        <button className="btn" onClick={() => open({ kind: 'expense' })}>
          <IconReceipt /> Masraf gir
        </button>
        <button className="btn" onClick={() => open({ kind: 'alim' })}>
          <IconBox /> Balık alımı
        </button>
        <button className="btn" onClick={() => open({ kind: 'payment' })}>
          <IconPeople /> Personel ödemesi
        </button>
      </div>

      <div className="card">
        <div className="row between">
          <h2>Bugün</h2>
          <span className="small muted">{shortDate(t)}</span>
        </div>
        <div className="hero">{tl(today.revenue)}</div>
        <div className="small muted" style={{ marginBottom: 10 }}>
          toplam satış · {today.counts.sales} kayıt
        </div>
        <div className="kv">
          {s.cfg.shops.map((x) => (
            <Kv key={x.id} k={x.name} v={tl(today.salesByShop.get(x.id) || 0)} />
          ))}
          {today.wholesale > 0 && <Kv k="Depodan toptan satış" v={tl(today.wholesale)} />}
          <div className="sep" />
          <Kv k="Nakit / Kart" v={`${tl(today.pay.cash)} / ${tl(today.pay.card)}`} />
          {today.pay.transfer > 0 && <Kv k="Havale" v={tl(today.pay.transfer)} />}
          {today.pay.credit > 0 && <Kv k="Veresiye" v={tl(today.pay.credit)} />}
          <Kv k="Mal alımı" v={tl(today.purchases)} />
          <Kv k="Masraf" v={tl(today.expenses)} />
          {today.staff > 0 && <Kv k="Personel ödemesi" v={tl(today.staff)} />}
        </div>
      </div>

      <div className="card">
        <h2>Son 14 gün satış</h2>
        <SalesChart rows={rows} shops={s.cfg.shops} />
      </div>

      <MonthCard />
      <Activity />
    </div>
  );
}

function Kv({ k, v, cls }: { k: string; v: string; cls?: string }) {
  return (
    <>
      <span className={cls}>{k}</span>
      <span className={`v ${cls ?? ''}`}>{v}</span>
    </>
  );
}

function MonthCard() {
  const s = useShop();
  const [ym, setYm] = useState(monthKey(s.today));
  const md = useMonthData(ym);
  const sum = useMemo(() => (md.data ? summarize(md.data, md.start, md.end) : null), [md.data, md.start, md.end]);
  const isCurrent = ym === monthKey(s.today);
  return (
    <div className="card">
      <div className="row between">
        <button className="icon-btn" aria-label="Önceki ay" onClick={() => setYm(addMonths(ym, -1))} style={{ transform: 'scaleX(-1)' }}>
          <IconChevron />
        </button>
        <h2 style={{ margin: 0 }}>{monthName(ym)}</h2>
        <button className="icon-btn" aria-label="Sonraki ay" disabled={isCurrent} onClick={() => setYm(addMonths(ym, 1))} style={{ opacity: isCurrent ? 0.3 : 1 }}>
          <IconChevron />
        </button>
      </div>
      {md.loading && !sum && <Empty>Yükleniyor…</Empty>}
      {md.error && <div className="small neg">Yüklenemedi: {md.error}</div>}
      {sum && (
        <>
          <div className="kv" style={{ marginTop: 6 }}>
            <Kv k="Satış (dükkanlar)" v={tl(sum.sales)} />
            {sum.wholesale > 0 && <Kv k="Toptan satış" v={tl(sum.wholesale)} />}
            <Kv k="Mal alımı" v={`− ${tl(sum.purchases)}`} />
            <Kv k="Masraflar" v={`− ${tl(sum.expenses)}`} />
            <Kv k="Personel" v={`− ${tl(sum.staff)}`} />
            <div className="sep" />
            <Kv k="Tahmini kâr" v={tl(sum.profit)} cls={`tot ${sum.profit >= 0 ? 'pos' : 'neg'}`} />
          </div>
          <p className="tiny muted" style={{ margin: '6px 0 10px' }}>
            Tahmini kâr = satış − mal alımı − masraf − personel ödemeleri. Depoda kalan mal hesaba katılmaz.
          </p>
          {s.cfg.shops.length > 1 && (
            <>
              <h3 style={{ margin: '12px 0 4px' }}>Dükkanlara göre</h3>
              <table className="data">
                <thead>
                  <tr>
                    <th>Dükkan</th>
                    <th>Satış</th>
                    <th>Masraf</th>
                  </tr>
                </thead>
                <tbody>
                  {s.cfg.shops.map((x) => (
                    <tr key={x.id}>
                      <td>{x.name}</td>
                      <td>{tl(sum.salesByShop.get(x.id) || 0)}</td>
                      <td>{tl(sum.expByShop.get(x.id) || 0)}</td>
                    </tr>
                  ))}
                  {(sum.expByShop.get('genel') || 0) > 0 && (
                    <tr>
                      <td>Genel</td>
                      <td>–</td>
                      <td>{tl(sum.expByShop.get('genel') || 0)}</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </>
          )}
          {sum.expByCat.size > 0 && (
            <>
              <h3 style={{ margin: '14px 0 4px' }}>Masraflar</h3>
              <CatBars items={[...sum.expByCat.entries()]} />
            </>
          )}
          {sum.purchasesBySource.size > 0 && (
            <>
              <h3 style={{ margin: '14px 0 4px' }}>Mal alımı (nereden)</h3>
              <CatBars items={[...sum.purchasesBySource.entries()]} />
            </>
          )}
        </>
      )}
    </div>
  );
}

type Item = { key: string; at: number; who: string; what: string; amount: string; pending?: boolean };

function Activity() {
  const s = useShop();
  const items = useMemo(() => {
    const out: Item[] = [];
    for (const x of s.sales)
      out.push({ key: `s${x.id}`, at: x.updatedAt ?? x.createdAt ?? 0, who: x.updatedBy ?? x.by ?? '', what: `Satış · ${s.shopName(x.shopId)}`, amount: tl(x.total), pending: x._pending });
    for (const x of s.expenses)
      out.push({ key: `e${x.id}`, at: x.updatedAt ?? x.createdAt ?? 0, who: x.updatedBy ?? x.by ?? '', what: `Masraf · ${x.cat}`, amount: tl(x.amount), pending: x._pending });
    for (const x of s.moves)
      out.push({
        key: `m${x.id}`,
        at: x.createdAt ?? 0,
        who: x.by ?? '',
        what: `${MOVE_TYPES.find((t) => t.id === x.type)?.short} · ${s.productName(x.productId)} ${num(x.type === 'sayim' ? (x.counted ?? x.qty) : x.qty)} ${s.unitOf(x.productId)}`,
        amount: x.total ? tl(x.total) : '',
        pending: x._pending,
      });
    for (const x of s.payments)
      out.push({
        key: `p${x.id}`,
        at: x.updatedAt ?? x.createdAt ?? 0,
        who: x.updatedBy ?? x.by ?? '',
        what: `${PAY_KINDS.find((k) => k.id === x.kind)?.label} · ${s.empName(x.empId)}`,
        amount: tl(x.amount),
        pending: x._pending,
      });
    return out.sort((a, b) => b.at - a.at).slice(0, 15);
  }, [s]);
  if (!items.length) return null;
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  return (
    <div className="card">
      <h2>Son girilen kayıtlar</h2>
      <ul className="list">
        {items.map((i) => (
          <li key={i.key}>
            <div className="grow">
              <div>{i.what}</div>
              <div className="small muted">
                {i.who} · {i.at >= todayStart.getTime() ? `bugün ${timeHM(i.at)}` : `${shortDate(dstr(new Date(i.at)))} ${timeHM(i.at)}`}{' '}
                <PendingTag show={i.pending} />
              </div>
            </div>
            <span className="amt">{i.amount}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
