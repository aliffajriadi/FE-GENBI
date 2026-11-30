"use client";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, ArrowDownLeft, ArrowUpRight, Inbox } from "lucide-react";
import { Card, CardHeader, cx, EmptyState, Skeleton, StatCard } from "@/components/ui";
import { api } from "@/lib/api";
import { rupiah } from "@/lib/format";
import { type Tab, withKas } from "../_lib";

// ───────────── Bendahara ─────────────

type Mini = { id: string; type: "IN" | "OUT"; amount: number; date: string; category: string; description: string | null };
export type Summary = {
  balance: number; monthIn: number; monthOut: number; pendingPayments: number; overdue: { count: number; amount: number }; outstanding: number; outstandingCount?: number;
  months: { month: string; in: number; out: number; balance?: number }[]; topSpend?: { category: string; amount: number }[]; latest?: Mini[]; // opsional: web baru tetap jalan dengan backend lama
};

const compact = new Intl.NumberFormat("id-ID", { notation: "compact", maximumFractionDigits: 1 });
const short = (n: number) => `Rp${compact.format(n)}`;

// Tanpa onGo = tampilan transparansi anggota (tanpa antrean verifikasi & tautan ke tab pengelola).
export function Summary({ kas, onGo }: { kas: string; onGo?: (t: Tab) => void }) {
  const q = useQuery({ queryKey: ["finance-summary", kas], queryFn: () => api<Summary>(withKas("/finance/summary", kas)) });
  const s = q.data;
  const max = Math.max(1, ...(s?.months.flatMap((m) => [m.in, m.out]) ?? [1]));
  const spendMax = Math.max(1, ...(s?.topSpend?.map((x) => x.amount) ?? [1]));
  const link = (label: string, tab: Tab) => onGo && <> · <button className="text-primary hover:underline" onClick={() => onGo(tab)}>{label}</button></>;
  return (
    <div className="grid gap-6">
      <div className={cx("grid grid-cols-2 gap-3 sm:gap-4", onGo ? "xl:grid-cols-4" : "xl:grid-cols-3")}>
        <StatCard label="Masuk bulan ini" value={s ? rupiah(s.monthIn) : "–"} icon={ArrowDownLeft} tone="green" loading={q.isLoading} />
        <StatCard label="Keluar bulan ini" value={s ? rupiah(s.monthOut) : "–"} icon={ArrowUpRight} tone="slate" loading={q.isLoading} hint={s ? (s.monthIn >= s.monthOut ? `Surplus ${rupiah(s.monthIn - s.monthOut)}` : `Defisit ${rupiah(s.monthOut - s.monthIn)}`) : undefined} />
        {onGo && <StatCard label="Menunggu verifikasi" value={s?.pendingPayments ?? 0} icon={Inbox} tone="amber" loading={q.isLoading} hint={link("Buka antrean", "verify")} />}
        <StatCard label="Belum lunas" value={s ? rupiah(s.outstanding) : "–"} icon={AlertTriangle} tone={s?.overdue.count ? "red" : "slate"} loading={q.isLoading}
          hint={s ? <>{s.outstandingCount ?? "–"} tagihan{s.overdue.count ? `, ${s.overdue.count} menunggak` : ""}{link("Lihat", "bills")}</> : undefined} />
      </div>

      <Card>
        <CardHeader title="Arus kas 6 bulan" desc="Sentuh atau arahkan ke batang untuk melihat angkanya" action={
          <div className="flex items-center gap-4 text-xs text-slate-500">
            <span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-primary" /> Masuk</span>
            <span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-red-300" /> Keluar</span>
          </div>
        } />
        {q.isLoading ? <Skeleton className="m-5 h-56" /> : (
          <div className="flex h-64 items-end gap-2 px-4 pt-10 pb-4 sm:gap-6 sm:px-5">
            {s?.months.map((m) => (
              <div key={m.month} tabIndex={0} className="group relative flex h-full flex-1 flex-col items-center gap-2 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring">
                <div className="pointer-events-none absolute -top-9 left-1/2 z-10 hidden -translate-x-1/2 rounded-lg bg-slate-900 px-2.5 py-1.5 text-[11px] whitespace-nowrap text-white shadow-lg group-hover:block group-focus:block">
                  <span className="text-green-300">+{rupiah(m.in)}</span> · <span className="text-red-300">−{rupiah(m.out)}</span>
                </div>
                <div className="flex w-full flex-1 items-end justify-center gap-1">
                  <div className="w-full max-w-7 rounded-t-md bg-primary transition-all group-hover:opacity-80" style={{ height: `${(m.in / max) * 100}%` }} />
                  <div className="w-full max-w-7 rounded-t-md bg-red-300 transition-all group-hover:opacity-80" style={{ height: `${(m.out / max) * 100}%` }} />
                </div>
                <span className="text-xs font-medium text-slate-600">{m.month}</span>
                <span className="text-[10.5px] text-slate-400 tabular-nums" title="Saldo akhir bulan">{m.balance == null ? "" : short(m.balance)}</span>
              </div>
            ))}
          </div>
        )}
      </Card>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Pengeluaran terbesar" desc="Per kategori, 6 bulan terakhir" />
          {s && !s.topSpend?.length ? <EmptyState icon={ArrowUpRight} title="Belum ada pengeluaran" /> : (
            <ul className="grid gap-3 px-5 pb-5">
              {s?.topSpend?.map((x) => (
                <li key={x.category}>
                  <div className="mb-1 flex justify-between text-[13px]"><span>{x.category}</span><span className="font-medium tabular-nums">{rupiah(x.amount)}</span></div>
                  <div className="h-2 rounded-full bg-slate-100"><div className="h-full rounded-full bg-red-300" style={{ width: `${(x.amount / spendMax) * 100}%` }} /></div>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card>
          <CardHeader title="Transaksi terakhir" action={onGo && <button className="text-xs font-medium text-primary hover:underline" onClick={() => onGo("cash")}>Buku kas</button>} />
          {s && !s.latest?.length ? <EmptyState icon={ArrowDownLeft} title="Belum ada transaksi" /> : (
            <ul className="divide-y divide-slate-100">
              {s?.latest?.map((t) => (
                <li key={t.id} className="flex items-center gap-3 px-5 py-2.5">
                  <span className={cx("grid size-7 shrink-0 place-items-center rounded-full", t.type === "IN" ? "bg-green-50 text-green-700" : "bg-red-50 text-red-600")}>
                    {t.type === "IN" ? <ArrowDownLeft size={14} aria-hidden /> : <ArrowUpRight size={14} aria-hidden />}
                  </span>
                  <span className="min-w-0 flex-1"><span className="block truncate text-[13px]">{t.description || t.category}</span><span className="text-xs text-slate-500">{new Date(t.date).toLocaleDateString("id-ID", { day: "numeric", month: "short" })} · {t.category}</span></span>
                  <span className={cx("text-[13px] font-medium tabular-nums", t.type === "IN" ? "text-green-700" : "text-red-600")}>{t.type === "IN" ? "+" : "−"}{rupiah(t.amount)}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
