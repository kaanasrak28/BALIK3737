import { initializeApp, type FirebaseOptions } from 'firebase/app';
import { connectAuthEmulator, getAuth, type Auth } from 'firebase/auth';
import {
  collection,
  connectFirestoreEmulator,
  doc,
  getDocs,
  increment,
  initializeFirestore,
  onSnapshot,
  persistentLocalCache,
  persistentMultipleTabManager,
  query,
  waitForPendingWrites,
  where,
  writeBatch,
  type Firestore,
  type WhereFilterOp,
} from 'firebase/firestore';
import { firebaseConfig } from '../firebase-config';
import { toast } from '../ui/toast';

// Veri katmanı. İki hali var:
//  - Bulut (Firebase Firestore): tüm telefonlar anında eşitlenir, internet yokken
//    girilenler telefonda bekler ve bağlantı gelince gönderilir.
//  - Yerel: Firebase kurulmadıysa veriler yalnızca bu telefonda (localStorage) tutulur.

export type Doc = Record<string, any> & { id: string; _pending?: boolean };
export type Cond = [field: string, op: '==' | '>=' | '<=' | '<' | '>', value: string | number | boolean];
export type Op =
  | { t: 'set'; col: string; id: string; data: Record<string, unknown>; merge?: boolean }
  | { t: 'del'; col: string; id: string };

const INC = '__inc';
/** Alanı atomik olarak artır/azalt (stok miktarları için). */
export const inc = (n: number) => ({ [INC]: n });
const isInc = (v: unknown): v is { [INC]: number } => !!v && typeof v === 'object' && INC in (v as object);

export interface Store {
  cloud: boolean;
  listen(col: string, conds: Cond[], cb: (docs: Doc[]) => void, err?: (e: Error & { code?: string }) => void): () => void;
  listenDoc(col: string, id: string, cb: (d: Doc | null) => void, err?: (e: Error & { code?: string }) => void): () => void;
  fetch(col: string, conds: Cond[]): Promise<Doc[]>;
  newId(): string;
  commit(ops: Op[]): void;
  afterLogin?(): void;
}

// ---- bekleyen yazma sayısı (üst çubukta gösterilir) ----
let pending = 0;
const pendingSubs = new Set<(n: number) => void>();
const setPending = (n: number) => {
  pending = Math.max(0, n);
  pendingSubs.forEach((f) => f(pending));
};
export const onPending = (f: (n: number) => void) => {
  pendingSubs.add(f);
  f(pending);
  return () => void pendingSubs.delete(f);
};

function randomId() {
  const a = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  const b = new Uint8Array(20);
  crypto.getRandomValues(b);
  return Array.from(b, (x) => a[x % a.length]).join('');
}

function writeErrorText(e: { code?: string; message?: string }) {
  if (e.code === 'permission-denied') return 'Kaydedilemedi: bu hesabın yazma izni yok (Firebase kuralları).';
  return `Kaydedilemedi: ${e.message || e.code || 'bilinmeyen hata'}`;
}

// ---------------- Bulut (Firestore) ----------------
class CloudStore implements Store {
  cloud = true;
  constructor(private db: Firestore) {}
  /** Önceki açılışta internetsizken girilip henüz gönderilmemiş kayıtları takip et. */
  afterLogin() {
    setPending(pending + 1);
    waitForPendingWrites(this.db)
      .catch(() => undefined)
      .finally(() => setPending(pending - 1));
  }
  private q(col: string, conds: Cond[]) {
    return query(collection(this.db, col), ...conds.map(([f, op, v]) => where(f, op as WhereFilterOp, v)));
  }
  listen(col: string, conds: Cond[], cb: (docs: Doc[]) => void, err?: (e: Error & { code?: string }) => void) {
    return onSnapshot(
      this.q(col, conds),
      { includeMetadataChanges: true },
      (snap) => cb(snap.docs.map((d) => ({ ...d.data(), id: d.id, _pending: d.metadata.hasPendingWrites }))),
      (e) => err?.(e),
    );
  }
  listenDoc(col: string, id: string, cb: (d: Doc | null) => void, err?: (e: Error & { code?: string }) => void) {
    return onSnapshot(
      doc(this.db, col, id),
      (s) => cb(s.exists() ? { ...s.data(), id: s.id } : null),
      (e) => err?.(e),
    );
  }
  async fetch(col: string, conds: Cond[]) {
    const s = await getDocs(this.q(col, conds));
    return s.docs.map((d) => ({ ...d.data(), id: d.id }));
  }
  newId() {
    return doc(collection(this.db, '_')).id;
  }
  commit(ops: Op[]) {
    const b = writeBatch(this.db);
    for (const op of ops) {
      const ref = doc(this.db, op.col, op.id);
      if (op.t === 'del') {
        b.delete(ref);
        continue;
      }
      const data: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(op.data)) data[k] = isInc(v) ? increment(v[INC]) : v;
      if (op.merge) b.set(ref, data, { merge: true });
      else b.set(ref, data);
    }
    // Beklemeden dönülür: internet yokken de ekran hemen güncellenir,
    // kayıt bağlantı gelince gönderilir.
    setPending(pending + 1);
    window.dispatchEvent(new Event('balik:kaydedildi'));
    b.commit()
      .catch((e) => toast(writeErrorText(e), 'err'))
      .finally(() => setPending(pending - 1));
  }
}

// ---------------- Yerel (yalnızca bu telefon) ----------------
const LOCAL_KEY = 'balikci:yerel-veri:v1';
type LocalData = Record<string, Record<string, Record<string, unknown>>>;

class LocalStore implements Store {
  cloud = false;
  private data: LocalData;
  private subs = new Set<{ col: string; fn: () => void }>();
  constructor() {
    this.data = this.read();
    window.addEventListener('storage', (e) => {
      if (e.key !== LOCAL_KEY) return;
      this.data = this.read();
      this.subs.forEach((s) => s.fn());
    });
  }
  private read(): LocalData {
    try {
      return JSON.parse(localStorage.getItem(LOCAL_KEY) || '{}');
    } catch {
      return {};
    }
  }
  private match(d: Record<string, unknown>, conds: Cond[]) {
    return conds.every(([f, op, v]) => {
      const x = d[f] as string | number | boolean | undefined;
      if (x === undefined) return false;
      switch (op) {
        case '==':
          return x === v;
        case '>=':
          return x >= v;
        case '<=':
          return x <= v;
        case '<':
          return x < v;
        case '>':
          return x > v;
      }
    });
  }
  private docs(col: string, conds: Cond[]): Doc[] {
    return Object.entries(this.data[col] || {})
      .filter(([, d]) => this.match(d, conds))
      .map(([id, d]) => ({ ...structuredClone(d), id }));
  }
  listen(col: string, conds: Cond[], cb: (docs: Doc[]) => void) {
    const s = { col, fn: () => cb(this.docs(col, conds)) };
    this.subs.add(s);
    queueMicrotask(s.fn);
    return () => void this.subs.delete(s);
  }
  listenDoc(col: string, id: string, cb: (d: Doc | null) => void) {
    const s = {
      col,
      fn: () => {
        const d = this.data[col]?.[id];
        cb(d ? { ...structuredClone(d), id } : null);
      },
    };
    this.subs.add(s);
    queueMicrotask(s.fn);
    return () => void this.subs.delete(s);
  }
  async fetch(col: string, conds: Cond[]) {
    return this.docs(col, conds);
  }
  newId() {
    return randomId();
  }
  commit(ops: Op[]) {
    window.dispatchEvent(new Event('balik:kaydedildi'));
    const touched = new Set<string>();
    for (const op of ops) {
      const c = (this.data[op.col] ||= {});
      touched.add(op.col);
      if (op.t === 'del') {
        delete c[op.id];
        continue;
      }
      const base = op.merge ? c[op.id] || {} : {};
      const next: Record<string, unknown> = { ...base };
      for (const [k, v] of Object.entries(op.data)) {
        if (isInc(v)) next[k] = (Number(base[k]) || 0) + v[INC];
        else if (v !== undefined) next[k] = v;
      }
      c[op.id] = next;
    }
    try {
      localStorage.setItem(LOCAL_KEY, JSON.stringify(this.data));
    } catch {
      toast('Telefonun hafızası dolu, kayıt saklanamadı.', 'err');
    }
    this.subs.forEach((s) => touched.has(s.col) && s.fn());
  }
}

// ---------------- Başlatma ----------------
const useEmulator = import.meta.env.VITE_EMULATOR === '1';
const cfg: FirebaseOptions | null = useEmulator
  ? { apiKey: 'demo-key', authDomain: 'demo-balikci.firebaseapp.com', projectId: 'demo-balikci', appId: 'demo' }
  : firebaseConfig;

export let auth: Auth | null = null;
export let store: Store;

if (cfg) {
  const app = initializeApp(cfg);
  auth = getAuth(app);
  const db = initializeFirestore(app, {
    localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
    ignoreUndefinedProperties: true,
  });
  if (useEmulator) {
    connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
    connectFirestoreEmulator(db, '127.0.0.1', 8080);
  }
  store = new CloudStore(db);
} else {
  store = new LocalStore();
}

export const projectId = cfg?.projectId ?? null;
