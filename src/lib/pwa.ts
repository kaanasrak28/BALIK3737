import { useEffect, useState } from 'react';
import { registerSW } from 'virtual:pwa-register';
import { anySheetOpen } from './back';

// Uygulama güncellemeleri: yeni sürüm yayınlanınca telefon arka planda indirir.
// Uygulama arka plana alındığında (ve açık form yokken) kendiliğinden yenilenir;
// açıkken üstte "Güncelle" düğmesi görünür.

let updateSW: ((reload?: boolean) => Promise<void>) | null = null;
let needRefresh = false;
const subs = new Set<() => void>();

export function initPwa() {
  if (!('serviceWorker' in navigator) || !import.meta.env.PROD) return;
  updateSW = registerSW({
    immediate: true,
    onNeedRefresh() {
      needRefresh = true;
      subs.forEach((f) => f());
    },
    onRegisteredSW(_url, reg) {
      if (reg) setInterval(() => reg.update().catch(() => undefined), 60 * 60 * 1000);
    },
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden' && needRefresh && !anySheetOpen()) applyUpdate();
  });
}

export function applyUpdate() {
  updateSW?.(true);
}

export function useUpdateReady() {
  const [ready, setReady] = useState(needRefresh);
  useEffect(() => {
    const f = () => setReady(needRefresh);
    subs.add(f);
    return () => void subs.delete(f);
  }, []);
  return ready;
}

// ---- "Ana ekrana ekle" ----
type BIPEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };
let deferred: BIPEvent | null = null;
const installSubs = new Set<() => void>();
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferred = e as BIPEvent;
    installSubs.forEach((f) => f());
  });
  window.addEventListener('appinstalled', () => {
    deferred = null;
    installSubs.forEach((f) => f());
  });
}

export function useInstall() {
  const [, force] = useState(0);
  useEffect(() => {
    const f = () => force((x) => x + 1);
    installSubs.add(f);
    return () => void installSubs.delete(f);
  }, []);
  const standalone =
    window.matchMedia?.('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  return {
    canInstall: !!deferred,
    standalone,
    ios,
    install: async () => {
      if (!deferred) return;
      await deferred.prompt();
      await deferred.userChoice.catch(() => undefined);
      deferred = null;
      force((x) => x + 1);
    },
  };
}
