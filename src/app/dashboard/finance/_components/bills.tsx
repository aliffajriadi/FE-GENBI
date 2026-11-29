"use client";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BellRing, Banknote, MoreHorizontal, Receipt, Search, Scale } from "lucide-react";
import { useConfirm } from "@/components/confirm";
import { Menu, MenuItem } from "@/components/menu";
import { useToast } from "@/components/toast";
import { Avatar, Badge, Button, Card, cx, EmptyState, Input, Select, Skeleton, Tabs } from "@/components/ui";
import { api, apiPage } from "@/lib/api";
import { fmtDate, rupiah } from "@/lib/format";
import type { Bill } from "@/lib/types";
import { billTotal, OPEN_STATUS, withKas } from "../_lib";
import { CashPayDialog, FineDialog } from "./bill-dialogs";

type MemberRow = { user: { id: string; name: string }; bills: Bill[]; owed: number; overdue: number };
const CHIP: Record<string, string> = { PAID: "bg-green-500", PENDING: "bg-amber-400", UNPAID: "bg-slate-300", REJECTED: "bg-slate-300", OVERDUE: "bg-red-500" };
const STATUS_LABEL: Record<string, string> = { PAID: "Lunas", PENDING: "Menunggu verifikasi", UNPAID: "Belum bayar", REJECTED: "Bukti ditolak", OVERDUE: "Menunggak" };

export function BillsTable({ kas, manage }: { kas: string; manage: boolean }) {
  const qc = useQueryClient();
  const toast = useToast();
  const [confirm, confirmDialog] = useConfirm();
  const [view, setView] = useState<"members" | "bills">("members");
  const [q, setQ] = useState("");
  const [paying, setPaying] = useState<{ name: string; bills: Bill[] } | null>(null);
  const [fining, setFining] = useState<Bill | null>(null);
  const remind = useMutation({
    mutationFn: (userIds?: string[]) => api<{ sent: number }>(withKas("/bills/remind", kas), { method: "POST", body: { userIds } }),
    onSuccess: (r) => toast(r.sent ? `Pengingat terkirim ke ${r.sent} anggota` : "Tidak ada tagihan yang perlu diingatkan"),
    onError: (e) => toast(e.message, { error: true }),
  });
  const remindAll = async () => {
    if (await confirm({ title: "Kirim pengingat ke semua?", desc: "Semua anggota yang masih punya tagihan belum lunas di kas ini akan menerima notifikasi.", confirmLabel: "Kirim" })) remind.mutate(undefined);
  };
  const actions = { manage, onPay: (name: string, bills: Bill[]) => setPaying({ name, bills }), onFine: setFining, onRemind: (id: string) => remind.mutate([id]) };

  return (
    <>
      <Card>
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 px-4 py-3">
          <Tabs value={view} onChange={setView} items={[{ value: "members", label: "Per anggota" }, { value: "bills", label: "Per tagihan" }]} />
          <Input icon={Search} placeholder="Cari anggota…" value={q} onChange={(e) => setQ(e.target.value)} className="w-full sm:ml-auto sm:w-56" aria-label="Cari anggota" />
          {manage && <Button variant="outline" size="sm" onClick={remindAll} loading={remind.isPending && !remind.variables}><BellRing size={14} aria-hidden /> Ingatkan semua</Button>}
        </div>
        {view === "members" ? <Members kas={kas} q={q} {...actions} /> : <Bills kas={kas} q={q} {...actions} />}
      </Card>
      <CashPayDialog target={paying} onClose={() => setPaying(null)} onDone={() => qc.invalidateQueries({ predicate: (x) => ["bills", "bills-members", "finance-summary", "cash-book", "cash"].includes(x.queryKey[0] as string) })} />
      <FineDialog bill={fining} onClose={() => setFining(null)} onDone={() => qc.invalidateQueries({ predicate: (x) => ["bills", "bills-members", "finance-summary"].includes(x.queryKey[0] as string) })} />
      {confirmDialog}
    </>
  );
}

type Actions = { manage: boolean; onPay: (name: string, bills: Bill[]) => void; onFine: (b: Bill) => void; onRemind: (userId: string) => void };

function Members({ kas, q, manage, onPay, onRemind }: { kas: string; q: string } & Actions) {
  const rows = useQuery({ queryKey: ["bills-members", kas, q], queryFn: () => api<MemberRow[]>(withKas(`/bills/members${q ? `?q=${encodeURIComponent(q)}` : ""}`, kas)), placeholderData: (p) => p });
  if (rows.isLoading) return <div className="grid gap-2 p-4">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-12" />)}</div>;
  if (!rows.data?.length) return <EmptyState icon={Receipt} title="Belum ada tagihan" desc="Tagihan muncul setelah iuran dibuat di Pengaturan." />;
  return (
    <>
      <div className="flex flex-wrap gap-x-4 gap-y-1 border-b border-slate-100 px-5 py-2 text-[11px] text-slate-500">
        {(["PAID", "PENDING", "UNPAID", "OVERDUE"] as const).map((s) => <span key={s} className="flex items-center gap-1.5"><span className={cx("size-2.5 rounded-sm", CHIP[s])} />{STATUS_LABEL[s]}</span>)}
      </div>
      <ul className="divide-y divide-slate-100">
        {rows.data.map((m) => {
          const open = m.bills.filter((b) => OPEN_STATUS.includes(b.status));
          return (
            <li key={m.user.id} className="flex items-center gap-3 px-5 py-3">
              <Avatar name={m.user.name} size={32} />
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{m.user.name}</p>
                <div className="mt-1 flex flex-wrap gap-1" aria-label={`${m.bills.length} tagihan`}>
                  {m.bills.slice(-12).map((b) => <span key={b.id} title={`${b.plan.name} ${b.periodName}: ${STATUS_LABEL[b.status]}`} className={cx("h-2.5 w-4 rounded-sm", CHIP[b.status])} />)}
                </div>
              </div>
              <div className="text-right">
                <p className={cx("font-semibold tabular-nums", m.owed ? "text-red-600" : "text-green-700")}>{m.owed ? rupiah(m.owed) : "Lunas"}</p>
                {m.owed > 0 && <p className="text-xs text-slate-500">{open.length} tagihan{m.overdue ? `, ${m.overdue} menunggak` : ""}</p>}
              </div>
              {manage && (
                <Menu trigger={() => <Button variant="ghost" size="icon" className="size-8" aria-label={`Aksi untuk ${m.user.name}`}><MoreHorizontal size={16} aria-hidden /></Button>}>
                  <MenuItem icon={Banknote} disabled={!open.length} onClick={() => onPay(m.user.name, open)}>Catat bayar tunai</MenuItem>
                  <MenuItem icon={BellRing} disabled={!open.length} onClick={() => onRemind(m.user.id)}>Kirim pengingat</MenuItem>
                </Menu>
              )}
            </li>
          );
        })}
      </ul>
    </>
  );
}

function Bills({ kas, q, manage, onPay, onFine, onRemind }: { kas: string; q: string } & Actions) {
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const params = new URLSearchParams({ page: String(page), limit: "25", ...(status && { status }), ...(q && { q }), ...(kas !== "org" && { kas }) });
  const bills = useQuery({ queryKey: ["bills", params.toString()], queryFn: () => apiPage<Bill[]>(`/bills?${params}`), placeholderData: (p) => p });
  const pages = Math.max(1, Math.ceil((bills.data?.meta.total ?? 0) / 25));
  return (
    <>
      <div className="border-b border-slate-100 px-4 py-2.5">
        <Select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} className="w-full sm:w-44" aria-label="Filter status">
          <option value="">Semua status</option>
          <option value="UNPAID">Belum bayar</option>
          <option value="PENDING">Menunggu</option>
          <option value="OVERDUE">Menunggak</option>
          <option value="REJECTED">Ditolak</option>
          <option value="PAID">Lunas</option>
        </Select>
      </div>
      {bills.isLoading ? <div className="grid gap-2 p-4">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-12" />)}</div> : !bills.data?.data.length ? <EmptyState icon={Receipt} title="Tidak ada tagihan" /> : (
        <ul className="divide-y divide-slate-100">
          {bills.data.data.map((b) => {
            const isOpen = OPEN_STATUS.includes(b.status);
            return (
              <li key={b.id} className="flex items-center gap-3 px-5 py-3">
                <Avatar name={b.user?.name} size={28} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{b.user?.name}</p>
                  <p className="truncate text-xs text-slate-500">{b.plan.name} · {b.periodName} · jatuh tempo {fmtDate(b.dueDate).split(",")[0]}</p>
                </div>
                <div className="text-right">
                  <p className="font-medium tabular-nums">{rupiah(billTotal(b))}</p>
                  {!!b.fine && <p className="text-xs text-red-600 tabular-nums">termasuk denda {rupiah(b.fine)}</p>}
                  {b.fine === 0 && b.status === "OVERDUE" && <p className="text-xs text-slate-500">denda diputihkan</p>}
                </div>
                <span className="hidden sm:inline"><Badge status={b.status} /></span>
                {manage && !isOpen && <span className="w-8" />}
                {manage && isOpen && (
                  <Menu trigger={() => <Button variant="ghost" size="icon" className="size-8" aria-label="Aksi tagihan"><MoreHorizontal size={16} aria-hidden /></Button>}>
                    <MenuItem icon={Banknote} onClick={() => onPay(b.user?.name ?? "", [b])}>Catat bayar tunai</MenuItem>
                    <MenuItem icon={Scale} onClick={() => onFine(b)}>Atur denda</MenuItem>
                    {b.user && <MenuItem icon={BellRing} onClick={() => onRemind(b.user!.id)}>Kirim pengingat</MenuItem>}
                  </Menu>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {pages > 1 && (
        <div className="flex items-center justify-end gap-2 border-t border-slate-100 px-5 py-3 text-xs text-slate-500">
          <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Sebelumnya</Button>
          <span className="tabular-nums">{page} / {pages}</span>
          <Button variant="outline" size="sm" disabled={page >= pages} onClick={() => setPage((p) => p + 1)}>Berikutnya</Button>
        </div>
      )}
    </>
  );
}
