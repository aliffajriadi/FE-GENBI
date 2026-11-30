"use client";
import { Ban } from "lucide-react";
import { cx, Input } from "@/components/ui";

// Palet cepat: warna GenBI + netral + aksen umum.
const SWATCHES = ["#ffffff", "#0f172a", "#11418b", "#2563eb", "#f8c537", "#e11d48", "#16a34a", "#f97316", "#a855f7", "#64748b"];

export function Section({ title, children, action }: { title: string; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <section className="grid gap-3 border-t border-slate-100 pt-4 first:border-0 first:pt-0">
      <div className="flex items-center justify-between">
        <h3 className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">{title}</h3>
        {action}
      </div>
      {children}
    </section>
  );
}

// Isian warna: pemilih warna + palet cepat. `nullable` menambah pilihan "tanpa warna".
export function ColorField({ label, value, onChange, nullable }: { label: string; value: string | null; onChange: (v: string | null) => void; nullable?: boolean }) {
  return (
    <div className="grid gap-1.5">
      <span className="text-xs font-medium text-slate-600">{label}</span>
      <div className="flex flex-wrap items-center gap-1.5">
        <label className="relative size-7 cursor-pointer overflow-hidden rounded-md border border-slate-300 shadow-xs" title="Pilih warna lain" style={{ background: value ?? "#fff" }}>
          <input type="color" aria-label={label} className="absolute inset-0 cursor-pointer opacity-0" value={value ?? "#ffffff"} onChange={(e) => onChange(e.target.value)} />
          {!value && <Ban size={14} className="absolute inset-0 m-auto text-slate-400" aria-hidden />}
        </label>
        <span className="mx-0.5 h-5 w-px bg-slate-200" aria-hidden />
        {nullable && (
          <button type="button" title="Tanpa warna" aria-label="Tanpa warna" onClick={() => onChange(null)}
            className={cx("grid size-5 place-items-center rounded-full border border-slate-300 bg-white text-slate-400", !value && "ring-2 ring-primary ring-offset-1")}><Ban size={11} /></button>
        )}
        {SWATCHES.map((c) => (
          <button key={c} type="button" title={c} aria-label={`Warna ${c}`} onClick={() => onChange(c)}
            className={cx("size-5 rounded-full border border-black/10", value?.toLowerCase() === c && "ring-2 ring-primary ring-offset-1")} style={{ background: c }} />
        ))}
      </div>
    </div>
  );
}

// Tombol pilihan berdampingan (rata teks, gaya, dll).
export function Seg<T extends string>({ value, options, onChange, label }: { value: T; options: { value: T; label: string; icon: React.ComponentType<{ size?: number }> }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
      {options.map((o) => (
        <button key={o.value} type="button" role="radio" aria-checked={value === o.value} title={o.label} onClick={() => onChange(o.value)}
          className={cx("grid h-7 w-8 place-items-center rounded-md text-slate-500 transition", value === o.value ? "bg-white text-slate-900 shadow-xs" : "hover:text-slate-900")}>
          <o.icon size={15} />
        </button>
      ))}
    </div>
  );
}

// Angka ringkas dengan label kecil di dalam kotak (gaya editor desain).
export function Num({ label, value, onChange, min, max, suffix }: { label: string; value: number; onChange: (v: number) => void; min?: number; max?: number; suffix?: string }) {
  return (
    <label className="relative block">
      <span className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-[11px] font-medium text-slate-400">{label}</span>
      <Input type="number" className="h-8 pr-6 pl-7 text-right text-[13px] tabular-nums" value={Math.round(value)} min={min} max={max}
        onChange={(e) => { const n = Math.round(Number(e.target.value) || 0); onChange(Math.min(max ?? Infinity, Math.max(min ?? -Infinity, n))); }} />
      {suffix && <span className="pointer-events-none absolute top-1/2 right-2 -translate-y-1/2 text-[11px] text-slate-400">{suffix}</span>}
    </label>
  );
}
