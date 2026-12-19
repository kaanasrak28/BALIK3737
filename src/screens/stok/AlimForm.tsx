import { useMemo, useState, type ReactNode } from 'react';
import { addMoves, saveConfig, type MoveInput } from '../../data/ops';
import { useShop } from '../../data/shop';
import type { Product } from '../../data/types';
import { useBackClose } from '../../lib/back';
import { dayShort, shortDate } from '../../lib/dates';
import { num, parseNum, round2, round3, tl, toInput } from '../../lib/format';
import { useLocalState } from '../../lib/local';
import { de, den, fold, titleCase, ye } from '../../lib/text';
import { sameMoves } from '../../data/shopstock';
import { lastBuyText } from './Fiyat';
import { Chips, DateField, Group, NumInput, Stepper } from '../../ui/bits';
import { FishPic } from '../../ui/FishPic';
import { Sheet } from '../../ui/Sheet';
import { toast } from '../../ui/toast';

export type Row = { name: string; qty: string; price: string };

function slug(name: string, taken: Set<string>) {
  const base = fold(name).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'balik';
  let id = base;
  for (let i = 2; taken.has(id); i++) id = `${base}-${i}`;
  return id;
}

/** Balık alımı: balığa dokun → kaç kasa ve fiyat sorulur → seçilen balık yeşil olur. */
export function AlimForm({ onClose, to: toInit, date: date0 }: { onClose: () => void; to?: string; date?: string }) {
  const s = useShop();
  const me = s.me ?? { id: s.uid, name: 'Bilinmeyen' };
  const [date, setDate] = useState(date0 ?? s.today);
  const [source, setSource] = useLocalState<string>('son-hal', '');
  const places = [...s.cfg.depots, ...s.cfg.shops];
  const [to, setTo0] = useState(toInit && places.some((p) => p.id === toInit) ? toInit : (places[0]?.id ?? ''));
  // Dükkana gelen mal depodan geldiyse alım değil, depodan gönderim olarak kaydedilir (depodan düşer)
  const toShop = !!to && !s.depotIds.has(to);
  const [fromDepot, setFromDepot] = useState<string | null>(null);
  const viaDepot = toShop && !!fromDepot;
  const setTo = (id: string) => {
    setTo0(id);
    if (s.depotIds.has(id)) setFromDepot(null);
  };
  const depotQty = (pid: string) => (fromDepot ? (s.stockNow.find((x) => x.depotId === fromDepot && x.productId === pid)?.qty ?? 0) : 0);
  const [rows, setRows] = useState<Row[]>([]);
  const [pop, setPop] = useState<Row | null>(null);
  const [other, setOther] = useState('');
  const [err, setErr] = useState<string | null>(null);

  // Sık alınan balıklar önde
  const quick = useMemo(() => {
    const n = new Map<string, number>();
    for (const m of s.moves) if (m.type === 'alim') n.set(m.productId, (n.get(m.productId) ?? 0) + 1);
    return s.cfg.products
      .filter((p) => !p.hidden)
      .map((p, i) => ({ p, c: n.get(p.id) ?? 0, i }))
      .sort((a, b) => b.c - a.c || a.i - b.i)
      .map((x) => x.p);
  }, [s.moves, s.cfg.products]);

  const prodOf = (name: string): Product =>
    s.cfg.products.find((p) => fold(p.name) === fold(name)) ?? { id: `yeni-${fold(name)}`, name, unit: 'kasa' };
  const unitFor = (name: string) => prodOf(name).unit;
  const rowOf = (name: string) => rows.find((r) => fold(r.name) === fold(name));
  const open = (name: string) => setPop(rowOf(name) ?? { name, qty: '', price: '' });
  const put = (r: Row) => {
    setRows((rs) => (rs.some((x) => fold(x.name) === fold(r.name)) ? rs.map((x) => (fold(x.name) === fold(r.name) ? r : x)) : [...rs, r]));
    setErr(null);
  };
  const drop = (name: string) => setRows((rs) => rs.filter((x) => fold(x.name) !== fold(name)));

  const tot = (r: Row) => {
    const q = parseNum(r.qty);
    const p = parseNum(r.price);
    return q > 0 && p > 0 ? round2(q * p) : 0;
  };
  const totalT = rows.reduce((a, r) => a + tot(r), 0);
  const kasa = rows.filter((r) => unitFor(r.name) !== 'adet').reduce((a, r) => a + (parseNum(r.qty) || 0), 0);
  const adet = rows.filter((r) => unitFor(r.name) === 'adet').reduce((a, r) => a + (parseNum(r.qty) || 0), 0);
  const qtyText = [kasa > 0 ? `${num(kasa)} kasa` : '', adet > 0 ? `${num(adet)} adet` : ''].filter(Boolean).join(' + ');

  const save = () => {
    if (!rows.length) return setErr('Balığa dokunup kaç kasa olduğunu yazın.');
    if (!to) return setErr('Balığın konduğu yeri seçin.');
    const added: Product[] = [];
    const taken = new Set(s.cfg.products.map((p) => p.id));
    const idOf = (name: string) => {
      const hit = [...s.cfg.products, ...added].find((p) => fold(p.name) === fold(name));
      if (hit) return hit.id;
      const np: Product = { id: slug(name, taken), name: titleCase(name), unit: 'kasa' };
      taken.add(np.id);
      added.push(np);
      return np.id;
    };
    if (viaDepot) {
      // Depodan “Dükkana gönder” ile zaten girildiyse iki kez sayılmasın (önce bu sorulur)
      const dup = rows.flatMap((r) => {
        const id = s.cfg.products.find((p) => fold(p.name) === fold(r.name))?.id;
        return id ? sameMoves(s.moves, { type: 'sevk', date, productId: id, from: fromDepot!, to }) : [];
      });
      if (dup.length && !confirm(`Bu gün ${den(s.placeName(fromDepot!))} ${ye(s.placeName(to))} zaten gönderilmiş: ${dup.map((x) => `${s.productName(x.productId)} ${num(x.qty)} ${s.unitOf(x.productId)} (${x.by ?? '?'} girdi)`).join(', ')}. Yine de eklensin mi?`)) return;
      // Depoda olandan fazlası yazıldıysa sor
      const over = rows
        .map((r) => ({ r, id: s.cfg.products.find((p) => fold(p.name) === fold(r.name))?.id }))
        .filter((x) => !x.id || parseNum(x.r.qty) > depotQty(x.id) + 0.0005)
        .map((x) => `${x.r.name} (depoda ${num(x.id ? depotQty(x.id) : 0)})`);
      if (over.length && !confirm(`${de(s.placeName(fromDepot!))} yeterli yok: ${over.join(', ')}. Yine de kaydedilsin mi?`)) return;
    }
    const list: MoveInput[] = rows.map((r) => {
      const q = round3(parseNum(r.qty));
      const p = round2(parseNum(r.price) || 0);
      if (viaDepot) return { date, type: 'sevk', productId: idOf(r.name), qty: q, from: fromDepot!, to };
      const m: MoveInput = { date, type: 'alim', productId: idOf(r.name), qty: q, to };
      if (source) m.source = source;
      if (p > 0) {
        m.price = p;
        m.total = round2(p * q);
      }
      return m;
    });
    if (added.length) saveConfig({ ...s.cfg, products: [...s.cfg.products, ...added] });
    addMoves(me, list, s.depotIds);
    toast(viaDepot ? `Depodan gelen ${list.length} balık kaydedildi` : list.length === 1 ? 'Balık alımı kaydedildi' : `${list.length} balık kaydedildi`);
    onClose();
  };

  const sourceGroup = (
    <Group
      label={toShop ? 'Nereden geldi?' : 'Nereden alındı?'}
      hint={toShop ? (viaDepot ? 'Depodan gelen mal depodan düşer; fiyatı sorulmaz (alırken girildi).' : 'Depodan geldiyse “📦 depo”yu seçin; yoksa hal / yer seçin.') : undefined}
    >
      {toShop && (
        <div className="chips" style={{ marginBottom: 6 }}>
          {s.cfg.depots.map((d) => (
            <button key={d.id} type="button" className={d.id === fromDepot ? 'on' : ''} onClick={() => setFromDepot(d.id === fromDepot ? null : d.id)}>
              📦 {d.name}
            </button>
          ))}
        </div>
      )}
      {!viaDepot && <Chips options={s.cfg.sources} value={source} onChange={(v) => setSource(v === source ? '' : v)} />}
    </Group>
  );

  return (
    <Sheet
      title={`${viaDepot ? 'Depodan gelen mal' : 'Balık alımı'} · ${dayShort(date, s.today)} ${shortDate(date)}`}
      onClose={onClose}
      footer={
        <button className="btn primary" onClick={save}>
          Kaydet{qtyText ? ` · ${qtyText}` : ''}
        </button>
      }
    >
      {/* Dükkana gelen malda ilk soru: depodan mı, halden mi? */}
      {toShop && sourceGroup}
      <Group label="Balığa dokunun" hint={viaDepot ? 'Dokununca kaç kasa geldiği sorulur. Seçilenler yeşil olur.' : 'Dokununca kaç kasa ve fiyatı sorulur. Seçilenler yeşil olur; değiştirmek için tekrar dokunun.'}>
        <div className="fishchips fishpick">
          {(viaDepot ? [...quick].sort((a, b) => Number(depotQty(b.id) > 0) - Number(depotQty(a.id) > 0)) : quick).map((p) => {
            const r = rowOf(p.name);
            return (
              <button key={p.id} type="button" className={r ? 'on' : ''} onClick={() => open(p.name)} aria-label={`+ ${p.name}`}>
                <FishPic p={p} />
                <span>{p.name}</span>
                {viaDepot && <small className="dq">{depotQty(p.id) > 0 ? `depoda ${num(depotQty(p.id))}` : 'depoda yok'}</small>}
                {r && (
                  <em className="badge">
                    ✓ {r.qty.replace('.', ',')} {p.unit}
                  </em>
                )}
              </button>
            );
          })}
        </div>
      </Group>
      <div className="row" style={{ gap: 8, margin: '0 0 12px' }}>
        <input className="grow" placeholder="Listede yoksa adını yazın" aria-label="Başka balık" value={other} onChange={(e) => setOther(e.target.value)} />
        <button
          type="button"
          className="btn"
          onClick={() => {
            if (!other.trim()) return toast('Balığın adını yazın', 'info');
            open(titleCase(other.trim()));
            setOther('');
          }}
        >
          Ekle
        </button>
      </div>

      {rows.length > 0 && (
        <div className="card tint picked">
          <div className="b" style={{ marginBottom: 6 }}>Seçilen balıklar</div>
          <ul className="list">
            {rows.map((r) => (
              <li key={r.name} className="tap" onClick={() => setPop(r)}>
                <span className="grow">
                  <b>{r.name}</b>
                  <div className="tiny muted">
                    {r.qty.replace('.', ',')} {unitFor(r.name)}
                    {viaDepot ? ` · ${den(s.placeName(fromDepot!))}` : parseNum(r.price) > 0 ? ` × ${tl(parseNum(r.price))}` : ' · fiyat yok'}
                  </div>
                </span>
                <span className="amt">{!viaDepot && tot(r) > 0 ? tl(tot(r)) : ''}</span>
              </li>
            ))}
          </ul>
          {totalT > 0 && !viaDepot && (
            <div className="row between" style={{ paddingTop: 8, borderTop: '1px solid var(--line-2)' }}>
              <span className="b">Toplam · {qtyText}</span>
              <span className="hero">{tl(totalT)}</span>
            </div>
          )}
        </div>
      )}

      <DateField value={date} onChange={setDate} />
      {!toShop && sourceGroup}
      {places.length > 1 && (
        <Group label="Nereye kondu?" hint="Ana depoya konan balık depo stoğuna eklenir. Dükkana giden, o dükkanın gelen malında görünür.">
          <div className="chips">
            {places.map((p) => (
              <button key={p.id} type="button" className={p.id === to ? 'on' : ''} onClick={() => setTo(p.id)}>
                {p.name}
              </button>
            ))}
          </div>
        </Group>
      )}
      {err && <div className="card badbox small" style={{ margin: '4px 0 0' }}>{err}</div>}

      {pop && (
        <QtyPop
          row={pop}
          p={prodOf(pop.name)}
          exists={!!rowOf(pop.name)}
          noPrice={viaDepot}
          priceHint={(() => {
            const id = s.cfg.products.find((x) => fold(x.name) === fold(pop.name))?.id;
            const t = id ? lastBuyText(s.moves, id) : '';
            return t ? `Son alış: ${t}` : undefined;
          })()}
          onClose={() => setPop(null)}
          onOk={(r) => {
            put(r);
            setPop(null);
          }}
          onRemove={() => {
            drop(pop.name);
            setPop(null);
          }}
        />
      )}
    </Sheet>
  );
}

/** Balığa dokununca açılan küçük pencere: kaç kasa, kasa fiyatı. */
export function QtyPop({ row, p, exists, noPrice, hint, priceHint, onClose, onOk, onRemove }: { row: Row; p: Product; exists: boolean; noPrice?: boolean; hint?: ReactNode; priceHint?: ReactNode; onClose: () => void; onOk: (r: Row) => void; onRemove: () => void }) {
  useBackClose(onClose);
  const [qty, setQty] = useState(row.qty);
  const [price, setPrice] = useState(row.price);
  const [bad, setBad] = useState<string | null>(null);
  const u = p.unit === 'adet' ? 'adet' : 'kasa';
  const q = parseNum(qty);
  const pr = parseNum(price);
  const ok = () => {
    if (!(q > 0)) return setBad(`Kaç ${u} olduğunu yazın.`);
    if (price.trim() && !(pr >= 0)) return setBad('Fiyatı kontrol edin.');
    onOk({ name: row.name, qty: toInput(round3(q)), price: price.trim() ? toInput(round2(pr)) : '' });
  };
  return (
    <div className="qpop-wrap" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="qpop" role="dialog" aria-modal="true" aria-label={p.name}>
        <div className="qhead">
          <FishPic p={p} />
          <b>{p.name}</b>
        </div>
        <div className="tiny muted">Kaç {u}?</div>
        <Stepper value={qty} onChange={setQty} />
        {hint && <div className="tiny muted" style={{ marginTop: 4 }}>{hint}</div>}
        {!noPrice && (
          <>
            <div className="tiny muted" style={{ marginTop: 10 }}>
              {u === 'adet' ? 'Tane' : 'Kasa'} fiyatı (₺)
            </div>
            <NumInput money value={price} onChange={setPrice} />
            {priceHint && <div className="tiny muted" style={{ marginTop: 4 }}>{priceHint}</div>}
          </>
        )}
        {!noPrice && q > 0 && pr > 0 && (
          <div className="small" style={{ textAlign: 'right', marginTop: 6 }}>
            Tutar: <b className="num">{tl(round2(q * pr))}</b>
          </div>
        )}
        {bad && <div className="small neg" style={{ marginTop: 6 }}>{bad}</div>}
        <div className="row" style={{ gap: 8, marginTop: 12 }}>
          {exists ? (
            <button type="button" className="btn danger" onClick={onRemove}>
              Çıkar
            </button>
          ) : (
            <button type="button" className="btn" onClick={onClose}>
              Vazgeç
            </button>
          )}
          <button type="button" className="btn primary grow" onClick={ok}>
            Tamam
          </button>
        </div>
      </div>
    </div>
  );
}
