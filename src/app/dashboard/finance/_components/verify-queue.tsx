"use client";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, FileCheck2, X } from "lucide-react";
import { AuthImage } from "@/components/auth-image";
import { Dialog } from "@/components/dialog";
import { useToast } from "@/components/toast";
import { Avatar, Button, Card, cx, EmptyState, ErrorText, Field, Input, Skeleton } from "@/components/ui";
import { api, apiPage, openFile } from "@/lib/api";
import { fmtDate, rupiah } from "@/lib/format";
import type { Payment } from "@/lib/types";
import { billTotal, withKas } from "../_lib";

export function VerifyQueue({ kas }: { kas: string }) {
  const qc = useQueryClient();
  const toast = useToast();
  const q = useQuery({ queryKey: ["payments", "PENDING", kas], queryFn: () => apiPage<Payment[]>(withKas("/payments?status=PENDING&limit=50", kas)) });
  const [rejecting, setRejecting] = useState<Payment | null>(null);
  const refresh = () => qc.invalidateQueries({ predicate: (x) => ["payments", "finance-summary", "bills"].includes(x.queryKey[0] as string) });
  const verify = useMutation({
    mutationFn: (id: string) => api(`/payments/${id}/verify`, { method: "POST" }),
    onSuccess: () => { refresh(); toast("Pembayaran diverifikasi, tercatat di buku kas"); },
    onError: (e) => toast(e.message, { error: true }),
  });
  const reject = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) => api(`/payments/${id}/reject`, { method: "POST", body: { reason } }),
    onSuccess: () => { refresh(); setRejecting(null); toast("Bukti ditolak, anggota diminta upload ulang"); },
  });

  if (q.isLoading) return <div className="grid grid-cols-1 gap-4 md:grid-cols-2">{[0, 1].map((i) => <Skeleton key={i} className="h-72 rounded-xl" />)}</div>;
  if (!q.data?.data.length) return <Card><EmptyState icon={FileCheck2} title="Antrean kosong" desc="Semua bukti bayar sudah diproses." /></Card>;

  return (
    <>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 2xl:grid-cols-3">
        {q.data.data.map((p) => {
          const total = p.bills.reduce((s, b) => s + billTotal(b), 0);
          const diff = p.amount - total;
          return (
            <Card key={p.id} className="flex flex-col overflow-hidden">
              <button onClick={() => openFile(p.proofUrl!).catch((e) => toast(e.message, { error: true }))} className="block bg-slate-50" aria-label="Buka bukti ukuran penuh">
                <AuthImage url={p.proofUrl!} alt={`Bukti transfer ${p.user.name}`} className="h-48 w-full object-contain" />
              </button>
              <div className="flex flex-1 flex-col gap-3 p-4">
                <div className="flex items-center gap-3">
                  <Avatar name={p.user.name} size={32} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{p.user.name}</p>
                    <p className="text-xs text-slate-500">Transfer {fmtDate(p.transferDate)}</p>
                  </div>
                </div>
                <dl className="grid gap-1 rounded-lg bg-slate-50 p-3 text-[13px]">
                  {p.bills.map((b) => (
                    <div key={b.id} className="flex justify-between gap-3"><dt className="text-slate-600">{b.plan.name} · {b.periodName}{b.fine ? <span className="block text-xs text-red-600">+ denda {rupiah(b.fine)}</span> : null}</dt><dd className="tabular-nums">{rupiah(billTotal(b))}</dd></div>
                  ))}
                  <div className="mt-1 flex justify-between border-t border-slate-200 pt-1.5 font-semibold">
                    <dt>Ditransfer</dt>
                    <dd className={cx("tabular-nums", diff !== 0 && "text-amber-700")}>{rupiah(p.amount)}</dd>
                  </div>
                  {diff !== 0 && <p className={cx("mt-1 rounded-md px-2 py-1 text-xs font-medium", diff < 0 ? "bg-red-50 text-red-700" : "bg-amber-50 text-amber-800")}>{diff < 0 ? `Kurang ${rupiah(-diff)} dari tagihan` : `Lebih ${rupiah(diff)} dari tagihan`}. Cocokkan dengan foto bukti.</p>}
                </dl>
                <div className="mt-auto flex gap-2">
                  <Button variant="outline" className="flex-1" onClick={() => setRejecting(p)}><X size={15} aria-hidden /> Tolak</Button>
                  <Button className="flex-1" loading={verify.isPending && verify.variables === p.id} onClick={() => verify.mutate(p.id)}><Check size={15} aria-hidden /> Verifikasi</Button>
                </div>
              </div>
            </Card>
          );
        })}
      </div>
      <Dialog
        open={!!rejecting}
        onClose={() => setRejecting(null)}
        title={`Tolak bukti ${rejecting?.user.name ?? ""}`}
        size="sm"
        footer={<><Button variant="ghost" onClick={() => setRejecting(null)}>Batal</Button><Button variant="danger" type="submit" form="reject-form" loading={reject.isPending}>Tolak</Button></>}
      >
        <form id="reject-form" className="grid gap-3" onSubmit={(e) => { e.preventDefault(); reject.mutate({ id: rejecting!.id, reason: String(new FormData(e.currentTarget).get("reason")) }); }}>
          <Field label="Alasan" hint="Dikirim ke anggota agar bisa memperbaiki."><Input name="reason" required minLength={3} placeholder="Nominal di bukti tidak sesuai" autoFocus /></Field>
          <ErrorText error={reject.error} />
        </form>
      </Dialog>
    </>
  );
}
