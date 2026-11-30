"use client";
import { cx } from "@/components/ui";
import type { Design } from "@/components/photobooth/design";
import { ColorField, Num, Section } from "./fields";

const SIZES = [
  { label: "Strip 2×6", w: 600, h: 1800 },
  { label: "4R 4×6", w: 1200, h: 1800 },
  { label: "Lanskap 6×4", w: 1800, h: 1200 },
  { label: "Persegi", w: 1080, h: 1080 },
  { label: "Story 9:16", w: 1080, h: 1920 },
];

const KEYS = [
  ["Ctrl Z / Ctrl Shift Z", "Undo / redo"],
  ["Ctrl D", "Duplikat"],
  ["Delete", "Hapus"],
  ["← ↑ → ↓", "Geser 1 px (Shift: 10 px)"],
  ["Ctrl ] / Ctrl [", "Depan / belakang"],
  ["Alt saat geser", "Matikan tempel otomatis"],
  ["Ctrl S", "Simpan"],
];

// Pengaturan kanvas, tampil saat tidak ada elemen terpilih.
export function CanvasPanel({ design, onChange }: { design: Design; onChange: (fn: (d: Design) => Design, key?: string) => void }) {
  const size = (w: number, h: number) => onChange((d) => ({ ...d, width: Math.min(3000, Math.max(200, w)), height: Math.min(3000, Math.max(200, h)) }), "canvas-size");
  return (
    <div className="grid gap-4">
      <Section title="Ukuran kanvas">
        <div className="flex flex-wrap gap-1.5">
          {SIZES.map((s) => (
            <button key={s.label} type="button" onClick={() => size(s.w, s.h)}
              className={cx("rounded-full border px-2.5 py-1 text-xs transition", design.width === s.w && design.height === s.h ? "border-primary bg-blue-50 text-primary" : "border-slate-200 text-slate-600 hover:border-slate-300")}>{s.label}</button>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Num label="L" value={design.width} min={200} max={3000} suffix="px" onChange={(v) => size(v, design.height)} />
          <Num label="T" value={design.height} min={200} max={3000} suffix="px" onChange={(v) => size(design.width, v)} />
        </div>
      </Section>
      <Section title="Latar">
        <ColorField label="Warna latar" value={design.background} onChange={(v) => onChange((d) => ({ ...d, background: v ?? "#ffffff" }), "canvas-bg")} />
        <p className="text-xs text-slate-500">Tips: buat frame di Canva, ekspor PNG transparan seukuran kanvas, unggah lewat <b>Gambar</b>, lalu taruh di atas slot foto.</p>
      </Section>
      <Section title="Pintasan keyboard">
        <dl className="grid gap-1.5 text-xs">
          {KEYS.map(([k, v]) => (
            <div key={k} className="flex justify-between gap-2"><dt className="text-slate-500">{v}</dt><dd><kbd className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-sans text-[11px] text-slate-600">{k}</kbd></dd></div>
          ))}
        </dl>
      </Section>
    </div>
  );
}
