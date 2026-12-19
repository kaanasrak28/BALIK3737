import { useMemo, useRef, useState } from 'react';
import { saveConfig } from '../data/ops';
import { useShopData } from '../data/shop';
import { longDate } from '../lib/dates';
import { toast } from '../ui/toast';
import { ExpenseForm } from './dukkan/forms';
import { AlimForm } from './stok/AlimForm';
import { CikisForm } from './stok/CikisForm';

type F = 'masraf' | 'alim' | 'tara' | 'cikis';
const ITEMS: { id: F; ic: string; t: string; s: string }[] = [
  { id: 'alim', ic: '🐟', t: 'Balık alımı', s: "Hal'den gelen kasalar" },
  { id: 'tara', ic: '📷', t: 'Kağıttan tara', s: 'Notun fotoğrafını çek' },
  { id: 'cikis', ic: '📤', t: 'Depodan çıkış', s: 'Dükkana giden, satılan' },
  { id: 'masraf', ic: '🧾', t: 'Masraf', s: 'Kira, buz, mazot…' },
];

/** Kayıt girişleri + WhatsApp kanalına günlük duyuru. Satış, Dükkanlar sekmesinden girilir. */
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
      <Kanal />
      <div className="entrygrid">
        {ITEMS.map((x) => (
          <button key={x.id} type="button" className="entry" onClick={() => (x.id === 'tara' ? cam.current?.click() : setF(x.id))}>
            <span className="ic">{x.ic}</span>
            <b>{x.t}</b>
            <small>{x.s}</small>
          </button>
        ))}
      </div>
      <p className="tiny muted" style={{ margin: '0 16px 16px' }}>
        Günlük satış ve personel ödemesi: Dükkanlar sekmesinden girilir.
      </p>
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
      {f === 'masraf' && <ExpenseForm prev={null} onClose={close} />}
      {f === 'alim' && <AlimForm file={file} onClose={close} />}
      {f === 'cikis' && <CikisForm depot={s.cfg.depots[0]?.id ?? ''} onClose={close} />}
    </div>
  );
}

/** WhatsApp kanalı: bugün gelen balıklardan hazır duyuru metni; paylaş ya da kanalı aç. */
function Kanal() {
  const s = useShopData();
  const fish = useMemo(() => {
    const ids = [...new Set(s.moves.filter((m) => m.date === s.today && (m.type === 'alim' || m.type === 'sevk')).map((m) => m.productId))];
    return ids.map((id) => s.productName(id));
  }, [s]);
  const shops = s.cfg.shops.map((x) => x.name).join(' ve ');
  const auto =
    `🐟 Günaydın! Bugün (${longDate(s.today)}) taze balıklarımız geldi:\n` +
    (fish.length ? fish.map((n) => `• ${n}`).join('\n') : '• (bugün gelen balıkları yazın)') +
    `\n\n📍 ${shops} dükkanlarımızda sizi bekliyoruz. Kanalımızı takip edin, her gün ne geldiyse buradan duyuruyoruz!`;
  const [text, setText] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const msg = text ?? auto;

  const share = async () => {
    try {
      if (navigator.share) await navigator.share({ text: msg });
      else window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank', 'noopener');
    } catch {
      /* paylaşım iptal edildi */
    }
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(msg);
      toast('Metin kopyalandı. Kanala yapıştırabilirsiniz.');
    } catch {
      toast('Kopyalanamadı', 'err');
    }
  };
  const setLink = () => {
    const v = prompt('WhatsApp kanalının bağlantısını yapıştırın (Kanal → Paylaş → Bağlantıyı kopyala):', s.cfg.kanal ?? '');
    if (v == null) return;
    const t = v.trim();
    if (t && !/^https:\/\/(www\.)?whatsapp\.com\/channel\//.test(t)) return toast('Bu bir WhatsApp kanal bağlantısı değil', 'err');
    saveConfig({ ...s.cfg, kanal: t || undefined });
    toast(t ? 'Kanal bağlantısı kaydedildi' : 'Kanal bağlantısı silindi');
  };

  return (
    <div className="card kanal">
      <div className="row between">
        <h2 style={{ margin: 0 }}>📣 WhatsApp kanalı</h2>
        <button className="btn small ghost" onClick={setLink}>
          {s.cfg.kanal ? 'Bağlantı' : 'Kanal ekle'}
        </button>
      </div>
      <p className="small muted" style={{ margin: '6px 0 10px' }}>
        Balık gelince duyuru yapın. Video için kanalı açıp oradan çekin.
      </p>
      <div className="bigbtns" style={{ margin: 0 }}>
        <button className="btn primary big wa" onClick={() => setOpen(!open)}>
          <span className="e">🐟</span> Bugünün duyurusu
        </button>
        {s.cfg.kanal ? (
          <a className="btn big" href={s.cfg.kanal} target="_blank" rel="noopener noreferrer">
            <span className="e">🎥</span> Kanalı aç
          </a>
        ) : (
          <button className="btn big" onClick={setLink}>
            <span className="e">🔗</span> Kanalı bağla
          </button>
        )}
      </div>
      {open && (
        <div style={{ marginTop: 10 }}>
          <textarea rows={7} value={msg} onChange={(e) => setText(e.target.value)} style={{ width: '100%' }} />
          <div className="row" style={{ gap: 8, marginTop: 8 }}>
            <button className="btn primary grow wa" onClick={share}>
              WhatsApp'ta paylaş
            </button>
            <button className="btn" onClick={copy}>
              Kopyala
            </button>
          </div>
          <p className="tiny muted" style={{ margin: '6px 0 0' }}>
            Paylaş'a basınca WhatsApp açılır; listeden kendi kanalınızı seçin. Olmazsa Kopyala'ya basıp kanala yapıştırın.
          </p>
        </div>
      )}
    </div>
  );
}
