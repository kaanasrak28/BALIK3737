import { useEffect, useState } from 'react';
import { useAuth } from './data/auth';
import { ShopProvider, useShop } from './data/shop';
import { onPending, store } from './data/store';
import { useLocalState } from './lib/local';
import { applyUpdate, useUpdateReady } from './lib/pwa';
import { Ayarlar } from './screens/Ayarlar';
import { Deniz } from './screens/Deniz';
import { Dukkan } from './screens/dukkan/Dukkan';
import { Login } from './screens/Login';
import { ProfileSetup } from './screens/ProfileSetup';
import { Stok } from './screens/stok/Stok';
import { Toasts } from './ui/bits';
import { IconBox, IconSettings, IconStore, IconWave } from './ui/Icons';
import { toast } from './ui/toast';

type Tab = 'deniz' | 'stok' | 'dukkan' | 'ayarlar';
const TABS: { id: Tab; label: string; title: string; Icon: typeof IconWave }[] = [
  { id: 'deniz', label: 'Deniz', title: 'Denizde hava', Icon: IconWave },
  { id: 'stok', label: 'Stok', title: 'Depo ve stok', Icon: IconBox },
  { id: 'dukkan', label: 'Dükkan', title: 'Dükkan', Icon: IconStore },
  { id: 'ayarlar', label: 'Ayarlar', title: 'Ayarlar', Icon: IconSettings },
];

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
  const current = TABS.find((t) => t.id === tab) ?? TABS[0];

  return (
    <div className="app">
      <header className="topbar">
        <h1>{current.title}</h1>
        <StatusPill />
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
        {current.id === 'stok' && <Stok />}
        {current.id === 'dukkan' && <Dukkan />}
        {current.id === 'ayarlar' && <Ayarlar />}
      </main>
      <nav className="tabbar">
        <div className="inner">
          {TABS.map(({ id, label, Icon }) => (
            <button
              key={id}
              className={id === current.id ? 'on' : ''}
              aria-current={id === current.id ? 'page' : undefined}
              onClick={() => {
                setTab(id);
                window.scrollTo(0, 0);
              }}
            >
              <Icon />
              {label}
            </button>
          ))}
        </div>
      </nav>
      {needProfile && <ProfileSetup />}
    </div>
  );
}
