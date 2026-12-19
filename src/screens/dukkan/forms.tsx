import { useState } from 'react';
import { GENEL } from '../../data/defaults';
import { removeDoc, saveEmployee, saveExpense, savePayment, saveSale } from '../../data/ops';
import { useShop } from '../../data/shop';
import type { Employee, Expense, Payment, PayKind, Sale } from '../../data/types';
import { PAY_KINDS } from '../../data/types';
import { num, parseNum, round2, round3, tl, toInput } from '../../lib/format';
import { Chips, DateField, Field, NumInput } from '../../ui/bits';
import { IconPlus } from '../../ui/Icons';
import { Sheet } from '../../ui/Sheet';
import { toast } from '../../ui/toast';

function useMe() {
  const s = useShop();
  return s.me ?? { id: s.uid, name: 'Bilinmeyen' };
}

function ErrorBox({ err }: { err: string | null }) {
  return err ? (
    <div className="card badbox small" style={{ margin: '4px 0 0' }}>
      {err}
    </div>
  ) : null;
}

const okNum = (n: number) => Number.isFinite(n) && n >= 0;

// ---------------------------------------------------------------- Satış
export function SaleForm({ prev, onClose, shop, day }: { prev: Sale | null; onClose: () => void; shop?: string; day?: string }) {
  const s = useShop();
  const me = useMe();
  const [date, setDate] = useState(prev?.date ?? day ?? s.today);
  const [shopId, setShopId] = useState(prev?.shopId ?? shop ?? s.me?.shopId ?? s.cfg.shops[0]?.id ?? '');
  const [cash, setCash] = useState(toInput(prev?.cash));
  const [card, setCard] = useState(toInput(prev?.card));
  const [transfer, setTransfer] = useState(toInput(prev?.transfer));
  const [credit, setCredit] = useState(toInput(prev?.credit));
  const [note, setNote] = useState(prev?.closed ? '' : (prev?.note ?? ''));
  const [lines, setLines] = useState(
    (prev?.lines ?? []).map((l) => ({ productId: l.productId, qty: toInput(l.qty), amount: toInput(l.amount) })),
  );
  const [err, setErr] = useState<string | null>(null);
  const vals = [cash, card, transfer, credit].map(parseNum);
  const bad = vals.some((v) => !okNum(v));
  const total = bad ? NaN : round2(vals.reduce((a, b) => a + b, 0));
  const products = s.cfg.products.filter((p) => !p.hidden);

  const save = () => {
    if (bad) return setErr('Tutarları kontrol edin. Örnek: 12500 ya da 12.500,50');
    if (!(total > 0)) return setErr('En az bir tutar girin.');
    if (!shopId) return setErr('Dükkan seçin.');
    const ls = lines
      .map((l) => ({ productId: l.productId, qty: parseNum(l.qty), amount: parseNum(l.amount) }))
      .filter((l) => l.productId && (l.qty || l.amount));
    if (ls.some((l) => !okNum(l.qty) || !okNum(l.amount))) return setErr('Ürün satırlarındaki sayıları kontrol edin.');
    // Dükkan sekmesinde her gün için tek satış kaydı var: aynı gün tekrar girilirse o kayıt düzeltilir
    const same = prev ? null : (s.sales.find((x) => x.shopId === shopId && x.date === date) ?? null);
    if (same && !confirm(same.closed ? `${s.shopName(shopId)} bu gün “kapalı” diye işaretlenmiş. Satış girilsin mi?` : `${s.shopName(shopId)} için bu günün satışı zaten girilmiş (${tl(same.total)}). Yeni tutarla değiştirilsin mi?`)) return;
    saveSale(me, prev ?? same, {
      date,
      shopId,
      cash: vals[0],
      card: vals[1],
      transfer: vals[2],
      credit: vals[3],
      total,
      lines: ls.length ? ls.map((l) => ({ ...l, qty: round3(l.qty), amount: round2(l.amount) })) : undefined,
      note,
    });
    toast(prev ? 'Satış güncellendi' : `Satış kaydedildi: ${tl(total)}`);
    onClose();
  };
  const del = () => {
    if (prev && confirm('Bu satış kaydı silinsin mi?')) {
      removeDoc('sales', prev.id);
      toast('Satış silindi');
      onClose();
    }
  };

  return (
    <Sheet
      title={prev ? 'Satışı düzenle' : 'Satış gir'}
      onClose={onClose}
      footer={
        <>
          {prev && (
            <button className="btn danger" onClick={del}>
              Sil
            </button>
          )}
          <button className="btn primary" onClick={save}>
            Kaydet
          </button>
        </>
      }
    >
      <DateField value={date} onChange={setDate} />
      <Field label="Dükkan">
        <select value={shopId} onChange={(e) => setShopId(e.target.value)}>
          {s.cfg.shops.map((x) => (
            <option key={x.id} value={x.id}>
              {x.name}
            </option>
          ))}
        </select>
      </Field>
      <div className="grid2">
        <Field label="Nakit">
          <NumInput money value={cash} onChange={setCash} />
        </Field>
        <Field label="POS (kart)">
          <NumInput money value={card} onChange={setCard} />
        </Field>
        {/* Havale ve veresiye artık kullanılmıyor; eski kayıtlarda tutar varsa düzeltilebilsin diye görünür. */}
        {parseNum(transfer) ? (
          <Field label="Havale / EFT (eski)">
            <NumInput money value={transfer} onChange={setTransfer} />
          </Field>
        ) : null}
        {parseNum(credit) ? (
          <Field label="Veresiye (eski)">
            <NumInput money value={credit} onChange={setCredit} />
          </Field>
        ) : null}
      </div>
      <div className="card tint row between" style={{ margin: '10px 0 14px' }}>
        <span className="b">Toplam satış</span>
        <span className="hero">{Number.isNaN(total) ? '—' : tl(total)}</span>
      </div>

      <details open={lines.length > 0} style={{ marginBottom: 14 }}>
        <summary className="b" style={{ minHeight: 40, cursor: 'pointer' }}>
          Ürün detayı (isteğe bağlı: kaç kilo ne satıldı)
        </summary>
        {lines.map((l, i) => (
          <div key={i} className="row" style={{ gap: 6, marginTop: 8 }}>
            <select
              style={{ flex: 2 }}
              value={l.productId}
              onChange={(e) => setLines(lines.map((x, j) => (j === i ? { ...x, productId: e.target.value } : x)))}
            >
              <option value="">Ürün…</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
            <div style={{ flex: 1 }}>
              <NumInput value={l.qty} placeholder={s.unitOf(l.productId)} onChange={(v) => setLines(lines.map((x, j) => (j === i ? { ...x, qty: v } : x)))} />
            </div>
            <div style={{ flex: 1.3 }}>
              <NumInput money value={l.amount} onChange={(v) => setLines(lines.map((x, j) => (j === i ? { ...x, amount: v } : x)))} />
            </div>
          </div>
        ))}
        <button type="button" className="btn small ghost" style={{ marginTop: 6 }} onClick={() => setLines([...lines, { productId: '', qty: '', amount: '' }])}>
          <IconPlus /> Ürün satırı ekle
        </button>
      </details>

      <Field label="Not">
        <textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="ör. akşam kasası" />
      </Field>
      <ErrorBox err={err} />
    </Sheet>
  );
}

// ---------------------------------------------------------------- Masraf
export function ExpenseForm({ prev, onClose, shop, day, cat: cat0 }: { prev: Expense | null; onClose: () => void; shop?: string; day?: string; cat?: string }) {
  const s = useShop();
  const me = useMe();
  const [date, setDate] = useState(prev?.date ?? day ?? s.today);
  const [shopId, setShopId] = useState(prev?.shopId ?? shop ?? s.me?.shopId ?? GENEL);
  // Yeni masrafta tür seçili gelmez: unutulup yanlışlıkla "Kira" yazılmasın
  const [cat, setCat] = useState(prev?.cat ?? cat0 ?? '');
  const [amount, setAmount] = useState(toInput(prev?.amount));
  const [note, setNote] = useState(prev?.note ?? '');
  const [err, setErr] = useState<string | null>(null);
  const cats = !cat || s.cfg.expenseCats.includes(cat) ? s.cfg.expenseCats : [...s.cfg.expenseCats, cat];

  const save = () => {
    const a = parseNum(amount);
    if (!okNum(a) || a === 0) return setErr('Tutarı girin. Örnek: 1500 ya da 1.500,50');
    if (!cat) return setErr('Masrafın türünü seçin (Buz, Mazot, Kira…).');
    saveExpense(me, prev, { date, shopId, cat, amount: round2(a), note });
    toast(prev ? 'Masraf güncellendi' : `Masraf kaydedildi: ${tl(a)}`);
    onClose();
  };
  const del = () => {
    if (prev && confirm('Bu masraf silinsin mi?')) {
      removeDoc('expenses', prev.id);
      toast('Masraf silindi');
      onClose();
    }
  };
  return (
    <Sheet
      title={prev ? 'Masrafı düzenle' : cat0 === 'Personel' ? 'Personel ödemesi' : 'Masraf gir'}
      onClose={onClose}
      footer={
        <>
          {prev && (
            <button className="btn danger" onClick={del}>
              Sil
            </button>
          )}
          <button className="btn primary" onClick={save}>
            Kaydet
          </button>
        </>
      }
    >
      <DateField value={date} onChange={setDate} />
      <Field label="Tutar">
        <NumInput money value={amount} onChange={setAmount} />
      </Field>
      <Field label="Kategori">
        <Chips options={cats} value={cat} onChange={setCat} />
      </Field>
      {/* Bir dükkanın Masraf sekmesinden açıldıysa masraf o dükkanındır; ayrıca sorulmaz */}
      {!shop && (
        <Field label="Hangi dükkanın masrafı?">
          <select value={shopId} onChange={(e) => setShopId(e.target.value)}>
            <option value={GENEL}>Genel (tüm işletme)</option>
            {s.cfg.shops.map((x) => (
              <option key={x.id} value={x.id}>
                {x.name}
              </option>
            ))}
          </select>
        </Field>
      )}
      <Field label="Açıklama">
        <textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder={cat === 'Personel' ? 'Kime, ne için? (ör. Ahmet – maaş)' : 'ör. Samsun dönüşü mazot'} />
      </Field>
      <ErrorBox err={err} />
    </Sheet>
  );
}

// ---------------------------------------------------------------- Personel ödemesi
export function PaymentForm({ prev, empId, onClose, day }: { prev: Payment | null; empId?: string; onClose: () => void; day?: string }) {
  const s = useShop();
  const me = useMe();
  const emps = s.employees.filter((e) => e.active || e.id === (prev?.empId ?? empId));
  const [emp, setEmp] = useState(prev?.empId ?? empId ?? emps[0]?.id ?? '');
  const [kind, setKind] = useState<PayKind>(prev?.kind ?? 'maas');
  const [date, setDate] = useState(prev?.date ?? day ?? s.today);
  const [amount, setAmount] = useState(toInput(prev?.amount));
  const [note, setNote] = useState(prev?.note ?? '');
  const [err, setErr] = useState<string | null>(null);
  const save = () => {
    const a = parseNum(amount);
    if (!emp) return setErr('Çalışan seçin. Önce Personel bölümünden çalışan ekleyin.');
    if (!okNum(a) || a === 0) return setErr('Tutarı girin.');
    savePayment(me, prev, { date, empId: emp, kind, amount: round2(a), note });
    toast(prev ? 'Ödeme güncellendi' : `Ödeme kaydedildi: ${tl(a)}`);
    onClose();
  };
  const del = () => {
    if (prev && confirm('Bu ödeme silinsin mi?')) {
      removeDoc('payments', prev.id);
      toast('Ödeme silindi');
      onClose();
    }
  };
  return (
    <Sheet
      title={prev ? 'Ödemeyi düzenle' : 'Personel ödemesi'}
      onClose={onClose}
      footer={
        <>
          {prev && (
            <button className="btn danger" onClick={del}>
              Sil
            </button>
          )}
          <button className="btn primary" onClick={save}>
            Kaydet
          </button>
        </>
      }
    >
      <Field label="Çalışan">
        <select value={emp} onChange={(e) => setEmp(e.target.value)}>
          {emps.length === 0 && <option value="">Henüz çalışan yok</option>}
          {emps.map((e) => (
            <option key={e.id} value={e.id}>
              {e.name}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Ödeme türü">
        <div className="chips">
          {PAY_KINDS.map((k) => (
            <button key={k.id} type="button" className={k.id === kind ? 'on' : ''} onClick={() => setKind(k.id)}>
              {k.label}
            </button>
          ))}
        </div>
      </Field>
      <Field label="Tutar">
        <NumInput money value={amount} onChange={setAmount} />
      </Field>
      <DateField value={date} onChange={setDate} />
      <Field label="Not">
        <textarea value={note} onChange={(e) => setNote(e.target.value)} />
      </Field>
      <ErrorBox err={err} />
    </Sheet>
  );
}

// ---------------------------------------------------------------- Çalışan
export function EmployeeForm({ prev, onClose }: { prev: Employee | null; onClose: () => void }) {
  const s = useShop();
  const me = useMe();
  const [name, setName] = useState(prev?.name ?? '');
  const [shopId, setShopId] = useState(prev?.shopId ?? s.cfg.shops[0]?.id ?? '');
  const [salary, setSalary] = useState(toInput(prev?.salary));
  const [phone, setPhone] = useState(prev?.phone ?? '');
  const [start, setStart] = useState(prev?.start ?? '');
  const [active, setActive] = useState(prev?.active ?? true);
  const [note, setNote] = useState(prev?.note ?? '');
  const [err, setErr] = useState<string | null>(null);
  const save = () => {
    const sal = parseNum(salary);
    if (!name.trim()) return setErr('Adı girin.');
    if (!okNum(sal)) return setErr('Maaşı kontrol edin.');
    saveEmployee(me, prev, { name, shopId, salary: round2(sal), phone, start, active, note });
    toast(prev ? 'Çalışan güncellendi' : 'Çalışan eklendi');
    onClose();
  };
  const del = () => {
    if (prev && confirm(`${prev.name} tamamen silinsin mi? (İşten ayrıldıysa silmek yerine "Çalışıyor" işaretini kaldırmanız önerilir.)`)) {
      removeDoc('employees', prev.id);
      toast('Çalışan silindi');
      onClose();
    }
  };
  return (
    <Sheet
      title={prev ? 'Çalışanı düzenle' : 'Çalışan ekle'}
      onClose={onClose}
      footer={
        <>
          {prev && (
            <button className="btn danger" onClick={del}>
              Sil
            </button>
          )}
          <button className="btn primary" onClick={save}>
            Kaydet
          </button>
        </>
      }
    >
      <Field label="Adı soyadı">
        <input value={name} onChange={(e) => setName(e.target.value)} />
      </Field>
      <Field label="Dükkanı">
        <select value={shopId} onChange={(e) => setShopId(e.target.value)}>
          <option value="">Genel</option>
          {s.cfg.shops.map((x) => (
            <option key={x.id} value={x.id}>
              {x.name}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Aylık maaş (net)">
        <NumInput money value={salary} onChange={setSalary} />
      </Field>
      <div className="grid2">
        <Field label="Telefon">
          <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
        </Field>
        <Field label="İşe giriş">
          <input type="date" value={start} onChange={(e) => setStart(e.target.value)} />
        </Field>
      </div>
      <label className="check">
        <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} /> Çalışıyor
      </label>
      <Field label="Not">
        <textarea value={note} onChange={(e) => setNote(e.target.value)} />
      </Field>
      <ErrorBox err={err} />
    </Sheet>
  );
}
