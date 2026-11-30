"use client";
import { useState } from "react";
import { AlertTriangle, ArrowDown, ArrowUp, CheckSquare } from "lucide-react";
import { Avatar, cx } from "@/components/ui";
import { type Board, type Card, PRIORITY, accentOf, dayFmt, dueText, isOverdue } from "../_lib";

type SortKey = "title" | "status" | "due" | "priority";
const RANK = { URGENT: 0, HIGH: 1, NORMAL: 2, LOW: 3 } as const;

// Tampilan Daftar: semua kartu (sesuai filter) dalam satu tabel yang bisa diurutkan. Klik baris = buka detail.
export function ListView({ board, cards, selectedId, onOpen }: { board: Board; cards: Card[]; selectedId: string | null; onOpen: (c: Card) => void }) {
  const [sort, setSort] = useState<{ key: SortKey; asc: boolean }>({ key: "due", asc: true });
  const colIdx = new Map(board.columns.map((c, i) => [c.id, i]));
  const done = new Set(board.columns.filter((c) => c.isDone).map((c) => c.id));
  const cmp: Record<SortKey, (a: Card, b: Card) => number> = {
    title: (a, b) => a.title.localeCompare(b.title),
    status: (a, b) => colIdx.get(a.columnId)! - colIdx.get(b.columnId)!,
    // Tanpa tenggat selalu di bawah.
    due: (a, b) => (a.dueDate ? Date.parse(a.dueDate) : Infinity) - (b.dueDate ? Date.parse(b.dueDate) : Infinity),
    priority: (a, b) => RANK[a.priority] - RANK[b.priority],
  };
  const rows = [...cards].sort((a, b) => (sort.asc ? 1 : -1) * cmp[sort.key](a, b) || a.position - b.position);
  const head = (key: SortKey, label: string, cls = "") => (
    <th className={cx("px-3 py-2 font-medium", cls)} aria-sort={sort.key === key ? (sort.asc ? "ascending" : "descending") : "none"}>
      <button onClick={() => setSort((s) => ({ key, asc: s.key === key ? !s.asc : true }))} className="inline-flex items-center gap-1 hover:text-slate-900">
        {label}{sort.key === key && (sort.asc ? <ArrowUp size={12} aria-hidden /> : <ArrowDown size={12} aria-hidden />)}
      </button>
    </th>
  );

  if (!rows.length) return <p className="rounded-lg border border-dashed border-slate-300 py-12 text-center text-[13px] text-slate-400">Tidak ada kartu.</p>;
  return (
    <div className="overflow-x-auto rounded-lg border border-slate-200/80 bg-white">
      <table className="w-full min-w-[720px] text-left text-[13px]">
        <thead className="border-b border-slate-100 bg-slate-50 text-xs text-slate-500">
          <tr>{head("title", "Kartu")}{head("status", "Status", "w-40")}<th className="w-32 px-3 py-2 font-medium">PIC</th>{head("due", "Tenggat", "w-36")}{head("priority", "Prioritas", "w-28")}<th className="w-20 px-3 py-2 font-medium">Checklist</th></tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {rows.map((c) => {
            const col = board.columns.find((x) => x.id === c.columnId)!;
            const isDone = done.has(c.columnId);
            const late = isOverdue(c, isDone);
            const list = c.checklist ?? [];
            return (
              <tr key={c.id} onClick={() => onOpen(c)} className={cx("cursor-pointer hover:bg-slate-50", selectedId === c.id && "bg-primary/5")}>
                <td className="px-3 py-2.5">
                  {/* Tombol supaya baris bisa dibuka lewat keyboard. */}
                  <button onClick={(e) => { e.stopPropagation(); onOpen(c); }} className={cx("text-left font-medium text-slate-900 hover:text-primary", isDone && "text-slate-500 line-through")}>{c.title}</button>
                </td>
                <td className="px-3 py-2.5"><span className="inline-flex items-center gap-1.5 text-slate-700"><span className={cx("size-2 rounded-full", accentOf(col, colIdx.get(col.id)!))} aria-hidden />{col.name}</span></td>
                <td className="px-3 py-2.5">
                  {c.assignees.length ? <span className="flex -space-x-1.5" title={c.assignees.map((a) => a.name).join(", ")}>{c.assignees.slice(0, 4).map((a) => <Avatar key={a.id} name={a.name} src={a.avatarUrl} size={22} className="ring-2 ring-white" />)}</span> : <span className="text-slate-300">–</span>}
                </td>
                <td className={cx("px-3 py-2.5 whitespace-nowrap", late ? "font-medium text-red-600" : "text-slate-600")}>
                  {c.dueDate ? <span className="inline-flex items-center gap-1">{late && <AlertTriangle size={12} aria-hidden />}{isDone ? dayFmt.format(new Date(c.dueDate)) : dueText(c.dueDate)}</span> : <span className="text-slate-300">–</span>}
                </td>
                <td className="px-3 py-2.5">{c.priority === "NORMAL" ? <span className="text-slate-400">Normal</span> : <span className={cx("rounded px-1.5 py-0.5 text-[11.5px] font-medium", PRIORITY[c.priority].cls)}>{PRIORITY[c.priority].label}</span>}</td>
                <td className="px-3 py-2.5 text-slate-500 tabular-nums">{list.length ? <span className="inline-flex items-center gap-1"><CheckSquare size={12} aria-hidden />{list.filter((x) => x.done).length}/{list.length}</span> : "–"}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
