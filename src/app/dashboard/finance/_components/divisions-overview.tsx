"use client";
import { useQuery } from "@tanstack/react-query";
import { ChevronRight, Users } from "lucide-react";
import { Card, CardHeader, cx, Skeleton } from "@/components/ui";
import { api } from "@/lib/api";
import { rupiah } from "@/lib/format";

type Row = { id: string; name: string; balance: number; monthIn: number; monthOut: number; outstanding: number; overdue: number };

// Pantauan semua kas divisi dari halaman kas organisasi; klik baris untuk membuka kas divisi itu (lihat saja).
export function DivisionsOverview({ onPick }: { onPick: (kas: string) => void }) {
  const q = useQuery({ queryKey: ["divisions-overview"], queryFn: () => api<Row[]>("/finance/divisions-overview") });
  if (q.isError || q.data?.length === 0) return null;
  const total = q.data?.reduce((s, r) => s + r.balance, 0) ?? 0;
  return (
    <Card className="mb-6">
      <CardHeader title="Kas divisi" desc={q.data ? `${q.data.length} divisi · total saldo ${rupiah(total)}` : "Memuat…"} icon={Users} />
      {q.isLoading ? <div className="grid gap-2 px-5 pb-5">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-10" />)}</div> : (
        <ul className="divide-y divide-slate-100 border-t border-slate-100">
          <li className="hidden grid-cols-[minmax(0,1.4fr)_1fr_1fr_1fr_1fr_16px] gap-3 bg-slate-50/70 px-5 py-2 text-xs font-medium text-slate-500 md:grid">
            <span>Divisi</span><span className="text-right">Saldo</span><span className="text-right">Masuk bln ini</span><span className="text-right">Keluar bln ini</span><span className="text-right">Belum lunas</span><span />
          </li>
          {q.data?.map((r) => (
            <li key={r.id}>
              <button onClick={() => onPick(r.id)} className="grid w-full grid-cols-[minmax(0,1fr)_auto_16px] items-center gap-3 px-5 py-3 text-left text-[13.5px] hover:bg-slate-50 md:grid-cols-[minmax(0,1.4fr)_1fr_1fr_1fr_1fr_16px]">
                <span className="truncate font-medium">{r.name}</span>
                <span className="text-right font-semibold tabular-nums">{rupiah(r.balance)}</span>
                <span className="hidden text-right text-green-700 tabular-nums md:block">{r.monthIn ? `+${rupiah(r.monthIn)}` : "–"}</span>
                <span className="hidden text-right text-red-600 tabular-nums md:block">{r.monthOut ? `−${rupiah(r.monthOut)}` : "–"}</span>
                <span className={cx("hidden text-right tabular-nums md:block", r.overdue ? "font-medium text-red-600" : "text-slate-600")}>{r.outstanding ? rupiah(r.outstanding) : "–"}{r.overdue ? ` · ${r.overdue} menunggak` : ""}</span>
                <ChevronRight size={16} className="text-slate-400" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
