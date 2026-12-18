import { useEffect, useState } from 'react';
import { store, type Cond, type Doc } from './store';

export type ColState<T> = { docs: T[]; loading: boolean; error: string | null; denied: boolean };

/** Bir koleksiyonu canlı dinler; başka telefondan gelen değişiklik anında ekrana düşer. */
export function useCol<T = Doc>(col: string, conds: Cond[] = [], enabled = true): ColState<T> {
  const key = JSON.stringify(conds);
  const [st, setSt] = useState<ColState<T>>({ docs: [], loading: enabled, error: null, denied: false });
  useEffect(() => {
    if (!enabled) return;
    setSt((s) => ({ ...s, loading: true }));
    return store.listen(
      col,
      JSON.parse(key) as Cond[],
      (docs) => setSt({ docs: docs as T[], loading: false, error: null, denied: false }),
      (e) => setSt({ docs: [], loading: false, error: e.message, denied: e.code === 'permission-denied' }),
    );
  }, [col, key, enabled]);
  return st;
}

export function useDocSub<T = Doc>(col: string, id: string | null, enabled = true) {
  const [st, setSt] = useState<{ doc: T | null; loading: boolean; denied: boolean }>({
    doc: null,
    loading: true,
    denied: false,
  });
  useEffect(() => {
    if (!enabled || !id) return;
    return store.listenDoc(
      col,
      id,
      (d) => setSt({ doc: d as T | null, loading: false, denied: false }),
      (e) => setSt({ doc: null, loading: false, denied: e.code === 'permission-denied' }),
    );
  }, [col, id, enabled]);
  return st;
}
