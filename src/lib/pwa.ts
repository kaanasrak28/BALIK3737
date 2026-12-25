import { useEffect, useState } from 'react';
import { registerSW } from 'virtual:pwa-register';
import { anySheetOpen } from './back';
import { toast } from '../ui/toast';

// Uygulama güncellemeleri: yeni sürüm yayınlanınca telefon arka planda indirir ve kimseye
// sormadan kendiliğinden geçer. Yazılan bir şey kaybolmasın diye geçiş güvenli anda yapılır:
// açık pencere yokken ve kaydedilmemiş yazı yokken; uygulama arka plana alınınca ya da açılınca
// hemen, açık dururken de 20 saniye dokunulmayınca. Geçince kısa bir "güncellendi" notu çıkar.

let updateSW: ((reload?: boolean) => Promise<void>) | null = null;
let reg: ServiceWorkerRegistration | undefined;
let needRefresh = false;
let applying = false;
let lastTouch = 0;
let resumedAt = Date.now();
let timer = 0;
const typed = new Set<Element>(); // yazı yazılan alanlar: hâlâ ekrandaysa kaydedilmemiş olabilir
const FLAG = 'pwa:guncellendi';
const IDLE = 20_000;

function editing() {
  const a = document.activeElement as HTMLElement | null;
  if (a && (/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) || a.isContentEditable)) return true;
  for (const el of typed) if (!el.isConnected) typed.delete(el);
  return typed.size > 0;
}

function safe() {
  if (anySheetOpen() || editing()) return false;
  if (document.visibilityState === 'hidden') return true;
  return lastTouch < resumedAt || Date.now() - lastTouch > IDLE;
}

function tryApply() {
  if (!needRefresh || applying || !updateSW || !safe()) return;
  applying = true;
  clearInterval(timer);
  try {
    sessionStorage.setItem(FLAG, '1');
  } catch {
    /* gizli sekme */
  }
  updateSW(true);
}

export function initPwa() {
  if (!('serviceWorker' in navigator) || !import.meta.env.PROD) return;
  try {
    if (sessionStorage.getItem(FLAG)) {
      sessionStorage.removeItem(FLAG);
      setTimeout(() => toast('Uygulama güncellendi ✓', 'info'), 1200);
    }
  } catch {
    /* gizli sekme */
  }
  updateSW = registerSW({
    immediate: true,
    onNeedRefresh() {
      needRefresh = true;
      tryApply();
      if (!applying) timer = window.setInterval(tryApply, 3000);
    },
    onRegisteredSW(_url, r) {
      reg = r;
      if (r) setInterval(() => r.update().catch(() => undefined), 60 * 60 * 1000);
    },
  });
  const touch = () => (lastTouch = Date.now());
  const o = { capture: true, passive: true };
  window.addEventListener('pointerdown', touch, o);
  window.addEventListener('keydown', touch, o);
  window.addEventListener(
    'input',
    (e) => {
      touch();
      if (e.target instanceof Element) typed.add(e.target);
    },
    o,
  );
  // Kayıt yapılınca yazılanlar kaydedilmiş sayılır
  window.addEventListener('balik:kaydedildi', () => typed.clear());
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      resumedAt = Date.now();
      reg?.update().catch(() => undefined); // uygulama açılınca yeni sürüm var mı bak
    }
    tryApply();
  });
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
