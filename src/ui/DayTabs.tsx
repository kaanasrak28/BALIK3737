import { dayShort, shortDate } from '../lib/dates';

/** Gün gün sekmeler (bugün en başta). mark: o gün kayıt varsa nokta. */
export function DayTabs({ days, value, onChange, today, mark }: { days: string[]; value: string; onChange: (d: string) => void; today: string; mark?: (d: string) => boolean }) {
  return (
    <div className="dtabs">
      {days.map((d) => (
        <button key={d} type="button" className={d === value ? 'on' : ''} onClick={() => onChange(d)}>
          <b>{dayShort(d, today)}</b>
          <span>{shortDate(d)}</span>
          {mark?.(d) && <i className="dot" />}
        </button>
      ))}
    </div>
  );
}
