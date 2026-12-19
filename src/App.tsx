import { useEffect, useState } from 'react';
import { useAuth } from './data/auth';
import { ShopProvider, useShop } from './data/shop';
import { onPending, store } from './data/store';
import { useLocalState } from './lib/local';
import { applyUpdate, useUpdateReady } from './lib/pwa';
import { Ayarlar } from './screens/Ayarlar';
import { Deniz } from './screens/Deniz';
import { Dukkanlar } from './screens/Dukkanlar';
import { Login } from './screens/Login';
import { ProfileSetup } from './screens/ProfileSetup';
import { Alimlar } from './screens/Alimlar';
import { WhatsApp } from './screens/WhatsApp';
import { HavaScreen } from './screens/Hava';
import { Tekneler } from './screens/Tekneler';
import { Toasts } from './ui/bits';
import { IconSettings } from './ui/Icons';
import { toast } from './ui/toast';
import { peek, useNavTick } from './lib/nav';
import { useReminderCount } from './screens/Hatirlatma';

type Tab = 'deniz' | 'hava' | 'tekneler' | 'whatsapp' | 'dukkan' | 'alim' | 'ayarlar';
const TABS: { id: Tab; label: string; title: string; ic: string }[] = [
  { id: 'deniz', label: 'Deniz', title: 'Denizde hava', ic: '🌊' },
  { id: 'hava', label: 'Hava', title: 'Kastamonu hava', ic: '🌤️' },
  { id: 'tekneler', label: 'Tekneler', title: 'Tekneler', ic: '🚢' },
  { id: 'whatsapp', label: 'WhatsApp', title: 'WhatsApp kanalı', ic: '📣' },
  { id: 'dukkan', label: 'Dükkanlar', title: 'Dükkanlar ve depo', ic: '🏪' },
  { id: 'alim', label: 'Balık alımı', title: 'Balık alımı', ic: '🐟' },
];
const AYARLAR = { id: 'ayarlar' as Tab, label: 'Ayarlar', title: 'Ayarlar', ic: '⚙️' };

export default function App() {
  const a = useAuth();
  if (a.status === 'loading') return <div className="splash">Yükleniyor…</div>;
  if (a.status === 'out')
    return (
      <>
        <Login />
        <Toasts />
      </>
    );
  return (
    <ShopProvider uid={a.uid!} email={a.email}>
      <Shell />
      <Toasts />
    </ShopProvider>
  );
}

function useOnline() {
  const [on, setOn] = useState(navigator.onLine);
  useEffect(() => {
    const up = () => setOn(true);
    const down = () => setOn(false);
    window.addEventListener('online', up);
    window.addEventListener('offline', down);
    return () => {
      window.removeEventListener('online', up);
      window.removeEventListener('offline', down);
    };
  }, []);
  return on;
}

function StatusPill() {
  const online = useOnline();
  const [pending, setPending] = useState(0);
  useEffect(() => onPending(setPending), []);
  if (!online)
    return (
      <button className="pill off" style={{ border: 0 }} onClick={() => toast('İnternet yok. Girdiğiniz kayıtlar telefonda saklanır, bağlantı gelince gönderilir.', 'info')}>
        Çevrimdışı
      </button>
    );
  if (!store.cloud)
    return (
      <button className="pill" style={{ border: 0, color: '#fff' }} onClick={() => toast('Yerel mod: kayıtlar yalnızca bu telefonda.', 'info')}>
        Yerel mod
      </button>
    );
  return <span className="pill">{pending > 0 ? 'Gönderiliyor…' : 'Eşitlendi ✓'}</span>;
}

function Shell() {
  const s = useShop();
  const [tab, setTab] = useLocalState<Tab>('sekme', 'deniz');
  const updateReady = useUpdateReady();
  const needProfile = !s.meLoading && !s.me && !s.denied;
  const current = tab === 'ayarlar' ? AYARLAR : (TABS.find((t) => t.id === tab) ?? TABS[0]);
  // Hatırlatmaya dokununca ilgili sekmeye geç
  const tick = useNavTick();
  useEffect(() => {
    const r = peek();
    if (r && r.tab !== tab) {
      setTab(r.tab);
      window.scrollTo(0, 0);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tick]);
  const eksik = useReminderCount();
  // Alttaki “Dükkanlar” sayısı hava ekranında da görünsün: veriyi biraz sonra dinlemeye başla
  useEffect(() => {
    if (s.active || !s.me) return;
    const id = setTimeout(() => s.activate(), 3000);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.active, s.me]);

  return (
    <div className="app">
      <header className="topbar">
        {current.id === 'ayarlar' ? (
          <button className="hbtn" aria-label="Geri" onClick={() => setTab('deniz')}>
            ‹
          </button>
        ) : null}
        <h1>{current.title}</h1>
        <StatusPill />
        {current.id !== 'ayarlar' && (
          <button className="hbtn" aria-label="Ayarlar" onClick={() => setTab('ayarlar')}>
            <IconSettings />
          </button>
        )}
      </header>
      {updateReady && (
        <div className="banner">
          <span className="grow">Uygulamanın yeni sürümü hazır.</span>
          <button className="btn small" onClick={applyUpdate}>
            Güncelle
          </button>
        </div>
      )}
      {s.denied && (
        <div className="card badbox">
          <b>Bu hesabın verilere erişim izni yok.</b>
          <div className="small">
            Firebase'deki kurallara ({s.email}) adresinin eklenmesi gerekiyor. Uygulamayı kuran kişiye haber verin.
          </div>
        </div>
      )}
      <main>
        {current.id === 'deniz' && <Deniz />}
        {current.id === 'hava' && <HavaScreen />}
        {current.id === 'tekneler' && <Tekneler />}
        {current.id === 'whatsapp' && <WhatsApp />}
        {current.id === 'alim' && <Alimlar />}
        {current.id === 'dukkan' && <Dukkanlar />}
        {current.id === 'ayarlar' && <Ayarlar />}
      </main>
      <nav className="tabbar">
        <div className="inner">
          {TABS.map(({ id, label, ic }) => (
            <button
              key={id}
              className={id === current.id ? 'on' : ''}
              aria-current={id === current.id ? 'page' : undefined}
              onClick={() => {
                setTab(id);
                window.scrollTo(0, 0);
              }}
            >
              <span className="ic" aria-hidden>
                {ic}
                {id === 'dukkan' && eksik > 0 && <i className="tbadge">{eksik > 9 ? '9+' : eksik}</i>}
              </span>
              {label}
            </button>
          ))}
        </div>
      </nav>
      {needProfile && <ProfileSetup />}
    </div>
  );
}
