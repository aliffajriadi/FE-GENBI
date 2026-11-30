"use client";
import {
  AlignCenter, AlignCenterHorizontal, AlignCenterVertical, AlignEndHorizontal, AlignEndVertical, AlignLeft, AlignRight, AlignStartHorizontal, AlignStartVertical,
  Bold, BringToFront, Copy, Italic, Lock, LockOpen, SendToBack, Trash2,
} from "lucide-react";
import { Button, cx, Select, Textarea } from "@/components/ui";
import { FONTS, type Design, type El, type ShapeEl, type TextEl } from "@/components/photobooth/design";
import { ColorField, Num, Section, Seg } from "./fields";
import { elIcon, elLabel } from "./layers";

type Props = { el: El; design: Design; onChange: (el: El, key?: string) => void; onDelete: () => void; onDuplicate: () => void; onMove: (dir: 1 | -1) => void };

// Panel properti elemen terpilih. Nilai dalam piksel kanvas asli.
export function Inspector({ el, design, onChange, onDelete, onDuplicate, onMove }: Props) {
  // key per kolom: ketikan/geseran beruntun di kolom yang sama = satu langkah undo.
  const set = (patch: Partial<El>, field = Object.keys(patch)[0]) => onChange({ ...el, ...patch } as El, `${el.id}:${field}`);
  const setText = (patch: Partial<TextEl>) => set(patch as Partial<El>);
  const setShape = (patch: Partial<ShapeEl>) => set(patch as Partial<El>);
  const Icon = elIcon(el);
  const bold = el.type === "text" && el.fontStyle.includes("bold");
  const italic = el.type === "text" && el.fontStyle.includes("italic");
  const style = (b: boolean, i: boolean) => ((i ? (b ? "italic bold" : "italic") : b ? "bold" : "normal") as TextEl["fontStyle"]);
  const toggle = (on: boolean) => cx("grid h-8 w-9 place-items-center rounded-lg border transition", on ? "border-primary bg-blue-50 text-primary" : "border-slate-200 text-slate-500 hover:text-slate-900");

  return (
    <div className="grid gap-4">
      <div className="flex items-center gap-2">
        <span className="grid size-8 place-items-center rounded-lg bg-slate-100 text-slate-600"><Icon size={15} aria-hidden /></span>
        <p className="min-w-0 flex-1 truncate text-[13px] font-semibold">{elLabel(el, design)}</p>
        <Button size="icon" variant="ghost" aria-label={el.locked ? "Buka kunci" : "Kunci posisi"} title={el.locked ? "Buka kunci" : "Kunci posisi"} onClick={() => set({ locked: !el.locked })}>{el.locked ? <Lock size={15} /> : <LockOpen size={15} />}</Button>
        <Button size="icon" variant="ghost" aria-label="Hapus elemen" title="Hapus (Delete)" className="text-red-600 hover:bg-red-50" onClick={onDelete}><Trash2 size={15} /></Button>
      </div>
      <div className="grid grid-cols-3 gap-1.5">
        <Button size="sm" variant="outline" title="Bawa ke depan (Ctrl+])" onClick={() => onMove(1)}><BringToFront size={14} aria-hidden /> Depan</Button>
        <Button size="sm" variant="outline" title="Kirim ke belakang (Ctrl+[)" onClick={() => onMove(-1)}><SendToBack size={14} aria-hidden /> Belakang</Button>
        <Button size="sm" variant="outline" title="Duplikat (Ctrl+D)" onClick={onDuplicate}><Copy size={14} aria-hidden /> Duplikat</Button>
      </div>

      {el.type === "text" && (
        <Section title="Teks">
          <Textarea rows={2} maxLength={300} aria-label="Isi teks" value={el.text} onChange={(e) => setText({ text: e.target.value })} />
          <div className="grid grid-cols-[1fr_84px] gap-2">
            <Select aria-label="Font" className="h-8 text-[13px]" value={el.fontFamily} onChange={(e) => setText({ fontFamily: e.target.value as TextEl["fontFamily"] })}>{FONTS.map((f) => <option key={f}>{f}</option>)}</Select>
            <Num label="pt" value={el.fontSize} min={6} max={600} onChange={(v) => setText({ fontSize: v })} />
          </div>
          <div className="flex items-center gap-1.5">
            <button type="button" aria-pressed={bold} title="Tebal" className={toggle(bold)} onClick={() => setText({ fontStyle: style(!bold, italic) })}><Bold size={15} /></button>
            <button type="button" aria-pressed={italic} title="Miring" className={toggle(italic)} onClick={() => setText({ fontStyle: style(bold, !italic) })}><Italic size={15} /></button>
            <span className="ml-auto" />
            <Seg label="Rata teks" value={el.align} onChange={(v) => setText({ align: v })} options={[{ value: "left", label: "Kiri", icon: AlignLeft }, { value: "center", label: "Tengah", icon: AlignCenter }, { value: "right", label: "Kanan", icon: AlignRight }]} />
          </div>
          <ColorField label="Warna teks" value={el.color} onChange={(v) => setText({ color: v ?? "#000000" })} />
        </Section>
      )}

      {el.type === "shape" && (
        <Section title={el.shape === "line" ? "Garis" : "Bentuk"}>
          {el.shape !== "line" && <ColorField label="Isi" nullable value={el.fill} onChange={(v) => setShape({ fill: v })} />}
          <ColorField label={el.shape === "line" ? "Warna garis" : "Garis tepi"} nullable={el.shape !== "line"} value={el.stroke} onChange={(v) => setShape({ stroke: v ?? (el.shape === "line" ? "#0f172a" : null) })} />
          <div className="grid grid-cols-2 gap-2">
            <Num label="Tebal" value={el.strokeWidth} min={0} max={200} suffix="px" onChange={(v) => setShape({ strokeWidth: v, ...(el.shape === "line" ? { h: Math.max(4, v) } : {}) })} />
            {el.shape === "rect" && <Num label="◜" value={el.radius} min={0} max={1000} suffix="px" onChange={(v) => setShape({ radius: v })} />}
          </div>
          <label className="flex items-center gap-2 text-[13px]">
            <input type="checkbox" className="size-4 accent-[var(--primary)]" checked={el.dash} onChange={(e) => setShape({ dash: e.target.checked })} /> Garis putus-putus
          </label>
        </Section>
      )}

      {el.type === "photo" && (
        <Section title="Slot foto">
          <Num label="◜" value={el.radius} min={0} max={1000} suffix="px" onChange={(v) => set({ radius: v })} />
          <p className="text-xs text-slate-500">Sudut membulat. Foto peserta otomatis dipotong pas mengisi slot.</p>
        </Section>
      )}

      <Section title="Posisi & ukuran">
        <div className="flex flex-wrap gap-1">
          {([
            ["Rata kiri kanvas", AlignStartVertical, { x: 0 }], ["Tengah horizontal", AlignCenterVertical, { x: Math.round((design.width - el.w) / 2) }], ["Rata kanan kanvas", AlignEndVertical, { x: design.width - el.w }],
            ["Rata atas kanvas", AlignStartHorizontal, { y: 0 }], ["Tengah vertikal", AlignCenterHorizontal, { y: Math.round((design.height - el.h) / 2) }], ["Rata bawah kanvas", AlignEndHorizontal, { y: design.height - el.h }],
          ] as const).map(([label, I, patch]) => (
            <Button key={label} size="icon" variant="ghost" className="size-8" aria-label={label} title={label} disabled={el.locked} onClick={() => set(patch, "align")}><I size={15} /></Button>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Num label="X" value={el.x} onChange={(v) => set({ x: v })} />
          <Num label="Y" value={el.y} onChange={(v) => set({ y: v })} />
          <Num label="L" value={el.w} min={4} onChange={(v) => set({ w: v })} />
          {el.type !== "text" && <Num label="T" value={el.h} min={4} onChange={(v) => set({ h: v })} />}
          <Num label="↻" value={el.rotation} min={-360} max={360} suffix="°" onChange={(v) => set({ rotation: v })} />
        </div>
        <label className="grid gap-1.5">
          <span className="flex justify-between text-xs font-medium text-slate-600">Transparansi <span className="tabular-nums text-slate-500">{Math.round((el.opacity ?? 1) * 100)}%</span></span>
          <input type="range" min={0} max={100} value={Math.round((el.opacity ?? 1) * 100)} onChange={(e) => set({ opacity: Number(e.target.value) / 100 })} className="accent-[var(--primary)]" />
        </label>
      </Section>
    </div>
  );
}
