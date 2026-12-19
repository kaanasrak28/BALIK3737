import { useMemo, useRef, useState } from 'react';
import { useMonthData } from '../../data/month';
import { addMove, deleteMove, stockId } from '../../data/ops';
import { useShopData } from '../../data/shop';
import type { Move } from '../../data/types';
import { addMonths, dayLabel, monthKey, monthName, shortDate } from '../../lib/dates';
import { useLocalState } from '../../lib/local';
import { num, parseNum, round3, sum, tl } from '../../lib/format';
import { Empty, Group, PendingTag, Seg, Stepper } from '../../ui/bits';
import { Sheet } from '../../ui/Sheet';
import { toast } from '../../ui/toast';
import { FishPic } from '../../ui/FishPic';
import { AlimForm } from './AlimForm';
import { CikisForm } from './CikisForm';

type Form = { kind: 'alim'; file?: File } | { kind: 'cikis'; productId?: string };

export function Stok() {
  const s = useShopData();
  const [depotPref, setDepot] = useLocalState<string>('stok-depo', s.cfg.depots[0]?.id ?? '');
  const depot = s.cfg.depots.some((d) => d.id === depotPref) ? depotPref : (s.cfg.depots[0]?.id ?? '');
  const [form, setForm] = useState<Form | null>(null);
  const [fish, setFish] = useState<string | null>(null);
  const [buy, setBuy] = useState<Move | null>(null);
  const [ym, setYm] = useState(() => monthKey(s.today));
  const month = useMonthData(ym);
  const camRef = useRef<HTMLInputElement>(null);

  const items = useMemo(
    () =>
      s.stock
        .filter((x) => x.depotId === depot && Math.abs(x.qty) > 0.0005)
        .map((x) => ({ ...x, name: s.productName(x.productId), unit: s.unitOf(x.productId) }))
        .sort((a, b) => a.name.localeCompare(b.name, 'tr')),
    [s, depot],
  );
  const totalKasa = sum(items.filter((x) => x.qty > 0 && x.unit === 'kasa'), (x) => x.qty);
  const totalAdet = sum(items.filter((x) => x.qty > 0 && x.unit === 'adet'), (x) => x.qty);
  // Bugün depoya giren ve çıkan
  const todayIn = sum(s.moves.filter((m) => m.date === s.today && m.to === depot && (m.type === 'alim' || m.type === 'transfer')), (m) => m.qty);
  const todayOut = sum(s.moves.filter((m) => m.date === s.today && m.from === depot && m.type !== 'sayim'), (m) => m.qty);
  const prodOf = (id: string) => s.cfg.products.find((p) => p.id === id) ?? { id, name: s.productName(id), unit: 'kasa' as const };

  const groups = useMemo(() => {
    const buys = (month.data?.moves ?? [])
      .filter((m) => m.type === 'alim')
      .sort((a, b) => b.date.localeCompare(a.date) || (b.createdAt ?? 0) - (a.createdAt ?? 0));
    const out: { date: string; items: Move[]; total: number; qty: number }[] = [];
    for (const m of buys) {
      let g = out[out.length - 1];
      if (!g || g.date !== m.date) out.push((g = { date: m.date, items: [], total: 0, qty: 0 }));
      g.items.push(m);
      g.total += m.total ?? 0;
      g.qty += m.qty;
    }
    return out;
  }, [month.data]);

  return (
    <div>
      <div className="bigbtns">
        <button className="btn primary big" onClick={() => setForm({ kind: 'alim' })}>
          <span className="e">➕</span> Balık ekle
        </button>
        <button className="btn big" onClick={() => camRef.current?.click()}>
          <span className="e">📷</span> Kağıttan tara
        </button>
      </div>
      <input
        ref={camRef}
        type="file"
        accept="image/*"
        capture="environment"
        hidden
        data-testid="tara"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (f) setForm({ kind: 'alim', file: f });
        }}
      />

      <div className="card">
        <div className="row between">
          <h2 style={{ margin: 0 }}>Depoda ne var?</h2>
          {(totalKasa > 0 || totalAdet > 0) && (
            <span className="total-pill">{[totalKasa > 0 ? `${num(totalKasa)} kasa` : '', totalAdet > 0 ? `${num(totalAdet)} adet` : ''].filter(Boolean).join(' + ')}</span>
          )}
        </div>
        {s.cfg.depots.length > 1 && (
          <div style={{ marginTop: 8 }}>
            <Seg options={s.cfg.depots.map((d) => ({ id: d.id, label: d.name }))} value={depot} onChange={setDepot} />
          </div>
        )}
        {items.length === 0 ? (
          <Empty>Depo boş. Gelen balığı “Balık ekle” ile girin.</Empty>
        ) : (
          <div className="fishgrid stockgrid">
            {items.map((x) => (
              <button key={x.id} type="button" className={`fishtile${x.qty < 0 ? ' neg' : x.qty <= 2 && x.unit === 'kasa' ? ' low' : ''}`} onClick={() => setFish(x.productId)}>
                <FishPic p={prodOf(x.productId)} />
                <div className="nm">{x.name}</div>
                <div className="qt">
                  {num(x.qty)} <small>{x.unit}</small>
                </div>
                {x.qty < 0 ? <div className="fr warn-ink">Sayım gerekli</div> : x.qty <= 2 && x.unit === 'kasa' ? <div className="fr warn-ink">Azaldı</div> : null}
              </button>
            ))}
          </div>
        )}
        <div className="row between small muted" style={{ marginTop: 10 }}>
          <span>Bugün giren: <b>{num(todayIn)}</b></span>
          <span>Bugün çıkan: <b>{num(todayOut)}</b></span>
        </div>
        {items.length > 0 && (
          <button className="btn block" style={{ marginTop: 10 }} onClick={() => setForm({ kind: 'cikis' })}>
            ➖ Depodan çıkış (dükkana / satış)
          </button>
        )}
        <p className="tiny muted" style={{ margin: '8px 0 0' }}>Balığa dokunun: sayım düzeltme ve geçmiş. 2 ve altı “Azaldı” diye işaretlenir.</p>
      </div>

      <div className="section-title row between">
        <span>Alımlar</span>
        <div className="mstep">
          <button aria-label="Önceki ay" onClick={() => setYm(addMonths(ym, -1))}>‹</button>
          <span>{monthName(ym)}</span>
          <button aria-label="Sonraki ay" disabled={ym >= monthKey(s.today)} onClick={() => setYm(addMonths(ym, 1))}>›</button>
        </div>
      </div>
      {month.loading && <div className="small muted" style={{ margin: '0 16px' }}>Yükleniyor…</div>}
      {!month.loading && groups.length === 0 && <Empty>Bu ay alım girilmemiş.</Empty>}
      {groups.length > 0 && (
        <div className="small muted" style={{ margin: '0 16px 4px' }}>
          Bu ay: <b>{num(sum(groups, (g) => g.qty))} kasa</b> · <b className="num">{tl(sum(groups, (g) => g.total))}</b>
        </div>
      )}
      {groups.map((g) => (
        <div className="card" key={g.date}>
          <div className="dayhead">
            <span className="d">
              {dayLabel(g.date, s.today)}
              {['Bugün', 'Dün'].includes(dayLabel(g.date, s.today)) ? ` · ${shortDate(g.date)}` : ''}
            </span>
            <span className="small muted">
              {num(g.qty)} kasa{g.total ? ' · ' : ''}
              {g.total ? <b className="num">{tl(g.total)}</b> : null}
            </span>
          </div>
          <ul className="list">
            {g.items.map((m) => (
              <li key={m.id} className="tap" onClick={() => setBuy(m)}>
                <div className="grow">
                  <div className="b">{s.productName(m.productId)}</div>
                  <div className="tiny muted">
                    {m.source ?? 'Nereden alındığı yazılmamış'} · {m.by} <PendingTag show={m._pending} />
                  </div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div className="amt">
                    {num(m.qty)} {s.unitOf(m.productId)}
                  </div>
                  {m.price ? (
                    <div className="tiny muted num">
                      {tl(m.price)}/{s.unitOf(m.productId)}
                    </div>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        </div>
      ))}
      <div style={{ height: 12 }} />

      {form?.kind === 'alim' && <AlimForm file={form.file} onClose={() => setForm(null)} />}
      {form?.kind === 'cikis' && <CikisForm depot={depot} productId={form.productId} onClose={() => setForm(null)} />}
      {fish && (
        <FishSheet
          depot={depot}
          productId={fish}
          onClose={() => setFish(null)}
          onOut={() => {
            setFish(null);
            setForm({ kind: 'cikis', productId: fish });
          }}
        />
      )}
      {buy && <BuyDetail m={buy} onClose={() => setBuy(null)} />}
    </div>
  );
}

function FishSheet({ depot, productId, onClose, onOut }: { depot: string; productId: string; onClose: () => void; onOut: () => void }) {
  const s = useShopData();
  const me = s.me ?? { id: s.uid, name: 'Bilinmeyen' };
  const cur = s.stock.find((x) => x.id === stockId(depot, productId))?.qty ?? 0;
  const [count, setCount] = useState('');
  const hist = useMemo(
    () =>
      s.moves
        .filter((m) => m.productId === productId && (m.to === depot || m.from === depot))
        .sort((a, b) => b.date.localeCompare(a.date) || (b.createdAt ?? 0) - (a.createdAt ?? 0))
        .slice(0, 15),
    [s.moves, productId, depot],
  );
  const fix = () => {
    const c = parseNum(count);
    if (!count.trim() || !Number.isFinite(c) || c < 0) return toast('Saydığınız kasa sayısını yazın.', 'err');
    const d = round3(c - cur);
    if (Math.abs(d) < 0.0005) return toast('Kayıt zaten doğru.', 'info');
    addMove(me, { date: s.today, type: 'sayim', productId, qty: d, to: depot, counted: round3(c) }, s.depotIds);
    toast('Stok düzeltildi');
    onClose();
  };
  return (
    <Sheet title={s.productName(productId)} onClose={onClose}>
      <div className="bigcount">
        {num(cur)}
        <small>kasa depoda</small>
      </div>
      {cur > 0 && (
        <button className="btn primary block" style={{ margin: '8px 0 14px' }} onClick={onOut}>
          ➖ Çıkış yap
        </button>
      )}
      <Group label="Sayım: gerçekte kaç kasa var?" hint="Saydığınız sayıyı yazıp “Düzelt”e basın; kayıt ona göre düzelir.">
        <div className="row">
          <Stepper value={count} onChange={setCount} />
          <button className="btn" onClick={fix}>
            Düzelt
          </button>
        </div>
      </Group>
      <h3 style={{ marginTop: 16 }}>Son hareketler</h3>
      {hist.length === 0 ? (
        <Empty>Bu ay hareket yok.</Empty>
      ) : (
        <ul className="list">
          {hist.map((m) => {
            const x = moveText(m, depot, s.placeName);
            return (
              <li key={m.id}>
                <div className="grow">
                  <div>{x.t}</div>
                  <div className="tiny muted">
                    {dayLabel(m.date, s.today)} · {m.by}
                  </div>
                </div>
                <span className={`amt${x.q < 0 ? ' neg' : ''}`}>
                  {x.q > 0 ? '+' : ''}
                  {num(x.q)}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </Sheet>
  );
}

function moveText(m: Move, depot: string, place: (id?: string) => string): { t: string; q: number } {
  switch (m.type) {
    case 'alim':
      return { t: `Alım${m.source ? ` · ${m.source}` : ''}`, q: m.qty };
    case 'sevk':
      return { t: `→ ${place(m.to)}`, q: -m.qty };
    case 'transfer':
      return m.from === depot ? { t: `→ ${place(m.to)}`, q: -m.qty } : { t: `${place(m.from)} → buraya`, q: m.qty };
    case 'fire':
      return { t: 'Bozuldu (fire)', q: -m.qty };
    case 'toptan':
      return { t: `Toptan satış${m.total ? ` · ${tl(m.total)}` : ''}`, q: -m.qty };
    case 'sayim':
      return { t: 'Sayım düzeltmesi', q: m.qty };
  }
}

function BuyDetail({ m, onClose }: { m: Move; onClose: () => void }) {
  const s = useShopData();
  return (
    <Sheet
      title="Alım"
      onClose={onClose}
      footer={
        <button
          className="btn danger"
          onClick={() => {
            if (confirm('Bu alım silinsin mi? Depodaki kasa sayısı da geri alınır.')) {
              deleteMove(m, s.depotIds);
              toast('Alım silindi');
              onClose();
            }
          }}
        >
          Alımı sil
        </button>
      }
    >
      <div className="kv">
        <span>Balık</span>
        <span className="v">{s.productName(m.productId)}</span>
        <span>Kasa</span>
        <span className="v">{num(m.qty)}</span>
        {m.price ? (
          <>
            <span>Kasa fiyatı</span>
            <span className="v">{tl(m.price)}</span>
          </>
        ) : null}
        {m.total ? (
          <>
            <span>Tutar</span>
            <span className="v">{tl(m.total)}</span>
          </>
        ) : null}
        <span>Nereden</span>
        <span className="v">{m.source ?? '—'}</span>
        <span>Nereye</span>
        <span className="v">{s.placeName(m.to)}</span>
        <span>Tarih</span>
        <span className="v">{dayLabel(m.date, s.today)}</span>
        <span>Giren</span>
        <span className="v">{m.by}</span>
      </div>
      <p className="small muted">Yanlış girildiyse silip yeniden girin.</p>
    </Sheet>
  );
}
