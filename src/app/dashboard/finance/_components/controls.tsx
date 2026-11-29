"use client";
import { useState } from "react";
import { Download, FileSpreadsheet, FileText, Sheet } from "lucide-react";
import { Menu, MenuItem } from "@/components/menu";
import { useToast } from "@/components/toast";
import { Button, cx, Input, Select } from "@/components/ui";
import { download } from "@/lib/api";
import { PRESETS, type Preset, type Range, withKas } from "../_lib";

// Isian nominal rupiah: tampil "1.500.000" saat diketik, terkirim sebagai angka polos lewat input tersembunyi.
export function MoneyInput({ name, defaultValue, required, autoFocus, id }: { name: string; defaultValue?: number | null; required?: boolean; autoFocus?: boolean; id?: string }) {
  const [v, setV] = useState(defaultValue ? String(defaultValue) : "");
  return (
    <div className="relative">
      <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm text-slate-500">Rp</span>
      <Input id={id} inputMode="numeric" autoComplete="off" className="pl-9 tabular-nums" placeholder="0" required={required} autoFocus={autoFocus}
        value={v ? Number(v).toLocaleString("id-ID") : ""} onChange={(e) => setV(e.target.value.replace(/\D/g, "").replace(/^0+/, "").slice(0, 11))} />
      <input type="hidden" name={name} value={v} />
    </div>
  );
}

// Pilihan periode: bulan ini, bulan lalu, semester, tahun, atau rentang sendiri.
export function PeriodPicker({ preset, range, onChange }: { preset: Preset; range: Range; onChange: (p: Preset, r: Range) => void }) {
  return (
    <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
      <Select aria-label="Periode" className="w-full sm:w-40" value={preset} onChange={(e) => {
        const p = e.target.value as Preset;
        onChange(p, p === "custom" ? range : PRESETS[p].range());
      }}>
        {Object.entries(PRESETS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
        <option value="custom">Pilih tanggal…</option>
      </Select>
      {preset === "custom" && (
        <span className="flex w-full items-center gap-1.5 sm:w-auto">
          <Input type="date" aria-label="Dari tanggal" className="flex-1 sm:w-38" value={range.from} max={range.to} onChange={(e) => e.target.value && onChange("custom", { ...range, from: e.target.value })} />
          <span className="text-slate-400">–</span>
          <Input type="date" aria-label="Sampai tanggal" className="flex-1 sm:w-38" value={range.to} min={range.from} onChange={(e) => e.target.value && onChange("custom", { ...range, to: e.target.value })} />
        </span>
      )}
    </div>
  );
}

export function ExportMenu({ kas, range, className }: { kas: string; range: Range; className?: string }) {
  const toast = useToast();
  const qs = `from=${range.from}&to=${range.to}`;
  return (
    <div className={cx(className)}>
      <Menu trigger={() => <Button variant="outline" size="sm"><Download size={14} aria-hidden /> Export laporan</Button>}>
        <MenuItem icon={FileSpreadsheet} onClick={() => download(withKas(`/finance/report/export?${qs}`, kas), `laporan-keuangan-${range.from}_${range.to}.xlsx`).catch((e) => toast(e.message, { error: true }))}>Excel laporan rapi</MenuItem>
        <MenuItem icon={Sheet} onClick={() => download(withKas(`/finance/report/export?format=simple&${qs}`, kas), `laporan-keuangan-sederhana-${range.from}_${range.to}.xlsx`).catch((e) => toast(e.message, { error: true }))}>Excel sederhana (format lama)</MenuItem>
        <MenuItem icon={FileText} onClick={() => window.open(`/dashboard/finance/report?kas=${kas}&${qs}`, "_blank")}>PDF / cetak</MenuItem>
      </Menu>
    </div>
  );
}
