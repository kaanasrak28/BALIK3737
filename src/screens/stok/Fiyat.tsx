import { useEffect, useMemo, useState } from 'react';
import { useShop } from '../../data/shop';
import { store } from '../../data/store';
import type { Move } from '../../data/types';
import { addDays, dayLabel, diffDays, shortDate } from '../../lib/dates';
import { num, round2, sum, tl } from '../../lib/format';
import { Empty } from '../../ui/bits';
import { Sheet } from '../../ui/Sheet';

// Fiyat geçmişi: göze batmasın diye yalnız balığın ayrıntısında, küçük bir bağlantıyla açılır.

const DAYS = 90;
const cache = new Map<string, Move[]>();

const isBuy = (m: Move) => m.type === 'alim' && (m.price ?? 0) > 0;

/** Son alış: “₺1.200 · 18 Ara · Samsun Hali” (canlı kayıtlardan; yoksa boş) */
export function lastBuyText(moves: Move[], productId: string, exceptId?: string) {
  const m = moves
    .filter((x) => x.productId === productId && x.id !== exceptId && isBuy(x))
    .sort((a, b) => b.date.localeCompare(a.date) || (b.createdAt ?? 0) - (a.createdAt ?? 0))[0];
  return m ? [tl(m.price!), shortDate(m.date), m.source].filter(Boolean).join(' · ') : '';
}

/** Son 3 ayın fiyatlı alımları. Canlı dinlenen aralıktan eskisi bir kez sunucudan alınır. */
function useBuys(productId: string) {
  const s = useShop();
  const start = addDays(s.today, -DAYS);
  const key = `${start}|${s.from}`;
  const needOld = start < s.from;
  const [old, setOld] = useState<Move[] | null>(needOld ? (cache.get(key) ?? null) : []);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    if (!needOld) return setOld([]);
    if (cache.has(key)) return setOld(cache.get(key)!);
    let cancel = false;
    store
      .fetch('moves', [
        ['date', '>=', start],
        ['date', '<', s.from],
      ])
      .then((docs) => {
        const ms = (docs as unknown as Move[]).filter((m) => m.type === 'alim');
        cache.set(key, ms);
        if (!cancel) setOld(ms);
      })
      .catch((e) => {
        if (!cancel) {
          setErr(e instanceof Error ? e.message : String(e));
          setOld([]);
        }
      });
    return () => {
      cancel = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, needOld]);
  const list = useMemo(
    () =>
      [...(old ?? []), ...s.moves.filter((m) => m.date >= (needOld ? s.from : start) && m.date <= s.today)]
        .filter((m) => m.productId === productId && isBuy(m))
        .sort((a, b) => a.date.localeCompare(b.date) || (a.createdAt ?? 0) - (b.createdAt ?? 0)),
    [old, s.moves, start, s.today, s.from, needOld, productId],
  );
  return { loading: old === null, err, list };
}

export function FiyatGecmisi({ productId, onClose }: { productId: string; onClose: () => void }) {
  const s = useShop();
  const { loading, err, list } = useBuys(productId);
  const u = s.unitOf(productId) === 'adet' ? 'tane' : 'kasa';
  const prices = list.map((m) => m.price!);
  const last = list[list.length - 1];
  const qty = sum(list, (m) => m.qty);
  const avg = qty > 0 ? round2(sum(list, (m) => m.price! * m.qty) / qty) : 0;
  return (
    <Sheet title={`📈 ${s.productName(productId)} · fiyat`} onClose={onClose}>
      <p className="small muted" style={{ marginTop: 0 }}>
        Son 3 ayda girilen alımlardaki {u} fiyatı. Fiyatı girilmeyen alımlar burada yok.
      </p>
      {loading && <Empty>Yükleniyor…</Empty>}
      {err && <div className="small neg">Eski kayıtlar yüklenemedi: {err}</div>}
      {!loading && list.length === 0 && <Empty>Bu balık için fiyatı girilmiş alım yok.</Empty>}
      {!loading && list.length > 0 && (
        <>
          <div className="kv" style={{ marginBottom: 8 }}>
            <span>Son alış</span>
            <span className="v">
              {tl(last.price!)} <span className="tiny muted">({dayLabel(last.date, s.today)})</span>
            </span>
            <span>En düşük / en yüksek</span>
            <span className="v">
              {tl(Math.min(...prices))} / {tl(Math.max(...prices))}
            </span>
            <span>Ortalama ({num(qty)} {u === 'tane' ? 'adet' : 'kasa'})</span>
            <span className="v">{tl(Math.round(avg))}</span>
          </div>
          {list.length >= 2 && <PriceChart list={list} today={s.today} unit={u} />}
          <h3 style={{ margin: '12px 0 4px' }}>Alımlar</h3>
          <ul className="list">
            {[...list].reverse().map((m) => (
              <li key={m.id}>
                <div className="grow">
                  <div>{tl(m.price!)} <span className="tiny muted">/ {u}</span></div>
                  <div className="tiny muted">
                    {dayLabel(m.date, s.today)}
                    {m.source ? ` · ${m.source}` : ''}
                  </div>
                </div>
                <span className="small muted num">
                  {num(m.qty)} {s.unitOf(productId)}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </Sheet>
  );
}

/** Tek çizgi: her alım bir nokta. Noktaya dokununca tarihi ve fiyatı yazar (varsayılan: son alış). */
function PriceChart({ list, today, unit }: { list: Move[]; today: string; unit: string }) {
  const W = 340;
  const H = 150;
  const L = 8;
  const R = 8;
  const T = 30;
  const B = 22;
  const [selId, setSelId] = useState<string | null>(null);
  const first = list[0].date;
  const spanDays = Math.max(1, diffDays(first, today));
  const ps = list.map((m) => m.price!);
  const lo = Math.min(...ps);
  const hi = Math.max(...ps);
  const pad = hi > lo ? (hi - lo) * 0.18 : Math.max(1, hi * 0.05);
  const y0 = lo - pad;
  const y1 = hi + pad;
  const x = (d: string) => L + ((W - L - R) * diffDays(first, d)) / spanDays;
  const y = (p: number) => T + ((H - T - B) * (y1 - p)) / (y1 - y0);
  const pts = list.map((m) => ({ m, cx: x(m.date), cy: y(m.price!) }));
  const path = pts.map((p, i) => `${i ? 'L' : 'M'}${p.cx.toFixed(1)},${p.cy.toFixed(1)}`).join(' ');
  const sel = Math.max(0, pts.findIndex((p) => p.m.id === selId));
  const cur = selId && pts.some((p) => p.m.id === selId) ? pts[sel] : pts[pts.length - 1];
  const tip = `${shortDate(cur.m.date)} · ${tl(cur.m.price!)}`;
  const tipW = tip.length * 6.6 + 16;
  const tipX = Math.min(Math.max(cur.cx - tipW / 2, 0), W - tipW);
  const gridY = hi > lo ? [hi, lo] : [hi];
  return (
    <figure className="pricechart" aria-label={`${unit} fiyatı grafiği`}>
      <svg viewBox={`0 0 ${W} ${H}`} role="img">
        {gridY.map((g) => (
          <line key={g} x1={L} x2={W - R} y1={y(g)} y2={y(g)} className="grid" />
        ))}
        <line x1={cur.cx} x2={cur.cx} y1={T - 6} y2={H - B} className="cross" />
        {/* Yazılar çizgilerin dışında: en yüksek üstte, en düşük altta — noktalar hep iki çizginin arasında kalır, üst üste binmez */}
        {gridY.map((g) => (
          <text key={g} x={W - R} y={g === lo && hi > lo ? y(g) + 15 : y(g) - 9} textAnchor="end" className="axis lbl">
            {hi > lo ? (g === hi ? 'en yüksek ' : 'en düşük ') : ''}
            {tl(g)}
          </text>
        ))}
        <path d={path} className="ln" />
        {pts.map((p) => (
          <g key={p.m.id} onClick={() => setSelId(p.m.id)} className="pt">
            <circle cx={p.cx} cy={p.cy} r={14} className="hit" />
            <circle cx={p.cx} cy={p.cy} r={p === cur ? 6 : 4.5} className={p === cur ? 'dot on' : 'dot'} />
          </g>
        ))}
        <g transform={`translate(${tipX},2)`}>
          <rect width={tipW} height={22} rx={6} className="tipbg" />
          <text x={tipW / 2} y={15} textAnchor="middle" className="tiptx">
            {tip}
          </text>
        </g>
        <text x={L} y={H - 6} className="axis">
          {shortDate(first)}
        </text>
        <text x={W - R} y={H - 6} textAnchor="end" className="axis">
          Bugün
        </text>
      </svg>
      <figcaption className="tiny muted">Noktaya dokunun: o günün fiyatı yazar.</figcaption>
    </figure>
  );
}
