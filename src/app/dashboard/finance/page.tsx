"use client";
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { BookOpen, FileCheck2, LayoutDashboard, type LucideIcon, Settings2, Users } from "lucide-react";
import { PageHeader, Tabs } from "@/components/ui";
import { api, apiPage } from "@/lib/api";
import { initialTab } from "@/lib/format";
import type { Division, Payment } from "@/lib/types";
import { useMe } from "@/lib/use-me";
import { type KasOption, TABS, type Tab, withKas } from "./_lib";
import { MyBills } from "./_components/my-bills";
import { KasBanner } from "./_components/kas-banner";
import { Summary } from "./_components/summary";
import { DivisionsOverview } from "./_components/divisions-overview";
import { VerifyQueue } from "./_components/verify-queue";
import { BillsTable } from "./_components/bills";
import { CashBook } from "./_components/cash-book";
import { Settings } from "./_components/settings";

export default function FinancePage() {
  const { data: me, can } = useMe();
  // Pengurus ber-finance.read (Bendahara umum, Ketum, Sekretaris) memantau semua kas divisi (hanya lihat).
  const divisions = useQuery({ queryKey: ["divisions"], queryFn: () => api<Division[]>("/divisions"), enabled: can("finance.read") });
  const ownKas = me?.division && (me.role === "KADIV" || me.divisionGrants.includes("finance")) ? me.division.id : null;
  const options: KasOption[] = [
    ...(can("finance.read") ? [{ value: "org", label: "Kas organisasi", manage: can("finance.manage") }] : []),
    ...(ownKas && me?.division ? [{ value: ownKas, label: `Kas ${me.division.name}`, manage: true }] : []),
    ...(can("finance.read") ? (divisions.data ?? []).filter((d) => d.id !== ownKas).map((d) => ({ value: d.id, label: `Kas ${d.name}`, manage: false })) : []),
  ];
  const [view, setView] = useState<"mine" | "manage">("mine");
  const [kas, setKas] = useState("org");
  const [tab, setTab] = useState<Tab>("summary");
  useEffect(() => {
    if (!me) return;
    const url = new URLSearchParams(window.location.search);
    const fromUrl = url.get("kas");
    // Default: kas yang dikelola user (mis. Kadiv → kas divisinya), bukan yang hanya bisa dipantau.
    setKas(fromUrl && options.some((o) => o.value === fromUrl) ? fromUrl : (options.find((o) => o.manage) ?? options[0])?.value ?? "org");
    const t = url.get("tab");
    if (options.length && t && t !== "mine") { setView("manage"); setTab(initialTab(TABS, "summary")); }
  }, [me?.id, divisions.isFetched]); // eslint-disable-line react-hooks/exhaustive-deps

  const current = options.find((o) => o.value === kas);
  const manage = !!current?.manage;
  const pending = useQuery({ queryKey: ["payments", "PENDING", kas], queryFn: () => apiPage<Payment[]>(withKas("/payments?status=PENDING&limit=50", kas)), enabled: manage });
  const items: { value: Tab; label: string; count?: number; icon: LucideIcon }[] = [
    { value: "summary", label: "Ringkasan", icon: LayoutDashboard },
    ...(manage ? [{ value: "verify" as const, label: "Verifikasi", icon: FileCheck2, count: pending.data?.meta.total || undefined }] : []),
    { value: "bills", label: "Tagihan anggota", icon: Users },
    { value: "cash", label: "Buku kas", icon: BookOpen },
    ...(manage ? [{ value: "settings" as const, label: "Pengaturan", icon: Settings2 }] : []),
  ];
  const safeTab = items.some((i) => i.value === tab) ? tab : "summary";

  return (
    <>
      <PageHeader title="Uang kas" desc={view === "mine" ? "Lihat tagihan kas Anda dan bayar dengan upload bukti transfer." : "Kelola iuran, verifikasi bukti bayar, dan catat pemasukan & pengeluaran."} />
      {options.length > 0 && (
        <div className="mb-6">
          <Tabs value={view} onChange={setView} items={[{ value: "mine", label: "Tagihan saya" }, { value: "manage", label: "Kelola kas", count: manage ? pending.data?.meta.total || undefined : undefined }]} />
        </div>
      )}
      {view === "mine" || !current ? (
        <MyBills />
      ) : (
        <>
          <KasBanner kas={kas} option={current} options={options} onChange={setKas} onGo={setTab} />
          <div className="mb-5"><Tabs value={safeTab} onChange={setTab} items={items} /></div>
          {safeTab === "summary" && kas === "org" && can("finance.read") && <DivisionsOverview onPick={setKas} />}
          {safeTab === "summary" && <Summary key={kas} kas={kas} onGo={setTab} />}
          {safeTab === "verify" && <VerifyQueue key={kas} kas={kas} />}
          {safeTab === "bills" && <BillsTable key={kas} kas={kas} manage={manage} />}
          {safeTab === "cash" && <CashBook key={kas} kas={kas} manage={manage} />}
          {safeTab === "settings" && <Settings key={kas} kas={kas} label={current.label} />}
        </>
      )}
    </>
  );
}
