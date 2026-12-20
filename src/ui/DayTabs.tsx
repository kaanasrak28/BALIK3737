import { useLayoutEffect, useMemo, useRef } from 'react';
import { useShop } from '../data/shop';
import { addDays, dayShort, shortDate } from '../lib/dates';

/**
 * Gün gün sekmeler: soldan sağa eskiden yeniye (sağda yarın ve sonrası).
 * En solda "Eski gün": takvimden daha eski bir gün seçilir, o günün kayıtları da yüklenir.
 * ahead: bugünden sonra kaç gün gösterilir. mark: o gün kayıt varsa yeşil nokta.
 */
export function DayTabs({
  value,
  onChange,
  mark,
  ahead = 0,
  back = 13,
}: {
  value: string;
  onChange: (d: string) => void;
  mark?: (d: string) => boolean;
  ahead?: number;
  back?: number;
}) {
  const s = useShop();
  const today = s.today;
  const days = useMemo(() => {
    const out = Array.from({ length: back + ahead + 1 }, (_, i) => addDays(today, i - back));
    if (value && !out.includes(value)) out.push(value);
    return out.sort();
  }, [today, back, ahead, value]);

  // Seçili gün (ilk açılışta bugün) ortada görünsün
  const box = useRef<HTMLDivElement>(null);
  const first = useRef(true);
  useLayoutEffect(() => {
    const b = box.current;
    const el = b?.querySelector<HTMLElement>('button.on');
    if (!b || !el) return;
    const left = el.offsetLeft - b.clientWidth / 2 + el.offsetWidth / 2;
    if (first.current) b.scrollLeft = left;
    else b.scrollTo({ left, behavior: 'smooth' });
    first.current = false;
  }, [value, days.length]);

  const pickOld = (d: string) => {
    if (!d) return;
    s.loadFrom(d);
    onChange(d);
  };

  return (
    <>
    <div className="dtabs" ref={box}>
      <label className="old">
        <b>📅</b>
        <span>Eski gün</span>
        <input type="date" max={addDays(today, ahead)} value={value} onChange={(e) => pickOld(e.target.value)} aria-label="Eski bir gün seç" />
      </label>
      {days.map((d) => (
        <button key={d} type="button" className={`${d === value ? 'on' : ''}${d === today ? ' today' : ''}`} onClick={() => onChange(d)}>
          <b>{dayShort(d, today)}</b>
          <span>{shortDate(d)}</span>
          {mark?.(d) && <i className="dot" />}
        </button>
      ))}
    </div>
    {s.oldLoading && value < s.from && <div className="small muted" style={{ margin: '6px 16px 0' }}>⏳ {shortDate(value)} günün kayıtları yükleniyor…</div>}
    </>
  );
}
