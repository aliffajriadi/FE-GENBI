"use client";
import { Eye } from "lucide-react";
import { CashBook } from "./cash-book";
import { Summary } from "./summary";

// Transparansi untuk semua anggota: kas organisasi, hanya lihat. Nama pembayar & tagihan per orang disaring di backend.
export function Transparency() {
  return (
    <div className="grid gap-6">
      <p className="flex items-start gap-2 rounded-xl border border-blue-100 bg-blue-50/60 px-4 py-3 text-[13px] text-slate-700">
        <Eye size={16} className="mt-0.5 shrink-0 text-primary" aria-hidden />
        Laporan kas organisasi yang terbuka untuk semua anggota. Data tagihan per anggota tidak ditampilkan.
      </p>
      <Summary kas="org" />
      <CashBook kas="org" manage={false} />
    </div>
  );
}
