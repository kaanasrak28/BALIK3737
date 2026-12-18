import { useMemo, useState } from 'react';
import { useShop } from '../../data/shop';
import type { Sale } from '../../data/types';
import { dayLabel, monthKey, monthName, timeHM } from '../../lib/dates';
import { sum, tl } from '../../lib/format';
import { Empty, PendingTag } from '../../ui/bits';
import { IconPlus } from '../../ui/Icons';
import { SaleForm } from './forms';

export function Satis() {
  const s = useShop();
  const [shopF, setShopF] = useState('all');
  const [edit, setEdit] = useState<Sale | 'new' | null>(null);
  const list = useMemo(
    () =>
      s.sales
        .filter((x) => shopF === 'all' || x.shopId === shopF)
        .sort((a, b) => b.date.localeCompare(a.date) || (b.createdAt ?? 0) - (a.createdAt ?? 0)),
    [s.sales, shopF],
  );
  const groups = useMemo(() => {
    const m = new Map<string, Sale[]>();
    for (const x of list) m.set(x.date, [...(m.get(x.date) ?? []), x]);
    return [...m.entries()];
  }, [list]);
  const ym = monthKey(s.today);
  const monthTotal = sum(
    list.filter((x) => monthKey(x.date) === ym),
    (x) => x.total,
  );

  return (
    <div>
      <div style={{ margin: '4px 12px 0' }}>
        <button className="btn primary block" onClick={() => setEdit('new')}>
          <IconPlus /> Satış gir
        </button>
      </div>
      {s.cfg.shops.length > 1 && (
        <div className="chips" style={{ margin: '12px 12px 0' }}>
          <button className={shopF === 'all' ? 'on' : ''} onClick={() => setShopF('all')}>
            Tüm dükkanlar
          </button>
          {s.cfg.shops.map((x) => (
            <button key={x.id} className={shopF === x.id ? 'on' : ''} onClick={() => setShopF(x.id)}>
              {x.name}
            </button>
          ))}
        </div>
      )}
      <div className="card tint row between">
        <span>{monthName(ym)} toplamı</span>
        <span className="b num">{tl(monthTotal)}</span>
      </div>
      {groups.length === 0 && <Empty>Henüz satış girilmedi. Gün sonunda kasayı “Satış gir” ile kaydedin.</Empty>}
      {groups.map(([date, xs]) => (
        <div key={date}>
          <div className="day-head">
            <span>{dayLabel(date, s.today)}</span>
            <span className="num">{tl(sum(xs, (x) => x.total))}</span>
          </div>
          <div className="card" style={{ marginTop: 6, paddingTop: 4, paddingBottom: 4 }}>
            <ul className="list">
              {xs.map((x) => (
                <li key={x.id} className="tap" onClick={() => setEdit(x)}>
                  <div className="grow">
                    <div className="b">{s.shopName(x.shopId)}</div>
                    <div className="small muted">
                      {[
                        x.cash ? `Nakit ${tl(x.cash)}` : '',
                        x.card ? `Kart ${tl(x.card)}` : '',
                        x.transfer ? `Havale ${tl(x.transfer)}` : '',
                        x.credit ? `Veresiye ${tl(x.credit)}` : '',
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </div>
                    {x.lines?.length ? (
                      <div className="small muted">
                        {x.lines.map((l) => `${s.productName(l.productId)} ${String(l.qty).replace('.', ',')} ${s.unitOf(l.productId)}`).join(', ')}
                      </div>
                    ) : null}
                    {x.note && <div className="small">{x.note}</div>}
                    <div className="tiny muted">
                      {x.by} · {x.createdAt ? timeHM(x.createdAt) : ''}
                      {x.updatedBy ? ` · düzenleyen: ${x.updatedBy}` : ''} <PendingTag show={x._pending} />
                    </div>
                  </div>
                  <span className="amt">{tl(x.total)}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      ))}
      {groups.length > 0 && (
        <p className="tiny muted" style={{ margin: '8px 16px' }}>
          Bu ayın ve son iki haftanın kayıtları gösteriliyor. Eski aylar için Özet'teki ay raporunu kullanın.
        </p>
      )}
      {edit && <SaleForm prev={edit === 'new' ? null : edit} onClose={() => setEdit(null)} />}
    </div>
  );
}
