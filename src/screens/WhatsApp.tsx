import { useMemo, useState } from 'react';
import { saveConfig } from '../data/ops';
import { useShopData } from '../data/shop';
import { longDate } from '../lib/dates';
import { fold } from '../lib/text';
import { FishPic } from '../ui/FishPic';
import { toast } from '../ui/toast';

const isAndroid = /Android/i.test(navigator.userAgent);
const KEY = 'balikci:kanal';

/** Duyuruda boy/çeşit ayrımı yapılmaz: bu balıklar tek ad altında birleşir (yalnızca bu sekmede). */
const GROUP: Record<string, { id: string; name: string }> = {
  mezgit: { id: 'mezgit', name: 'Mezgit' },
  'mezgit-ince': { id: 'mezgit', name: 'Mezgit' },
  barbunya: { id: 'barbunya', name: 'Barbun' },
  'barbun-ince': { id: 'barbunya', name: 'Barbun' },
  levrek: { id: 'levrek', name: 'Levrek çeşitleri' },
  'levrek-46': { id: 'levrek', name: 'Levrek çeşitleri' },
  cipura: { id: 'cipura', name: 'Çupra çeşitleri' },
  'cipura-46': { id: 'cipura', name: 'Çupra çeşitleri' },
};
const gid = (id: string) => GROUP[id]?.id ?? id;

/** Saate göre selam: sabah "Günaydın!", gündüz "Merhaba!", akşam "İyi akşamlar!" */
function selam() {
  const h = new Date().getHours();
  return h < 11 ? 'Günaydın!' : h < 18 ? 'Merhaba!' : 'İyi akşamlar!';
}

/** Yapıştırılan metnin içinden kanal kodunu bulur ("… takip edin: https://whatsapp.com/channel/XYZ" de olur). */
function chanCode(text: string) {
  return /whatsapp\.com\/channel\/([A-Za-z0-9_-]+)/i.exec(text)?.[1];
}

/** Kanalı tarayıcıda değil, doğrudan WhatsApp uygulamasında açar; uygulama açılmazsa web bağlantısına geçer. */
function openChannel(code: string) {
  const web = `https://whatsapp.com/channel/${code}`;
  if (isAndroid) {
    location.href = `intent://whatsapp.com/channel/${code}#Intent;scheme=https;package=com.whatsapp;S.browser_fallback_url=${encodeURIComponent(web)};end`;
    return;
  }
  let left = false;
  const onHide = () => { left = true; };
  document.addEventListener('visibilitychange', onHide, { once: true });
  window.addEventListener('pagehide', onHide, { once: true });
  location.href = `whatsapp://channel/${code}`;
  setTimeout(() => {
    document.removeEventListener('visibilitychange', onHide);
    window.removeEventListener('pagehide', onHide);
    if (!left && document.visibilityState === 'visible') window.open(web, '_blank');
  }, 1800);
}

/** WhatsApp kanalı: bugün gelen balıkların adlarıyla hazır duyuru (kasa ve fiyat yazılmaz). */
export function WhatsApp() {
  const s = useShopData();
  // Bugün alınan ya da dükkanlara inen balıklar kendiliğinden seçili gelir
  const todays = useMemo(
    () => [...new Set(s.moves.filter((m) => m.date === s.today && (m.type === 'alim' || m.type === 'sevk') && m.productId !== 'hamsi-sok').map((m) => gid(m.productId)))],
    [s.moves, s.today],
  );
  // Sekmeye her girişte boş başlar; istenirse bugün gelenler tek dokunuşla seçilir
  const [sel, setPicked] = useState<string[]>([]);
  // Şoklu hamsi duyuruya konmaz (müşteriler sevmiyor); diğer yerlerde durur
  const products = useMemo(() => {
    const out: { id: string; name: string; p: (typeof s.cfg.products)[number] }[] = [];
    for (const p of s.cfg.products) {
      if (p.hidden || p.id === 'hamsi-sok') continue;
      const g = GROUP[p.id];
      const id = g?.id ?? p.id;
      if (!out.some((x) => x.id === id)) out.push({ id, name: g?.name ?? p.name, p });
    }
    return out;
  }, [s.cfg.products]);
  const toggle = (id: string) => setPicked(sel.includes(id) ? sel.filter((x) => x !== id) : [...sel, id]);
  const names = products.filter((p) => sel.includes(p.id)).map((p) => p.name);
  const shops = s.cfg.shops.filter((x) => !x.pazar && fold(x.name) !== 'pazarlar').map((x) => x.name).join(' ve ');
  const pazar = s.cfg.shops.some((x) => x.pazar || fold(x.name) === 'pazarlar');
  const auto =
    `🐟 ${selam()} Bugün (${longDate(s.today)}) taze balıklarımız geldi:\n` +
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
  // Bağlantı bir kez girilince hem ayarlara hem bu telefona kaydedilir, hep durur
  const saved = chanCode(s.cfg.kanal ?? '') ?? chanCode(localStorage.getItem(KEY) ?? '');
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const saveLink = () => {
    const code = chanCode(draft);
    if (!code) return toast('İçinde whatsapp.com/channel/… olan bağlantıyı yapıştırın', 'err');
    const url = `https://whatsapp.com/channel/${code}`;
    localStorage.setItem(KEY, url);
    saveConfig({ ...s.cfg, kanal: url });
    setEditing(false);
    toast('Kanal bağlantısı kaydedildi');
  };
  const paste = async () => {
    try {
      setDraft(await navigator.clipboard.readText());
    } catch {
      toast('Uzun basıp “Yapıştır”ı seçin', 'err');
    }
  };

  return (
    <div>
      <div className="card kanal">
        <h2 style={{ margin: 0 }}>📣 Kanalımız</h2>
        {saved && !editing ? (
          <>
            <button className="btn primary big block wa" style={{ marginTop: 10 }} onClick={() => openChannel(saved)}>
              🎥 Kanalı WhatsApp'ta aç
            </button>
            <div className="row between" style={{ marginTop: 6, gap: 8 }}>
              <span className="tiny muted" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                🔗 whatsapp.com/channel/{saved}
              </span>
              <button className="btn small ghost" onClick={() => { setDraft(''); setEditing(true); }}>
                Değiştir
              </button>
            </div>
            <p className="tiny muted" style={{ margin: '6px 0 0' }}>Video ya da fotoğraf atmak için kanalı açıp oradan çekin.</p>
          </>
        ) : (
          <>
            <p className="small muted" style={{ margin: '6px 0 8px' }}>
              WhatsApp'ta kanalınızı açın → kanal adına dokunun → <b>Bağlantıyı kopyala</b>. Sonra buraya yapıştırın. Bir kez yeter.
            </p>
            <input
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="https://whatsapp.com/channel/…"
              style={{ width: '100%' }}
            />
            <div className="row" style={{ gap: 8, marginTop: 8 }}>
              <button className="btn" onClick={paste}>📋 Yapıştır</button>
              <button className="btn primary grow wa" onClick={saveLink}>Kaydet</button>
              {saved && <button className="btn ghost" onClick={() => setEditing(false)}>Vazgeç</button>}
            </div>
          </>
        )}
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
              <FishPic p={p.p} />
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
