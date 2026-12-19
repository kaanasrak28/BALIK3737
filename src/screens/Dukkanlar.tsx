import { useMemo, useRef, useState } from 'react';
import { removeDoc, saveConfig, saveSale } from '../data/ops';
import { useShop, useShopData } from '../data/shop';
import { PAY_KINDS, type Expense, type Move, type Payment, type Sale } from '../data/types';
import { camHref } from '../lib/camera';
import { addDays, dayShort, longDate, monthKey, monthName, shortDate } from '../lib/dates';
import { parseNum, round2, sum, tl, toInput } from '../lib/format';
import { useLocalState } from '../lib/local';
import { resizePhoto } from '../lib/photo';
import { Empty, NumInput, Seg } from '../ui/bits';
import { toast } from '../ui/toast';
import { Dukkan } from './dukkan/Dukkan';
import { ExpenseForm, PaymentForm } from './dukkan/forms';
import { AlimForm } from './stok/AlimForm';
import { FishPic } from '../ui/FishPic';

type Sub = 'satis' | 'mal' | 'masraf';
const DAYS = 14;

/** Dükkanlar: her dükkanın fotoğrafı, kamerası, günlük satışı (nakit / POS) ve gelen malı. */
export function Dukkanlar() {
  const s = useShopData();
  const [shopPref, setShop] = useLocalState<string>('dk-shop', s.me?.shopId ?? '');
  const shop = s.cfg.shops.find((x) => x.id === shopPref) ?? s.cfg.shops[0];
  const [sub, setSub] = useLocalState<Sub>('dk-sub', 'satis');
  const [rapor, setRapor] = useState(false);
  if (!shop) return <Empty>Ayarlar'dan dükkan ekleyin.</Empty>;

  return (
    <div>
      {s.cfg.shops.length > 1 && (
        <div className="subtabs">
          <Seg options={s.cfg.shops.map((x) => ({ id: x.id, label: x.name }))} value={shop.id} onChange={setShop} />
        </div>
      )}
      <ShopHero id={shop.id} />
      <div className="subtabs nostick">
        <Seg
          options={[
            { id: 'satis' as Sub, label: '💵 Satış' },
            { id: 'mal' as Sub, label: '🐟 Gelen mal' },
            { id: 'masraf' as Sub, label: '🧾 Masraf' },
          ]}
          value={sub}
          onChange={setSub}
        />
      </div>
      {sub === 'satis' && <Satislar shopId={shop.id} />}
      {sub === 'mal' && <GelenMal shopId={shop.id} />}
      {sub === 'masraf' && <Masraflar shopId={shop.id} />}

      <div style={{ margin: '18px 12px 8px' }}>
        <button className="btn block" onClick={() => setRapor(!rapor)}>
          📊 {rapor ? 'Raporu kapat' : 'Rapor, masraf ve personel'}
        </button>
      </div>
      {rapor && <Dukkan />}
    </div>
  );
}

function ShopHero({ id }: { id: string }) {
  const s = useShop();
  const shop = s.cfg.shops.find((x) => x.id === id)!;
  const file = useRef<HTMLInputElement>(null);
  const setPhoto = async (f: File) => {
    try {
      const photo = await resizePhoto(f, 900, 0.7);
      saveConfig({ ...s.cfg, shops: s.cfg.shops.map((x) => (x.id === id ? { ...x, photo } : x)) });
      toast('Fotoğraf kaydedildi');
    } catch {
      toast('Fotoğraf okunamadı');
    }
  };
  return (
    <div className="shophero">
      <button type="button" className="pic" onClick={() => file.current?.click()} aria-label="Dükkan fotoğrafını değiştir">
        {shop.photo ? <img src={shop.photo} alt={shop.name} /> : <span className="ph">📷 Dükkan fotoğrafı koy</span>}
        <span className="name">{shop.name}</span>
        {shop.photo && <span className="chg">📷 Değiştir</span>}
      </button>
      <input
        ref={file}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (f) void setPhoto(f);
        }}
      />
      {shop.cam && (
        <a className="btn primary block cambtn" href={camHref(shop.cam)} target="_blank" rel="noopener noreferrer">
          📹 Kamerayı aç
        </a>
      )}
    </div>
  );
}

function DayTabs({ days, value, onChange, today, mark }: { days: string[]; value: string; onChange: (d: string) => void; today: string; mark?: (d: string) => boolean }) {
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

function Satislar({ shopId }: { shopId: string }) {
  const s = useShop();
  const days = useMemo(() => Array.from({ length: DAYS }, (_, i) => addDays(s.today, -i)), [s.today]);
  const [day, setDay] = useState(s.today);
  const mine = s.sales.filter((x) => x.shopId === shopId);
  const of = (d: string) => mine.filter((x) => x.date === d);
  return (
    <div>
      <DayTabs days={days} value={day} onChange={setDay} today={s.today} mark={(d) => of(d).length > 0} />
      <SaleDay key={`${shopId}-${day}`} shopId={shopId} day={day} list={of(day)} />
      <div className="card" style={{ paddingTop: 4, paddingBottom: 4 }}>
        <div className="row between small muted" style={{ padding: '8px 0' }}>
          <span>Son günler</span>
          <span>Nakit · POS · Toplam</span>
        </div>
        <ul className="list">
          {days.slice(0, 7).map((d) => {
            const xs = of(d);
            return (
              <li key={d} className="tap" onClick={() => setDay(d)}>
                <span className="grow">{dayShort(d, s.today)} <span className="muted small">{shortDate(d)}</span></span>
                <span className="small muted num">
                  {xs.length ? `${tl(sum(xs, (x) => x.cash))} · ${tl(sum(xs, (x) => x.card))}` : '—'}
                </span>
                <span className="amt">{xs.length ? tl(sum(xs, (x) => x.total)) : ''}</span>
              </li>
            );
          })}
        </ul>
        <div className="row between" style={{ padding: '10px 0', borderTop: '1px solid var(--line-2)' }}>
          <span>{monthName(monthKey(s.today))} toplamı</span>
          <b className="num">{tl(sum(mine.filter((x) => monthKey(x.date) === monthKey(s.today)), (x) => x.total))}</b>
        </div>
      </div>
    </div>
  );
}

function SaleDay({ shopId, day, list }: { shopId: string; day: string; list: Sale[] }) {
  const s = useShop();
  const prev = list[0] ?? null;
  const [cash, setCash] = useState(toInput(prev?.cash));
  const [card, setCard] = useState(toInput(prev?.card));
  const c = parseNum(cash);
  const k = parseNum(card);
  const bad = [c, k].some((v) => !Number.isFinite(v) || v < 0);
  // Toplam yalnızca nakit + POS. (Eski kayıtlardaki havale/veresiye kaydedince sıfırlanır.)
  const total = bad ? NaN : round2(c + k);
  const changed = !prev || c !== prev.cash || k !== prev.card || total !== prev.total;
  const save = () => {
    if (bad) return toast('Tutarı kontrol edin. Örnek: 12500');
    if (!prev && !(total > 0)) return toast('Nakit ya da POS tutarı girin');
    if (prev && !(total > 0)) {
      for (const x of list) removeDoc('sales', x.id);
      setCash('');
      setCard('');
      return toast(`${longDate(day)} satışı silindi`);
    }
    const me = s.me ?? { id: s.uid, name: 'Bilinmeyen' };
    saveSale(me, prev, {
      date: day,
      shopId,
      cash: c,
      card: k,
      transfer: 0,
      credit: 0,
      total,
      lines: prev?.lines,
      note: prev?.note ?? '',
    });
    toast(`${longDate(day)}: ${tl(total)} kaydedildi`);
  };
  return (
    <div className="card saleday">
      <h2>{longDate(day)}</h2>
      <div className="grid2">
        <label className="fld">
          <span>💵 Nakit</span>
          <NumInput money value={cash} onChange={setCash} />
        </label>
        <label className="fld">
          <span>💳 POS</span>
          <NumInput money value={card} onChange={setCard} />
        </label>
      </div>
      <div className="row between" style={{ margin: '12px 0' }}>
        <span className="b">Toplam</span>
        <span className="hero">{Number.isNaN(total) ? '—' : tl(total)}</span>
      </div>
      <button className="btn primary block" disabled={!changed} onClick={save}>
        {prev ? (changed ? 'Değişikliği kaydet' : '✓ Kaydedildi') : 'Kaydet'}
      </button>
      {prev && (
        <div className="tiny muted" style={{ marginTop: 8 }}>
          Giren: {prev.updatedBy ?? prev.by}
          {list.length > 1 ? ` · bu gün için ${list.length} kayıt var, toplamı ${tl(sum(list, (x) => x.total))}` : ''}
        </div>
      )}
    </div>
  );
}

function GelenMal({ shopId }: { shopId: string }) {
  const s = useShop();
  const days = useMemo(() => Array.from({ length: DAYS }, (_, i) => addDays(s.today, -i)), [s.today]);
  const [day, setDay] = useState(s.today);
  const [add, setAdd] = useState(false);
  const [photoFor, setPhotoFor] = useState<string | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const mine = s.moves.filter((m) => m.to === shopId && (m.type === 'sevk' || m.type === 'alim'));
  const of = (d: string) => mine.filter((m) => m.date === d);
  const list = of(day);
  // Aynı balık tek kare: o gün bu dükkana toplam kaç kasa indi
  const tiles = useMemo(() => {
    const m = new Map<string, Move[]>();
    for (const x of list) m.set(x.productId, [...(m.get(x.productId) ?? []), x]);
    return [...m.entries()].map(([pid, xs]) => ({ pid, xs, qty: round2(sum(xs, (x) => x.qty)) })).sort((a, b) => b.qty - a.qty);
  }, [list]);
  const from = (m: Move) => (m.type === 'sevk' ? s.placeName(m.from) : (m.source ?? 'Hal'));
  const setPhoto = async (f: File) => {
    if (!photoFor) return;
    try {
      const photo = await resizePhoto(f, 240, 0.65);
      saveConfig({ ...s.cfg, products: s.cfg.products.map((p) => (p.id === photoFor ? { ...p, photo } : p)) });
      toast('Balık fotoğrafı kaydedildi');
    } catch {
      toast('Fotoğraf okunamadı');
    }
    setPhotoFor(null);
  };
  return (
    <div>
      <div style={{ margin: '10px 12px 0' }}>
        <button className="btn primary block big" onClick={() => setAdd(true)}>
          ➕ Mal ekle
        </button>
      </div>
      <DayTabs days={days} value={day} onChange={setDay} today={s.today} mark={(d) => of(d).length > 0} />
      <div className="row between" style={{ margin: '12px 16px 4px' }}>
        <b>{longDate(day)}</b>
        {sum(list, (m) => m.total ?? 0) > 0 && <span className="total-pill">{tl(sum(list, (m) => m.total ?? 0))}</span>}
      </div>
      {tiles.length === 0 && <Empty>Bu gün bu dükkana mal inmedi.</Empty>}
      <div className="fishgrid">
        {tiles.map((t) => {
          const p = s.cfg.products.find((x) => x.id === t.pid) ?? { id: t.pid, name: s.productName(t.pid), unit: 'kasa' as const };
          return (
            <div key={t.pid} className="fishtile">
              <FishPic p={p} />
              <button
                type="button"
                className="setpic"
                aria-label={`${p.name} fotoğrafı koy`}
                onClick={() => {
                  setPhotoFor(p.id);
                  file.current?.click();
                }}
              >
                📷
              </button>
              <div className="nm">{p.name}</div>
              <div className="qt">
                {String(t.qty).replace('.', ',')} <small>{s.unitOf(t.pid)}</small>
              </div>
              <div className="fr">
                {[...new Set(t.xs.map(from))].join(', ')}
                {t.xs.some((x) => x.price) ? ` · ${tl(t.xs.find((x) => x.price)!.price!)}/${s.unitOf(t.pid)}` : ''}
              </div>
            </div>
          );
        })}
      </div>
      <input
        ref={file}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (f) void setPhoto(f);
          else setPhotoFor(null);
        }}
      />
      <p className="tiny muted" style={{ margin: '8px 16px 0' }}>
        "Mal ekle" ile girilen ve depodan bu dükkana çıkan mallar burada görünür. Balığın resmini değiştirmek için 📷'ya dokunun.
      </p>
      {add && <AlimForm to={shopId} onClose={() => setAdd(false)} />}
    </div>
  );
}

function Masraflar({ shopId }: { shopId: string }) {
  const s = useShop();
  const days = useMemo(() => Array.from({ length: DAYS }, (_, i) => addDays(s.today, -i)), [s.today]);
  const [day, setDay] = useState(s.today);
  const [form, setForm] = useState<{ k: 'exp'; prev: Expense | null } | { k: 'pay'; prev: Payment | null } | null>(null);
  // Personel ödemeleri: bu dükkanın personeli ve dükkanı belirtilmemiş olanlar
  const empIds = new Set(s.employees.filter((e) => !e.shopId || e.shopId === shopId).map((e) => e.id));
  const exps = (d: string) => s.expenses.filter((x) => x.shopId === shopId && x.date === d);
  const pays = (d: string) => s.payments.filter((x) => empIds.has(x.empId) && x.date === d);
  const total = (d: string) => sum(exps(d), (x) => x.amount) + sum(pays(d), (x) => x.amount);
  const ex = exps(day);
  const py = pays(day);
  const ym = monthKey(s.today);
  const monthTotal =
    sum(s.expenses.filter((x) => x.shopId === shopId && monthKey(x.date) === ym), (x) => x.amount) +
    sum(s.payments.filter((x) => empIds.has(x.empId) && monthKey(x.date) === ym), (x) => x.amount);
  const empName = (id: string) => s.employees.find((e) => e.id === id)?.name ?? 'Personel';
  const kindName = (k: string) => PAY_KINDS.find((x) => x.id === k)?.label ?? k;
  return (
    <div>
      <div className="bigbtns" style={{ marginTop: 10 }}>
        <button className="btn primary big" onClick={() => setForm({ k: 'exp', prev: null })}>
          <span className="e">🧾</span> Masraf ekle
        </button>
        <button className="btn big" onClick={() => (s.employees.some((e) => e.active) ? setForm({ k: 'pay', prev: null }) : toast('Önce Rapor → Personel bölümünden personel ekleyin.', 'info'))}>
          <span className="e">👷</span> Personel ödemesi
        </button>
      </div>
      <DayTabs days={days} value={day} onChange={setDay} today={s.today} mark={(d) => total(d) > 0} />
      <div className="card" style={{ paddingTop: 6, paddingBottom: 6 }}>
        <div className="row between" style={{ padding: '6px 0' }}>
          <h2 style={{ margin: 0 }}>{longDate(day)}</h2>
          {total(day) > 0 && <span className="total-pill">{tl(total(day))}</span>}
        </div>
        {ex.length + py.length === 0 && <Empty>Bu gün masraf girilmedi.</Empty>}
        <ul className="list">
          {ex.map((x) => (
            <li key={x.id} className="tap" onClick={() => setForm({ k: 'exp', prev: x })}>
              <span className="grow">
                <b>{x.cat}</b>
                <div className="tiny muted">{[x.note, x.by].filter(Boolean).join(' · ')}</div>
              </span>
              <span className="amt">{tl(x.amount)}</span>
            </li>
          ))}
          {py.map((x) => (
            <li key={x.id} className="tap" onClick={() => setForm({ k: 'pay', prev: x })}>
              <span className="grow">
                <b>👷 {empName(x.empId)}</b>
                <div className="tiny muted">{[kindName(x.kind), x.note, x.by].filter(Boolean).join(' · ')}</div>
              </span>
              <span className="amt">{tl(x.amount)}</span>
            </li>
          ))}
        </ul>
        <div className="row between" style={{ padding: '10px 0', borderTop: '1px solid var(--line-2)' }}>
          <span>{monthName(ym)} masrafı</span>
          <b className="num">{tl(monthTotal)}</b>
        </div>
      </div>
      {form?.k === 'exp' && <ExpenseForm prev={form.prev} shop={shopId} day={day} onClose={() => setForm(null)} />}
      {form?.k === 'pay' && <PaymentForm prev={form.prev} day={day} onClose={() => setForm(null)} />}
    </div>
  );
}
