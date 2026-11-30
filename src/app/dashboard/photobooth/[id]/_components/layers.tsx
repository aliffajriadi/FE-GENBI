"use client";
import { Circle, Image as ImageIcon, Layers, Lock, LockOpen, Minus, ScanFace, Square, Type } from "lucide-react";
import { cx } from "@/components/ui";
import type { Design, El } from "@/components/photobooth/design";

export const elIcon = (e: El) => (e.type === "photo" ? ScanFace : e.type === "image" ? ImageIcon : e.type === "text" ? Type : e.shape === "ellipse" ? Circle : e.shape === "line" ? Minus : Square);

export function elLabel(e: El, d: Design) {
  if (e.type === "photo") return `Foto ${d.elements.filter((x) => x.type === "photo").findIndex((x) => x.id === e.id) + 1}`;
  if (e.type === "text") return e.text.trim().split("\n")[0]?.slice(0, 40) || "Teks kosong";
  if (e.type === "image") return "Gambar";
  return { rect: "Kotak", ellipse: "Lingkaran", line: "Garis" }[e.shape];
}

// Daftar lapisan, paling atas = paling depan (seperti Canva/Figma).
export function LayersPanel({ design, selected, onSelect, onToggleLock }: { design: Design; selected: string | null; onSelect: (id: string) => void; onToggleLock: (e: El) => void }) {
  const list = [...design.elements].reverse();
  return (
    <div>
      <p className="mb-2 flex items-center gap-2 text-[11px] font-semibold tracking-wider text-slate-500 uppercase"><Layers size={13} aria-hidden /> Lapisan · {list.length}</p>
      <ul className="grid max-h-72 gap-0.5 overflow-y-auto">
        {list.map((e) => {
          const Icon = elIcon(e);
          return (
            <li key={e.id} className={cx("group flex items-center gap-2 rounded-lg pr-1 text-[13px]", e.id === selected ? "bg-blue-50 text-primary" : "hover:bg-slate-50")}>
              <button type="button" className="flex min-w-0 flex-1 items-center gap-2 py-1.5 pl-2 text-left" onClick={() => onSelect(e.id)}>
                <Icon size={14} className="shrink-0 opacity-70" aria-hidden />
                <span className="truncate">{elLabel(e, design)}</span>
              </button>
              <button type="button" aria-label={e.locked ? "Buka kunci" : "Kunci"} title={e.locked ? "Buka kunci" : "Kunci"} onClick={() => onToggleLock(e)}
                className={cx("grid size-6 place-items-center rounded text-slate-400 hover:text-slate-900", !e.locked && "opacity-0 group-hover:opacity-100 focus-visible:opacity-100")}>
                {e.locked ? <Lock size={13} /> : <LockOpen size={13} />}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
