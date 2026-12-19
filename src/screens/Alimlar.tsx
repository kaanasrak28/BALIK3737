import { useMemo, useState } from 'react';
import { useMonthData } from '../data/month';
import { deleteMove } from '../data/ops';
import { useShopData } from '../data/shop';
import type { Move } from '../data/types';
import { addMonths, dayLabel, monthKey, monthName, shortDate } from '../lib/dates';
import { num, sum, tl } from '../lib/format';
import { Empty, PendingTag } from '../ui/bits';
import { FishPic } from '../ui/FishPic';
import { Sheet } from '../ui/Sheet';
import { toast } from '../ui/toast';
import { AlimForm } from './stok/AlimForm';

/** Balık alımı sekmesi: yeni alım gir; gün gün hangi balık nereden geldi, nereye kondu. */
export function Alimlar() {
  const s = useShopData();
  const [add, setAdd] = useState(false);
  const [buy, setBuy] = useState<Move | null>(null);
  const [ym, setYm] = useState(() => monthKey(s.today));
  const month = useMonthData(ym);
  const prodOf = (id: string) => s.cfg.products.find((p) => p.id === id) ?? { id, name: s.productName(id), unit: 'kasa' as const };

  const groups = useMemo(() => {
    const buys = (month.data?.moves ?? [])
      .filter((m) => m.type === 'alim')
      .sort((a, b) => b.date.localeCompare(a.date) || (b.createdAt ?? 0) - (a.createdAt ?? 0));
    const out: { date: string; items: Move[]; total: number }[] = [];
    for (const m of buys) {
      let g = out[out.length - 1];
      if (!g || g.date !== m.date) out.push((g = { date: m.date, items: [], total: 0 }));
      g.items.push(m);
      g.total += m.total ?? 0;
    }
    return out;
  }, [month.data]);

  const qtyText = (xs: Move[]) => {
    const k = sum(xs.filter((m) => s.unitOf(m.productId) !== 'adet'), (m) => m.qty);
    const a = sum(xs.filter((m) => s.unitOf(m.productId) === 'adet'), (m) => m.qty);
    return [k > 0 ? `${num(k)} kasa` : '', a > 0 ? `${num(a)} adet` : ''].filter(Boolean).join(' + ');
  };
  // Bu ay nereden ne kadar alındı
  const bySource = useMemo(() => {
    const m = new Map<string, number>();
    for (const g of groups) for (const x of g.items) m.set(x.source ?? 'Belirtilmemiş', (m.get(x.source ?? 'Belirtilmemiş') ?? 0) + (x.total ?? 0));
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  }, [groups]);

  return (
    <div>
      <div style={{ margin: '12px 12px 0' }}>
        <button className="btn primary block big" onClick={() => setAdd(true)}>
          ➕ Balık alımı ekle
        </button>
      </div>

      <div className="section-title row between">
        <span>Alınan balıklar</span>
        <div className="mstep">
          <button aria-label="Önceki ay" onClick={() => setYm(addMonths(ym, -1))}>‹</button>
          <span>{monthName(ym)}</span>
          <button aria-label="Sonraki ay" disabled={ym >= monthKey(s.today)} onClick={() => setYm(addMonths(ym, 1))}>›</button>
        </div>
      </div>
      {month.loading && <div className="small muted" style={{ margin: '0 16px' }}>Yükleniyor…</div>}
      {!month.loading && groups.length === 0 && <Empty>Bu ay balık alımı girilmemiş.</Empty>}
      {groups.length > 0 && (
        <div className="card" style={{ paddingTop: 10, paddingBottom: 10 }}>
          <div className="row between">
            <span className="b">{monthName(ym)} toplamı</span>
            <span className="b num">{tl(sum(groups, (g) => g.total))}</span>
          </div>
          <div className="small muted">{qtyText(groups.flatMap((g) => g.items))}</div>
          {bySource.length > 1 && (
            <div className="tiny muted" style={{ marginTop: 6 }}>
              {bySource.map(([k, v]) => `${k}: ${tl(v)}`).join(' · ')}
            </div>
          )}
        </div>
      )}
      {groups.map((g) => (
        <div className="card" key={g.date}>
          <div className="dayhead">
            <span className="d">
              {dayLabel(g.date, s.today)}
              {['Bugün', 'Dün'].includes(dayLabel(g.date, s.today)) ? ` · ${shortDate(g.date)}` : ''}
            </span>
            <span className="small muted">
              {qtyText(g.items)}
              {g.total ? ' · ' : ''}
              {g.total ? <b className="num">{tl(g.total)}</b> : null}
            </span>
          </div>
          <ul className="list buylist">
            {g.items.map((m) => (
              <li key={m.id} className="tap" onClick={() => setBuy(m)}>
                <FishPic p={prodOf(m.productId)} />
                <div className="grow">
                  <div className="b">{s.productName(m.productId)}</div>
                  <div className="tiny muted">
                    📍 {m.source ?? 'Nereden alındığı yazılmamış'} → {s.placeName(m.to)}
                  </div>
                  <div className="tiny muted">
                    {m.by} <PendingTag show={m._pending} />
                  </div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div className="amt">
                    {num(m.qty)} {s.unitOf(m.productId)}
                  </div>
                  {m.price ? (
                    <div className="tiny muted num">
                      {tl(m.price)}/{s.unitOf(m.productId)}
                    </div>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        </div>
      ))}
      <div style={{ height: 12 }} />
      {add && <AlimForm onClose={() => setAdd(false)} />}
      {buy && <BuyDetail m={buy} onClose={() => setBuy(null)} />}
    </div>
  );
}

function BuyDetail({ m, onClose }: { m: Move; onClose: () => void }) {
  const s = useShopData();
  return (
    <Sheet
      title="Alım"
      onClose={onClose}
      footer={
        <button
          className="btn danger"
          onClick={() => {
            if (confirm('Bu alım silinsin mi? Depodaki kasa sayısı da geri alınır.')) {
              deleteMove(m, s.depotIds);
              toast('Alım silindi');
              onClose();
            }
          }}
        >
          Alımı sil
        </button>
      }
    >
      <div className="kv">
        <span>Balık</span>
        <span className="v">{s.productName(m.productId)}</span>
        <span>Miktar</span>
        <span className="v">
          {num(m.qty)} {s.unitOf(m.productId)}
        </span>
        {m.price ? (
          <>
            <span>Birim fiyat</span>
            <span className="v">{tl(m.price)}</span>
          </>
        ) : null}
        {m.total ? (
          <>
            <span>Tutar</span>
            <span className="v">{tl(m.total)}</span>
          </>
        ) : null}
        <span>Nereden</span>
        <span className="v">{m.source ?? '—'}</span>
        <span>Nereye</span>
        <span className="v">{s.placeName(m.to)}</span>
        <span>Tarih</span>
        <span className="v">{dayLabel(m.date, s.today)}</span>
        <span>Giren</span>
        <span className="v">{m.by}</span>
      </div>
      <p className="small muted">Yanlış girildiyse silip yeniden girin.</p>
    </Sheet>
  );
}
