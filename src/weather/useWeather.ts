import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { readLocal, useLocalState, writeLocal } from '../lib/local';
import { PRESETS, type PresetId } from './assess';
import { fetchWx, type WxBundle } from './openmeteo';
import { DEFAULT_ON, DEFAULT_PORTS, portsKey, type Port } from './ports';

const CACHE = 'wx:v1'; // 'hava:v1' Hava ekranının (Kastamonu tahmini) kaydı
const STALE_MS = 30 * 60 * 1000; // 30 dakikada bir yenile

/** Bu telefonda seçili limanlar ve tekne tipi (her kişi kendi telefonunda ayarlar). */
export function useSeaSettings() {
  const [on, setOn] = useLocalState<string[]>('limanlar', DEFAULT_ON);
  const [custom, setCustom] = useLocalState<Port[]>('ozel-limanlar', []);
  const [preset, setPreset] = useLocalState<PresetId>('tekne-tipi', 'orta');
  const all = useMemo(() => [...DEFAULT_PORTS, ...custom], [custom]);
  const ports = useMemo(() => all.filter((p) => on.includes(p.id)), [all, on]);
  const limits = (PRESETS[preset] ?? PRESETS.orta).limits;
  return { all, ports, on, setOn, custom, setCustom, preset, setPreset, limits };
}

export function useWeather(ports: Port[]) {
  const key = portsKey(ports);
  const [data, setData] = useState<WxBundle | null>(() => readLocal<WxBundle | null>(CACHE, null));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const busy = useRef(false);
  const dataRef = useRef(data);
  dataRef.current = data;

  const refresh = useCallback(async () => {
    if (busy.current || !ports.length) return;
    busy.current = true;
    setLoading(true);
    try {
      const d = await fetchWx(ports);
      setData(d);
      writeLocal(CACHE, d);
      setError(null);
    } catch (e) {
      setError(
        navigator.onLine === false
          ? 'İnternet yok — en son alınan tahmin gösteriliyor.'
          : `Tahmin alınamadı (${e instanceof Error ? e.message : 'hata'}). Biraz sonra tekrar deneyin.`,
      );
    } finally {
      busy.current = false;
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const refreshIfStale = useCallback(() => {
    const d = dataRef.current;
    if (!d || d.key !== key || Date.now() - d.fetchedAt > STALE_MS) refresh();
  }, [key, refresh]);

  useEffect(() => {
    refreshIfStale();
    const onVis = () => document.visibilityState === 'visible' && refreshIfStale();
    const onOnline = () => refreshIfStale();
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('online', onOnline);
    const t = setInterval(refreshIfStale, 5 * 60 * 1000);
    return () => {
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('online', onOnline);
      clearInterval(t);
    };
  }, [refreshIfStale]);

  return { data, loading, error, refresh };
}
