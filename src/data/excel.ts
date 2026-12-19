import { addDays, monthEnd, monthName, weekday } from '../lib/dates';
import { sum } from '../lib/format';
import { summarize } from './reports';
import type { ShopData } from './shop';
import { store, type Cond } from './store';
import type { Count, Expense, Move, Payment, Sale } from './types';
import { MOVE_TYPES } from './types';

// Aylık Excel raporu (.xlsx): Özet, günlük satış, satışlar, balık alımı, mal çıkışları, masraflar, akşam sayımı.
// Kütüphane yalnızca rapor istendiğinde yüklenir; uygulama açılışını yavaşlatmaz.

type Cell = { value: string | number | null; fontWeight?: 'bold'; format?: string; backgroundColor?: string; color?: string; columnSpan?: number } | null;
type Row = Cell[];

const TL = '#,##0.00 "₺"';
const QTY = '#,##0.###';
const HEAD = '#dbe8f0';
const trDate = (d: string) => d.split('-').reverse().join('.');
const h = (v: string): Cell => ({ value: v, fontWeight: 'bold', backgroundColor: HEAD });
const t = (v: string | undefined | null): Cell => ({ value: v ?? '' });
const n = (v: number | undefined | null, format = TL): Cell => (v == null || !Number.isFinite(v) ? { value: null } : { value: v, format });
const b = (c: Cell): Cell => (c ? { ...c, fontWeight: 'bold' } : c);

export async function excelReport(s: ShopData, ym: string) {
  const start = `${ym}-01`;
  const end = monthEnd(ym);
  const conds: Cond[] = [
    ['date', '>=', start],
    ['date', '<=', end],
  ];
  const [sales, expenses, moves, payments, counts] = (await Promise.all(
    ['sales', 'expenses', 'moves', 'payments', 'counts'].map((c) => store.fetch(c, conds)),
  )) as unknown as [Sale[], Expense[], Move[], Payment[], Count[]];
  const byDate = <T extends { date: string; createdAt?: number }>(xs: T[]) =>
    [...xs].sort((a, c) => a.date.localeCompare(c.date) || (a.createdAt ?? 0) - (c.createdAt ?? 0));

  const shops = [...s.cfg.shops.filter((x) => !x.pazar), ...s.cfg.shops.filter((x) => x.pazar)];
  const sm = summarize({ sales, expenses, moves, payments }, start, end);
  const unit = (id: string) => s.unitOf(id);
  const kasa = (ms: Move[]) => sum(ms.filter((m) => unit(m.productId) !== 'adet'), (m) => m.qty);

  // ---- Özet
  const title = `Mevsim Balıkçılık · ${monthName(ym)} raporu`;
  const ozet: Row[] = [
    [{ value: title, fontWeight: 'bold', columnSpan: 4 }, null, null, null],
    [t(`Hazırlanma: ${trDate(s.today)} · Balıkçım`)],
    [],
    [h('Kalem'), h('Tutar')],
    [t('Satış (nakit)'), n(sm.pay.cash)],
    [t('Satış (POS / kart)'), n(sm.pay.card)],
    [b(t('Satış toplamı')), b(n(sm.sales))],
    ...(sm.wholesale > 0 ? [[t('Toptan satış'), n(sm.wholesale)]] : []),
    [t('Balık alımı'), n(-sm.purchases)],
    [t('Masraflar'), n(-sm.expenses)],
    ...(sm.staff > 0 ? [[t('Personel (eski kayıtlar)'), n(-sm.staff)]] : []),
    [b(t('Tahmini kâr')), { ...b(n(sm.profit))!, color: sm.profit >= 0 ? '#0b7a2a' : '#c0392b' }],
    [t('Tahmini kâr = satış − balık alımı − masraf. Depoda kalan mal hesaba katılmaz.')],
    [],
    [h('Yer'), h('Nakit'), h('POS'), h('Satış'), h('Masraf'), h('Gelen mal (kasa)'), h('Alım tutarı')],
    ...shops.map((x) => {
      const ss = sales.filter((y) => y.shopId === x.id);
      const gelen = moves.filter((m) => m.to === x.id && (m.type === 'alim' || m.type === 'sevk'));
      return [
        t(x.pazar ? `${x.name} Pazarı` : x.name),
        n(sum(ss, (y) => y.cash)),
        n(sum(ss, (y) => y.card)),
        b(n(sum(ss, (y) => y.total))),
        n(sum(expenses.filter((e) => e.shopId === x.id), (e) => e.amount)),
        n(kasa(gelen), QTY),
        n(sum(gelen.filter((m) => m.type === 'alim'), (m) => m.total ?? 0)),
      ];
    }),
    ...((sm.expByShop.get('genel') || 0) > 0 ? [[t('Genel'), null, null, null, n(sm.expByShop.get('genel'))]] : []),
    [],
    [h('Masraf türü'), h('Tutar')],
    ...[...sm.expByCat.entries()].sort((a, c) => c[1] - a[1]).map(([k, v]) => [t(k), n(v)]),
    [],
    [h('Balık nereden alındı'), h('Tutar')],
    ...[...sm.purchasesBySource.entries()].sort((a, c) => c[1] - a[1]).map(([k, v]) => [t(k), n(v)]),
  ];

  // ---- Günlük satış (her gün bir satır, her yer bir sütun)
  const days: string[] = [];
  for (let d = start; d <= end && d <= s.today; d = addDays(d, 1)) days.push(d);
  const gunluk: Row[] = [
    [h('Tarih'), h('Gün'), ...shops.map((x) => h(x.name)), h('Toplam')],
    ...days.map((d) => {
      const ds = sales.filter((y) => y.date === d);
      return [t(trDate(d)), t(weekday(d)), ...shops.map((x) => n(sum(ds.filter((y) => y.shopId === x.id), (y) => y.total) || null)), b(n(sum(ds, (y) => y.total)))];
    }),
    [b(t('Toplam')), t(''), ...shops.map((x) => b(n(sum(sales.filter((y) => y.shopId === x.id), (y) => y.total)))), b(n(sm.sales))],
  ];

  // ---- Satışlar
  const satis: Row[] = [
    [h('Tarih'), h('Yer'), h('Nakit'), h('POS'), h('Toplam'), h('Not'), h('Giren')],
    ...byDate(sales).map((x) => [t(trDate(x.date)), t(s.shopName(x.shopId)), n(x.cash), n(x.card), b(n(x.total)), t(x.note), t(x.by)]),
  ];

  // ---- Balık alımı
  const buys = byDate(moves.filter((m) => m.type === 'alim'));
  const alim: Row[] = [
    [h('Tarih'), h('Balık'), h('Miktar'), h('Birim'), h('Birim fiyat'), h('Tutar'), h('Nereden'), h('Nereye'), h('Giren')],
    ...buys.map((m) => [t(trDate(m.date)), t(s.productName(m.productId)), n(m.qty, QTY), t(unit(m.productId)), n(m.price), n(m.total), t(m.source), t(s.placeName(m.to)), t(m.by)]),
    [b(t('Toplam')), t(''), b(n(kasa(buys), QTY)), t('kasa'), t(''), b(n(sum(buys, (m) => m.total ?? 0)))],
  ];

  // ---- Depodan çıkışlar (dükkana / pazara gönderilen, toptan, fire)
  const outs = byDate(moves.filter((m) => m.type !== 'alim' && m.type !== 'sayim'));
  const cikis: Row[] = [
    [h('Tarih'), h('İşlem'), h('Balık'), h('Miktar'), h('Birim'), h('Nereden'), h('Nereye'), h('Tutar'), h('Giren')],
    ...outs.map((m) => [
      t(trDate(m.date)),
      t(MOVE_TYPES.find((x) => x.id === m.type)?.label ?? m.type),
      t(s.productName(m.productId)),
      n(m.qty, QTY),
      t(unit(m.productId)),
      t(m.from ? s.placeName(m.from) : ''),
      t(m.to ? s.placeName(m.to) : ''),
      n(m.total),
      t(m.by),
    ]),
  ];

  // ---- Masraflar
  const masraf: Row[] = [
    [h('Tarih'), h('Yer'), h('Tür'), h('Tutar'), h('Açıklama'), h('Giren')],
    ...byDate(expenses).map((e) => [t(trDate(e.date)), t(s.shopName(e.shopId)), t(e.cat), n(e.amount), t(e.note), t(e.by)]),
    ...byDate(payments).map((p) => [t(trDate(p.date)), t('Genel'), t('Personel'), n(p.amount), t(`${s.empName(p.empId)}${p.note ? ` – ${p.note}` : ''}`), t(p.by)]),
    [b(t('Toplam')), t(''), t(''), b(n(sm.expenses + sm.staff))],
  ];

  // ---- Akşam sayımı (dükkan depolarında akşam kalan)
  const sayim: Row[] = [
    [h('Tarih'), h('Yer'), h('Balık'), h('Akşam kalan'), h('Birim')],
    ...byDate(counts).flatMap((c) =>
      Object.entries(c.items)
        .filter(([, q]) => q > 0)
        .map(([pid, q]) => [t(trDate(c.date)), t(s.shopName(c.shopId)), t(s.productName(pid)), n(q, QTY), t(unit(pid))]),
    ),
  ];

  const { default: writeExcelFile } = await import('write-excel-file/browser');
  const w = (cols: number[]) => cols.map((width) => ({ width }));
  const sheets = [
    { sheet: 'Özet', data: ozet, columns: w([30, 14, 14, 14, 14, 16, 14]) },
    { sheet: 'Günlük satış', data: gunluk, columns: w([12, 11, ...shops.map(() => 13), 14]), stickyRowsCount: 1 },
    { sheet: 'Satışlar', data: satis, columns: w([12, 16, 14, 14, 14, 24, 12]), stickyRowsCount: 1 },
    { sheet: 'Balık alımı', data: alim, columns: w([12, 18, 9, 7, 13, 14, 12, 14, 12]), stickyRowsCount: 1 },
    { sheet: 'Depodan çıkış', data: cikis, columns: w([12, 16, 18, 9, 7, 14, 14, 13, 12]), stickyRowsCount: 1 },
    { sheet: 'Masraflar', data: masraf, columns: w([12, 16, 16, 14, 30, 12]), stickyRowsCount: 1 },
    { sheet: 'Akşam sayımı', data: sayim, columns: w([12, 16, 18, 12, 7]), stickyRowsCount: 1 },
  ];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const blob: Blob = await writeExcelFile(sheets as any, { fontFamily: 'Calibri', fontSize: 11 } as any).toBlob();
  const name = `Balikcim-rapor-${ym}.xlsx`;
  await saveFile(blob, name);
}

/** Telefonda paylaş menüsü (Dosyalar'a kaydet, WhatsApp…), olmazsa doğrudan indirme. */
async function saveFile(blob: Blob, name: string) {
  const file = new File([blob], name, { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  if (nav.canShare?.({ files: [file] }) && /Android|iPhone|iPad/i.test(navigator.userAgent)) {
    try {
      await nav.share({ files: [file], title: name });
      return;
    } catch (e) {
      if ((e as Error)?.name === 'AbortError') return;
    }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    URL.revokeObjectURL(a.href);
    a.remove();
  }, 4000);
}
