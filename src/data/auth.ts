import { onAuthStateChanged, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { useEffect, useState } from 'react';
import { auth, store } from './store';

export type AuthState = { status: 'loading' | 'in' | 'out'; uid?: string; email?: string };

/** Bulut modunda Firebase oturumu; yerel modda giriş gerekmez. Oturum telefonda kalıcıdır. */
export function useAuth(): AuthState {
  const [st, setSt] = useState<AuthState>(auth ? { status: 'loading' } : { status: 'in', uid: 'yerel' });
  useEffect(() => {
    if (!auth) return;
    return onAuthStateChanged(auth, (u) => {
      if (u) store.afterLogin?.();
      setSt(u ? { status: 'in', uid: u.uid, email: u.email ?? '' } : { status: 'out' });
    });
  }, []);
  return st;
}

export async function login(email: string, password: string) {
  if (!auth) return;
  await signInWithEmailAndPassword(auth, email.trim().toLowerCase(), password);
}

export async function logout() {
  if (auth) await signOut(auth);
}

export function authErrorText(code?: string) {
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
    case 'auth/invalid-login-credentials':
      return 'E-posta ya da şifre hatalı.';
    case 'auth/invalid-email':
      return 'E-posta adresi geçersiz.';
    case 'auth/too-many-requests':
      return 'Çok fazla deneme yapıldı. Biraz bekleyip tekrar deneyin.';
    case 'auth/network-request-failed':
      return 'İnternet bağlantısı yok. İlk giriş için internet gerekir.';
    case 'auth/user-disabled':
      return 'Bu hesap kapatılmış.';
    default:
      return `Giriş yapılamadı (${code || 'bilinmeyen hata'}).`;
  }
}
