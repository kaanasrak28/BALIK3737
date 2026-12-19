import { useRef, useState } from 'react';
import { useShopData } from '../data/shop';
import { ExpenseForm, PaymentForm, SaleForm } from './dukkan/forms';
import { AlimForm } from './stok/AlimForm';
import { CikisForm } from './stok/CikisForm';

type F = 'satis' | 'masraf' | 'alim' | 'tara' | 'cikis' | 'odeme';
const ITEMS: { id: F; ic: string; t: string; s: string }[] = [
  { id: 'satis', ic: '💵', t: 'Satış', s: 'Günün satışı (nakit, kart)' },
  { id: 'alim', ic: '🐟', t: 'Balık alımı', s: "Hal'den gelen kasalar" },
  { id: 'tara', ic: '📷', t: 'Kağıttan tara', s: 'Fişin fotoğrafını çek' },
  { id: 'cikis', ic: '📤', t: 'Depodan çıkış', s: 'Dükkana giden, satılan' },
  { id: 'masraf', ic: '🧾', t: 'Masraf', s: 'Kira, buz, mazot…' },
  { id: 'odeme', ic: '👷', t: 'Personel ödemesi', s: 'Maaş, avans' },
];

/** Tüm kayıt girişleri tek ekranda. */
export function Giris() {
  const s = useShopData();
  const [f, setF] = useState<F | null>(null);
  const [file, setFile] = useState<File | undefined>();
  const cam = useRef<HTMLInputElement>(null);
  const close = () => {
    setF(null);
    setFile(undefined);
  };
  return (
    <div>
      <div className="entrygrid">
        {ITEMS.map((x) => (
          <button key={x.id} type="button" className="entry" onClick={() => (x.id === 'tara' ? cam.current?.click() : setF(x.id))}>
            <span className="ic">{x.ic}</span>
            <b>{x.t}</b>
            <small>{x.s}</small>
          </button>
        ))}
      </div>
      <input
        ref={cam}
        type="file"
        accept="image/*"
        capture="environment"
        hidden
        onChange={(e) => {
          const g = e.target.files?.[0];
          e.target.value = '';
          if (g) {
            setFile(g);
            setF('alim');
          }
        }}
      />
      {f === 'satis' && <SaleForm prev={null} onClose={close} />}
      {f === 'masraf' && <ExpenseForm prev={null} onClose={close} />}
      {f === 'odeme' && <PaymentForm prev={null} onClose={close} />}
      {f === 'alim' && <AlimForm file={file} onClose={close} />}
      {f === 'cikis' && <CikisForm depot={s.cfg.depots[0]?.id ?? ''} onClose={close} />}
    </div>
  );
}
