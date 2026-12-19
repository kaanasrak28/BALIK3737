import { useRef, useState, type ReactNode } from 'react';
import { deleteMove, updateMove, type MoveInput } from '../../data/ops';
import { useShop } from '../../data/shop';
import type { Move } from '../../data/types';
import { dayLabel } from '../../lib/dates';
import { num, parseNum, round2, round3, tl, toInput } from '../../lib/format';
import { Chips, DateField, Group, NumInput, Stepper } from '../../ui/bits';
import { FishPic } from '../../ui/FishPic';
import { Sheet } from '../../ui/Sheet';
import { toast } from '../../ui/toast';
import { FiyatGecmisi, lastBuyText } from './Fiyat';

/** Yanlış girilen malı düzelt ya da sil. */
export function MoveEdit({ m, onClose }: { m: Move; onClose: () => void }) {
  const s = useShop();
  const me = s.me ?? { id: s.uid, name: 'Bilinmeyen' };
  const p = s.product(m.productId) ?? { id: m.productId, name: s.productName(m.productId), unit: 'kasa' as const };
  const u = s.unitOf(m.productId);
  const isAlim = m.type === 'alim';
  const isToptan = m.type === 'toptan';
  // Dükkana / başka depoya giden malda gittiği yer değiştirilebilir
  const dests = m.type === 'sevk' ? s.cfg.shops.filter((x) => x.id !== m.from) : m.type === 'transfer' ? s.cfg.depots.filter((d) => d.id !== m.from) : [];
  const [productId, setProductId] = useState(m.productId);
  const [qty, setQty] = useState(toInput(m.qty));
  const [price, setPrice] = useState(toInput(m.price));
  const [date, setDate] = useState(m.date);
  const [source, setSource] = useState(m.source ?? '');
  const [to, setTo] = useState(m.to ?? '');
  const [money, setMoney] = useState(toInput(m.total));
  const [fiyat, setFiyat] = useState(false);
  const onceki = isAlim ? lastBuyText(s.moves, productId, m.id) : '';
  const places = [...s.cfg.depots, ...s.cfg.shops];
  const q = parseNum(qty);
  const pr = parseNum(price);

  const save = () => {
    if (!(q > 0)) return toast(`Kaç ${u} olduğunu yazın`, 'err');
    if (price.trim() && !(pr >= 0)) return toast('Fiyatı kontrol edin', 'err');
    const next: MoveInput = { date, type: m.type, productId, qty: round3(q) };
    if (m.from) next.from = m.from;
    if (to) next.to = to;
    if (m.note) next.note = m.note;
    if (isAlim) {
      if (source) next.source = source;
      if (pr > 0) {
        next.price = round2(pr);
        next.total = round2(pr * q);
      }
    } else if (isToptan) {
      const t = parseNum(money);
      if (!Number.isFinite(t) || t < 0) return toast('Tutarı kontrol edin', 'err');
      if (t > 0) next.total = round2(t);
    } else if (m.total) next.total = m.total;
    updateMove(me, m, next, s.depotIds);
    toast('Düzeltildi');
    onClose();
  };
  const del = () => {
    if (!confirm(`${p.name} (${num(m.qty)} ${u}) silinsin mi?`)) return;
    deleteMove(m, s.depotIds);
    toast('Silindi');
    onClose();
  };

  return (
    <Sheet
      title="Malı düzenle"
      onClose={onClose}
      footer={
        <>
          <button className="btn danger" onClick={del}>
            🗑 Sil
          </button>
          <button className="btn primary" onClick={save}>
            Kaydet
          </button>
        </>
      }
    >
      <div className="qhead">
        <FishPic p={s.product(productId) ?? p} />
        <div>
          <b>{s.productName(productId)}</b>
          <div className="tiny muted">
            {kindText(m, s.placeName, s.depotIds)} · {m.by}
          </div>
        </div>
      </div>
      <Group label="Balık" hint="Yanlış balık seçildiyse buradan değiştirin.">
        <select value={productId} onChange={(e) => setProductId(e.target.value)}>
          {s.cfg.products
            .filter((x) => !x.hidden || x.id === m.productId)
            .map((x) => (
              <option key={x.id} value={x.id}>
                {x.name}
              </option>
            ))}
        </select>
      </Group>
      <Group label={`Kaç ${s.unitOf(productId)}?`}>
        <Stepper value={qty} onChange={setQty} />
      </Group>
      {isAlim && (
        <Group label={`${s.unitOf(productId) === 'adet' ? 'Tane' : 'Kasa'} fiyatı (₺)`}>
          <NumInput money value={price} onChange={setPrice} />
          {q > 0 && pr > 0 && (
            <div className="small" style={{ textAlign: 'right', marginTop: 4 }}>
              Tutar: <b className="num">{tl(round2(q * pr))}</b>
            </div>
          )}
          <div className="tiny muted" style={{ marginTop: 4 }}>
            {onceki ? `Önceki alış: ${onceki} · ` : ''}
            <button type="button" className="linkbtn" onClick={() => setFiyat(true)}>
              📈 Fiyat geçmişi
            </button>
          </div>
        </Group>
      )}
      {isToptan && (
        <Group label="Alınan para (₺)">
          <NumInput money value={money} onChange={setMoney} />
        </Group>
      )}
      {dests.length > 0 && (
        <Group label="Nereye gitti?">
          <div className="chips">
            {dests.map((x) => (
              <button key={x.id} type="button" className={x.id === to ? 'on' : ''} onClick={() => setTo(x.id)}>
                {x.name}
              </button>
            ))}
          </div>
        </Group>
      )}
      <DateField value={date} onChange={setDate} />
      {isAlim && (
        <>
          <Group label="Nereden alındı?">
            <Chips options={s.cfg.sources} value={source} onChange={(v) => setSource(v === source ? '' : v)} />
          </Group>
          <Group label="Nereye kondu?">
            <div className="chips">
              {places.map((x) => (
                <button key={x.id} type="button" className={x.id === to ? 'on' : ''} onClick={() => setTo(x.id)}>
                  {x.name}
                </button>
              ))}
            </div>
          </Group>
        </>
      )}
      <p className="tiny muted">Girildiği gün: {dayLabel(m.date, s.today)}</p>
      {fiyat && <FiyatGecmisi productId={productId} onClose={() => setFiyat(false)} />}
    </Sheet>
  );
}

/** Hareketin türü ve yeri: "Alım · Samsun Hali", "Ana Depo → Cadde", "Bozuldu (fire)", "Çöpe atıldı · Sanayi" */
export function kindText(m: Move, place: (id?: string) => string, depotIds: Set<string>) {
  switch (m.type) {
    case 'alim':
      return `Alım${m.source ? ` · ${m.source}` : ''}`;
    case 'sevk':
    case 'transfer':
      return `${place(m.from)} → ${place(m.to)}`;
    case 'fire':
      return depotIds.has(m.from ?? '') ? `Bozuldu (fire) · ${place(m.from)}` : `Çöpe atıldı · ${place(m.from)}`;
    case 'toptan':
      return `Toptan satış · ${place(m.from)}`;
    case 'sayim':
      return 'Sayım düzeltmesi';
  }
}

/** Aynı gün aynı balık birden çok girildiyse: hangisini düzelteceğini seç. */
export function MoveList({ moves, onPick, onClose }: { moves: Move[]; onPick: (m: Move) => void; onClose: () => void }) {
  const s = useShop();
  return (
    <Sheet title={s.productName(moves[0]?.productId)} onClose={onClose}>
      <p className="small muted" style={{ marginTop: 0 }}>Bu gün {moves.length} kez girilmiş. Düzeltmek istediğinize dokunun.</p>
      <ul className="list">
        {moves.map((m) => (
          <li key={m.id} className="tap" onClick={() => onPick(m)}>
            <span className="grow">
              {m.type === 'alim' ? (m.source ?? 'Alım') : kindText(m, s.placeName, s.depotIds)}
              <div className="tiny muted">{m.by}</div>
            </span>
            <span className="amt">
              {num(m.qty)} {s.unitOf(m.productId)}
            </span>
          </li>
        ))}
      </ul>
    </Sheet>
  );
}

/** Sağa ya da sola kaydırınca silme soran satır. Dokununca onTap. */
export function SwipeRow({ children, onTap, onDelete, className }: { children: ReactNode; onTap: () => void; onDelete: () => void; className?: string }) {
  const [dx, setDx] = useState(0);
  const start = useRef<{ x: number; y: number; on: boolean } | null>(null);
  const moved = useRef(false);
  const LIMIT = 110;
  return (
    <li className={`swipe ${className ?? ''}`}>
      <div className={`swipe-bg${Math.abs(dx) > LIMIT ? ' go' : ''}`} aria-hidden>
        <span>🗑 Sil</span>
        <span>🗑 Sil</span>
      </div>
      <div
        className="swipe-fg"
        style={{ transform: `translateX(${dx}px)`, transition: start.current ? 'none' : 'transform .2s' }}
        onTouchStart={(e) => {
          const t = e.touches[0];
          start.current = { x: t.clientX, y: t.clientY, on: false };
          moved.current = false;
        }}
        onTouchMove={(e) => {
          const st = start.current;
          if (!st) return;
          const t = e.touches[0];
          const x = t.clientX - st.x;
          const y = t.clientY - st.y;
          if (!st.on && Math.abs(x) > 12 && Math.abs(x) > Math.abs(y) * 1.5) st.on = true;
          if (st.on) {
            moved.current = true;
            setDx(x);
          }
        }}
        onTouchEnd={() => {
          const go = Math.abs(dx) > LIMIT;
          start.current = null;
          setDx(0);
          if (go) setTimeout(onDelete, 50);
        }}
        onClick={() => {
          if (!moved.current) onTap();
          moved.current = false;
        }}
      >
        {children}
      </div>
    </li>
  );
}
