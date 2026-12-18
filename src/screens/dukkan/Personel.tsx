import { useMemo, useState } from 'react';
import { useMonthData } from '../../data/month';
import { useShop } from '../../data/shop';
import type { Employee, Payment } from '../../data/types';
import { PAY_KINDS } from '../../data/types';
import { addMonths, dayLabel, monthKey, monthName } from '../../lib/dates';
import { sum, tl } from '../../lib/format';
import { Empty, PendingTag } from '../../ui/bits';
import { IconChevron, IconPlus } from '../../ui/Icons';
import { Sheet } from '../../ui/Sheet';
import { EmployeeForm, PaymentForm } from './forms';

export function Personel() {
  const s = useShop();
  const [ym, setYm] = useState(monthKey(s.today));
  const md = useMonthData(ym);
  const pays = useMemo(() => (md.data?.payments ?? []).filter((p) => p.date >= md.start && p.date <= md.end), [md.data, md.start, md.end]);
  const [empForm, setEmpForm] = useState<Employee | 'new' | null>(null);
  const [payForm, setPayForm] = useState<{ prev: Payment | null; empId?: string } | null>(null);
  const [detail, setDetail] = useState<string | null>(null);
  const isCurrent = ym === monthKey(s.today);
  const emps = [...s.employees].sort((a, b) => Number(b.active) - Number(a.active) || a.name.localeCompare(b.name, 'tr'));
  const shown = emps.filter((e) => e.active || pays.some((p) => p.empId === e.id));
  const detailEmp = s.employees.find((e) => e.id === detail);

  return (
    <div>
      <div className="btns" style={{ margin: '4px 12px 0' }}>
        <button className="btn primary" onClick={() => setPayForm({ prev: null })}>
          <IconPlus /> Ödeme gir
        </button>
        <button className="btn" onClick={() => setEmpForm('new')}>
          <IconPlus /> Çalışan ekle
        </button>
      </div>

      <div className="card">
        <div className="row between">
          <button className="icon-btn" aria-label="Önceki ay" onClick={() => setYm(addMonths(ym, -1))} style={{ transform: 'scaleX(-1)' }}>
            <IconChevron />
          </button>
          <div style={{ textAlign: 'center' }}>
            <h2 style={{ margin: 0 }}>{monthName(ym)}</h2>
            <div className="small muted">
              Toplam personel gideri: <b className="num">{tl(sum(pays, (p) => p.amount))}</b>
            </div>
          </div>
          <button className="icon-btn" aria-label="Sonraki ay" disabled={isCurrent} onClick={() => setYm(addMonths(ym, 1))} style={{ opacity: isCurrent ? 0.3 : 1 }}>
            <IconChevron />
          </button>
        </div>
        {md.loading && <div className="small muted">Yükleniyor…</div>}
      </div>

      {shown.length === 0 && <Empty>Henüz çalışan eklenmedi.</Empty>}
      {shown.map((e) => {
        const mine = pays.filter((p) => p.empId === e.id);
        const salaryPaid = sum(
          mine.filter((p) => p.kind === 'maas' || p.kind === 'avans'),
          (p) => p.amount,
        );
        const advance = sum(
          mine.filter((p) => p.kind === 'avans'),
          (p) => p.amount,
        );
        const extra = sum(
          mine.filter((p) => p.kind !== 'maas' && p.kind !== 'avans'),
          (p) => p.amount,
        );
        const left = e.salary - salaryPaid;
        return (
          <div key={e.id} className="card tap" onClick={() => setDetail(e.id)}>
            <div className="row between">
              <div>
                <div className="b">
                  {e.name} {!e.active && <span className="tag">ayrıldı</span>}
                </div>
                <div className="small muted">
                  {e.shopId ? s.shopName(e.shopId) : 'Genel'} · Maaş {tl(e.salary)}
                </div>
              </div>
              <div className="right">
                <div className="small muted">Bu ay ödenen</div>
                <div className="amt">{tl(salaryPaid + extra)}</div>
              </div>
            </div>
            <div className="small" style={{ marginTop: 6 }}>
              {advance > 0 && <span>Avans: {tl(advance)} · </span>}
              {e.salary > 0 &&
                (left > 0 ? (
                  <span>
                    Kalan maaş: <b>{tl(left)}</b>
                  </span>
                ) : (
                  <span className="pos">Maaş tamamlandı{left < 0 ? ` (${tl(-left)} fazla)` : ''}</span>
                ))}
            </div>
          </div>
        );
      })}

      {detailEmp && (
        <Sheet
          title={detailEmp.name}
          onClose={() => setDetail(null)}
          footer={
            <>
              <button className="btn" onClick={() => setEmpForm(detailEmp)}>
                Bilgileri düzenle
              </button>
              <button className="btn primary" onClick={() => setPayForm({ prev: null, empId: detailEmp.id })}>
                Ödeme gir
              </button>
            </>
          }
        >
          <div className="kv">
            <span>Dükkan</span>
            <span className="v">{detailEmp.shopId ? s.shopName(detailEmp.shopId) : 'Genel'}</span>
            <span>Aylık maaş</span>
            <span className="v">{tl(detailEmp.salary)}</span>
            {detailEmp.phone && (
              <>
                <span>Telefon</span>
                <a className="v" href={`tel:${detailEmp.phone}`}>
                  {detailEmp.phone}
                </a>
              </>
            )}
            {detailEmp.start && (
              <>
                <span>İşe giriş</span>
                <span className="v">{dayLabel(detailEmp.start, s.today)}</span>
              </>
            )}
          </div>
          {detailEmp.note && <p className="small">{detailEmp.note}</p>}
          <h3 style={{ marginTop: 16 }}>{monthName(ym)} ödemeleri</h3>
          {pays.filter((p) => p.empId === detailEmp.id).length === 0 ? (
            <Empty>Bu ay ödeme yok.</Empty>
          ) : (
            <ul className="list">
              {pays
                .filter((p) => p.empId === detailEmp.id)
                .sort((a, b) => b.date.localeCompare(a.date))
                .map((p) => (
                  <li key={p.id} className="tap" onClick={() => setPayForm({ prev: p })}>
                    <div className="grow">
                      <div>{PAY_KINDS.find((k) => k.id === p.kind)?.label}</div>
                      <div className="small muted">
                        {dayLabel(p.date, s.today)} · {p.by}
                        {p.note ? ` · ${p.note}` : ''} <PendingTag show={p._pending} />
                      </div>
                    </div>
                    <span className="amt">{tl(p.amount)}</span>
                  </li>
                ))}
            </ul>
          )}
        </Sheet>
      )}
      {empForm && <EmployeeForm prev={empForm === 'new' ? null : empForm} onClose={() => setEmpForm(null)} />}
      {payForm && <PaymentForm prev={payForm.prev} empId={payForm.empId} onClose={() => setPayForm(null)} />}
    </div>
  );
}
