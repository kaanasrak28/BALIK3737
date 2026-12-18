import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useEffect, useRef } from 'react';
import { LEVELS, type Level } from '../weather/assess';
import coast from '../weather/coast.json';

// MGM'nin deniz haritalarına benzer görünüm: mavi deniz, rüzgâr işareti (çubuk ve tüyler),
// büyük rüzgâr kuvveti rakamı. Ek olarak her liman Uygun / Dikkat / Kötü rengiyle gösterilir.
// Harita internetten parça indirmez; kıyı çizgisi uygulamanın içindedir (Natural Earth).

export type MapPoint = {
  id: string;
  name: string;
  lat: number;
  lon: number;
  lbl?: 'n' | 's' | 'e' | 'w';
  level: Level | null;
  range: string; // "3-5" (bofor)
  wind: number | null; // km/sa
  dir: number | null; // rüzgârın geldiği yön
  wave: number | null;
  icon: string;
};
export type View = { lat: number; lon: number; zoom: number };

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

/** Meteorolojik rüzgâr işareti: çubuk rüzgârın geldiği yönü gösterir; her uzun tüy 10, kısa tüy 5 deniz mili, üçgen 50. */
export function barb(kmh: number | null, deg: number | null, size = 30) {
  if (kmh == null || deg == null) return '';
  const c = size / 2;
  const kt = Math.round(kmh / 1.852 / 5) * 5;
  const svg = (body: string) =>
    `<svg class="barb" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" aria-hidden="true">${body}</svg>`;
  if (kt < 5) return svg(`<circle cx="${c}" cy="${c}" r="4" fill="none" stroke="currentColor" stroke-width="1.8"/>`);
  const top = 1.5;
  let d = `M${c} ${c}V${top}`;
  let y = top;
  let rest = kt;
  const step = 3.6;
  while (rest >= 50) {
    d += `M${c} ${y}L${c + 9} ${y + 2}L${c} ${y + 4.5}Z`;
    y += 5.5;
    rest -= 50;
  }
  while (rest >= 10) {
    d += `M${c} ${y}L${c + 9} ${y - 3.5}`;
    y += step;
    rest -= 10;
  }
  if (rest >= 5) {
    if (y === top) y += step; // tek kısa tüy uçta değil, biraz aşağıda çizilir
    d += `M${c} ${y}L${c + 4.5} ${y - 1.75}`;
  }
  return svg(
    `<g transform="rotate(${Math.round(deg)} ${c} ${c})"><path d="${d}" fill="currentColor" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></g><circle cx="${c}" cy="${c}" r="1.8" fill="currentColor"/>`,
  );
}

function html(p: MapPoint) {
  const wave = p.wave == null ? '' : `<span class="wv">${p.wave.toFixed(1).replace('.', ',')} m</span>`;
  return `<div class="pm-b"><div class="l1">${barb(p.wind, p.dir)}<span class="bft">${esc(p.range || '–')}</span>${
    p.icon ? `<span class="wx">${p.icon}</span>` : ''
  }</div><div class="l2"><span class="nm">${esc(p.name)}</span>${wave}</div></div><i class="pm-d"></i>`;
}

export function SeaMap({ points, onPick, onView }: { points: MapPoint[]; onPick: (id: string) => void; onView?: (v: View) => void }) {
  const el = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const groupRef = useRef<L.LayerGroup | null>(null);
  const cb = useRef({ onPick, onView });
  cb.current = { onPick, onView };
  const fitted = useRef(false);

  useEffect(() => {
    const m = L.map(el.current!, {
      minZoom: 5,
      maxZoom: 10,
      zoomSnap: 0.5,
      zoomControl: false,
      markerZoomAnimation: false,
      maxBounds: L.latLngBounds([37, 24], [47.5, 43]),
      maxBoundsViscosity: 0.7,
    });
    L.control.zoom({ position: 'topright', zoomInTitle: 'Yaklaş', zoomOutTitle: 'Uzaklaş' }).addTo(m);
    m.attributionControl.setPrefix(false);
    m.attributionControl.addAttribution('Kıyı: Natural Earth · Hava: Open-Meteo');
    L.geoJSON(coast as GeoJSON.FeatureCollection, {
      interactive: false,
      style: { color: '#8e9acb', weight: 1, fillColor: '#fffdf7', fillOpacity: 1 },
    }).addTo(m);
    m.setView([41.6, 32.5], 6);
    groupRef.current = L.layerGroup().addTo(m);
    m.on('moveend', () => {
      const c = m.getCenter();
      cb.current.onView?.({ lat: c.lat, lon: c.lng, zoom: m.getZoom() });
    });
    mapRef.current = m;
    return () => {
      m.off();
      m.stop();
      m.remove();
      mapRef.current = null;
      groupRef.current = null;
      fitted.current = false;
    };
  }, []);

  useEffect(() => {
    const m = mapRef.current;
    const g = groupRef.current;
    if (!m || !g) return;
    g.clearLayers();
    for (const p of points) {
      const cls = p.level == null ? 'none' : LEVELS[p.level].cls;
      const icon = L.divIcon({ className: `pm ${cls} ${p.lbl ?? 'n'}`, html: html(p), iconSize: [0, 0] });
      L.marker([p.lat, p.lon], { icon, title: p.name, riseOnHover: true })
        .on('click', () => cb.current.onPick(p.id))
        .addTo(g);
    }
    if (!fitted.current && points.length) {
      fitted.current = true;
      m.fitBounds(L.latLngBounds(points.map((p) => [p.lat, p.lon] as [number, number])), {
        paddingTopLeft: [95, 60],
        paddingBottomRight: [70, 30],
        maxZoom: 8,
        animate: false,
      });
    }
  }, [points]);

  return <div ref={el} className="seamap" />;
}
