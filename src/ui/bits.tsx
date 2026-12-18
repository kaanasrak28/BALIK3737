import type { ReactNode } from 'react';
import { addDays, todayStr } from '../lib/dates';
import { parseNum, toInput } from '../lib/format';
import { LEVELS, type Level } from '../weather/assess';
import { useToasts } from './toast';

export function Field({ label, children, hint, error }: { label: ReactNode; children: ReactNode; hint?: ReactNode; error?: string | null }) {
  return (
    <label className="field">
      <span className="lbl">{label}</span>
      {children}
      {error ? <div className="err">{error}</div> : hint ? <div className="hint">{hint}</div> : null}
    </label>
  );
}

/** Para / miktar girişi: Türkçe virgüllü yazımı kabul eder, telefon sayı klavyesini açar. */
export function NumInput({
  value,
  onChange,
  placeholder,
  money,
  autoFocus,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  money?: boolean;
  autoFocus?: boolean;
}) {
  return (
    <input
      className={money ? 'money' : undefined}
      inputMode="decimal"
      autoComplete="off"
      enterKeyHint="next"
      value={value}
      placeholder={placeholder ?? (money ? '0 ₺' : '0')}
      autoFocus={autoFocus}
      onChange={(e) => onChange(e.target.value.replace(/[^\d.,-]/g, ''))}
    />
  );
}

/** Etiketli kutu (içindeki düğmelere yanlışlıkla basılmasın diye <label> değil). */
export function Group({ label, children, hint }: { label: ReactNode; children: ReactNode; hint?: ReactNode }) {
  return (
    <div className="field">
      <span className="lbl">{label}</span>
      {children}
      {hint ? <div className="hint">{hint}</div> : null}
    </div>
  );
}

/** − 10 + : kasa sayısı için büyük düğmeli giriş */
export function Stepper({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const n = parseNum(value);
  const v = Number.isFinite(n) ? n : 0;
  return (
    <div className="stepper">
      <button type="button" aria-label="Bir azalt" onClick={() => onChange(v - 1 <= 0 ? '0' : toInput(v - 1))}>
        −
      </button>
      <NumInput value={value} onChange={onChange} />
      <button type="button" aria-label="Bir artır" onClick={() => onChange(toInput(v + 1))}>
        +
      </button>
    </div>
  );
}

export function DateField({ value, onChange, label = 'Tarih' }: { value: string; onChange: (v: string) => void; label?: string }) {
  const t = todayStr();
  return (
    <Field label={label}>
      <div className="row">
        <input type="date" value={value} max={addDays(t, 31)} onChange={(e) => onChange(e.target.value || t)} />
        <div className="seg" style={{ flex: 'none' }}>
          <button type="button" className={value === t ? 'on' : ''} onClick={() => onChange(t)}>
            Bugün
          </button>
          <button type="button" className={value === addDays(t, -1) ? 'on' : ''} onClick={() => onChange(addDays(t, -1))}>
            Dün
          </button>
        </div>
      </div>
    </Field>
  );
}

export function Seg<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { id: T; label: ReactNode }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <div className="seg" role="tablist">
      {options.map((o) => (
        <button key={o.id} type="button" role="tab" aria-selected={o.id === value} className={o.id === value ? 'on' : ''} onClick={() => onChange(o.id)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Chips({ options, value, onChange }: { options: string[]; value: string; onChange: (v: string) => void }) {
  return (
    <div className="chips">
      {options.map((o) => (
        <button key={o} type="button" className={o === value ? 'on' : ''} onClick={() => onChange(o)}>
          {o}
        </button>
      ))}
    </div>
  );
}

export function LevelBadge({ level, text }: { level: Level; text?: string }) {
  const L = LEVELS[level];
  return (
    <span className={`badge ${L.cls}`}>
      <span className="ic">{L.icon}</span>
      {text ?? L.label}
    </span>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="empty">{children}</div>;
}

export function PendingTag({ show }: { show?: boolean }) {
  return show ? <span className="tag pending">gönderilecek</span> : null;
}

export function Toasts() {
  const l = useToasts();
  return (
    <div className="toasts" aria-live="polite">
      {l.map((t) => (
        <div key={t.id} className={`toast ${t.kind}`}>
          {t.text}
        </div>
      ))}
    </div>
  );
}
