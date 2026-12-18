import { useState, type FormEvent } from 'react';
import { authErrorText, login } from '../data/auth';
import { Field } from '../ui/bits';

export function Login() {
  const [email, setEmail] = useState('');
  const [pass, setPass] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      await login(email, pass);
    } catch (x) {
      setErr(authErrorText((x as { code?: string })?.code));
    } finally {
      setBusy(false);
    }
  };
  return (
    <form className="login" onSubmit={submit}>
      <img className="logo" src="./icons/icon-192.png" alt="" />
      <h1>Balıkçı Defteri</h1>
      <p className="lead">Deniz, tekneler ve dükkan hesapları</p>
      <Field label="E-posta">
        <input type="email" autoComplete="username" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
      </Field>
      <Field label="Şifre">
        <input type="password" autoComplete="current-password" value={pass} onChange={(e) => setPass(e.target.value)} required />
      </Field>
      {err && (
        <div className="card badbox small" style={{ margin: '0 0 12px' }}>
          {err}
        </div>
      )}
      <button className="btn primary block" disabled={busy}>
        {busy ? 'Giriş yapılıyor…' : 'Giriş yap'}
      </button>
      <p className="small muted" style={{ textAlign: 'center', marginTop: 18 }}>
        Hesabınız yoksa uygulamayı kuran kişiden isteyin. Bir kez giriş yapınca telefon sizi hatırlar.
      </p>
    </form>
  );
}
