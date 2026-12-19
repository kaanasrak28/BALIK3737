import { useState } from 'react';
import { saveSale } from '../data/ops';
import { useReminders, type Reminder } from '../data/reminders';
import { useShop } from '../data/shop';
import { longDate } from '../lib/dates';
import { useLocalState } from '../lib/local';
import { go } from '../lib/nav';
import { toast } from '../ui/toast';

const SHOW = 4;

/** Dükkanlar ekranının üstünde: eksik girişler. Dokununca ilgili yere gider. */
export function Hatirlatmalar() {
  const s = useShop();
  const list = useReminders();
  const [open, setOpen] = useLocalState<boolean>('hatirlatma-acik', true);
  const [all, setAll] = useState(false);
  if (!list.length) return null;
  const shown = all ? list : list.slice(0, SHOW);

  const kapali = (r: Reminder) => {
    const c = r.closed!;
    const name = s.shopName(c.shopId);
    const pazar = !!s.cfg.shops.find((x) => x.id === c.shopId)?.pazar;
    const q = pazar
      ? `${name} Pazarı ${longDate(c.day)}: satış olmadı mı? (Pazar kurulmadıysa; hatırlatma kalkar.)`
      : `${name} ${longDate(c.day)} kapalı mıydı? (Satış beklenmez, hatırlatma kalkar.)`;
    if (!confirm(q)) return;
    const me = s.me ?? { id: s.uid, name: 'Bilinmeyen' };
    saveSale(me, null, { date: c.day, shopId: c.shopId, cash: 0, card: 0, transfer: 0, credit: 0, total: 0, closed: true, note: 'Kapalı' });
    toast(`${name} ${longDate(c.day)}: kapalı olarak işaretlendi`);
  };

  return (
    <div className="card remind">
      <button type="button" className="remind-head" onClick={() => setOpen(!open)} aria-expanded={open}>
        <span className="grow">
          🔔 <b>{list.length}</b> eksik giriş
        </span>
        <span className="small muted">{open ? 'Gizle ▲' : 'Göster ▼'}</span>
      </button>
      {open && (
        <>
          <ul className="list">
            {shown.map((r) => (
              <li key={r.id} className="tap" onClick={() => go(r.go)}>
                <span aria-hidden>{r.icon}</span>
                <span className="grow small">{r.text}</span>
                {r.closed && (
                  <button
                    type="button"
                    className="btn small ghost"
                    onClick={(e) => {
                      e.stopPropagation();
                      kapali(r);
                    }}
                  >
                    {s.cfg.shops.find((x) => x.id === r.closed!.shopId)?.pazar ? 'Satış yok' : 'Kapalıydı'}
                  </button>
                )}
                <span className="muted" aria-hidden>
                  ›
                </span>
              </li>
            ))}
          </ul>
          {list.length > SHOW && (
            <button type="button" className="btn block ghost small" onClick={() => setAll(!all)}>
              {all ? 'Daha az göster' : `Hepsini göster (${list.length})`}
            </button>
          )}
        </>
      )}
    </div>
  );
}

/** Alttaki “Dükkanlar” düğmesinde küçük sayı */
export function useReminderCount() {
  return useReminders().length;
}
