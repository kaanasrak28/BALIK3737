import { useCallback, useState } from 'react';

const P = 'balikci:';

export function readLocal<T>(key: string, init: T): T {
  try {
    const s = localStorage.getItem(P + key);
    return s ? (JSON.parse(s) as T) : init;
  } catch {
    return init;
  }
}
export function writeLocal(key: string, v: unknown) {
  try {
    localStorage.setItem(P + key, JSON.stringify(v));
  } catch {
    /* depolama dolu ya da kapalı */
  }
}

/** useState gibi, ama değeri telefonda saklar (uygulama kapanınca da hatırlar). */
export function useLocalState<T>(key: string, init: T): [T, (v: T | ((p: T) => T)) => void] {
  const [v, setV] = useState<T>(() => readLocal(key, init));
  const set = useCallback(
    (nv: T | ((p: T) => T)) =>
      setV((p) => {
        const val = typeof nv === 'function' ? (nv as (p: T) => T)(p) : nv;
        writeLocal(key, val);
        return val;
      }),
    [key],
  );
  return [v, set];
}
