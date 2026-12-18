import { diffDays } from './dates';

// Türkiye denizlerinde genel ticari av sezonu: 1 Eylül – 15 Nisan.
// (Bazı türler ve bölgeler için ayrıca özel yasaklar ilan edilebilir.)
export function seasonInfo(today: string) {
  const y = Number(today.slice(0, 4));
  const md = today.slice(5);
  if (md >= '04-15' && md < '09-01') {
    const days = diffDays(today, `${y}-09-01`);
    return { open: false, title: 'Av yasağı dönemi', text: `Ticari av sezonu 1 Eylül'de açılır (${days} gün).` };
  }
  const close = md >= '09-01' ? `${y + 1}-04-15` : `${y}-04-15`;
  const days = diffDays(today, close);
  return { open: true, title: 'Av sezonu açık', text: `15 Nisan'da av yasağı başlar (${days} gün).` };
}
