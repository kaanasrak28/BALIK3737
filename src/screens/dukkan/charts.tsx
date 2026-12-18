import { useLayoutEffect, useRef, useState } from 'react';
import type { Place } from '../../data/types';
import { longDate, parseD } from '../../lib/dates';
import { compact, tl } from '../../lib/format';

// Seri renkleri sabit sırayla: 1. dükkan mavi, 2. turuncu, 3. su yeşili ...
const SERIES = ['var(--s1)', 'var(--s2)', 'var(--s3)', 'var(--s4)', 'var(--s5)', 'var(--s6)', 'var(--s7)', 'var(--s8)'];
const OTHER = '#9aa7b1';
export const seriesColor = (i: number) => SERIES[i] ?? OTHER;

function niceMax(v: number) {
  if (v <= 0) return 1;
  const e = Math.pow(10, Math.floor(Math.log10(v)));
  for (const m of [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10]) if (m * e >= v) return m * e;
  return 10 * e;
}

function topRounded(x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.min(r, h, w / 2);
  return `M${x},${y + h}V${y + rr}Q${x},${y} ${x + rr},${y}H${x + w - rr}Q${x + w},${y} ${x + w},${y + rr}V${y + h}Z`;
}

type Row = { date: string; byShop: number[]; other: number; total: number };

/** Son günlerin satışları, dükkanlara göre üst üste çubuk. Çubuğa dokununca o günün ayrıntısı görünür. */
export function SalesChart({ rows, shops }: { rows: Row[]; shops: Place[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(320);
  const [sel, setSel] = useState(rows.length - 1);
  const [table, setTable] = useState(false);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setW(el.clientWidth));
    ro.observe(el);
    setW(el.clientWidth);
    return () => ro.disconnect();
  }, []);

  const H = 180;
  const padL = 44;
  const padR = 4;
  const padT = 10;
  const padB = 24;
  const plotH = H - padT - padB;
  const max = niceMax(Math.max(0, ...rows.map((r) => r.total)));
  const ticks = [0, max / 2, max];
  const slot = (w - padL - padR) / Math.max(1, rows.length);
  const bw = Math.max(6, Math.min(24, slot * 0.66));
  const y = (v: number) => padT + plotH * (1 - v / max);
  const step = slot < 20 ? 2 : 1;
  const hasOther = rows.some((r) => r.other > 0);
  const selRow = rows[Math.min(sel, rows.length - 1)];

  return (
    <div className="chart">
      {shops.length > 1 && (
        <div className="legend">
          {shops.map((s, i) => (
            <span key={s.id}>
              <span className="sw" style={{ background: seriesColor(i) }} />
              {s.name}
            </span>
          ))}
          {hasOther && (
            <span>
              <span className="sw" style={{ background: OTHER }} />
              Diğer
            </span>
          )}
        </div>
      )}
      <div ref={ref}>
        {!table ? (
          <svg width={w} height={H} role="img" aria-label="Son günlerin satış grafiği">
            {ticks.map((t) => (
              <g key={t}>
                <line x1={padL} x2={w - padR} y1={y(t)} y2={y(t)} stroke="var(--line)" strokeWidth={t === 0 ? 1 : 0.7} />
                <text x={padL - 6} y={y(t) + 4} textAnchor="end">
                  {t === 0 ? '0' : compact(t)}
                </text>
              </g>
            ))}
            {rows.map((r, i) => {
              const x = padL + i * slot + (slot - bw) / 2;
              const vals = [...r.byShop, r.other];
              const colors = [...shops.map((_, k) => seriesColor(k)), OTHER];
              const lastIdx = vals.reduce((li, v, k) => (v > 0 ? k : li), -1);
              let base = y(0);
              const segs = vals.map((v, k) => {
                if (v <= 0) return null;
                const h = (v / max) * plotH;
                const gap = base < y(0) ? 2 : 0;
                const top = base - h;
                const segH = Math.max(0, h - gap);
                const el =
                  k === lastIdx ? (
                    <path key={k} d={topRounded(x, top, bw, segH, 4)} fill={colors[k]} />
                  ) : (
                    <rect key={k} x={x} y={top} width={bw} height={segH} fill={colors[k]} />
                  );
                base = top;
                return el;
              });
              const day = parseD(r.date).getDate();
              return (
                <g key={r.date}>
                  {segs}
                  {(i % step === (rows.length - 1) % step || i === rows.length - 1) && (
                    <text x={x + bw / 2} y={H - 8} textAnchor="middle" style={i === sel ? { fill: 'var(--text)', fontWeight: 700 } : undefined}>
                      {day}
                    </text>
                  )}
                  {i === sel && <rect x={x} y={H - 4} width={bw} height={3} rx={1.5} fill="var(--text)" />}
                  <rect
                    x={padL + i * slot}
                    y={padT}
                    width={slot}
                    height={H - padT}
                    fill="transparent"
                    onClick={() => setSel(i)}
                    style={{ cursor: 'pointer' }}
                  >
                    <title>{`${longDate(r.date)}: ${tl(r.total)}`}</title>
                  </rect>
                </g>
              );
            })}
          </svg>
        ) : (
          <table className="data">
            <thead>
              <tr>
                <th>Gün</th>
                {shops.map((s) => (
                  <th key={s.id}>{s.name}</th>
                ))}
                <th>Toplam</th>
              </tr>
            </thead>
            <tbody>
              {[...rows].reverse().map((r) => (
                <tr key={r.date}>
                  <td>{longDate(r.date)}</td>
                  {r.byShop.map((v, k) => (
                    <td key={k}>{v ? tl(v) : '–'}</td>
                  ))}
                  <td className="b">{tl(r.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      {!table && selRow && (
        <div className="sel-info">
          <b>{longDate(selRow.date)}</b>: {tl(selRow.total)}
          {shops.length > 1 && selRow.total > 0 && (
            <span className="muted">
              {' '}
              · {shops.map((s, k) => `${s.name} ${tl(selRow.byShop[k])}`).join(' · ')}
            </span>
          )}
        </div>
      )}
      <button className="btn small ghost" onClick={() => setTable(!table)}>
        {table ? 'Grafik olarak göster' : 'Tablo olarak göster'}
      </button>
    </div>
  );
}

/** Kategori bazında yatay çubuklar (tek renk). */
export function CatBars({ items, limit = 7 }: { items: [string, number][]; limit?: number }) {
  const sorted = [...items].filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
  const shown = sorted.slice(0, limit);
  const rest = sorted.slice(limit).reduce((a, [, v]) => a + v, 0);
  if (rest > 0) shown.push(['Diğer kategoriler', rest]);
  const max = Math.max(1, ...shown.map(([, v]) => v));
  return (
    <div>
      {shown.map(([k, v]) => (
        <div className="hbar" key={k}>
          <span>{k}</span>
          <div className="track">
            <div className="fill" style={{ width: `${(v / max) * 100}%` }} />
          </div>
          <span className="num b">{tl(v)}</span>
        </div>
      ))}
    </div>
  );
}
