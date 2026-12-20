import { useEffect, useState } from 'react';
import { take, useNavTick } from '../lib/nav';
import { deleteMove } from '../data/ops';
import { useShopData, useOldWait } from '../data/shop';
import type { Move } from '../data/types';
import { longDate } from '../lib/dates';
import { num, sum, tl } from '../lib/format';
import { Empty, PendingTag } from '../ui/bits';
import { DayTabs } from '../ui/DayTabs';
import { FishPic } from '../ui/FishPic';
import { toast } from '../ui/toast';
import { AlimForm } from './stok/AlimForm';
import { MoveEdit, SwipeRow } from './stok/MoveEdit';

const AHEAD = 4;

/** Balık alımı: gün gün. Üstte günler; seçilen günün alımları, düzenle / kaydırıp sil. */
export function Alimlar() {
  const s = useShopData();
  const [add, setAdd] = useState(false);
  const [buy, setBuy] = useState<Move | null>(null);
  // Her açılışta bugünden başlar; eski günler şeridin solundaki "Eski gün"den açılır
  const [day, setDay] = useState(s.today);
  // Hatırlatmadan gelindiyse o gün açılır
  const tick = useNavTick();
  useEffect(() => {
    const r = take('alim');
    if (r?.day) setDay(r.day);
  }, [tick]);
  const prodOf = (id: string) => s.cfg.products.find((p) => p.id === id) ?? { id, name: s.productName(id), unit: 'kasa' as const };

  const buys = s.moves.filter((m) => m.type === 'alim');
  const wait = useOldWait(day);
  const list = buys.filter((m) => m.date === day).sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0));
  const total = sum(list, (m) => m.total ?? 0);
  const k = sum(list.filter((m) => s.unitOf(m.productId) !== 'adet'), (m) => m.qty);
  const a = sum(list.filter((m) => s.unitOf(m.productId) === 'adet'), (m) => m.qty);
  const qty = [k > 0 ? `${num(k)} kasa` : '', a > 0 ? `${num(a)} adet` : ''].filter(Boolean).join(' + ');

  return (
    <div>
      <DayTabs ahead={AHEAD} value={day} onChange={setDay} mark={(d) => buys.some((m) => m.date === d)} />
      <div style={{ margin: '10px 12px 0' }}>
        <button className="btn primary block big" onClick={() => setAdd(true)}>
          ➕ Balık alımı ekle
        </button>
      </div>

      <div className="row between" style={{ margin: '14px 16px 6px' }}>
        <b>{longDate(day)}</b>
        {total > 0 && <span className="total-pill">{tl(total)}</span>}
      </div>
      {s.loading && <div className="small muted" style={{ margin: '0 16px' }}>Yükleniyor…</div>}
      {!s.loading && !wait && list.length === 0 && <Empty>Bu gün balık alımı yok.</Empty>}
      {list.length > 0 && (
        <div className="card">
          <div className="small muted" style={{ marginBottom: 4 }}>
            {qty} · Düzeltmek için dokunun, silmek için sağa kaydırın.
          </div>
          <ul className="list buylist">
            {list.map((m) => (
              <SwipeRow
                key={m.id}
                onTap={() => setBuy(m)}
                onDelete={() => {
                  if (confirm(`${s.productName(m.productId)} (${num(m.qty)} ${s.unitOf(m.productId)}) silinsin mi?`)) {
                    deleteMove(m, s.depotIds);
                    toast('Silindi');
                  }
                }}
              >
                <FishPic p={prodOf(m.productId)} />
                <div className="grow">
                  <div className="b">
                    {s.productName(m.productId)} <PendingTag show={m._pending} />
                  </div>
                  {m.source && <div className="tiny muted">Alındı: {m.source}</div>}
                  <div className="tiny muted">Kondu: {s.placeName(m.to)}</div>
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
              </SwipeRow>
            ))}
          </ul>
        </div>
      )}
      <div style={{ height: 12 }} />
      {add && <AlimForm date={day} onClose={() => setAdd(false)} />}
      {buy && <MoveEdit m={buy} onClose={() => setBuy(null)} />}
    </div>
  );
}
