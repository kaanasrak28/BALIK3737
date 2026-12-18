import { useEffect, useState } from 'react';

export type Toast = { id: number; text: string; kind: 'ok' | 'err' | 'info' };
let list: Toast[] = [];
let seq = 1;
const subs = new Set<(l: Toast[]) => void>();
const emit = () => subs.forEach((f) => f(list));

export function toast(text: string, kind: Toast['kind'] = 'ok') {
  const t: Toast = { id: seq++, text, kind };
  list = [...list.slice(-2), t];
  emit();
  setTimeout(
    () => {
      list = list.filter((x) => x !== t);
      emit();
    },
    kind === 'err' ? 7000 : 2600,
  );
}

export function useToasts() {
  const [l, setL] = useState(list);
  useEffect(() => {
    subs.add(setL);
    return () => void subs.delete(setL);
  }, []);
  return l;
}
