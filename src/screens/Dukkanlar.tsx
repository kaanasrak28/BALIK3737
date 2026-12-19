import { useMemo, useRef, useState } from 'react';
import { removeDoc, saveConfig, saveCount, saveSale } from '../data/ops';
import { useShop, useShopData } from '../data/shop';
import { PAY_KINDS, type Count, type Expense, type Move, type Payment, type Sale } from '../data/types';
import { camHref } from '../lib/camera';
import { addDays, dayShort, longDate, monthKey, monthName, shortDate } from '../lib/dates';
import { num, parseNum, round2, round3, sum, tl, toInput } from '../lib/format';
import { useLocalState } from '../lib/local';
import { shopPhoto } from '../lib/photo';
import { fold } from '../lib/text';
import { MoveEdit, MoveList } from './stok/MoveEdit';
import { Empty, NumInput, Seg, Stepper } from '../ui/bits';
import { DayTabs } from '../ui/DayTabs';
import { toast } from '../ui/toast';
import { Dukkan } from './dukkan/Dukkan';
import { ExpenseForm, PaymentForm } from './dukkan/forms';
import { Stok } from './stok/Stok';
import { AlimForm } from './stok/AlimForm';
import { FishPic } from '../ui/FishPic';

type Sub = 'satis' | 'mal' | 'depo' | 'masraf';
const ANA = 'ana-depo';
const PAZAR = 'pazarlar';
const DEFAULT_PHOTO: Record<string, string> = { sanayi: 'shops/sanayi.jpg', cadde: 'shops/cadde.jpg', pazarlar: 'shops/pazarlar.jpg' };
const DAYS = 14;

/** Dükkanlar: her dükkanın fotoğrafı, kamerası, günlük satışı (nakit / POS) ve gelen malı. */
export function Dukkanlar() {
  const s = useShopData();
  const [shopPref, setShop] = useLocalState<string>('dk-shop', s.me?.shopId ?? '');
  const [pazarPref, setPazar] = useLocalState<string>('dk-pazar', '');
  const isAna = shopPref === ANA;
  const pazarlar = s.cfg.shops.filter((x) => x.pazar);
  const isPazar = shopPref === PAZAR || !!pazarlar.find((x) => x.id === shopPref);
  const shop = isPazar
    ? (pazarlar.find((x) => x.id === (shopPref === PAZAR ? pazarPref : shopPref)) ?? pazarlar[0])
    : (s.cfg.shops.find((x) => x.id === shopPref && !x.pazar) ?? s.cfg.shops.find((x) => !x.pazar) ?? s.cfg.shops[0]);
  const [subPref, setSub] = useLocalState<Sub>('dk-sub2', 'mal');
  const sub: Sub = ['satis', 'mal', 'depo', 'masraf'].includes(subPref) ? subPref : 'mal';
  const [rapor, setRapor] = useState(false);
  if (!shop) return <Empty>Ayarlar'dan dükkan ekleyin.</Empty>;

  return (
    <div>
      <div className="subtabs">
        <Seg
          options={[
            { id: ANA, label: '📦 Depo' },
            ...s.cfg.shops.filter((x) => !x.pazar).map((x) => ({ id: x.id, label: x.name })),
            ...(pazarlar.length ? [{ id: PAZAR, label: '🧺 Pazarlar' }] : []),
          ]}
          value={isAna ? ANA : isPazar ? PAZAR : shop.id}
          onChange={setShop}
        />
      </div>
      {isPazar && !isAna && (
        <div className="chips pazarchips">
          {pazarlar.map((x) => (
            <button key={x.id} type="button" className={x.id === shop.id ? 'on' : ''} onClick={() => { setPazar(x.id); setShop(PAZAR); }}>
              {x.name}
            </button>
          ))}
        </div>
      )}
      {isAna ? (
        <Stok />
      ) : (
        <>
          <ShopHero id={shop.id} />
          <div className="subtabs nostick">
            <Seg
              options={[
                { id: 'mal' as Sub, label: '🐟 Gelen' },
                { id: 'depo' as Sub, label: '❄️ Depo' },
                { id: 'satis' as Sub, label: '💵 Satış' },
                { id: 'masraf' as Sub, label: '🧾 Masraf' },
              ]}
              value={sub}
              onChange={setSub}
            />
          </div>
          {sub === 'mal' && <GelenMal shopId={shop.id} />}
          {sub === 'depo' && <DepoSayim shopId={shop.id} />}
          {sub === 'satis' && <Satislar shopId={shop.id} />}
          {sub === 'masraf' && <Masraflar shopId={shop.id} />}
        </>
      )}

      <div style={{ margin: '18px 12px 8px' }}>
        <button className="btn block" onClick={() => setRapor(!rapor)}>
          📊 {rapor ? 'Raporu kapat' : 'Rapor (satış, masraf, kâr)'}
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
  // Fotoğraf konmadıysa ailenin gönderdiği dükkan fotoğrafı
  // Pazarlardan yalnızca Kuzeykent'in fotoğrafı var; diğer pazarlarda fotoğraf alanı hiç yok
  const kuzey = fold(shop.name) === 'kuzeykent';
  const noPic = !!shop.pazar && !kuzey;
  const photo = shop.photo ?? DEFAULT_PHOTO[kuzey ? 'pazarlar' : fold(shop.name)];
  const setPhoto = async (f: File) => {
    try {
      const photo = await shopPhoto(f);
      if (saveConfig({ ...s.cfg, shops: s.cfg.shops.map((x) => (x.id === id ? { ...x, photo } : x)) })) toast('Fotoğraf kaydedildi');
    } catch {
      toast('Fotoğraf okunamadı');
    }
  };
  if (noPic)
    return (
      <div className="shophero">
        <h2 style={{ margin: '4px 4px 0' }}>🧺 {shop.name} Pazarı</h2>
      </div>
    );
  return (
    <div className="shophero">
      <button type="button" className="pic" onClick={() => file.current?.click()} aria-label="Dükkan fotoğrafını değiştir">
        {photo ? <img src={photo} alt={shop.name} /> : <span className="ph">📷 Dükkan fotoğrafı koy</span>}
        <span className="name">{shop.name}{shop.pazar ? ' Pazarı' : ''}</span>
        {photo && <span className="chg">📷 Değiştir</span>}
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

function Satislar({ shopId }: { shopId: string }) {
  const s = useShop();
  const days = useMemo(() => Array.from({ length: DAYS }, (_, i) => addDays(s.today, -i)), [s.today]);
  const [day, setDay] = useState(s.today);
  const mine = s.sales.filter((x) => x.shopId === shopId);
  const of = (d: string) => mine.filter((x) => x.date === d);
  return (
    <div>
      <DayTabs value={day} onChange={setDay} mark={(d) => of(d).length > 0} />
      {/* Kayıt sonradan gelirse (yavaş internet, başka telefon) form da onunla yenilenir */}
      <SaleDay key={`${shopId}-${day}-${of(day)[0]?.id ?? ''}-${of(day)[0]?.updatedAt ?? ''}`} shopId={shopId} day={day} list={of(day)} />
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
      if (!confirm(`${longDate(day)} satışı (${tl(sum(list, (x) => x.total))}) silinsin mi?`)) return;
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
  const [day, setDay] = useState(s.today);
  const [add, setAdd] = useState(false);
  const [pickList, setPickList] = useState<Move[] | null>(null);
  const [edit, setEdit] = useState<Move | null>(null);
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
  return (
    <div>
      <div style={{ margin: '10px 12px 0' }}>
        <button className="btn primary block big" onClick={() => setAdd(true)}>
          ➕ Mal ekle
        </button>
      </div>
      <DayTabs ahead={4} value={day} onChange={setDay} mark={(d) => of(d).length > 0} />
      <div className="row between" style={{ margin: '12px 16px 4px' }}>
        <b>{longDate(day)}</b>
        {sum(list, (m) => m.total ?? 0) > 0 && <span className="total-pill">{tl(sum(list, (m) => m.total ?? 0))}</span>}
      </div>
      {tiles.length === 0 && <Empty>Bu gün bu dükkana mal inmedi.</Empty>}
      <div className="fishgrid">
        {tiles.map((t) => {
          const p = s.cfg.products.find((x) => x.id === t.pid) ?? { id: t.pid, name: s.productName(t.pid), unit: 'kasa' as const };
          return (
            <button key={t.pid} type="button" className="fishtile" onClick={() => (t.xs.length === 1 ? setEdit(t.xs[0]) : setPickList(t.xs))}>
              <FishPic p={p} />
              <span className="editmark">✏️</span>
              <div className="nm">{p.name}</div>
              <div className="qt">
                {String(t.qty).replace('.', ',')} <small>{s.unitOf(t.pid)}</small>
              </div>
              <div className="fr">
                {[...new Set(t.xs.map(from))].join(', ')}
                {t.xs.some((x) => x.price) ? ` · ${tl(t.xs.find((x) => x.price)!.price!)}/${s.unitOf(t.pid)}` : ''}
              </div>
            </button>
          );
        })}
      </div>
      <p className="tiny muted" style={{ margin: '8px 16px 0' }}>
        Depodan “Dükkana gönder” ile gönderilen mal burada kendiliğinden görünür, tekrar girmeyin. Yanlış girilen malı düzeltmek ya da silmek için balığa dokunun.
      </p>
      {add && <AlimForm to={shopId} date={day} onClose={() => setAdd(false)} />}
      {pickList && (
        <MoveList
          moves={pickList}
          onClose={() => setPickList(null)}
          onPick={(m) => {
            setPickList(null);
            setEdit(m);
          }}
        />
      )}
      {edit && <MoveEdit m={edit} onClose={() => setEdit(null)} />}
    </div>
  );
}

function Masraflar({ shopId }: { shopId: string }) {
  const s = useShop();
  const [day, setDay] = useState(s.today);
  const [form, setForm] = useState<{ k: 'exp'; prev: Expense | null; cat?: string } | { k: 'pay'; prev: Payment | null } | null>(null);
  // Eski personel ödemesi kayıtları (personel listesiyle girilmiş olanlar) da gösterilir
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
      <div style={{ margin: '10px 12px 0' }}>
        <button className="btn primary block big" onClick={() => setForm({ k: 'exp', prev: null })}>
          🧾 Masraf ekle
        </button>
        <div className="tiny muted" style={{ margin: '4px 4px 0' }}>Personel ödemesi için kategoriden “Personel”i seçin.</div>
      </div>
      <DayTabs value={day} onChange={setDay} mark={(d) => total(d) > 0} />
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
                <b>{x.cat === 'Personel' ? '👷 Personel' : x.cat}</b>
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
      {form?.k === 'exp' && <ExpenseForm prev={form.prev} cat={form.cat} shop={shopId} day={day} onClose={() => setForm(null)} />}
      {form?.k === 'pay' && <PaymentForm prev={form.prev} day={day} onClose={() => setForm(null)} />}
    </div>
  );
}

/** Dükkanın soğuk hava deposu: akşam ne kaldığı sayılır; satılan = önceki sayım + gelen − kalan. */
function DepoSayim({ shopId }: { shopId: string }) {
  const s = useShop();
  const [day, setDay] = useState(s.today);
  const mine = s.counts.filter((c) => c.shopId === shopId);
  const cur = mine.find((c) => c.date === day) ?? null;
  return (
    <div>
      <DayTabs value={day} onChange={setDay} mark={(d) => mine.some((c) => c.date === d)} />
      <SayimDay key={`${shopId}-${day}-${cur?.id ?? ''}`} shopId={shopId} day={day} cur={cur} counts={mine} />
    </div>
  );
}

function SayimDay({ shopId, day, cur, counts }: { shopId: string; day: string; cur: Count | null; counts: Count[] }) {
  const s = useShop();
  const prev = counts.filter((c) => c.date < day).sort((a, b) => b.date.localeCompare(a.date))[0] ?? null;
  // Önceki sayımdan bu yana (yoksa yalnız bu gün) dükkana gelen mal
  const gelen = useMemo(() => {
    const m = new Map<string, number>();
    for (const x of s.moves)
      if (x.to === shopId && (x.type === 'alim' || x.type === 'sevk') && x.date <= day && (prev ? x.date > prev.date : x.date === day))
        m.set(x.productId, round3((m.get(x.productId) ?? 0) + x.qty));
    return m;
  }, [s.moves, shopId, day, prev]);
  // Elle değiştirilen sayılar. Değiştirilmeyen: kayıtlı sayım, yoksa önceki + gelen (sabah gelen depoya kendiliğinden eklenir).
  const [vals, setVals] = useState<Record<string, string>>({});
  const [extra, setExtra] = useState<string[]>([]);
  const [pick, setPick] = useState(false);
  const ids = [
    ...new Set([
      ...Object.entries(prev?.items ?? {}).filter(([, v]) => v > 0).map(([k]) => k),
      ...gelen.keys(),
      ...Object.keys(cur?.items ?? {}),
      ...extra,
    ]),
  ];
  const prodOf = (id: string) => s.cfg.products.find((p) => p.id === id) ?? { id, name: s.productName(id), unit: 'kasa' as const };
  const rows = ids
    .map((id) => {
      const once = prev?.items[id] ?? 0;
      const g = gelen.get(id) ?? 0;
      const v = vals[id] ?? (cur ? (cur.items[id] != null ? toInput(cur.items[id]) : '') : toInput(round3(once + g)));
      const kalan = v.trim() ? parseNum(v) : NaN;
      return { id, p: prodOf(id), once, g, v, kalan, satilan: Number.isFinite(kalan) ? round3(once + g - kalan) : NaN };
    })
    .sort((a, b) => s.cfg.products.findIndex((p) => p.id === a.id) - s.cfg.products.findIndex((p) => p.id === b.id));
  const items: Record<string, number> = {};
  for (const r of rows) if (Number.isFinite(r.kalan) && r.kalan >= 0) items[r.id] = round3(r.kalan);
  const changed = !cur || JSON.stringify(items) !== JSON.stringify(cur.items);
  const bad = rows.some((r) => r.v.trim() && !(r.kalan >= 0));
  const sold = (u: string) => sum(rows.filter((r) => Number.isFinite(r.satilan) && r.satilan > 0 && (r.p.unit === 'adet') === (u === 'adet')), (r) => r.satilan);
  const soldText = [sold('kasa') > 0 ? `${num(sold('kasa'))} kasa` : '', sold('adet') > 0 ? `${num(sold('adet'))} adet` : ''].filter(Boolean).join(' + ');
  const save = () => {
    if (bad) return toast('Sayıları kontrol edin', 'err');
    const me = s.me ?? { id: s.uid, name: 'Bilinmeyen' };
    if (!Object.keys(items).length) {
      if (cur) {
        removeDoc('counts', cur.id);
        return toast('Sayım silindi');
      }
      return toast('Kalan kasaları yazın', 'info');
    }
    saveCount(me, cur, shopId, day, items);
    toast(`${longDate(day)} depo sayımı kaydedildi`);
  };
  const free = s.cfg.products.filter((p) => !p.hidden && !ids.includes(p.id));
  // Önceki sayım dün değilse (ör. haftalık pazar) tarihi yazılır
  const onceLabel = prev && prev.date !== addDays(day, -1) ? `${shortDate(prev.date)} sayımından` : 'Dünden';

  return (
    <div className="card">
      <div className="row between">
        <h2 style={{ margin: 0 }}>{longDate(day)}</h2>
        {soldText && <span className="total-pill">Satılan ≈ {soldText}</span>}
      </div>
      <p className="tiny muted" style={{ margin: '4px 0 8px' }}>
        Sabah gelen mal depoya kendiliğinden eklenir. Akşam kalanı sayıp düzeltin, “Kaydet”e basın; satılan kendiliğinden hesaplanır.
      </p>
      {rows.length === 0 && <Empty>Bu gün için gelen mal ya da önceki sayım yok. Aşağıdan balık ekleyin.</Empty>}
      <ul className="list cntlist">
        {rows.map((r) => (
          <li key={r.id}>
            <FishPic p={r.p} />
            <div className="grow">
              <b>{r.p.name}</b>
              <div className="tiny muted">
                {r.once > 0 ? `${onceLabel} ${num(r.once)} + ` : ''}Gelen {num(r.g)}
              </div>
              <div className="row" style={{ gap: 8, marginTop: 6, alignItems: 'center' }}>
                <span className="tiny muted">Depoda:</span>
                <Stepper value={r.v} onChange={(v) => setVals((x) => ({ ...x, [r.id]: v }))} />
              </div>
              {Number.isFinite(r.satilan) && r.satilan !== 0 && (
                <div className={`small${r.satilan < 0 ? ' warn-ink' : ''}`} style={{ marginTop: 4 }}>
                  {r.satilan < 0 ? `Fazla çıktı: ${num(-r.satilan)} ${r.p.unit} (giriş eksik olabilir)` : `Satılan: ${num(r.satilan)} ${r.p.unit}`}
                </div>
              )}
            </div>
          </li>
        ))}
      </ul>
      {pick ? (
        <div className="fishchips fishpick" style={{ marginTop: 8 }}>
          {free.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => {
                setExtra((x) => [...x, p.id]);
                setPick(false);
              }}
            >
              <FishPic p={p} />
              <span>{p.name}</span>
            </button>
          ))}
        </div>
      ) : (
        <button className="btn block ghost" style={{ marginTop: 8 }} onClick={() => setPick(true)}>
          + Listede olmayan balık ekle
        </button>
      )}
      <button className="btn primary block" style={{ marginTop: 10 }} disabled={!changed} onClick={save}>
        {cur ? (changed ? 'Değişikliği kaydet' : '✓ Kaydedildi') : 'Akşam sayımını kaydet'}
      </button>
      {cur && <div className="tiny muted" style={{ marginTop: 6 }}>Giren: {cur.updatedBy ?? cur.by}</div>}
    </div>
  );
}
