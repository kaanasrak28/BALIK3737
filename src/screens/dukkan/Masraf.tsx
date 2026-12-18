import { useMemo, useState } from 'react';
import { useShop } from '../../data/shop';
import type { Expense } from '../../data/types';
import { dayLabel, monthKey, monthName, timeHM } from '../../lib/dates';
import { groupSum, sum, tl } from '../../lib/format';
import { Empty, PendingTag } from '../../ui/bits';
import { IconPlus } from '../../ui/Icons';
import { CatBars } from './charts';
import { ExpenseForm } from './forms';

export function Masraf() {
  const s = useShop();
  const [edit, setEdit] = useState<Expense | 'new' | null>(null);
  const ym = monthKey(s.today);
  const list = useMemo(
    () => [...s.expenses].sort((a, b) => b.date.localeCompare(a.date) || (b.createdAt ?? 0) - (a.createdAt ?? 0)),
    [s.expenses],
  );
  const month = list.filter((x) => monthKey(x.date) === ym);
  const byCat = groupSum(month, (x) => x.cat, (x) => x.amount);
  const groups = useMemo(() => {
    const m = new Map<string, Expense[]>();
    for (const x of list) m.set(x.date, [...(m.get(x.date) ?? []), x]);
    return [...m.entries()];
  }, [list]);

  return (
    <div>
      <div style={{ margin: '4px 12px 0' }}>
        <button className="btn primary block" onClick={() => setEdit('new')}>
          <IconPlus /> Masraf gir
        </button>
      </div>
      <div className="card">
        <div className="row between">
          <h2 style={{ margin: 0 }}>{monthName(ym)}</h2>
          <span className="b num">{tl(sum(month, (x) => x.amount))}</span>
        </div>
        {byCat.size > 0 ? (
          <div style={{ marginTop: 8 }}>
            <CatBars items={[...byCat.entries()]} />
          </div>
        ) : (
          <div className="small muted">Bu ay masraf girilmedi.</div>
        )}
      </div>
      {groups.length === 0 && <Empty>Kira, elektrik, buz, mazot gibi giderleri buraya girin.</Empty>}
      {groups.map(([date, xs]) => (
        <div key={date}>
          <div className="day-head">
            <span>{dayLabel(date, s.today)}</span>
            <span className="num">{tl(sum(xs, (x) => x.amount))}</span>
          </div>
          <div className="card" style={{ marginTop: 6, paddingTop: 4, paddingBottom: 4 }}>
            <ul className="list">
              {xs.map((x) => (
                <li key={x.id} className="tap" onClick={() => setEdit(x)}>
                  <div className="grow">
                    <div className="b">{x.cat}</div>
                    <div className="small muted">
                      {s.shopName(x.shopId)}
                      {x.note ? ` · ${x.note}` : ''}
                    </div>
                    <div className="tiny muted">
                      {x.by} · {x.createdAt ? timeHM(x.createdAt) : ''} <PendingTag show={x._pending} />
                    </div>
                  </div>
                  <span className="amt">{tl(x.amount)}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      ))}
      {edit && <ExpenseForm prev={edit === 'new' ? null : edit} onClose={() => setEdit(null)} />}
    </div>
  );
}
