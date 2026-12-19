import { useState, type FormEvent } from 'react';
import { authErrorText, login } from '../data/auth';
import { PEOPLE, PersonButtons, type Person } from '../lib/people';

/** Kim giriş yapıyor? İsme dokunulur, yalnızca o kişinin şifresi sorulur. */
export function Login() {
  const [who, setWho] = useState<Person | null>(() => PEOPLE.find((p) => p.id === localStorage.getItem('son-kisi')) ?? null);
  const [pass, setPass] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!who) return;
    setBusy(true);
    setErr(null);
    try {
      await login(who.email, pass);
      localStorage.setItem('son-kisi', who.id);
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
      <p className="lead">Kim giriş yapıyor?</p>
      <PersonButtons
        picked={who?.id}
        onPick={(p) => {
          setWho(p);
          setPass('');
          setErr(null);
        }}
      />
      {who && (
        <>
          {/* Tarayıcının şifreyi hatırlaması için gizli kullanıcı adı */}
          <input type="email" autoComplete="username" value={who.email} readOnly hidden />
          <label className="fld" style={{ display: 'block', margin: '18px 0 12px' }}>
            <span className="b">{who.name} için şifre</span>
            <input type="password" autoComplete="current-password" value={pass} onChange={(e) => setPass(e.target.value)} required autoFocus />
          </label>
          {err && (
            <div className="card badbox small" style={{ margin: '0 0 12px' }}>
              {err}
            </div>
          )}
          <button className="btn primary block" disabled={busy || !pass}>
            {busy ? 'Giriş yapılıyor…' : 'Giriş yap'}
          </button>
        </>
      )}
      <p className="small muted" style={{ textAlign: 'center', marginTop: 18 }}>
        Bir kez giriş yapınca telefon sizi hatırlar. Şifreyi unutursanız Kaan yeniler.
      </p>
    </form>
  );
}
