import { useEffect, useState } from 'react';
import { saveProfile } from '../data/ops';
import { useShop } from '../data/shop';
import { personByEmail, PersonButtons } from '../lib/people';
import { Field } from '../ui/bits';
import { Sheet } from '../ui/Sheet';

/** İlk girişte ad sorulur; girilen her kayıtta bu ad görünür. */
export function ProfileSetup({ onClose }: { onClose?: () => void }) {
  const s = useShop();
  const [name, setName] = useState(s.me?.name ?? '');
  const [shopId, setShopId] = useState(s.me?.shopId ?? '');
  const save = () => {
    if (!name.trim()) return;
    saveProfile(s.uid, { name: name.trim(), shopId, email: s.email });
    onClose?.();
  };
  // Girişli kullanımda kişi e-postasından bilinir; ad sorulmaz.
  useEffect(() => {
    const k = personByEmail(s.email);
    if (!s.me && k) {
      saveProfile(s.uid, { name: k.name, shopId: '', email: s.email });
      onClose?.();
    }
  }, [s.me, s.email, s.uid, onClose]);
  // İlk açılış: 3 kişiden biri seçilir (girişli kullanımda e-postadan kendiliğinden bilinir).
  if (!s.me) {
    const known = personByEmail(s.email);
    return (
      <Sheet title="Kim kullanıyor?" onClose={() => onClose?.()}>
        <p style={{ marginTop: 0 }}>Girdiğiniz kayıtlarda adınız görünecek.</p>
        <PersonButtons
          picked={known?.id}
          onPick={(p) => {
            saveProfile(s.uid, { name: p.name, shopId: '', email: s.email });
            onClose?.();
          }}
        />
      </Sheet>
    );
  }
  return (
    <Sheet
      title={s.me ? 'Bilgilerim' : 'Hoş geldiniz'}
      onClose={() => onClose?.()}
      footer={
        <button className="btn primary" onClick={save} disabled={!name.trim()}>
          {s.me ? 'Kaydet' : 'Devam'}
        </button>
      }
    >
      {!s.me && <p style={{ marginTop: 0 }}>Girdiğiniz satış, masraf ve stok kayıtlarında adınız görünecek.</p>}
      <Field label="Adınız">
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="ör. Mehmet" />
      </Field>
      <Field label="Genelde hangi dükkandasınız?" hint="Satış ve masraf girerken bu dükkan kendiliğinden seçilir.">
        <select value={shopId} onChange={(e) => setShopId(e.target.value)}>
          <option value="">Belli değil / hepsi</option>
          {s.cfg.shops.map((x) => (
            <option key={x.id} value={x.id}>
              {x.name}
            </option>
          ))}
        </select>
      </Field>
    </Sheet>
  );
}
