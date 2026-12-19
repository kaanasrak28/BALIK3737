export const pad = (n: number) => String(n).padStart(2, '0');

/** Date -> "2026-12-18" (telefonun yerel saatine göre) */
export const dstr = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const todayStr = () => dstr(new Date());
export const parseD = (s: string) => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d || 1);
};
export const addDays = (s: string, n: number) => {
  const d = parseD(s);
  d.setDate(d.getDate() + n);
  return dstr(d);
};
export const diffDays = (a: string, b: string) => Math.round((parseD(b).getTime() - parseD(a).getTime()) / 86400000);
export const monthKey = (s: string) => s.slice(0, 7);
export const monthStart = (s: string) => `${s.slice(0, 7)}-01`;
export const monthEnd = (s: string) => {
  const d = parseD(s.length === 7 ? `${s}-01` : s);
  return dstr(new Date(d.getFullYear(), d.getMonth() + 1, 0));
};
export const addMonths = (ym: string, n: number) => {
  const d = parseD(`${ym}-01`);
  d.setMonth(d.getMonth() + n);
  return dstr(d).slice(0, 7);
};

export const MONTHS = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
export const DAYS = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
export const DAYS_SHORT = ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'];

export const monthName = (ym: string) => `${MONTHS[Number(ym.slice(5, 7)) - 1]} ${ym.slice(0, 4)}`;
export const weekday = (s: string) => DAYS[parseD(s).getDay()];
export const shortDate = (s: string) => {
  const d = parseD(s);
  return `${d.getDate()} ${MONTHS[d.getMonth()].slice(0, 3)}`;
};
export const longDate = (s: string) => {
  const d = parseD(s);
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${DAYS[d.getDay()]}`;
};

/** "Bugün", "Dün", "Yarın" ya da "20 Aralık Cuma" */
export function dayLabel(s: string, today = todayStr()) {
  if (s === today) return 'Bugün';
  if (s === addDays(today, -1)) return 'Dün';
  if (s === addDays(today, 1)) return 'Yarın';
  return longDate(s);
}
/** Kısa gün etiketi: "Bugün", "Yarın", "Cmt" */
export function dayShort(s: string, today = todayStr()) {
  if (s === today) return 'Bugün';
  if (s === addDays(today, 1)) return 'Yarın';
  if (s === addDays(today, -1)) return 'Dün';
  return DAYS_SHORT[parseD(s).getDay()];
}

export const timeHM = (ms: number) => {
  const d = new Date(ms);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

export function ago(ms: number, now = Date.now()) {
  const m = Math.round((now - ms) / 60000);
  if (m < 1) return 'az önce';
  if (m < 60) return `${m} dk önce`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} saat önce`;
  return `${Math.floor(h / 24)} gün önce`;
}
