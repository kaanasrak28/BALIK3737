import { useMemo, useState } from 'react';
import { saveConfig } from '../data/ops';
import { useShopData } from '../data/shop';
import { longDate } from '../lib/dates';
import { fold } from '../lib/text';
import { FishPic } from '../ui/FishPic';
import { toast } from '../ui/toast';

const isAndroid = /Android/i.test(navigator.userAgent);

/** Kanal bağlantısını tarayıcıda değil, doğrudan WhatsApp uygulamasında açan adres. */
function appLink(url: string) {
  const code = url.split('/channel/')[1]?.split(/[?#]/)[0];
  if (!code) return url;
  if (isAndroid)
    return `intent://whatsapp.com/channel/${code}#Intent;scheme=https;package=com.whatsapp;S.browser_fallback_url=${encodeURIComponent(url)};end`;
  return url;
}

/** WhatsApp kanalı: bugün gelen balıkların adlarıyla hazır duyuru (kasa ve fiyat yazılmaz). */
export function WhatsApp() {
  const s = useShopData();
  // Bugün alınan ya da dükkanlara inen balıklar kendiliğinden seçili gelir
  const todays = useMemo(
    () => [...new Set(s.moves.filter((m) => m.date === s.today && (m.type === 'alim' || m.type === 'sevk')).map((m) => m.productId))],
    [s.moves, s.today],
  );
  // Sekmeye her girişte boş başlar; istenirse bugün gelenler tek dokunuşla seçilir
  const [sel, setPicked] = useState<string[]>([]);
  const products = s.cfg.products.filter((p) => !p.hidden);
  const toggle = (id: string) => setPicked(sel.includes(id) ? sel.filter((x) => x !== id) : [...sel, id]);
  const names = products.filter((p) => sel.includes(p.id)).map((p) => p.name);
  const shops = s.cfg.shops.filter((x) => fold(x.name) !== 'pazarlar').map((x) => x.name).join(' ve ');
  const pazar = s.cfg.shops.some((x) => fold(x.name) === 'pazarlar');
  const auto =
    `🐟 Günaydın! Bugün (${longDate(s.today)}) taze balıklarımız geldi:\n` +
    (names.length ? names.map((n) => `• ${n}`).join('\n') : '• …') +
    `\n\n📍 ${shops} şubelerimizde${pazar ? ' ve haftalık pazarlarda' : ''} sizi bekliyoruz. Kanalımızı takip edin, her gün ne geldiyse buradan duyuruyoruz!`;
  const [text, setText] = useState<string | null>(null);
  const msg = text ?? auto;

  const share = async () => {
    try {
      if (navigator.share) await navigator.share({ text: msg });
      else location.href = `whatsapp://send?text=${encodeURIComponent(msg)}`;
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
    <div>
      <div className="card kanal">
        <div className="row between">
          <h2 style={{ margin: 0 }}>📣 Kanalımız</h2>
          <button className="btn small ghost" onClick={setLink}>
            {s.cfg.kanal ? 'Bağlantıyı değiştir' : 'Kanal ekle'}
          </button>
        </div>
        {s.cfg.kanal ? (
          <a className="btn primary big block wa" style={{ marginTop: 10 }} href={appLink(s.cfg.kanal)} rel="noopener noreferrer">
            🎥 Kanalı WhatsApp'ta aç
          </a>
        ) : (
          <button className="btn primary big block wa" style={{ marginTop: 10 }} onClick={setLink}>
            🔗 Kanalı bağla
          </button>
        )}
        <p className="tiny muted" style={{ margin: '6px 0 0' }}>Video ya da fotoğraf atmak için kanalı açıp oradan çekin.</p>
      </div>

      <div className="card">
        <h2 style={{ margin: '0 0 4px' }}>🐟 Bugünün duyurusu</h2>
        <p className="small muted" style={{ margin: '0 0 10px' }}>
          Duyuruya koymak istediğin balıklara dokun. Yalnızca adları yazılır; kasa ve fiyat yazılmaz.
        </p>
        {todays.length > 0 && (
          <button className="btn small" style={{ marginBottom: 8 }} onClick={() => { setPicked(todays); setText(null); }}>
            ✓ Bugün gelenleri seç ({todays.length})
          </button>
        )}
        <div className="fishchips fishpick">
          {products.map((p) => (
            <button key={p.id} type="button" className={sel.includes(p.id) ? 'on' : ''} onClick={() => { toggle(p.id); setText(null); }}>
              <FishPic p={p} />
              <span>{p.name}</span>
              {sel.includes(p.id) && <em className="badge">✓</em>}
            </button>
          ))}
        </div>
        <div className="tiny muted" style={{ margin: '10px 0 4px' }}>Duyuru metni (istersen değiştir):</div>
        <textarea rows={8} value={msg} onChange={(e) => setText(e.target.value)} style={{ width: '100%' }} />
        <div className="row" style={{ gap: 8, marginTop: 8 }}>
          <button className="btn primary grow wa" onClick={share}>
            WhatsApp'ta paylaş
          </button>
          <button className="btn" onClick={copy}>
            Kopyala
          </button>
        </div>
        <p className="tiny muted" style={{ margin: '6px 0 0' }}>
          Paylaş'a basınca çıkan listeden WhatsApp'ı, sonra kendi kanalınızı seçin. Olmazsa Kopyala'ya basıp kanala yapıştırın.
        </p>
      </div>
    </div>
  );
}
