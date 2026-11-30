"use client";
import Link from "next/link";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, FileSpreadsheet, Printer } from "lucide-react";
import { useToast } from "@/components/toast";
import { Button, cx, ErrorText, Skeleton } from "@/components/ui";
import { api, download } from "@/lib/api";
import { rupiah } from "@/lib/format";
import { withKas } from "../_lib";

// Laporan keuangan siap cetak; "Cetak" → simpan sebagai PDF dari dialog print browser (tanpa beban server).
type Report = {
  org: string; kasName: string; from: string; to: string; printedAt: string; opening: number; totalIn: number; totalOut: number; closing: number;
  inByCategory: { category: string; amount: number }[]; outByCategory: { category: string; amount: number }[];
  rows: { no: string; date: string; description: string; category: string; in: number; out: number; balance: number }[];
  bills: { columns: { key: string; label: string }[]; members: { name: string; cells: Record<string, string>; fine: number; owed: number }[] } | null; // null = versi transparansi anggota
  signers: { title: string; name: string | null }[];
};

const longDate = (s: string) => new Date(s).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });
const shortDate = (s: string) => new Date(s).toLocaleDateString("id-ID", { day: "2-digit", month: "2-digit", year: "numeric" });
const money = (n: number) => (n ? rupiah(n) : "–");
const MARK: Record<string, string> = { Lunas: "text-green-700", Menunggu: "text-amber-700", Belum: "text-slate-500", Menunggak: "font-semibold text-red-600" };

export default function ReportPage() {
  return <Suspense fallback={<Skeleton className="mx-auto h-[80vh] max-w-5xl" />}><Report /></Suspense>;
}

function Report() {
  const toast = useToast();
  const sp = useSearchParams();
  const kas = sp.get("kas") ?? "org";
  const qs = `from=${sp.get("from") ?? ""}&to=${sp.get("to") ?? ""}`;
  const q = useQuery({ queryKey: ["finance-report", kas, qs], queryFn: () => api<Report>(withKas(`/finance/report?${qs}`, kas)) });
  if (q.isLoading) return <Skeleton className="mx-auto h-[80vh] max-w-5xl" />;
  if (!q.data) return <ErrorText error={q.error} />;
  const r = q.data;
  const bills = r.bills;
  const th = "border border-slate-300 bg-[#1e3a8a] px-2 py-1.5 text-center font-semibold text-white";
  const td = "border border-slate-300 px-2 py-1";

  return (
    <div className="mx-auto max-w-5xl">
      <style>{`@page{size:A4 landscape;margin:12mm} @media print{body{background:#fff}.report{font-size:10px}.report thead{display:table-header-group}.report tr{break-inside:avoid}}`}</style>
      <div className="mb-4 flex flex-wrap items-center gap-2 print:hidden">
        <Link href={r.bills ? `/dashboard/finance?tab=cash${kas !== "org" ? `&kas=${kas}` : ""}` : "/dashboard/finance?view=public"} className="mr-auto inline-flex items-center gap-1.5 text-[13px] text-slate-500 hover:text-slate-900"><ArrowLeft size={15} aria-hidden /> Buku kas</Link>
        <Button variant="outline" onClick={() => download(withKas(`/finance/report/export?${qs}`, kas), `laporan-keuangan.xlsx`).catch((e) => toast(e.message, { error: true }))}><FileSpreadsheet size={15} aria-hidden /> Excel</Button>
        <Button onClick={() => window.print()}><Printer size={15} aria-hidden /> Cetak / simpan PDF</Button>
      </div>

      <article className="report rounded-xl border border-slate-200 bg-white p-6 text-[12.5px] text-slate-900 sm:p-10 print:rounded-none print:border-0 print:p-0">
        <header className="flex items-center gap-4 border-b-[3px] border-double border-[#1e3a8a] pb-4">
          <img src="/logo.png" alt="" width={56} height={56} className="size-14" />
          <div className="flex-1 text-center">
            <p className="text-[15px] font-bold tracking-wide text-[#1e3a8a] uppercase">{r.org}</p>
            <p className="mt-0.5 text-[14px] font-semibold">Laporan Keuangan · {r.kasName}</p>
            <p className="text-slate-500">Periode {longDate(r.from)} s.d. {longDate(r.to)}</p>
          </div>
          <span className="size-14" aria-hidden />
        </header>

        <Section n="I" title="Laporan Arus Kas">
          <table className="w-full max-w-2xl border-collapse">
            <thead><tr><th className={cx(th, "w-12")}>No</th><th className={th}>Uraian</th><th className={cx(th, "w-44")}>Jumlah</th></tr></thead>
            <tbody>
              <Line no="A" label="Saldo awal periode" value={r.opening} bold />
              <Line no="B" label="PENERIMAAN" section />
              {r.inByCategory.map((c, i) => <Line key={c.category} no={`B.${i + 1}`} label={c.category} value={c.amount} indent />)}
              <Line label="Jumlah penerimaan" value={r.totalIn} bold />
              <Line no="C" label="PENGELUARAN" section />
              {r.outByCategory.map((c, i) => <Line key={c.category} no={`C.${i + 1}`} label={c.category} value={c.amount} indent />)}
              <Line label="Jumlah pengeluaran" value={r.totalOut} bold />
              <Line no="D" label={r.totalIn >= r.totalOut ? "Surplus periode (B − C)" : "Defisit periode (B − C)"} value={r.totalIn - r.totalOut} bold />
              <tr className="bg-[#1e3a8a] font-bold text-white print:[print-color-adjust:exact]"><td className={cx(td, "text-center")}>E</td><td className={td}>SALDO AKHIR PERIODE (A + D)</td><td className={cx(td, "text-right tabular-nums")}>{rupiah(r.closing)}</td></tr>
            </tbody>
          </table>
        </Section>

        <Section n="II" title="Buku Kas Umum">
          <div className="overflow-x-auto print:overflow-visible">
            <table className="w-full min-w-[720px] border-collapse">
              <thead><tr>{["No", "No. Bukti", "Tanggal", "Uraian", "Kategori", "Debit (Masuk)", "Kredit (Keluar)", "Saldo"].map((h) => <th key={h} className={th}>{h}</th>)}</tr></thead>
              <tbody>
                <tr className="italic"><td className={td} /><td className={td} /><td className={cx(td, "text-center")}>{shortDate(r.from)}</td><td className={td}>Saldo awal</td><td className={td} /><td className={td} /><td className={td} /><td className={cx(td, "text-right tabular-nums")}>{rupiah(r.opening)}</td></tr>
                {r.rows.map((x, i) => (
                  <tr key={i} className="even:bg-slate-50 print:[print-color-adjust:exact]">
                    <td className={cx(td, "text-center")}>{i + 1}</td>
                    <td className={cx(td, "text-center whitespace-nowrap")}>{x.no}</td>
                    <td className={cx(td, "text-center whitespace-nowrap")}>{shortDate(x.date)}</td>
                    <td className={td}>{x.description}</td>
                    <td className={td}>{x.category}</td>
                    <td className={cx(td, "text-right whitespace-nowrap tabular-nums")}>{money(x.in)}</td>
                    <td className={cx(td, "text-right whitespace-nowrap tabular-nums")}>{money(x.out)}</td>
                    <td className={cx(td, "text-right whitespace-nowrap tabular-nums")}>{rupiah(x.balance)}</td>
                  </tr>
                ))}
                <tr className="bg-slate-100 font-bold print:[print-color-adjust:exact]">
                  <td className={cx(td, "text-right")} colSpan={5}>JUMLAH</td>
                  <td className={cx(td, "text-right tabular-nums")}>{rupiah(r.totalIn)}</td>
                  <td className={cx(td, "text-right tabular-nums")}>{rupiah(r.totalOut)}</td>
                  <td className={cx(td, "text-right tabular-nums underline decoration-double")}>{rupiah(r.closing)}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </Section>

        {bills && <Section n="III" title="Rekap Tagihan Anggota">
          {!bills.members.length ? <p className="text-slate-500">Tidak ada tagihan yang jatuh tempo di periode ini.</p> : (
            <div className="overflow-x-auto print:overflow-visible">
              <table className="w-full border-collapse">
                <thead><tr><th className={cx(th, "w-10")}>No</th><th className={th}>Nama anggota</th>{bills.columns.map((c) => <th key={c.key} className={cx(th, "text-[11px]")}>{c.label}</th>)}<th className={th}>Denda</th><th className={th}>Tunggakan</th></tr></thead>
                <tbody>
                  {bills.members.map((m, i) => (
                    <tr key={i} className="even:bg-slate-50 print:[print-color-adjust:exact]">
                      <td className={cx(td, "text-center")}>{i + 1}</td>
                      <td className={cx(td, "whitespace-nowrap")}>{m.name}</td>
                      {bills.columns.map((c) => <td key={c.key} className={cx(td, "text-center", MARK[m.cells[c.key]] ?? "text-slate-300")}>{m.cells[c.key] ?? "–"}</td>)}
                      <td className={cx(td, "text-right whitespace-nowrap tabular-nums")}>{money(m.fine)}</td>
                      <td className={cx(td, "text-right whitespace-nowrap tabular-nums", m.owed > 0 && "font-semibold text-red-600")}>{money(m.owed)}</td>
                    </tr>
                  ))}
                  <tr className="bg-slate-100 font-bold print:[print-color-adjust:exact]">
                    <td className={td} colSpan={2}>JUMLAH</td>
                    {bills.columns.map((c) => <td key={c.key} className={cx(td, "text-center text-[11px]")}>{bills.members.filter((m) => m.cells[c.key] === "Lunas").length}/{bills.members.filter((m) => m.cells[c.key]).length}</td>)}
                    <td className={cx(td, "text-right tabular-nums")}>{rupiah(bills.members.reduce((s, m) => s + m.fine, 0))}</td>
                    <td className={cx(td, "text-right tabular-nums")}>{rupiah(bills.members.reduce((s, m) => s + m.owed, 0))}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          )}
        </Section>}

        <footer className="mt-10 grid grid-cols-2 gap-8 text-center break-inside-avoid">
          {r.signers.map((s, i) => (
            <div key={i}>
              <p className={cx("text-slate-500", i === 0 && "invisible")}>Dicetak {longDate(r.printedAt)}</p>
              <p className="mt-1">{s.title}</p>
              <p className="mt-16 font-semibold underline">{s.name ?? "(..............................)"}</p>
            </div>
          ))}
        </footer>
      </article>
    </div>
  );
}

function Section({ n, title, children }: { n: string; title: string; children: React.ReactNode }) {
  return (
    <section className="mt-8">
      <h2 className="mb-2 text-[13px] font-bold tracking-wide text-[#1e3a8a] uppercase">{n}. {title}</h2>
      {children}
    </section>
  );
}

function Line({ no, label, value, bold, section, indent }: { no?: string; label: string; value?: number; bold?: boolean; section?: boolean; indent?: boolean }) {
  const td = "border border-slate-300 px-2 py-1";
  return (
    <tr className={cx(section && "bg-slate-100 print:[print-color-adjust:exact]", (bold || section) && "font-semibold")}>
      <td className={cx(td, "text-center")}>{no}</td>
      <td className={cx(td, indent && "pl-6")}>{label}</td>
      <td className={cx(td, "text-right tabular-nums")}>{value === undefined ? "" : rupiah(value)}</td>
    </tr>
  );
}
