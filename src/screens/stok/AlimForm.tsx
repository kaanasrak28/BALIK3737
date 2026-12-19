import { FishPic } from '../../ui/FishPic';
import { useEffect, useMemo, useRef, useState } from 'react';
import { addMoves, saveConfig, type MoveInput } from '../../data/ops';
import { useShop } from '../../data/shop';
import type { Product } from '../../data/types';
import { num, parseNum, round2, round3, tl, toInput } from '../../lib/format';
import { useLocalState } from '../../lib/local';
import { fold, titleCase } from '../../lib/text';
import { parseReceipt, type ScanResult } from '../../ocr/parse';
import { Chips, DateField, Group, NumInput, Stepper } from '../../ui/bits';
import { Sheet } from '../../ui/Sheet';
import { toast } from '../../ui/toast';

type Row = { k: number; name: string; qty: string; price: string; check?: boolean };
type Scan = { busy: boolean; p: number; label: string; text: string; err?: string };

let K = 1;
const blank = (name = ''): Row => ({ k: K++, name, qty: '', price: '' });

function slug(name: string, taken: Set<string>) {
  const base = fold(name).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'balik';
  let id = base;
  for (let i = 2; taken.has(id); i++) id = `${base}-${i}`;
  return id;
}

/** Balık ekle (hal'den alım): birden çok balık tek seferde; istenirse kağıttan taranır. */
export function AlimForm({ onClose, file, to: toInit }: { onClose: () => void; file?: File; to?: string }) {
  const s = useShop();
  const me = s.me ?? { id: s.uid, name: 'Bilinmeyen' };
  const [date, setDate] = useState(s.today);
  const [source, setSource] = useLocalState<string>('son-hal', '');
  const places = [...s.cfg.depots, ...s.cfg.shops];
  const [to, setTo] = useState(toInit && places.some((p) => p.id === toInit) ? toInit : (places[0]?.id ?? ''));
  const [rows, setRows] = useState<Row[]>(() => [blank()]);
  const [err, setErr] = useState<string | null>(null);
  const [scan, setScan] = useState<Scan | null>(null);
  const camRef = useRef<HTMLInputElement>(null);
  const started = useRef(false);

  // Sık alınan balıklar önde
  const quick = useMemo(() => {
    const n = new Map<string, number>();
    for (const m of s.moves) if (m.type === 'alim') n.set(m.productId, (n.get(m.productId) ?? 0) + 1);
    return s.cfg.products
      .filter((p) => !p.hidden)
      .map((p, i) => ({ p, c: n.get(p.id) ?? 0, i }))
      .sort((a, b) => b.c - a.c || a.i - b.i)
      .map((x) => x.p);
  }, [s.moves, s.cfg.products]);

  // Balığın birimi (kalkan adet, diğerleri kasa)
  const unitFor = (name: string) => s.cfg.products.find((p) => fold(p.name) === fold(name))?.unit ?? 'kasa';
  const edit = (k: number, patch: Partial<Row>) => setRows((rs) => rs.map((r) => (r.k === k ? { ...r, ...patch, check: false } : r)));
  const addFish = (name: string) =>
    setRows((rs) => {
      const empty = rs.find((r) => !r.name.trim());
      return empty ? rs.map((r) => (r === empty ? { ...r, name } : r)) : [...rs, blank(name)];
    });

  const fill = (r: ScanResult, replace: boolean) => {
    if (r.date) setDate(r.date);
    if (r.source) setSource(r.source);
    const got: Row[] = r.rows.map((x) => ({
      ...blank(x.name),
      qty: x.qty != null ? toInput(x.qty) : '',
      price: x.price != null ? toInput(x.price) : '',
      check: !x.sure,
    }));
    setRows((rs) => {
      const kept = replace ? [] : rs.filter((x) => x.name.trim() || x.qty || x.price);
      const next = [...kept, ...got];
      return next.length ? next : [blank()];
    });
    if (got.length) toast(`${got.length} satır bulundu. Lütfen kontrol edin.`);
    else toast('Kağıtta balık satırı bulunamadı; elle girebilirsiniz.', 'info');
  };

  const runScan = async (f: File) => {
    setScan({ busy: true, p: 0, label: 'Fotoğraf hazırlanıyor', text: '' });
    try {
      const { readText } = await import('../../ocr/ocr');
      const text = await readText(f, (p, label) => setScan((x) => (x && x.busy ? { ...x, p, label } : x)));
      setScan({ busy: false, p: 1, label: '', text });
      fill(parseReceipt(text, s.cfg.products, s.cfg.sources, s.today), false);
    } catch (e) {
      setScan({
        busy: false,
        p: 0,
        label: '',
        text: '',
        err:
          navigator.onLine === false
            ? 'İlk taramada okuyucunun indirilmesi için internet gerekiyor.'
            : `Okunamadı (${e instanceof Error ? e.message : 'hata'}). Tekrar deneyin ya da elle girin.`,
      });
    }
  };

  // Stok ekranındaki "Kağıttan tara" düğmesiyle gelen fotoğraf
  useEffect(() => {
    if (file && !started.current) {
      started.current = true;
      runScan(file);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [file]);

  const calc = rows.map((r) => {
    const q = parseNum(r.qty);
    const p = parseNum(r.price);
    return { q: q > 0 ? q : 0, t: q > 0 && p > 0 ? round2(q * p) : 0 };
  });
  const totalQ = calc.reduce((a, c) => a + c.q, 0);
  const totalT = calc.reduce((a, c) => a + c.t, 0);

  const save = () => {
    const used = rows.filter((r) => r.name.trim() || r.qty.trim() || r.price.trim());
    if (!used.length) return setErr('En az bir balık girin.');
    for (const r of used) {
      if (!r.name.trim()) return setErr('Balığın adını yazın.');
      if (!(parseNum(r.qty) > 0)) return setErr(`${r.name}: kaç ${unitFor(r.name)} olduğunu yazın.`);
      const p = parseNum(r.price);
      if (!Number.isFinite(p) || p < 0) return setErr(`${r.name}: fiyatı kontrol edin.`);
    }
    if (!to) return setErr('Balığın konduğu yeri seçin.');
    const added: Product[] = [];
    const taken = new Set(s.cfg.products.map((p) => p.id));
    const idOf = (name: string) => {
      const f = fold(name);
      const hit = [...s.cfg.products, ...added].find((p) => fold(p.name) === f);
      if (hit) return hit.id;
      const np: Product = { id: slug(name, taken), name: titleCase(name), unit: 'kasa' };
      taken.add(np.id);
      added.push(np);
      return np.id;
    };
    const list: MoveInput[] = used.map((r) => {
      const q = round3(parseNum(r.qty));
      const p = round2(parseNum(r.price) || 0);
      const m: MoveInput = { date, type: 'alim', productId: idOf(r.name), qty: q, to };
      if (source) m.source = source;
      if (p > 0) {
        m.price = p;
        m.total = round2(p * q);
      }
      return m;
    });
    if (added.length) saveConfig({ ...s.cfg, products: [...s.cfg.products, ...added] });
    addMoves(me, list, s.depotIds);
    toast(list.length === 1 ? 'Balık eklendi' : `${list.length} balık eklendi`);
    onClose();
  };

  return (
    <Sheet
      title="Balık ekle"
      onClose={onClose}
      footer={
        <button className="btn primary" onClick={save} disabled={scan?.busy}>
          Kaydet{totalQ > 0 ? ` · ${num(totalQ)} kasa` : ''}
        </button>
      }
    >
      <button type="button" className="btn block scanbtn" onClick={() => camRef.current?.click()} disabled={scan?.busy}>
        📷 Kağıttan tara
      </button>
      <input
        ref={camRef}
        type="file"
        accept="image/*"
        capture="environment"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (f) runScan(f);
        }}
      />
      {scan ? (
        <ScanBox
          scan={scan}
          onText={(text) => setScan({ ...scan, text })}
          onReparse={() => fill(parseReceipt(scan.text, s.cfg.products, s.cfg.sources, s.today), true)}
        />
      ) : (
        <p className="tiny muted" style={{ margin: '6px 2px 12px' }}>
          Hal fişini ya da notu düz koyup yakından çekin; balık, kasa ve fiyat kendiliğinden yazılır.
        </p>
      )}

      <Group label="Balıklar">
        <div className="fishchips fishpick">
          {quick.map((p) => (
            <button key={p.id} type="button" onClick={() => addFish(p.name)} aria-label={`+ ${p.name}`}>
              <FishPic p={p} />
              <span>{p.name}</span>
            </button>
          ))}
        </div>
      </Group>
      {rows.map((r, i) => (
        <div key={r.k} className={`arow${r.check ? ' check' : ''}`}>
          <div className="row">
            <input
              className="grow"
              list="balik-adlari"
              placeholder="Balığın adı (ör. Hamsi)"
              aria-label="Balığın adı"
              value={r.name}
              onChange={(e) => edit(r.k, { name: e.target.value })}
            />
            {rows.length > 1 && (
              <button type="button" className="btn small ghost" aria-label="Bu satırı sil" onClick={() => setRows((rs) => rs.filter((x) => x.k !== r.k))}>
                ✕
              </button>
            )}
          </div>
          <div className="nums">
            <div>
              <div className="tiny muted">Kaç {unitFor(r.name)}?</div>
              <Stepper value={r.qty} onChange={(v) => edit(r.k, { qty: v })} />
            </div>
            <div className="grow">
              <div className="tiny muted">{unitFor(r.name) === 'adet' ? 'Tane' : 'Kasa'} fiyatı (₺)</div>
              <NumInput money value={r.price} onChange={(v) => edit(r.k, { price: v })} />
            </div>
          </div>
          {calc[i].t > 0 && (
            <div className="small" style={{ textAlign: 'right', marginTop: 4 }}>
              Tutar: <b className="num">{tl(calc[i].t)}</b>
            </div>
          )}
          {r.check && <div className="tiny warn-ink">Kağıttan okundu — doğru mu, kontrol edin.</div>}
        </div>
      ))}
      <datalist id="balik-adlari">
        {s.cfg.products.map((p) => (
          <option key={p.id} value={p.name} />
        ))}
      </datalist>
      <button type="button" className="btn block ghost" onClick={() => setRows((rs) => [...rs, blank()])}>
        + Başka balık ekle
      </button>

      {totalT > 0 && (
        <div className="card tint row between" style={{ margin: '12px 0' }}>
          <span className="b">Toplam · {num(totalQ)} kasa</span>
          <span className="hero">{tl(totalT)}</span>
        </div>
      )}

      <DateField value={date} onChange={setDate} />
      <Group label="Nereden alındı?">
        <Chips options={s.cfg.sources} value={source} onChange={(v) => setSource(v === source ? '' : v)} />
      </Group>
      {places.length > 1 && (
        <Group label="Nereye kondu?" hint="Depoya konan balık stoğa eklenir. Doğrudan dükkana giden yalnızca alım olarak yazılır.">
          <div className="chips">
            {places.map((p) => (
              <button key={p.id} type="button" className={p.id === to ? 'on' : ''} onClick={() => setTo(p.id)}>
                {p.name}
              </button>
            ))}
          </div>
        </Group>
      )}
      {err && <div className="card badbox small" style={{ margin: '4px 0 0' }}>{err}</div>}
    </Sheet>
  );
}

function ScanBox({ scan, onText, onReparse }: { scan: Scan; onText: (t: string) => void; onReparse: () => void }) {
  const pct = Math.round(scan.p * 100);
  return (
    <div className="scanbox" aria-live="polite">
      {scan.busy ? (
        <>
          <div className="small b">
            {scan.label}… {pct > 0 ? `%${pct}` : ''}
          </div>
          <div className="bar">
            <i style={{ width: `${pct}%` }} />
          </div>
          <div className="tiny muted">İlk taramada okuyucu indirilir (yaklaşık 6 MB); sonrakiler daha hızlıdır.</div>
        </>
      ) : scan.err ? (
        <div className="small neg">{scan.err}</div>
      ) : (
        <details>
          <summary className="small">Kağıtta okunan yazıyı göster</summary>
          <textarea value={scan.text} onChange={(e) => onText(e.target.value)} spellCheck={false} />
          <button type="button" className="btn small" onClick={onReparse}>
            Bu yazıya göre yeniden doldur
          </button>
        </details>
      )}
    </div>
  );
}
