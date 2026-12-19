import { resizePhoto } from '../lib/photo';
import { useState } from 'react';
import { logout } from '../data/auth';
import { exportCsv, exportJson, type CsvKind } from '../data/backup';
import { ExcelBtn } from './dukkan/Ozet';
import { addMonths, monthKey, monthName } from '../lib/dates';
import { saveConfig } from '../data/ops';
import { useShop } from '../data/shop';
import { projectId, store } from '../data/store';
import type { Config, Place, Product, Unit } from '../data/types';
import { TUYA } from '../lib/camera';
import { useInstall } from '../lib/pwa';
import { Field, Seg } from '../ui/bits';
import { IconDownload, IconPhone, IconPlus } from '../ui/Icons';
import { Sheet } from '../ui/Sheet';
import { toast } from '../ui/toast';
import { PRESETS, type PresetId } from '../weather/assess';
import { searchPlace, type GeoResult } from '../weather/openmeteo';
import type { Port } from '../weather/ports';
import { useSeaSettings } from '../weather/useWeather';
import { ProfileSetup } from './ProfileSetup';

const shortId = () => store.newId().slice(0, 8);

export function Ayarlar() {
  const s = useShop();
  const [profile, setProfile] = useState(false);
  const setCfg = (patch: Partial<Config>) => {
    saveConfig({ ...s.cfg, ...patch });
    toast('Ayar kaydedildi');
  };

  return (
    <div>
      <div className="card">
        <h2>Hesabım</h2>
        <div className="kv">
          <span>Ad</span>
          <span className="v">{s.me?.name ?? '—'}</span>
          <span>Dükkan</span>
          <span className="v">{s.me?.shopId ? s.shopName(s.me.shopId) : 'Belli değil'}</span>
          {s.email && (
            <>
              <span>E-posta</span>
              <span className="v small">{s.email}</span>
            </>
          )}
        </div>
        <div className="btns" style={{ marginTop: 12 }}>
          <button className="btn" onClick={() => setProfile(true)}>
            Düzenle
          </button>
          {store.cloud && (
            <button className="btn danger" onClick={() => confirm('Bu telefonda oturum kapatılsın mı?') && logout()}>
              Çıkış yap
            </button>
          )}
        </div>
      </div>

      {store.cloud ? (
        <div className="card tint small">
          <b>Bulut eşitleme açık.</b> Girilen her kayıt ailedeki tüm telefonlarda anında görünür. İnternet yokken girilenler telefonda bekler,
          bağlantı gelince kendiliğinden gönderilir. <span className="muted">(Firebase: {projectId})</span>
        </div>
      ) : (
        <div className="card warnbox small">
          <b>Yerel mod:</b> kayıtlar yalnızca bu telefonda tutuluyor, diğer telefonlarla eşitlenmiyor. Eşitleme için ücretsiz Firebase
          kurulumu yapılmalı (KURULUM.md dosyasındaki adımlar).
        </div>
      )}

      <InstallCard />
      <SeaCard />

      <div className="section-title">İşletme ayarları (tüm telefonlarda ortak)</div>
      <PlaceList shop title="Dükkanlar" noun="Dükkan" items={s.cfg.shops} onChange={(shops) => setCfg({ shops })} />
      <PlaceList title="Depolar" noun="Depo" items={s.cfg.depots} onChange={(depots) => setCfg({ depots })} />
      <ProductList items={s.cfg.products} onChange={(products) => setCfg({ products })} />
      <StringList title="Masraf kategorileri" noun="Kategori" items={s.cfg.expenseCats} onChange={(expenseCats) => setCfg({ expenseCats })} />
      <StringList title="Mal alınan yerler (haller)" noun="Yer" items={s.cfg.sources} onChange={(sources) => setCfg({ sources })} />

      <BackupCard />

      <p className="tiny muted" style={{ margin: '8px 16px 20px' }}>
        Balıkçım · sürüm {__BUILD__} · Hava: Open-Meteo.com (CC BY 4.0) · Tekne haritası: MarineTraffic
      </p>
      {profile && <ProfileSetup onClose={() => setProfile(false)} />}
    </div>
  );
}

function InstallCard() {
  const i = useInstall();
  if (i.standalone) return null;
  return (
    <div className="card">
      <h2>Telefona yükle</h2>
      {i.canInstall ? (
        <button className="btn primary block" onClick={i.install}>
          <IconPhone /> Ana ekrana ekle
        </button>
      ) : i.ios ? (
        <p className="small" style={{ margin: 0 }}>
          Safari'de alttaki <b>Paylaş</b> düğmesine basın, ardından <b>Ana Ekrana Ekle</b>'yi seçin.
        </p>
      ) : (
        <p className="small" style={{ margin: 0 }}>
          Chrome'da sağ üstteki <b>⋮</b> menüsünden <b>Ana ekrana ekle</b> ya da <b>Uygulamayı yükle</b>'yi seçin.
        </p>
      )}
      <p className="small muted" style={{ marginBottom: 0 }}>
        Yüklenince simgesiyle normal bir uygulama gibi açılır. Play Store gerekmez, güncellemeler kendiliğinden gelir.
      </p>
    </div>
  );
}

function SeaCard() {
  const sea = useSeaSettings();
  const [search, setSearch] = useState(false);
  const toggle = (id: string, on: boolean) => sea.setOn(on ? [...sea.on, id] : sea.on.filter((x) => x !== id));
  return (
    <div className="card">
      <h2>Deniz ve limanlar</h2>
      <p className="small muted" style={{ marginTop: 0 }}>
        Bu ayarlar yalnızca bu telefon içindir.
      </p>
      <Field label="Tekne tipi (Uygun / Dikkat / Kötü renklerini belirler)" hint={PRESETS[sea.preset]?.hint}>
        <Seg<PresetId>
          options={(Object.keys(PRESETS) as PresetId[]).map((id) => ({ id, label: PRESETS[id].label }))}
          value={sea.preset}
          onChange={sea.setPreset}
        />
      </Field>
      <div className="field">
        <span className="lbl">Gösterilecek limanlar</span>
        {sea.all.map((p) => (
          <label className="check" key={p.id}>
            <input type="checkbox" checked={sea.on.includes(p.id)} onChange={(e) => toggle(p.id, e.target.checked)} />
            <span className="grow">
              {p.name} <span className="small muted">· {p.region}</span>
            </span>
            {p.custom && (
              <button
                type="button"
                className="btn small danger"
                onClick={(e) => {
                  e.preventDefault();
                  sea.setCustom(sea.custom.filter((x) => x.id !== p.id));
                  sea.setOn(sea.on.filter((x) => x !== p.id));
                }}
              >
                Sil
              </button>
            )}
          </label>
        ))}
      </div>
      <button className="btn small ghost" onClick={() => setSearch(true)}>
        <IconPlus /> Başka bir yer ekle
      </button>
      {search && (
        <PlaceSearch
          onClose={() => setSearch(false)}
          onPick={(r) => {
            const p: Port = { id: `c${r.id}`, name: r.name, region: r.area || 'Eklenen yer', lat: r.lat, lon: r.lon, custom: true };
            if (!sea.custom.some((x) => x.id === p.id)) sea.setCustom([...sea.custom, p]);
            if (!sea.on.includes(p.id)) sea.setOn([...sea.on, p.id]);
            toast(`${r.name} eklendi`);
            setSearch(false);
          }}
        />
      )}
    </div>
  );
}

function PlaceSearch({ onClose, onPick }: { onClose: () => void; onPick: (r: GeoResult) => void }) {
  const [q, setQ] = useState('');
  const [res, setRes] = useState<GeoResult[] | null>(null);
  const [busy, setBusy] = useState(false);
  const go = async () => {
    if (!q.trim()) return;
    setBusy(true);
    try {
      setRes(await searchPlace(q.trim()));
    } catch {
      toast('Arama yapılamadı. İnternet bağlantısını kontrol edin.', 'err');
    } finally {
      setBusy(false);
    }
  };
  return (
    <Sheet title="Yer ekle" onClose={onClose}>
      <form
        className="row"
        onSubmit={(e) => {
          e.preventDefault();
          go();
        }}
      >
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="ör. Bafra, Akçakoca, Kumkapı" />
        <button className="btn primary" disabled={busy}>
          Ara
        </button>
      </form>
      <p className="small muted">Kıyıdaki bir yeri seçin; dalga tahmini en yakın deniz noktasından alınır.</p>
      {res && res.length === 0 && <p>Sonuç bulunamadı.</p>}
      <ul className="list">
        {res?.map((r) => (
          <li key={r.id} className="tap" onClick={() => onPick(r)}>
            <div className="grow">
              <div className="b">{r.name}</div>
              <div className="small muted">{r.area}</div>
            </div>
            <IconPlus width={20} />
          </li>
        ))}
      </ul>
    </Sheet>
  );
}

/** Seçilen fotoğrafı küçültüp (en fazla 320 px) JPEG olarak döndürür; tüm telefonlarla paylaşıldığı için küçük tutulur. */
const smallPhoto = (f: File) => resizePhoto(f, 900, 0.7);

function PlaceList({ title, noun, items, onChange, shop }: { title: string; noun: string; items: Place[]; onChange: (p: Place[]) => void; shop?: boolean }) {
  const set = (id: string, patch: Partial<Place>) => onChange(items.map((x) => (x.id === id ? { ...x, ...patch } : x)));
  return (
    <div className="card">
      <h2>{title}</h2>
      <ul className="list">
        {items.map((p) => (
          <li key={p.id} style={{ flexWrap: 'wrap' }}>
            {shop && (
              <label className="thumb" title="Resim seç">
                {p.photo ? <img src={p.photo} alt="" /> : <span>📷</span>}
                <input
                  type="file"
                  accept="image/*"
                  hidden
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    e.target.value = '';
                    if (f) set(p.id, { photo: await smallPhoto(f) });
                  }}
                />
              </label>
            )}
            <span className="grow b">{p.name}</span>
            <button
              className="btn small"
              onClick={() => {
                const n = prompt(`${noun} adı`, p.name);
                if (n && n.trim()) set(p.id, { name: n.trim() });
              }}
            >
              Adı
            </button>
            {shop && (
              <button
                className="btn small"
                onClick={() => {
                  if (confirm('Bu dükkanın kamerası Tuya Smart uygulamasında mı?\n\nTamam: Kamera düğmesi Tuya Smart uygulamasını açar.\nİptal: Başka bir bağlantı yazın ya da kamerayı kaldırın.')) {
                    set(p.id, { cam: TUYA });
                    return;
                  }
                  const n = prompt('Kamera bağlantısı (boş bırakırsanız kamera düğmesi kaldırılır)', p.cam && p.cam !== TUYA ? p.cam : '');
                  if (n !== null) set(p.id, { cam: n.trim() || undefined });
                }}
              >
                Kamera
              </button>
            )}
            {items.length > 1 && (
              <button
                className="btn small danger"
                onClick={() => confirm(`"${p.name}" listeden kaldırılsın mı? Eski kayıtlar silinmez.`) && onChange(items.filter((x) => x.id !== p.id))}
              >
                Kaldır
              </button>
            )}
          </li>
        ))}
      </ul>
      {shop && <p className="tiny muted">Resme dokunarak dükkanın fotoğrafını seçebilirsiniz.</p>}
      <button
        className="btn small ghost"
        onClick={() => {
          const n = prompt(`Yeni ${noun.toLowerCase()} adı`);
          if (n && n.trim()) onChange([...items, { id: shortId(), name: n.trim() }]);
        }}
      >
        <IconPlus /> {noun} ekle
      </button>
    </div>
  );
}

function ProductList({ items, onChange }: { items: Product[]; onChange: (p: Product[]) => void }) {
  const [edit, setEdit] = useState<Product | 'new' | null>(null);
  const [all, setAll] = useState(false);
  const shown = all ? items : items.slice(0, 8);
  return (
    <div className="card">
      <h2>Ürünler</h2>
      <ul className="list">
        {shown.map((p) => (
          <li key={p.id} className="tap" onClick={() => setEdit(p)}>
            <span className="grow">
              <span className={p.hidden ? 'muted' : 'b'}>{p.name}</span> {p.hidden && <span className="tag">gizli</span>}
            </span>
            <span className="small muted">{p.unit}</span>
          </li>
        ))}
      </ul>
      <div className="btns">
        {items.length > 8 && (
          <button className="btn small" onClick={() => setAll(!all)}>
            {all ? 'Daha az göster' : `Tümünü göster (${items.length})`}
          </button>
        )}
        <button className="btn small ghost" onClick={() => setEdit('new')}>
          <IconPlus /> Ürün ekle
        </button>
      </div>
      {edit && (
        <ProductSheet
          prev={edit === 'new' ? null : edit}
          onClose={() => setEdit(null)}
          onSave={(p) => {
            onChange(edit === 'new' ? [...items, p] : items.map((x) => (x.id === p.id ? p : x)));
            setEdit(null);
          }}
        />
      )}
    </div>
  );
}

function ProductSheet({ prev, onClose, onSave }: { prev: Product | null; onClose: () => void; onSave: (p: Product) => void }) {
  const [name, setName] = useState(prev?.name ?? '');
  const [unit, setUnit] = useState<Unit>(prev?.unit ?? 'kasa');
  const [hidden, setHidden] = useState(!!prev?.hidden);
  return (
    <Sheet
      title={prev ? 'Ürünü düzenle' : 'Ürün ekle'}
      onClose={onClose}
      footer={
        <button className="btn primary" disabled={!name.trim()} onClick={() => onSave({ id: prev?.id ?? shortId(), name: name.trim(), unit, hidden })}>
          Kaydet
        </button>
      }
    >
      <Field label="Ürün adı">
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="ör. Hamsi" />
      </Field>
      <Field label="Birim" hint="Stok ve alımlar bu birimle tutulur.">
        <Seg<Unit>
          options={[
            { id: 'kg', label: 'Kilogram' },
            { id: 'kasa', label: 'Kasa' },
            { id: 'adet', label: 'Adet' },
          ]}
          value={unit}
          onChange={setUnit}
        />
      </Field>
      <label className="check">
        <input type="checkbox" checked={hidden} onChange={(e) => setHidden(e.target.checked)} /> Listelerde gösterme (satılmayan ürün)
      </label>
    </Sheet>
  );
}

function StringList({ title, noun, items, onChange }: { title: string; noun: string; items: string[]; onChange: (v: string[]) => void }) {
  return (
    <div className="card">
      <h2>{title}</h2>
      <div className="chips">
        {items.map((x) => (
          <button key={x} onClick={() => items.length > 1 && confirm(`"${x}" listeden kaldırılsın mı?`) && onChange(items.filter((y) => y !== x))}>
            {x} <span className="muted">✕</span>
          </button>
        ))}
      </div>
      <button
        className="btn small ghost"
        style={{ marginTop: 8 }}
        onClick={() => {
          const n = prompt(`Yeni ${noun.toLowerCase()}`);
          if (n && n.trim() && !items.includes(n.trim())) onChange([...items, n.trim()]);
        }}
      >
        <IconPlus /> {noun} ekle
      </button>
    </div>
  );
}

function BackupCard() {
  const s = useShop();
  const [busy, setBusy] = useState(false);
  const run = async (f: () => Promise<void>) => {
    setBusy(true);
    try {
      await f();
    } catch (e) {
      toast(`Yedek alınamadı: ${e instanceof Error ? e.message : e}`, 'err');
    } finally {
      setBusy(false);
    }
  };
  const csv: [CsvKind, string][] = [
    ['sales', 'Satışlar'],
    ['expenses', 'Masraflar'],
    ['moves', 'Stok hareketleri'],
    ['payments', 'Personel ödemeleri'],
  ];
  return (
    <div className="card">
      <h2>Yedek ve Excel</h2>
      <p className="small muted" style={{ marginTop: 0 }}>
        Tüm kayıtları telefona indirir. CSV dosyaları Excel'de açılır.
      </p>
      <ExcelBtn ym={monthKey(s.today)} label={`📗 Bu ayın Excel raporu (${monthName(monthKey(s.today))})`} />
      <ExcelBtn ym={addMonths(monthKey(s.today), -1)} label={`📗 Geçen ayın Excel raporu (${monthName(addMonths(monthKey(s.today), -1))})`} />
      <p className="tiny muted" style={{ margin: '2px 0 10px' }}>Daha eski aylar: Dükkanlar → Rapor → ayı seçip Excel düğmesi.</p>
      <div className="btns">
        <button className="btn" disabled={busy} onClick={() => run(exportJson)}>
          <IconDownload /> Tam yedek
        </button>
        {csv.map(([k, label]) => (
          <button key={k} className="btn" disabled={busy} onClick={() => run(() => exportCsv(k, s))}>
            <IconDownload /> {label}
          </button>
        ))}
      </div>
    </div>
  );
}
