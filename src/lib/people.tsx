/** Uygulamayı kullanan 3 kişi. Firebase'de bu e-postalarla hesap açılır; şifreyi herkes kendisi bilir. */
export const PEOPLE = [
  { id: 'kaan', name: 'Kaan', email: 'kaan@balikci.com', color: '#0d5a7a' },
  { id: 'burak', name: 'Burak', email: 'burak@balikci.com', color: '#1f7a4d' },
  { id: 'ugur', name: 'Uğur Bey', email: 'ugur@balikci.com', color: '#9a5b13' },
] as const;
export type Person = (typeof PEOPLE)[number];
export const personByEmail = (e?: string) => PEOPLE.find((p) => p.email === e?.toLowerCase());

export function PersonButtons({ onPick, picked }: { onPick: (p: Person) => void; picked?: string }) {
  return (
    <div className="people">
      {PEOPLE.map((p) => (
        <button key={p.id} type="button" className={picked === p.id ? 'on' : ''} onClick={() => onPick(p)}>
          <span className="av" style={{ background: p.color }}>
            {p.name[0]}
          </span>
          <b>{p.name}</b>
        </button>
      ))}
    </div>
  );
}
