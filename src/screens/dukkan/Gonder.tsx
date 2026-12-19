import { useMemo, useState } from 'react';
import { addMoves, type MoveInput } from '../../data/ops';
import { useShop } from '../../data/shop';
import { sameMoves, shopHave } from '../../data/shopstock';
import { dayShort, shortDate } from '../../lib/dates';
import { num, parseNum, round3, toInput } from '../../lib/format';
import { de, den, ye } from '../../lib/text';
import { DateField, Group } from '../../ui/bits';
import { FishPic } from '../../ui/FishPic';
import { Sheet } from '../../ui/Sheet';
import { toast } from '../../ui/toast';
import { QtyPop } from '../stok/AlimForm';

const COP = 'cop';
type Row = { pid: string; qty: string };

/**
 * Dükkandan / pazardan çıkan mal: başka dükkana ya da pazara gönderildi, ya da çöpe atıldı.
 * (Depoya geri dönmez.) Gönderilen mal, gittiği yerin “Mal” sekmesinde kendiliğinden görünür.
 */
export function GonderForm({ shopId, date: date0, onClose }: { shopId: string; date: string; onClose: () => void }) {
  const s = useShop();
  const me = s.me ?? { id: s.uid, name: 'Bilinmeyen' };
  const here = s.placeName(shopId);
  const [date, setDate] = useState(date0);
  const [dest, setDest] = useState('');
  const [rows, setRows] = useState<Row[]>([]);
  const [pop, setPop] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  // Elde olması beklenen (akşam sayımı + gelen − giden): yalnız yol göstermek için
  const have = useMemo(() => shopHave(s.moves, s.counts, shopId, date), [s.moves, s.counts, shopId, date]);
  const fish = useMemo(
    () =>
      s.cfg.products
        .filter((p) => !p.hidden || (have.get(p.id) ?? 0) > 0)
        .map((p, i) => ({ p, h: have.get(p.id) ?? 0, i }))
        .sort((a, b) => Number(b.h > 0) - Number(a.h > 0) || a.i - b.i),
    [s.cfg.products, have],
  );
  const dests = s.cfg.shops.filter((x) => x.id !== shopId);
  const cop = dest === COP;
  const unit = (pid: string) => s.unitOf(pid);
  const rowOf = (pid: string) => rows.find((r) => r.pid === pid);
  const kasa = rows.filter((r) => unit(r.pid) !== 'adet').reduce((a, r) => a + (parseNum(r.qty) || 0), 0);
  const adet = rows.filter((r) => unit(r.pid) === 'adet').reduce((a, r) => a + (parseNum(r.qty) || 0), 0);
  const qtyText = [kasa > 0 ? `${num(kasa)} kasa` : '', adet > 0 ? `${num(adet)} adet` : ''].filter(Boolean).join(' + ');

  const save = () => {
    if (!dest) return setErr('Nereye gittiğini seçin: başka dükkan, pazar ya da çöp.');
    if (!rows.length) return setErr('Balığa dokunup kaç kasa olduğunu yazın.');
    const list: MoveInput[] = rows.map((r) => {
      const m: MoveInput = { date, type: cop ? 'fire' : 'sevk', productId: r.pid, qty: round3(parseNum(r.qty)), from: shopId };
      if (!cop) m.to = dest;
      return m;
    });
    // Aynı gün aynı şey başka telefondan da girildiyse sor
    const dup = list.flatMap((m) => sameMoves(s.moves, m));
    if (
      dup.length &&
      !confirm(
        `Bu gün ${cop ? 'çöpe atılan' : `${ye(s.placeName(dest))} gönderilen`} olarak zaten girilmiş: ${dup
          .map((x) => `${s.productName(x.productId)} ${num(x.qty)} ${unit(x.productId)} (${x.by ?? '?'} girdi)`)
          .join(', ')}. Yine de eklensin mi?`,
      )
    )
      return;
    addMoves(me, list, s.depotIds);
    toast(cop ? `Çöpe atılan ${list.length} balık kaydedildi` : `${ye(s.placeName(dest))} ${list.length} balık gönderildi`);
    onClose();
  };

  const popP = pop ? (s.product(pop) ?? { id: pop, name: s.productName(pop), unit: 'kasa' as const }) : null;
  return (
    <Sheet
      title={`${den(here)} çıkan mal · ${dayShort(date, s.today)} ${shortDate(date)}`}
      onClose={onClose}
      footer={
        <button className="btn primary" onClick={save}>
          {cop ? 'Çöpe atıldı' : 'Gönder'}
          {qtyText ? ` · ${qtyText}` : ''}
        </button>
      }
    >
      <Group label="Nereye gitti?" hint="Depoya geri dönmez: başka dükkana ya da pazara gider, olmadı çöpe atılır.">
        <div className="chips">
          {dests.map((x) => (
            <button key={x.id} type="button" className={x.id === dest ? 'on' : ''} onClick={() => { setDest(x.id); setErr(null); }}>
              {x.pazar ? '🧺' : '🏪'} {x.name}
            </button>
          ))}
          <button type="button" className={cop ? 'on' : ''} onClick={() => { setDest(COP); setErr(null); }}>
            🗑️ Çöpe atıldı
          </button>
        </div>
      </Group>
      <Group label="Balığa dokunun" hint="Dokununca kaç kasa olduğu sorulur. Seçilenler yeşil olur.">
        <div className="fishchips fishpick">
          {fish.map(({ p, h }) => {
            const r = rowOf(p.id);
            return (
              <button key={p.id} type="button" className={r ? 'on' : ''} onClick={() => setPop(p.id)} aria-label={`+ ${p.name}`}>
                <FishPic p={p} />
                <span>{p.name}</span>
                {h > 0 && <small className="dq">elde ~{num(h)}</small>}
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
      {rows.length > 0 && (
        <div className="card tint picked">
          <div className="b" style={{ marginBottom: 6 }}>
            {!dest ? 'Seçilenler' : cop ? 'Çöpe atılan' : `${ye(s.placeName(dest))} giden`}
          </div>
          <ul className="list">
            {rows.map((r) => (
              <li key={r.pid} className="tap" onClick={() => setPop(r.pid)}>
                <span className="grow">
                  <b>{s.productName(r.pid)}</b>
                </span>
                <span className="amt">
                  {r.qty.replace('.', ',')} {unit(r.pid)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
      <DateField value={date} onChange={setDate} />
      {err && <div className="card badbox small" style={{ margin: '4px 0 0' }}>{err}</div>}
      {pop && popP && (
        <QtyPop
          row={{ name: popP.name, qty: rowOf(pop)?.qty ?? '', price: '' }}
          p={popP}
          exists={!!rowOf(pop)}
          noPrice
          hint={(have.get(pop) ?? 0) > 0 ? `${de(here)} yaklaşık ${num(have.get(pop)!)} ${unit(pop)} görünüyor.` : undefined}
          onClose={() => setPop(null)}
          onOk={(r) => {
            const q = toInput(round3(parseNum(r.qty)));
            setRows((rs) => (rs.some((x) => x.pid === pop) ? rs.map((x) => (x.pid === pop ? { pid: pop, qty: q } : x)) : [...rs, { pid: pop, qty: q }]));
            setErr(null);
            setPop(null);
          }}
          onRemove={() => {
            setRows((rs) => rs.filter((x) => x.pid !== pop));
            setPop(null);
          }}
        />
      )}
    </Sheet>
  );
}
