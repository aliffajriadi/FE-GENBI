"use client";
import { useEffect, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Dialog } from "@/components/dialog";
import { useToast } from "@/components/toast";
import { Button, cx, ErrorText, Field, Input } from "@/components/ui";
import { api } from "@/lib/api";
import { rupiah, toLocalInput } from "@/lib/format";
import type { Bill } from "@/lib/types";
import { billTotal } from "../_lib";
import { MoneyInput } from "./controls";

// Anggota bayar tunai: pilih tagihan, langsung lunas & tercatat di buku kas.
export function CashPayDialog({ target, onClose, onDone }: { target: { name: string; bills: Bill[] } | null; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const [picked, setPicked] = useState<string[]>([]);
  useEffect(() => { if (target) setPicked(target.bills.map((b) => b.id)); }, [target]);
  const chosen = target?.bills.filter((b) => picked.includes(b.id)) ?? [];
  const total = chosen.reduce((s, b) => s + billTotal(b), 0);
  const pay = useMutation({
    mutationFn: (date: string) => api("/payments/cash", { method: "POST", body: { billIds: picked, date: new Date(date).toISOString() } }),
    onSuccess: () => { onDone(); toast(`Pembayaran tunai ${target?.name} dicatat · ${rupiah(total)}`); onClose(); },
  });
  return (
    <Dialog open={!!target} onClose={onClose} title={`Bayar tunai · ${target?.name ?? ""}`} desc="Tagihan langsung lunas dan masuk buku kas. Kwitansi dikirim ke anggota."
      footer={<><Button variant="ghost" onClick={onClose}>Batal</Button><Button type="submit" form="cash-pay-form" loading={pay.isPending} disabled={!picked.length}>Terima {rupiah(total)}</Button></>}>
      <form id="cash-pay-form" className="grid gap-4" onSubmit={(e) => { e.preventDefault(); pay.mutate(String(new FormData(e.currentTarget).get("date"))); }}>
        <div className="grid gap-2">
          {target?.bills.map((b) => (
            <label key={b.id} className={cx("flex cursor-pointer items-center gap-3 rounded-lg border p-3", picked.includes(b.id) ? "border-blue-300 bg-blue-50/40" : "border-slate-200")}>
              <input type="checkbox" className="size-4 accent-[var(--primary)]" checked={picked.includes(b.id)} onChange={(e) => setPicked((p) => (e.target.checked ? [...p, b.id] : p.filter((x) => x !== b.id)))} />
              <span className="flex-1">
                <span className="block text-[13px] font-medium">{b.plan.name} · {b.periodName}</span>
                {!!b.fine && <span className="text-xs text-red-600">termasuk denda {rupiah(b.fine)}</span>}
              </span>
              <span className="text-[13px] font-semibold tabular-nums">{rupiah(billTotal(b))}</span>
            </label>
          ))}
        </div>
        <Field label="Tanggal diterima"><Input name="date" type="datetime-local" required defaultValue={toLocalInput(new Date())} /></Field>
        <ErrorText error={pay.error} />
      </form>
    </Dialog>
  );
}

// Ubah atau putihkan denda satu tagihan.
export function FineDialog({ bill, onClose, onDone }: { bill: Bill | null; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const save = useMutation({
    mutationFn: (fine: number) => api(`/bills/${bill!.id}/fine`, { method: "PATCH", body: { fine } }),
    onSuccess: (_, fine) => { onDone(); toast(fine ? `Denda diatur ${rupiah(fine)}` : "Denda diputihkan"); onClose(); },
  });
  return (
    <Dialog open={!!bill} onClose={onClose} size="sm" title="Atur denda" desc={bill ? `${bill.user?.name ?? ""} · ${bill.plan.name} ${bill.periodName} (${rupiah(bill.amount)})` : undefined}
      footer={<>
        <Button variant="ghost" className="mr-auto" onClick={() => save.mutate(0)} disabled={save.isPending}>Putihkan</Button>
        <Button variant="ghost" onClick={onClose}>Batal</Button>
        <Button type="submit" form="fine-form" loading={save.isPending}>Simpan</Button>
      </>}>
      <form key={bill?.id} id="fine-form" className="grid gap-3" onSubmit={(e) => { e.preventDefault(); save.mutate(Number(new FormData(e.currentTarget).get("fine") || 0)); }}>
        <Field label="Denda" hint="Putihkan = hapus denda, tidak akan dikenakan lagi untuk tagihan ini."><MoneyInput name="fine" defaultValue={bill?.fine} autoFocus /></Field>
        <ErrorText error={save.error} />
      </form>
    </Dialog>
  );
}
