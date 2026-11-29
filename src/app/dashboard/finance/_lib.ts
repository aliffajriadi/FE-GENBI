import { useMe } from "@/lib/use-me";

export const TABS = ["summary", "verify", "bills", "cash", "settings"] as const;
export type Tab = (typeof TABS)[number];

// Kas yang bisa dikelola/dipantau user ini: kas organisasi (Bendahara & pengurus inti) dan/atau kas divisinya (Kadiv & anggota berakses "Kas divisi").
// "org" = kas organisasi; selain itu id divisi. Dikirim ke API sebagai ?kas=.
export type KasOption = { value: string; label: string; manage: boolean };
export const withKas = (path: string, kas: string) => (kas === "org" ? path : `${path}${path.includes("?") ? "&" : "?"}kas=${kas}`);
export const OPEN_STATUS = ["UNPAID", "REJECTED", "OVERDUE"];

// ───────────── Anggota: tagihan & bayar ─────────────

export function useKasLabel() {
  const { data: me } = useMe();
  return (t?: string | null) => (t ? `Kas ${me?.division?.id === t ? me.division.name : "divisi"}` : "Kas organisasi");
}

export type Cash = { id: string; type: "IN" | "OUT"; category: string; amount: number; date: string; description: string | null; attachmentUrl: string | null; refType: string | null; balance?: number };
export type CashBookData = { opening: number; closing: number; rows: Cash[]; categories: string[] };

// Tagihan + denda (null = belum didenda).
export const billTotal = (b: { amount: number; fine: number | null }) => b.amount + (b.fine ?? 0);

// Rentang tanggal laporan/buku kas (YYYY-MM-DD, WIB).
export type Range = { from: string; to: string };
const ymd = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
export const PRESETS = {
  month: { label: "Bulan ini", range: (n = new Date()) => ({ from: ymd(new Date(n.getFullYear(), n.getMonth(), 1)), to: ymd(n) }) },
  lastMonth: { label: "Bulan lalu", range: (n = new Date()) => ({ from: ymd(new Date(n.getFullYear(), n.getMonth() - 1, 1)), to: ymd(new Date(n.getFullYear(), n.getMonth(), 0)) }) },
  semester: { label: "Semester ini", range: (n = new Date()) => ({ from: ymd(new Date(n.getFullYear(), n.getMonth() < 6 ? 0 : 6, 1)), to: ymd(n) }) },
  year: { label: "Tahun ini", range: (n = new Date()) => ({ from: ymd(new Date(n.getFullYear(), 0, 1)), to: ymd(n) }) },
} as const;
export type Preset = keyof typeof PRESETS | "custom";

export type Plan = { id: string; name: string; amount: number; frequency: "MONTHLY" | "SEMESTER" | "ONCE"; dueDay: number | null; dueDate: string | null; lateFee: number; scope: string; isActive: boolean; division: { name: string } | null; _count: { members: number }; bills: { total: number; paid: number; pending: number; overdue: number } };
export const FREQ = { MONTHLY: "Bulanan", SEMESTER: "Per semester", ONCE: "Sekali bayar" };
