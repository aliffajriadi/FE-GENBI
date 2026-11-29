"use client";
import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Paperclip, X } from "lucide-react";
import { FilePick } from "@/components/file-pick";
import { Dialog } from "@/components/dialog";
import { useToast } from "@/components/toast";
import { Button, ErrorText, Field, Input, Select } from "@/components/ui";
import { api, uploadFile } from "@/lib/api";
import { toLocalInput } from "@/lib/format";
import { type Cash, withKas } from "../_lib";
import { MoneyInput } from "./controls";

const CATEGORIES = ["Konsumsi", "Transportasi", "Perlengkapan", "Sewa", "Cetak & ATK", "Donasi", "Sponsor", "Denda", "Lainnya"];

// Catat transaksi baru atau ubah transaksi manual yang sudah ada.
export function CashDialog({ kas, target, categories, onClose }: { kas: string; target: Cash | "new" | null; categories: string[]; onClose: () => void }) {
  const qc = useQueryClient();
  const toast = useToast();
  const edit = target && target !== "new" ? target : null;
  const [file, setFile] = useState<File | null>(null);
  const [keepNota, setKeepNota] = useState(true);
  useEffect(() => { if (target) { setFile(null); setKeepNota(true); } }, [target]);

  const save = useMutation({
    mutationFn: async (f: Record<string, string>) => {
      const amount = Number(f.amount);
      if (!amount) throw new Error("Isi nominal transaksi");
      const attachmentId = file ? (await uploadFile(file)).id : edit && edit.attachmentUrl && !keepNota ? null : undefined;
      const body = { type: f.type, category: f.category.trim(), amount, date: new Date(f.date).toISOString(), description: f.description.trim() || (edit ? "" : undefined), attachmentId };
      return edit ? api(`/cash-transactions/${edit.id}`, { method: "PATCH", body }) : api(withKas("/cash-transactions", kas), { method: "POST", body });
    },
    onSuccess: () => {
      qc.invalidateQueries({ predicate: (x) => ["cash-book", "cash", "finance-summary"].includes(x.queryKey[0] as string) });
      toast(edit ? "Transaksi diperbarui" : "Transaksi dicatat");
      onClose();
    },
  });

  return (
    <Dialog
      open={!!target}
      onClose={onClose}
      title={edit ? "Ubah transaksi" : "Catat transaksi"}
      desc={edit ? "Perubahan tercatat di log audit." : "Donasi, sponsor, konsumsi, sewa, dan lainnya."}
      footer={<><Button variant="ghost" onClick={onClose}>Batal</Button><Button type="submit" form="cash-form" loading={save.isPending}>{edit ? "Simpan perubahan" : "Simpan"}</Button></>}
    >
      <form key={edit?.id ?? String(!!target)} id="cash-form" className="grid gap-4" onSubmit={(e) => { e.preventDefault(); save.mutate(Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>); }}>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Jenis"><Select name="type" defaultValue={edit?.type ?? "OUT"}><option value="OUT">Pengeluaran</option><option value="IN">Pemasukan</option></Select></Field>
          <Field label="Kategori"><Input name="category" required minLength={2} list="cash-cats" placeholder="Konsumsi" defaultValue={edit?.category} /></Field>
          <datalist id="cash-cats">{[...new Set([...CATEGORIES, ...categories])].map((c) => <option key={c} value={c} />)}</datalist>
          <Field label="Nominal"><MoneyInput name="amount" required defaultValue={edit?.amount} /></Field>
          <Field label="Tanggal"><Input name="date" type="datetime-local" required defaultValue={toLocalInput(edit ? new Date(edit.date) : new Date())} /></Field>
        </div>
        <Field label="Keterangan"><Input name="description" placeholder="Snack rapat pleno November" defaultValue={edit?.description ?? ""} /></Field>
        {edit?.attachmentUrl && keepNota && !file ? (
          <div className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-[13px] text-slate-600">
            <Paperclip size={14} aria-hidden /> Nota terlampir
            <Button type="button" variant="ghost" size="sm" className="ml-auto" onClick={() => setKeepNota(false)}><X size={13} aria-hidden /> Hapus / ganti</Button>
          </div>
        ) : (
          <FilePick file={file} onChange={setFile} accept="image/jpeg,image/png,image/webp,application/pdf" label="Nota / kuitansi (opsional)" />
        )}
        <ErrorText error={save.error} />
      </form>
    </Dialog>
  );
}
