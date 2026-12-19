/** Türkçe harfleri sadeleştirip küçük harfe çevirir: "İstavrit" → "istavrit", "ÇİPURA" → "cipura" */
export const fold = (s: string) =>
  s
    .toLocaleLowerCase('tr')
    .replace(/[ıî]/g, 'i')
    .replace(/ş/g, 's')
    .replace(/ğ/g, 'g')
    .replace(/[üû]/g, 'u')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c')
    .replace(/â/g, 'a')
    .replace(/\u0307/g, '')
    .trim();

/** "hAMSİ  balığı" → "Hamsi Balığı" */
export const titleCase = (s: string) =>
  s
    .trim()
    .replace(/\s+/g, ' ')
    .split(' ')
    .map((w) => w.charAt(0).toLocaleUpperCase('tr') + w.slice(1).toLocaleLowerCase('tr'))
    .join(' ');

/** İki kelime arasındaki harf farkı sayısı (Levenshtein) */
export function lev(a: string, b: string) {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[b.length];
}

/** Ad sonuna Türkçe ek: -den / -dan / -ten / -tan ("Cadde'den", "Araç'tan", "Ana Depo'dan") */
export const den = (name: string) => withSuffix(name, 'den');
/** -de / -da / -te / -ta ("Ana Depo'da", "Kuzeykent'te") */
export const de = (name: string) => withSuffix(name, 'de');
/** -e / -a / -ye / -ya ("Cadde'ye", "Kuzeykent'e", "Ana Depo'ya") */
export const ye = (name: string) => withSuffix(name, 'ye');

function withSuffix(name: string, kind: 'den' | 'de' | 'ye') {
  const w = name.trim();
  const low = w.toLocaleLowerCase('tr');
  const vowels = [...low].filter((c) => 'aıoueiöüâîû'.includes(c));
  const last = vowels[vowels.length - 1] ?? 'e';
  const back = 'aıouâû'.includes(last);
  const endsVowel = 'aıoueiöüâîû'.includes(low.slice(-1));
  if (kind === 'ye') return `${w}'${endsVowel ? 'y' : ''}${back ? 'a' : 'e'}`;
  const hard = 'fstkçşhp'.includes(low.slice(-1));
  return `${w}'${hard ? 't' : 'd'}${back ? 'a' : 'e'}${kind === 'den' ? 'n' : ''}`;
}
