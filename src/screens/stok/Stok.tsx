import { useMemo, useState } from 'react';
import { addMove, stockId } from '../../data/ops';
import { useShopData } from '../../data/shop';
import type { Move } from '../../data/types';
import { addDays, dayLabel, diffDays } from '../../lib/dates';
import { useLocalState } from '../../lib/local';
import { num, parseNum, round3, sum, tl } from '../../lib/format';
import { Empty, Group, Seg, Stepper } from '../../ui/bits';
import { Sheet } from '../../ui/Sheet';
import { toast } from '../../ui/toast';
import { FishPic } from '../../ui/FishPic';
import { AlimForm } from './AlimForm';
import { MoveEdit } from './MoveEdit';
import { deleteMove } from '../../data/ops';
import { CikisForm } from './CikisForm';
import { FiyatGecmisi } from './Fiyat';

type Form = { kind: 'alim' } | { kind: 'cikis'; productId?: string };

export function Stok({ openFish }: { openFish?: string } = {}) {
  const s = useShopData();
  const [depotPref, setDepot] = useLocalState<string>('stok-depo', s.cfg.depots[0]?.id ?? '');
  const depot = s.cfg.depots.some((d) => d.id === depotPref) ? depotPref : (s.cfg.depots[0]?.id ?? '');
  const [form, setForm] = useState<Form | null>(null);
  const [fish, setFish] = useState<string | null>(openFish ?? null);
  const [editMove, setEditMove] = useState<Move | null>(null);

  const items = useMemo(
    () =>
      s.stockNow
        .filter((x) => x.depotId === depot && Math.abs(x.qty) > 0.0005)
        .map((x) => ({ ...x, name: s.productName(x.productId), unit: s.unitOf(x.productId) }))
        .sort((a, b) => a.name.localeCompare(b.name, 'tr')),
    [s, depot],
  );
  // Azalan: sabit bir sayı yok. Son günlerde (en çok 7 gün) depodan günde ortalama ne kadar
  // çıktıysa (dükkana / pazara / toptan), depoda ondan az kalan balık “Azaldı” olur.
  const perDay = useMemo(() => {
    const own = s.moves.filter((m) => (m.from === depot || m.to === depot) && m.date < s.today);
    const first = own.reduce((a, m) => (m.date < a ? m.date : a), s.today);
    const span = Math.min(7, diffDays(first, s.today));
    const out = new Map<string, number>();
    if (span <= 0) return out;
    const start = addDays(s.today, -span);
    for (const m of own)
      if (m.from === depot && m.date >= start && (m.type === 'sevk' || m.type === 'toptan' || m.type === 'transfer'))
        out.set(m.productId, (out.get(m.productId) ?? 0) + m.qty / span);
    return out;
  }, [s.moves, s.today, depot]);
  const isLow = (pid: string, qty: number) => qty > 0 && (perDay.get(pid) ?? 0) > qty;
  // Biten: son günlerde gidiyordu ama depoda kalmadı
  const biten = [...perDay.keys()]
    .filter((pid) => (s.stockNow.find((x) => x.depotId === depot && x.productId === pid)?.qty ?? 0) <= 0.0005)
    .filter((pid) => (s.stockNow.find((x) => x.depotId === depot && x.productId === pid)?.qty ?? 0) >= -0.0005)
    .sort((a, b) => (perDay.get(b) ?? 0) - (perDay.get(a) ?? 0));
  const totalKasa = sum(items.filter((x) => x.qty > 0 && x.unit === 'kasa'), (x) => x.qty);
  const totalAdet = sum(items.filter((x) => x.qty > 0 && x.unit === 'adet'), (x) => x.qty);
  // Bugün depoya giren ve çıkan
  // Kasa ile adet toplanmaz: "12 kasa + 4 adet"
  const byUnit = (ms: Move[]) => {
    const k = sum(ms.filter((m) => s.unitOf(m.productId) !== 'adet'), (m) => m.qty);
    const a = sum(ms.filter((m) => s.unitOf(m.productId) === 'adet'), (m) => m.qty);
    return [k > 0 ? `${num(k)} kasa` : '', a > 0 ? `${num(a)} adet` : ''].filter(Boolean).join(' + ') || '0';
  };
  const todayIn = byUnit(s.moves.filter((m) => m.date === s.today && m.to === depot && (m.type === 'alim' || m.type === 'transfer')));
  const todayOut = byUnit(s.moves.filter((m) => m.date === s.today && m.from === depot && m.type !== 'sayim'));
  const prodOf = (id: string) => s.cfg.products.find((p) => p.id === id) ?? { id, name: s.productName(id), unit: 'kasa' as const };
  // Yarın ve sonrasına girilen mal: o gün depoya eklenir
  const gelecek = s.incoming
    .filter((m) => m.to === depot || m.from === depot)
    .sort((a, b) => a.date.localeCompare(b.date));

  return (
    <div>
      <div className="bigbtns">
        <button className="btn primary big" onClick={() => setForm({ kind: 'alim' })}>
          <span className="e">➕</span> Depoya mal ekle
        </button>
        <button className="btn big" onClick={() => setForm({ kind: 'cikis' })} disabled={items.length === 0}>
          <span className="e">📤</span> Dükkana gönder
        </button>
      </div>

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
          <Empty>Depo boş. Gelen balığı “Depoya mal ekle” ya da Balık alımı sekmesinden girin.</Empty>
        ) : (
          <div className="fishgrid stockgrid">
            {items.map((x) => (
              <button key={x.id} type="button" className={`fishtile${x.qty < 0 ? ' neg' : isLow(x.productId, x.qty) ? ' low' : ''}`} onClick={() => setFish(x.productId)}>
                <FishPic p={prodOf(x.productId)} />
                <div className="nm">{x.name}</div>
                <div className="qt">
                  {num(x.qty)} <small>{x.unit}</small>
                </div>
                {x.qty < 0 ? (
                  <div className="fr warn-ink">Sayım gerekli</div>
                ) : isLow(x.productId, x.qty) ? (
                  <div className="fr warn-ink">Azaldı · günde ~{num(Math.round((perDay.get(x.productId) ?? 0) * 10) / 10)} gidiyor</div>
                ) : null}
              </button>
            ))}
          </div>
        )}
        <div className="row between small muted" style={{ marginTop: 10 }}>
          <span>Bugün giren: <b>{todayIn}</b></span>
          <span>Bugün çıkan: <b>{todayOut}</b></span>
        </div>
        {biten.length > 0 && (
          <div className="small warn-ink biten">
            Biten:{' '}
            {biten.map((pid, i) => (
              <span key={pid}>
                {i > 0 ? ', ' : ''}
                <button type="button" className="linkbtn" onClick={() => setFish(pid)}>
                  {s.productName(pid)}
                </button>
              </span>
            ))}
          </div>
        )}
        <p className="tiny muted" style={{ margin: '8px 0 0' }}>
          Balığa dokunun: sayım düzeltme, geçmiş ve fiyatlar. “Azaldı”: son günlerde depodan günde ne kadar gittiyse ondan azı kaldı.
        </p>
      </div>

      {gelecek.length > 0 && (
        <div className="card">
          <h2 style={{ margin: '0 0 4px' }}>📅 İleri tarihli girişler</h2>
          <p className="tiny muted" style={{ margin: '0 0 6px' }}>Henüz depoya sayılmadı; o gün gelince depoya eklenir. Düzeltmek için dokunun.</p>
          <ul className="list buylist">
            {gelecek.map((m) => {
              const x = moveText(m, depot, s.placeName);
              return (
                <li key={m.id} className="tap" onClick={() => setEditMove(m)}>
                  <FishPic p={prodOf(m.productId)} />
                  <div className="grow">
                    <div className="b">{s.productName(m.productId)}</div>
                    <div className="tiny muted">
                      {dayLabel(m.date, s.today)} · {x.t}
                    </div>
                  </div>
                  <span className={`amt${x.q < 0 ? ' neg' : ''}`}>
                    {x.q > 0 ? '+' : ''}
                    {num(x.q)} {s.unitOf(m.productId)}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      <div style={{ height: 12 }} />

      {editMove && <MoveEdit m={editMove} onClose={() => setEditMove(null)} />}
      {form?.kind === 'alim' && <AlimForm to={depot} onClose={() => setForm(null)} />}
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
    </div>
  );
}

function FishSheet({ depot, productId, onClose, onOut }: { depot: string; productId: string; onClose: () => void; onOut: () => void }) {
  const s = useShopData();
  const me = s.me ?? { id: s.uid, name: 'Bilinmeyen' };
  const cur = s.stockNow.find((x) => x.id === stockId(depot, productId))?.qty ?? 0;
  const [count, setCount] = useState(String(round3(Math.max(cur, 0))).replace('.', ','));
  const [edit, setEdit] = useState<Move | null>(null);
  const [fiyat, setFiyat] = useState(false);
  const u = s.unitOf(productId);
  const setTo = (c: number, msg: string) => {
    const d = round3(c - cur);
    if (Math.abs(d) < 0.0005) return toast('Kayıt zaten doğru.', 'info');
    addMove(me, { date: s.today, type: 'sayim', productId, qty: d, to: depot, counted: round3(c) }, s.depotIds);
    toast(msg);
    onClose();
  };
  const clear = () => {
    if (!confirm(`${s.productName(productId)} depodan silinsin mi? (Depoda 0 ${u} görünecek)`)) return;
    setTo(0, 'Depodan silindi');
  };
  const tapMove = (m: Move) => {
    if (m.type !== 'sayim') return setEdit(m);
    if (confirm('Bu sayım düzeltmesi silinsin mi?')) {
      deleteMove(m, s.depotIds);
      toast('Silindi');
    }
  };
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
    if (!count.trim() || !Number.isFinite(c) || c < 0) return toast(`Depoda gerçekte kaç ${u} olduğunu yazın.`, 'err');
    setTo(c, 'Düzeltildi');
  };
  return (
    <Sheet title={s.productName(productId)} onClose={onClose}>
      <div className="bigcount">
        {num(cur)}
        <small>{u} depoda</small>
      </div>
      {cur < 0 && (
        <div className="card warnbox small" style={{ margin: '6px 0 10px' }}>
          Depoda olandan fazla gönderilmiş. Aşağıdan doğru sayıyı yazıp “Kaydet”e basın, ya da yanlış girilen hareketi düzeltin / silin.
        </div>
      )}
      {cur > 0 && (
        <button className="btn primary block" style={{ margin: '8px 0 14px' }} onClick={onOut}>
          ➖ Çıkış yap
        </button>
      )}
      <Group label={`✏️ Düzenle: depoda gerçekte kaç ${u} var?`} hint="Doğru sayıyı yazıp “Kaydet”e basın; depo ona göre düzelir.">
        <div className="row">
          <Stepper value={count} onChange={setCount} />
          <button className="btn primary" onClick={fix}>
            Kaydet
          </button>
        </div>
      </Group>
      <button className="btn danger block" style={{ marginTop: 6 }} onClick={clear}>
        🗑 Bu balığı depodan sil
      </button>
      <h3 style={{ marginTop: 16 }}>Son hareketler</h3>
      {hist.length === 0 ? (
        <Empty>Bu ay hareket yok.</Empty>
      ) : (
        <ul className="list">
          {hist.map((m) => {
            const x = moveText(m, depot, s.placeName);
            return (
              <li key={m.id} className="tap" onClick={() => tapMove(m)}>
                <div className="grow">
                  <div>{x.t} <span className="tiny muted">✏️</span></div>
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
      {hist.length > 0 && <p className="tiny muted">Yanlış girilen harekete dokunun: düzeltin ya da silin.</p>}
      <button type="button" className="btn block ghost small pricelink" onClick={() => setFiyat(true)}>
        📈 Fiyat geçmişi
      </button>
      {edit && <MoveEdit m={edit} onClose={() => setEdit(null)} />}
      {fiyat && <FiyatGecmisi productId={productId} onClose={() => setFiyat(false)} />}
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

