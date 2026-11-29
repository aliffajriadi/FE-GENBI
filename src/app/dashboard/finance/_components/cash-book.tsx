"use client";
import { Fragment, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDownLeft, ArrowUpRight, CircleDollarSign, Lock, MoreHorizontal, Paperclip, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { useConfirm } from "@/components/confirm";
import { Menu, MenuItem } from "@/components/menu";
import { useToast } from "@/components/toast";
import { Button, Card, cx, EmptyState, Input, Select, Skeleton } from "@/components/ui";
import { api, openFile } from "@/lib/api";
import { rupiah } from "@/lib/format";
import { type Cash, type CashBookData, PRESETS, type Preset, type Range, withKas } from "../_lib";
import { CashDialog } from "./cash-form";
import { ExportMenu, PeriodPicker } from "./controls";

const monthOf = (d: string) => new Date(d).toLocaleDateString("id-ID", { month: "long", year: "numeric" });
const dayOf = (d: string) => new Date(d).toLocaleDateString("id-ID", { day: "2-digit", month: "short" });

export function CashBook({ kas, manage }: { kas: string; manage: boolean }) {
  const qc = useQueryClient();
  const toast = useToast();
  const [confirm, confirmDialog] = useConfirm();
  const [preset, setPreset] = useState<Preset>("year");
  const [range, setRange] = useState<Range>(PRESETS.year.range());
  const [type, setType] = useState("");
  const [category, setCategory] = useState("");
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState<Cash | "new" | null>(null);
  const book = useQuery({ queryKey: ["cash-book", kas, range.from, range.to], queryFn: () => api<CashBookData>(withKas(`/cash-book?from=${range.from}&to=${range.to}`, kas)), placeholderData: (p) => p });
  const del = useMutation({
    mutationFn: (id: string) => api(`/cash-transactions/${id}`, { method: "DELETE" }),
    onSuccess: () => { qc.invalidateQueries({ predicate: (x) => ["cash-book", "cash", "finance-summary"].includes(x.queryKey[0] as string) }); toast("Transaksi dihapus"); },
    onError: (e) => toast(e.message, { error: true }),
  });

  const d = book.data;
  const rows = useMemo(() => {
    const s = q.trim().toLowerCase();
    return (d?.rows ?? []).filter((r) => (!type || r.type === type) && (!category || r.category === category) && (!s || `${r.description ?? ""} ${r.category}`.toLowerCase().includes(s)));
  }, [d, type, category, q]);
  const months = useMemo(() => {
    const m = new Map<string, Cash[]>();
    for (const r of rows) m.set(monthOf(r.date), [...(m.get(monthOf(r.date)) ?? []), r]);
    return [...m];
  }, [rows]);
  const totalIn = d?.rows.filter((r) => r.type === "IN").reduce((s, r) => s + r.amount, 0) ?? 0;
  const totalOut = d?.rows.filter((r) => r.type === "OUT").reduce((s, r) => s + r.amount, 0) ?? 0;
  const filtered = !!(type || category || q);

  const remove = async (t: Cash) => {
    if (await confirm({ title: "Hapus transaksi ini?", desc: `${t.description || t.category} · ${rupiah(t.amount)}. Saldo akan dihitung ulang.`, confirmLabel: "Hapus", danger: true })) del.mutate(t.id);
  };

  return (
    <div className="grid gap-4">
      <Card className="flex flex-wrap items-center gap-2 p-3">
        <PeriodPicker preset={preset} range={range} onChange={(p, r) => { setPreset(p); setRange(r); }} />
        <ExportMenu kas={kas} range={range} className="sm:ml-auto" />
        {manage && <Button size="sm" onClick={() => setEditing("new")}><Plus size={14} aria-hidden /> Catat transaksi</Button>}
      </Card>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: "Saldo awal", value: d?.opening, tone: "text-slate-900" },
          { label: "Pemasukan", value: totalIn, tone: "text-green-700", sign: "+" },
          { label: "Pengeluaran", value: totalOut, tone: "text-red-600", sign: "−" },
          { label: "Saldo akhir", value: d?.closing, tone: "text-slate-900", strong: true },
        ].map((x) => (
          <Card key={x.label} className={cx("px-4 py-3", x.strong && "border-blue-200 bg-blue-50/40")}>
            <p className="text-xs text-slate-500">{x.label}</p>
            {book.isLoading ? <Skeleton className="mt-1 h-6 w-24" /> : <p className={cx("mt-0.5 text-lg font-semibold tabular-nums", x.tone)}>{x.sign && x.value ? x.sign : ""}{rupiah(x.value ?? 0)}</p>}
          </Card>
        ))}
      </div>

      {/* Tanpa overflow-hidden/overflow-x supaya menu aksi di baris terakhir tidak terpotong. */}
      <Card>
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 px-4 py-3">
          <Input icon={Search} placeholder="Cari keterangan…" value={q} onChange={(e) => setQ(e.target.value)} className="w-full sm:w-56" aria-label="Cari transaksi" />
          <Select value={type} onChange={(e) => setType(e.target.value)} className="w-[calc(50%-4px)] sm:w-36" aria-label="Jenis transaksi">
            <option value="">Semua jenis</option>
            <option value="IN">Pemasukan</option>
            <option value="OUT">Pengeluaran</option>
          </Select>
          <Select value={category} onChange={(e) => setCategory(e.target.value)} className="w-[calc(50%-4px)] sm:w-44" aria-label="Kategori">
            <option value="">Semua kategori</option>
            {d?.categories.map((c) => <option key={c} value={c}>{c}</option>)}
          </Select>
          {filtered && <Button variant="ghost" size="sm" onClick={() => { setType(""); setCategory(""); setQ(""); }}>Reset</Button>}
          <span className="ml-auto text-xs text-slate-500">{rows.length} transaksi</span>
        </div>

        {book.isLoading ? (
          <div className="grid gap-2 p-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-10" />)}</div>
        ) : !rows.length ? (
          <EmptyState icon={CircleDollarSign} title={filtered ? "Tidak ada transaksi yang cocok" : "Belum ada transaksi di periode ini"} desc={filtered ? "Coba ubah kata kunci atau filter." : "Pemasukan dari kas anggota tercatat otomatis saat diverifikasi."} />
        ) : (
          <div>
            <table className="w-full table-fixed text-left text-[13.5px] sm:table-auto">
              <thead className="bg-slate-50/70 text-xs text-slate-500">
                <tr className="border-b border-slate-100">
                  <th className="w-20 px-4 py-2.5 pl-5 font-medium">Tanggal</th>
                  <th className="px-4 py-2.5 font-medium">Keterangan</th>
                  <th className="hidden px-4 py-2.5 text-right font-medium sm:table-cell">Masuk</th>
                  <th className="hidden px-4 py-2.5 text-right font-medium sm:table-cell">Keluar</th>
                  <th className="w-28 px-4 py-2.5 text-right font-medium sm:hidden">Nominal</th>
                  <th className="hidden px-4 py-2.5 text-right font-medium md:table-cell">Saldo</th>
                  <th className="w-12 px-2 py-2.5 pr-4"><span className="sr-only">Aksi</span></th>
                </tr>
              </thead>
              <tbody>
                {months.map(([month, list]) => {
                  const mi = list.filter((r) => r.type === "IN").reduce((s, r) => s + r.amount, 0);
                  const mo = list.filter((r) => r.type === "OUT").reduce((s, r) => s + r.amount, 0);
                  return (
                    <Fragment key={month}>
                      <tr className="border-y border-slate-100 bg-slate-50/50">
                        <td colSpan={7} className="px-5 py-2 text-xs">
                          <span className="font-semibold text-slate-700 capitalize">{month}</span>
                          <span className="ml-3 text-slate-500 tabular-nums">Masuk <b className="font-medium text-green-700">{rupiah(mi)}</b> · Keluar <b className="font-medium text-red-600">{rupiah(mo)}</b></span>
                        </td>
                      </tr>
                      {list.map((t) => <Row key={t.id} t={t} manage={manage} onEdit={() => setEditing(t)} onDelete={() => remove(t)} onNota={() => openFile(t.attachmentUrl!).catch((e) => toast(e.message, { error: true }))} />)}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      <CashDialog kas={kas} target={editing} categories={d?.categories ?? []} onClose={() => setEditing(null)} />
      {confirmDialog}
    </div>
  );
}

function Row({ t, manage, onEdit, onDelete, onNota }: { t: Cash; manage: boolean; onEdit: () => void; onDelete: () => void; onNota: () => void }) {
  const locked = t.refType === "Payment";
  const IN = t.type === "IN";
  return (
    <tr className="border-b border-slate-100 last:border-0 hover:bg-slate-50/60">
      <td className="px-4 py-3 pl-5 whitespace-nowrap text-slate-500 tabular-nums">{dayOf(t.date)}</td>
      <td className="max-w-md px-4 py-3">
        <span className="flex items-center gap-2.5">
          <span className={cx("grid size-7 shrink-0 place-items-center rounded-full", IN ? "bg-green-50 text-green-700" : "bg-red-50 text-red-600")}>
            {IN ? <ArrowDownLeft size={14} aria-hidden /> : <ArrowUpRight size={14} aria-hidden />}
          </span>
          <span className="min-w-0">
            <span className="block truncate">{t.description || t.category}</span>
            <span className="flex items-center gap-1.5 text-xs text-slate-500">
              {t.category}
              {t.attachmentUrl && <Paperclip size={11} aria-label="Ada nota" />}
              {locked && <Lock size={11} aria-label="Dari pembayaran anggota" />}
            </span>
          </span>
        </span>
      </td>
      <td className="hidden px-4 py-3 text-right font-medium whitespace-nowrap text-green-700 tabular-nums sm:table-cell">{IN ? rupiah(t.amount) : ""}</td>
      <td className="hidden px-4 py-3 text-right font-medium whitespace-nowrap text-red-600 tabular-nums sm:table-cell">{IN ? "" : rupiah(t.amount)}</td>
      <td className={cx("px-4 py-3 text-right font-medium whitespace-nowrap tabular-nums sm:hidden", IN ? "text-green-700" : "text-red-600")}>{IN ? "+" : "−"}{rupiah(t.amount)}</td>
      <td className="hidden px-4 py-3 text-right whitespace-nowrap text-slate-600 tabular-nums md:table-cell">{rupiah(t.balance ?? 0)}</td>
      <td className="px-2 py-2 pr-4 text-right">
        {(manage || t.attachmentUrl) && (
          <Menu trigger={() => <Button variant="ghost" size="icon" className="size-8" aria-label="Aksi transaksi"><MoreHorizontal size={16} aria-hidden /></Button>}>
            {t.attachmentUrl && <MenuItem icon={Paperclip} onClick={onNota}>Lihat nota</MenuItem>}
            {manage && !locked && <MenuItem icon={Pencil} onClick={onEdit}>Ubah</MenuItem>}
            {manage && !locked && <MenuItem icon={Trash2} danger onClick={onDelete}>Hapus</MenuItem>}
            {manage && locked && <p className="flex items-start gap-2 px-2.5 py-2 text-xs text-slate-500"><Lock size={13} className="mt-0.5 shrink-0" aria-hidden />Dari pembayaran anggota, tidak bisa diubah.</p>}
          </Menu>
        )}
      </td>
    </tr>
  );
}
