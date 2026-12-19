import type { Product } from '../data/types';
import { fold } from '../lib/text';

// Fotoğraf konmamış balıklar için basit çizim: türe göre sırt rengi ve biçim.
type Look = { back: string; belly: string; long?: number; stripes?: boolean; spots?: boolean; flat?: boolean; shell?: 'karides' | 'kalamar' | 'midye' };
const LOOKS: Record<string, Look> = {
  hamsi: { back: '#2f6f9f', belly: '#dfe9f0', long: 1.25 },
  istavrit: { back: '#4d8c7a', belly: '#e6efe9' },
  palamut: { back: '#22466b', belly: '#e3e8ee', stripes: true },
  lufer: { back: '#4f7d93', belly: '#e9eef0' },
  cinekop: { back: '#5d8aa0', belly: '#eef2f3' },
  sardalya: { back: '#3b6f8f', belly: '#e8edf1', spots: true, long: 1.15 },
  mezgit: { back: '#8b8f7e', belly: '#f1efe7' },
  sarikanat: { back: '#4a7890', belly: '#ece9d8' },
  kalkan: { back: '#7b6a4f', belly: '#d9cfb8', flat: true, spots: true },
  barbunya: { back: '#d0564a', belly: '#f6dad3' },
  tekir: { back: '#d97a4a', belly: '#f6e1d1', stripes: true },
  uskumru: { back: '#2e6b6a', belly: '#e3ecea', stripes: true },
  kolyoz: { back: '#3e6e72', belly: '#e5eceb', spots: true },
  levrek: { back: '#6c7b86', belly: '#eef1f3' },
  cipura: { back: '#8a9aa6', belly: '#f0f2f4' },
  somon: { back: '#e7875f', belly: '#fbe3d6' },
  alabalik: { back: '#6f8656', belly: '#f0ead6', spots: true },
  kefal: { back: '#5d6c78', belly: '#e9ecef' },
  karides: { back: '#ef8a6b', belly: '#fde3d8', shell: 'karides' },
  kalamar: { back: '#d9a7b8', belly: '#f7e7ec', shell: 'kalamar' },
  midye: { back: '#2c2f45', belly: '#c4a36a', shell: 'midye' },
};
function lookOf(p: Product): Look {
  const k = fold(p.name).replace(/[^a-z]/g, '');
  for (const [id, l] of Object.entries(LOOKS)) if (k.startsWith(id) || p.id.startsWith(id)) return l;
  let h = 0;
  for (const ch of k) h = (h * 31 + ch.charCodeAt(0)) % 360;
  return { back: `hsl(${h} 35% 40%)`, belly: `hsl(${h} 30% 92%)` };
}

// Ailenin gönderdiği balık fotoğrafları (public/fish/<id>.jpg)
const PHOTOS = new Set(
  'hamsi hamsi-sok mezgit mezgit-ince kolyoz istavrit azman-istavrit palamut cinekop sarikanat lufer torik sardalya kalkan barbunya barbun-ince uskumru levrek levrek-46 kaya-levregi cipura cipura-46 somon norvec-somonu alabalik kefal tirsi zargana'.split(' '),
);

export function FishPic({ p }: { p: Product }) {
  if (p.photo) return <img className="fishpic" src={p.photo} alt={p.name} />;
  if (PHOTOS.has(p.id)) return <img className="fishpic" src={`fish/${p.id}.jpg`} alt={p.name} decoding="async" />;
  const l = lookOf(p);
  const frozen = /sok|don/.test(fold(p.name));
  return (
    <svg className="fishpic" viewBox="0 0 120 80" role="img" aria-label={p.name}>
      <rect width="120" height="80" fill={frozen ? '#e3f1fb' : '#eef4f8'} />
      {l.shell === 'midye' ? (
        <g>
          <path d="M60 14 C84 18 96 46 82 64 C72 74 48 74 38 64 C24 46 36 18 60 14Z" fill={l.back} />
          <path d="M60 18 C78 24 86 46 76 60" stroke={l.belly} strokeWidth="3" fill="none" opacity=".7" />
        </g>
      ) : l.shell === 'kalamar' ? (
        <g fill={l.back}>
          <path d="M20 40 L46 24 L92 30 Q100 40 92 50 L46 56Z" />
          <path d="M92 34 Q112 30 114 22 M92 40 Q114 40 116 40 M92 46 Q112 50 114 58" stroke={l.back} strokeWidth="4" fill="none" strokeLinecap="round" />
          <circle cx="84" cy="36" r="3" fill="#222" />
        </g>
      ) : l.shell === 'karides' ? (
        <g>
          <path d="M30 22 Q78 8 92 40 Q96 56 80 60 Q70 46 52 44 Q34 42 30 22Z" fill={l.back} />
          <path d="M44 22 Q50 34 48 44 M58 18 Q64 32 62 44 M72 20 Q78 34 74 48" stroke={l.belly} strokeWidth="2.5" fill="none" />
          <path d="M80 60 L70 72 L90 70Z" fill={l.back} />
          <path d="M32 24 Q14 10 6 14 M32 26 Q16 22 8 30" stroke={l.back} strokeWidth="2" fill="none" />
          <circle cx="36" cy="26" r="2.5" fill="#222" />
        </g>
      ) : (
        <g transform={`translate(60 42) scale(0.82 ${(0.82 / (l.long ?? 1)) * (l.flat ? 1.45 : 1)}) translate(-64 -40)`}>
          <path d="M96 40 L114 24 L110 40 L114 56Z" fill={l.back} />
          <path d="M14 40 C26 22 56 18 80 26 C90 30 96 36 98 40 C96 44 90 50 80 54 C56 62 26 58 14 40Z" fill={l.belly} />
          <path d="M14 40 C26 22 56 18 80 26 C90 30 96 36 98 40 C80 40 40 38 14 40Z" fill={l.back} />
          <path d="M52 22 L62 12 L70 24Z" fill={l.back} />
          {l.stripes && <path d="M40 24 L46 38 M54 22 L60 38 M68 24 L74 38 M82 28 L86 38" stroke={l.belly} strokeWidth="2" opacity=".55" />}
          {l.spots && (
            <g fill={l.belly} opacity=".6">
              <circle cx="44" cy="32" r="2" />
              <circle cx="58" cy="29" r="2" />
              <circle cx="72" cy="33" r="2" />
            </g>
          )}
          <circle cx="26" cy="37" r="4" fill="#fff" />
          <circle cx="25" cy="37" r="2.2" fill="#1d2630" />
          <path d="M36 32 Q40 40 36 48" stroke="#00000033" strokeWidth="1.5" fill="none" />
        </g>
      )}
      {frozen && (
        <text x="14" y="20" fontSize="15" textAnchor="middle">
          ❄️
        </text>
      )}
    </svg>
  );
}
