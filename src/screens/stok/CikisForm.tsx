import { useState } from 'react';
import { addMove, type MoveInput } from '../../data/ops';
import { useShop } from '../../data/shop';
import type { MoveType } from '../../data/types';
import { num, parseNum, round2, round3 } from '../../lib/format';
import { DateField, Empty, Group, NumInput, Stepper } from '../../ui/bits';
import { Sheet } from '../../ui/Sheet';
import { toast } from '../../ui/toast';
import { sameMoves } from '../../data/shopstock';
import { ye } from '../../lib/text';

/** Depodan çıkış: dükkana gitti, başka depoya gitti, toptan satıldı ya da bozuldu. */
export function CikisForm({ depot, productId, onClose }: { depot: string; productId?: string; onClose: () => void }) {
  const s = useShop();
  const me = s.me ?? { id: s.uid, name: 'Bilinmeyen' };
  const items = s.stockNow
    .filter((x) => x.depotId === depot && x.qty > 0.0005)
    .map((x) => ({ id: x.productId, name: s.productName(x.productId), qty: x.qty }))
    .sort((a, b) => a.name.localeCompare(b.name, 'tr'));
  const dests = [
    ...s.cfg.shops.map((x) => ({ id: x.id, label: x.name })),
    ...s.cfg.depots.filter((d) => d.id !== depot).map((d) => ({ id: d.id, label: d.name })),
    { id: 'toptan', label: 'Toptan satıldı' },
    { id: 'fire', label: 'Bozuldu (fire)' },
  ];
  const myShop = s.me?.shopId;
  const [pid, setPid] = useState(productId ?? items[0]?.id ?? '');
  const [qty, setQty] = useState('1');
  // Yer önceden seçili gelmez: unutulup mal yanlışlıkla ilk dükkana gitmesin
  const [dest, setDest] = useState(myShop && dests.some((d) => d.id === myShop) ? myShop : '');
  const [money, setMoney] = useState('');
  const [date, setDate] = useState(s.today);
  const [err, setErr] = useState<string | null>(null);
  const cur = items.find((x) => x.id === pid)?.qty ?? 0;
  const u = pid ? s.unitOf(pid) : 'kasa';

  const save = () => {
    const q = parseNum(qty);
    if (!pid) return setErr('Balık seçin.');
    if (!(q > 0)) return setErr(`Kaç ${u} çıktığını yazın.`);
    if (!dest) return setErr('Nereye gittiğini seçin.');
    const type: MoveType = dest === 'toptan' ? 'toptan' : dest === 'fire' ? 'fire' : s.depotIds.has(dest) ? 'transfer' : 'sevk';
    if (type === 'sevk') {
      // Dükkan “📦 depodan geldi” diye zaten girdiyse iki kez sayılmasın (önce bu sorulur)
      const dup = sameMoves(s.moves, { type, date, productId: pid, from: depot, to: dest });
      if (dup.length && !confirm(`Bu gün ${ye(s.placeName(dest))} zaten ${dup.map((x) => `${num(x.qty)} ${s.unitOf(pid)} ${s.productName(pid)} (${x.by ?? '?'} girdi)`).join(', ')} gönderilmiş. Yine de eklensin mi?`)) return;
    }
    if (q > cur + 0.0005 && !confirm(`Depoda ${num(cur)} ${s.unitOf(pid)} var, siz ${num(q)} yazdınız. Yine de kaydedilsin mi?`)) return;
    const m: MoveInput = { date, type, productId: pid, qty: round3(q), from: depot };
    if (type === 'sevk' || type === 'transfer') m.to = dest;
    if (type === 'toptan') {
      const t = parseNum(money);
      if (!Number.isFinite(t) || t < 0) return setErr('Tutarı kontrol edin.');
      if (t > 0) m.total = round2(t);
    }
    addMove(me, m, s.depotIds);
    toast('Çıkış kaydedildi');
    onClose();
  };

  return (
    <Sheet
      title="Depodan çıkış"
      onClose={onClose}
      footer={
        items.length ? (
          <button className="btn primary" onClick={save}>
            Kaydet
          </button>
        ) : undefined
      }
    >
      {items.length === 0 ? (
        <Empty>Depoda balık yok.</Empty>
      ) : (
        <>
          <Group label="Hangi balık?">
            <div className="chips">
              {items.map((x) => (
                <button key={x.id} type="button" className={x.id === pid ? 'on' : ''} onClick={() => setPid(x.id)}>
                  {x.name} ({num(x.qty)})
                </button>
              ))}
            </div>
          </Group>
          <Group label={`Kaç ${u}?`} hint={pid ? `Depoda ${num(cur)} ${u} var${parseNum(qty) > cur ? ' — girilen sayı fazla' : ''}` : undefined}>
            <Stepper value={qty} onChange={setQty} />
          </Group>
          <Group label="Nereye?">
            <div className="chips">
              {dests.map((d) => (
                <button key={d.id} type="button" className={d.id === dest ? 'on' : ''} onClick={() => setDest(d.id)}>
                  {d.label}
                </button>
              ))}
            </div>
          </Group>
          {dest === 'toptan' && (
            <Group label="Alınan para (₺)">
              <NumInput money value={money} onChange={setMoney} />
            </Group>
          )}
          <DateField value={date} onChange={setDate} />
          {err && <div className="card badbox small" style={{ margin: '4px 0 0' }}>{err}</div>}
        </>
      )}
    </Sheet>
  );
}
