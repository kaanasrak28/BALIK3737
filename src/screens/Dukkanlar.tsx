import { useMemo, useRef, useState } from 'react';
import { removeDoc, saveConfig, saveSale } from '../data/ops';
import { useShop, useShopData } from '../data/shop';
import type { Move, Sale } from '../data/types';
import { camHref } from '../lib/camera';
import { addDays, dayShort, longDate, monthKey, monthName, shortDate } from '../lib/dates';
import { parseNum, round2, sum, tl, toInput } from '../lib/format';
import { useLocalState } from '../lib/local';
import { resizePhoto } from '../lib/photo';
import { Empty, NumInput, Seg } from '../ui/bits';
import { toast } from '../ui/toast';
import { Dukkan } from './dukkan/Dukkan';
import { AlimForm } from './stok/AlimForm';
import { FishPic } from '../ui/FishPic';

type Sub = 'satis' | 'mal';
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
            { id: 'satis' as Sub, label: '💵 Günlük satış' },
            { id: 'mal' as Sub, label: '🐟 Gelen mal' },
          ]}
          value={sub}
          onChange={setSub}
        />
      </div>
      {sub === 'satis' ? <Satislar shopId={shop.id} /> : <GelenMal shopId={shop.id} />}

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
  const kasa = round2(sum(list, (m) => m.qty));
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
        {list.length > 0 && <span className="total-pill">{String(kasa).replace('.', ',')} kasa</span>}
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
              <div className="fr">{[...new Set(t.xs.map(from))].join(', ')}</div>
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
