import { useState } from 'react';
import { useShopData } from '../../data/shop';
import { useLocalState } from '../../lib/local';
import { Seg } from '../../ui/bits';
import { AlimForm } from '../stok/AlimForm';
import { ExpenseForm, PaymentForm, SaleForm } from './forms';
import { Masraf } from './Masraf';
import { Ozet, type FormReq } from './Ozet';
import { Satis } from './Satis';

type Sub = 'ozet' | 'satis' | 'masraf';
const SUBS: { id: Sub; label: string }[] = [
  { id: 'ozet', label: 'Özet' },
  { id: 'satis', label: 'Satış' },
  { id: 'masraf', label: 'Masraf' },
];

export function Dukkan() {
  const s = useShopData();
  const [subPref, setSub] = useLocalState<Sub>('dukkan-sekme', 'ozet');
  const sub = SUBS.some((x) => x.id === subPref) ? subPref : 'ozet';
  const [form, setForm] = useState<FormReq | null>(null);
  const close = () => setForm(null);
  return (
    <div>
      <div className="subtabs">
        <Seg options={SUBS} value={sub} onChange={setSub} />
      </div>
      {s.loading && (
        <div className="small muted" style={{ margin: '0 16px' }}>
          Yükleniyor…
        </div>
      )}
      {sub === 'ozet' && <Ozet open={setForm} />}
      {sub === 'satis' && <Satis />}
      {sub === 'masraf' && <Masraf />}

      {form?.kind === 'sale' && <SaleForm prev={null} onClose={close} />}
      {form?.kind === 'expense' && <ExpenseForm prev={null} onClose={close} />}
      {form?.kind === 'alim' && <AlimForm onClose={close} />}
      {form?.kind === 'payment' && <PaymentForm prev={null} onClose={close} />}
    </div>
  );
}
