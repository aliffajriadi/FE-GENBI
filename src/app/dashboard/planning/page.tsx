"use client";
import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, ExternalLink, KanbanSquare, Keyboard, List, Pin, Plus, Rows3, Rows4, StickyNote, Search, SlidersHorizontal, X } from "lucide-react";
import { useConfirm } from "@/components/confirm";
import { Dialog } from "@/components/dialog";
import { useToast } from "@/components/toast";
import { Button, cx, EmptyState, ErrorText, Input, Select, Skeleton } from "@/components/ui";
import { api } from "@/lib/api";
import { getSocket } from "@/lib/socket";
import { useMe } from "@/lib/use-me";
import { type Board, type Card, type Column, accentOf, isOverdue, monthKey, monthLabel, shiftMonth } from "./_lib";
import { CardPanel } from "./_components/card-panel";
import { ColumnView, type QuickActions } from "./_components/column-view";
import { ListView } from "./_components/list-view";
import { ColumnDialog } from "./_components/column-dialog";
import { NotesDialog } from "./_components/notes-dialog";

export default function PlanningPage() {
  const { data: me } = useMe();
  const qc = useQueryClient();
  const toast = useToast();
  const [confirm, confirmDialog] = useConfirm();
  const divisions = useQuery({ queryKey: ["boards"], queryFn: () => api<{ id: string; name: string }[]>("/boards") });
  const [divisionId, setDivisionId] = useState("");
  useEffect(() => {
    if (divisionId || !divisions.data?.length) return;
    // Dari kalender: ?division=…&card=… langsung buka papan + kartunya.
    const p = new URLSearchParams(location.search);
    const want = divisions.data.find((d) => d.id === p.get("division")) ?? divisions.data.find((d) => d.id === me?.division?.id) ?? divisions.data[0];
    setDivisionId(want.id);
    if (want.id === p.get("division") && p.get("card")) { setOpenId(p.get("card")); setFullPage(p.get("view") === "page"); }
  }, [divisions.data, divisionId, me?.division?.id]);
  // Halaman detail kartu = mode tampilan di URL (?view=page), jadi tombol Back browser & link bisa dipakai.
  const [fullPage, setFullPage] = useState(false);
  useEffect(() => {
    const onPop = () => { const p = new URLSearchParams(location.search); setOpenId(p.get("card")); setFullPage(p.get("view") === "page"); };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);
  const openPage = (id: string) => { history.pushState(null, "", `?division=${divisionId}&card=${id}&view=page`); setFullPage(true); };
  const closePage = () => { history.pushState(null, "", `?division=${divisionId}`); setFullPage(false); setOpenId(null); };

  const key = ["board", divisionId];
  const board = useQuery({ queryKey: key, queryFn: () => api<Board>(`/boards/${divisionId}`), enabled: !!divisionId });
  // Filter: bulan tenggat ("all" | "none" = tanpa tenggat | "YYYY-MM"), PIC ("" | "me" | "none" | id), kata kunci.
  const [month, setMonth] = useState("all");
  const [pic, setPic] = useState("");
  const [q, setQ] = useState("");
  const [showFilters, setShowFilters] = useState(false); // HP: filter disembunyikan supaya papan langsung terlihat
  const boardRef = useRef<HTMLDivElement>(null);
  const [colIdx, setColIdx] = useState(0); // kolom yang sedang terlihat di HP
  const [openId, setOpenId] = useState<string | null>(null); // kartu yang detailnya tampil di panel samping
  const [renaming, setRenaming] = useState<Column | "new" | null>(null);
  const [notesOpen, setNotesOpen] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);
  const [addSignal, setAddSignal] = useState(0); // shortcut N: buka isian kartu baru di kolom pertama
  const [helpOpen, setHelpOpen] = useState(false);

  // Preferensi tampilan per browser: Papan/Daftar, kartu padat, kolom terlipat (per papan).
  const [prefs, setPrefs] = useState<{ view: "board" | "list"; compact: boolean; collapsed: Record<string, string[]> }>({ view: "board", compact: false, collapsed: {} });
  useEffect(() => { try { const v = JSON.parse(localStorage.getItem("planning-prefs") ?? "null"); if (v) setPrefs((p) => ({ ...p, ...v })); } catch {} }, []);
  const savePrefs = (p: Partial<typeof prefs>) => setPrefs((cur) => { const next = { ...cur, ...p }; try { localStorage.setItem("planning-prefs", JSON.stringify(next)); } catch {} return next; });
  const collapsedCols = new Set(prefs.collapsed[divisionId] ?? []);
  const toggleCol = (id: string) => savePrefs({ collapsed: { ...prefs.collapsed, [divisionId]: collapsedCols.has(id) ? [...collapsedCols].filter((x) => x !== id) : [...collapsedCols, id] } });

  // Realtime: ikut room papan ini; perubahan dari orang lain memicu muat ulang.
  useEffect(() => {
    if (!divisionId) return;
    const s = getSocket();
    const watch = () => s.emit("board:watch", divisionId);
    const onChange = (p: { divisionId: string }) => p.divisionId === divisionId && qc.invalidateQueries({ queryKey: ["board", divisionId] });
    watch();
    s.on("connect", watch);
    s.on("board:changed", onChange);
    return () => {
      s.emit("board:unwatch", divisionId);
      s.off("connect", watch);
      s.off("board:changed", onChange);
    };
  }, [divisionId, qc]);

  const fail = (e: Error) => { toast(e.message, { error: true }); qc.invalidateQueries({ queryKey: key }); };
  const move = useMutation({
    mutationFn: ({ id, columnId, index }: { id: string; columnId: string; index: number }) => api(`/board-cards/${id}/move`, { method: "POST", body: { columnId, index } }),
    // Optimistis: kartu langsung pindah di layar, server menyusul.
    onMutate: ({ id, columnId, index }) => {
      qc.setQueryData<Board>(key, (b) => {
        if (!b) return b;
        const card = b.cards.find((c) => c.id === id)!;
        const target = b.cards.filter((c) => c.columnId === columnId && c.id !== id).sort((x, y) => x.position - y.position);
        target.splice(index, 0, { ...card, columnId });
        const pos = new Map(target.map((c, i) => [c.id, i]));
        return { ...b, cards: b.cards.map((c) => (pos.has(c.id) ? { ...c, columnId: c.id === id ? columnId : c.columnId, position: pos.get(c.id)! } : c)) };
      });
    },
    onError: fail,
  });
  const colAction = useMutation({
    mutationFn: ({ col, body, del }: { col: Column; body?: Partial<Column>; del?: boolean }) =>
      del ? api(`/board-columns/${col.id}`, { method: "DELETE" }) : api(`/board-columns/${col.id}`, { method: "PATCH", body }),
    onSuccess: () => qc.invalidateQueries({ queryKey: key }),
    onError: fail,
  });

  // Aksi cepat dari menu ⋯ kartu (optimistis, sama seperti panel detail).
  const quickPatch = useMutation({
    mutationFn: ({ id, body }: { id: string; body: { assigneeIds?: string[]; dueDate?: string | null } }) => api(`/board-cards/${id}`, { method: "PATCH", body }),
    onMutate: ({ id, body }) => qc.setQueryData<Board>(key, (b) => b && {
      ...b,
      cards: b.cards.map((c) => (c.id === id ? { ...c, ...(body.dueDate !== undefined ? { dueDate: body.dueDate } : {}), ...(body.assigneeIds ? { assignees: b.members.filter((m) => body.assigneeIds!.includes(m.id)) } : {}) } : c)),
    }),
    onError: fail,
  });
  const quick: QuickActions = {
    meId: me?.id,
    toggleMe: (c) => quickPatch.mutate({ id: c.id, body: { assigneeIds: c.assignees.some((a) => a.id === me?.id) ? c.assignees.filter((a) => a.id !== me?.id).map((a) => a.id) : [...c.assignees.map((a) => a.id), me!.id] } }),
    // Tenggat jam 23.59 waktu lokal, sama seperti isian tanggal di panel detail.
    setDue: (c, days) => { const d = new Date(); d.setDate(d.getDate() + (days ?? 0)); d.setHours(23, 59, 0, 0); quickPatch.mutate({ id: c.id, body: { dueDate: days == null ? null : d.toISOString() } }); },
    moveTo: (c, columnId) => move.mutate({ id: c.id, columnId, index: 9999 }),
  };

  // Tinggi kolom = sisa layar di bawah papan, supaya yang ter-scroll hanya isi kolom.
  const [colH, setColH] = useState<string>();
  // shortcut: diukur ulang tiap render (murah, tanpa ResizeObserver); ganti ke ResizeObserver kalau terasa berat.
  useEffect(() => {
    const measure = () => { const el = boardRef.current; if (el) setColH(`calc(100dvh - ${Math.round(el.getBoundingClientRect().top + window.scrollY)}px - 1.5rem)`); };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  });

  const b = board.data;
  const visible = (c: Card) =>
    (month === "all" || (month === "none" ? !c.dueDate : !!c.dueDate && monthKey(new Date(c.dueDate)) === month)) &&
    (!pic || (pic === "none" ? !c.assignees.length : c.assignees.some((a) => a.id === (pic === "me" ? me?.id : pic)))) &&
    (!q || c.title.toLowerCase().includes(q.toLowerCase()));
  const sorted = (colId: string) => (b?.cards ?? []).filter((c) => c.columnId === colId).sort((x, y) => x.position - y.position);
  const cardsOf = (colId: string) => sorted(colId).filter(visible);
  const shown = (b?.cards ?? []).filter(visible);
  const doneCols = new Set(b?.columns.filter((c) => c.isDone).map((c) => c.id));
  const total = shown.length;
  const finished = shown.filter((c) => doneCols.has(c.columnId)).length;
  const late = shown.filter((c) => isOverdue(c, doneCols.has(c.columnId))).length;
  const filtered = month !== "all" || !!pic || !!q;
  // Saat difilter, posisi sisip dihitung dari kartu yang terlihat → terjemahkan ke urutan asli kolom.
  const dropAt = (colId: string, id: string, index: number) => {
    const full = sorted(colId).filter((c) => c.id !== id);
    const vis = full.filter(visible);
    return index < vis.length ? full.indexOf(vis[index]) : vis.length ? full.indexOf(vis[vis.length - 1]) + 1 : full.length;
  };

  // Shortcut: N kartu baru, / cari, ? bantuan. Tidak aktif saat mengetik atau ada dialog terbuka.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.metaKey || e.ctrlKey || e.altKey || t.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName) || document.querySelector("dialog[open]")) return;
      if (e.key === "/") { e.preventDefault(); searchRef.current?.focus(); }
      else if (e.key === "?") setHelpOpen((v) => !v);
      else if ((e.key === "n" || e.key === "N") && board.data?.canEdit) {
        e.preventDefault();
        savePrefs({ view: "board" });
        const first = board.data.columns.find((c) => !collapsedCols.has(c.id));
        // Sinyal sekali pakai: direset supaya kolom yang dipasang ulang nanti tidak ikut membuka isian.
        if (first) { setAddSignal(Date.now()); setTimeout(() => setAddSignal(0)); }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });
  const firstOpenCol = b?.columns.find((c) => !collapsedCols.has(c.id))?.id;

  const openCard = b?.cards.find((c) => c.id === openId);
  if (fullPage && b && openCard) return <CardPanel key={openCard.id} page card={openCard} board={b} divisionId={divisionId} onClose={closePage} />;

  if (divisions.data?.length === 0) return <EmptyState icon={KanbanSquare} title="Belum masuk divisi" desc="Papan planning tersedia untuk anggota yang sudah punya divisi." />;

  return (
    <>
      {/* Baris 1: judul + ringkasan progres + divisi + tampilan */}
      <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-2">
        <h1 className="text-xl font-semibold tracking-tight text-slate-900">Planning{b ? <span className="font-normal text-slate-500"> · {b.division.name}</span> : ""}</h1>
        {b && (
          <p className="flex items-center gap-2.5 text-[13px] text-slate-600" aria-label="Ringkasan progres">
            <span><b className="text-slate-900 tabular-nums">{total}</b> kartu · <b className="text-green-700 tabular-nums">{finished}</b> selesai{late ? <> · <b className="text-red-600 tabular-nums">{late}</b> telat</> : null}</span>
            <span className="hidden h-1.5 w-24 overflow-hidden rounded-full bg-slate-200 sm:block"><span className="block h-full rounded-full bg-green-500" style={{ width: `${total ? (finished / total) * 100 : 0}%` }} /></span>
            <span className="font-medium text-slate-900 tabular-nums">{total ? Math.round((finished / total) * 100) : 0}%</span>
          </p>
        )}
        <span className="ml-auto flex items-center gap-2">
          {(divisions.data?.length ?? 0) > 1 && (
            <Select value={divisionId} onChange={(e) => setDivisionId(e.target.value)} aria-label="Pilih divisi" className="h-8 w-auto">
              {divisions.data?.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </Select>
          )}
          <span className="inline-flex rounded-md bg-slate-100 p-0.5" role="group" aria-label="Tampilan">
            <ViewBtn on={prefs.view === "board"} onClick={() => savePrefs({ view: "board" })} icon={KanbanSquare} label="Papan" />
            <ViewBtn on={prefs.view === "list"} onClick={() => savePrefs({ view: "list" })} icon={List} label="Daftar" />
          </span>
          {prefs.view === "board" && (
            <Button variant="outline" size="sm" onClick={() => savePrefs({ compact: !prefs.compact })} aria-pressed={prefs.compact} title={prefs.compact ? "Kartu lega" : "Kartu padat"}>
              {prefs.compact ? <Rows3 size={14} aria-hidden /> : <Rows4 size={14} aria-hidden />}<span className="hidden xl:inline">{prefs.compact ? "Lega" : "Padat"}</span>
            </Button>
          )}
          <button onClick={() => setHelpOpen(true)} className="hidden rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 lg:block" aria-label="Shortcut keyboard" title="Shortcut keyboard (?)"><Keyboard size={16} /></button>
        </span>
      </div>
      <ErrorText error={board.error} />

      {b && (
        <>
          {/* Baris 2 (HP): cari + tombol Filter */}
          <div className="mb-3 flex items-center gap-2 sm:hidden">
            <Input icon={Search} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari kartu…" aria-label="Cari kartu" className="flex-1" />
            <Button variant={showFilters || month !== "all" || pic ? "primary" : "outline"} onClick={() => setShowFilters((v) => !v)} aria-expanded={showFilters}>
              <SlidersHorizontal size={15} aria-hidden /> Filter{(month !== "all" ? 1 : 0) + (pic ? 1 : 0) ? ` (${(month !== "all" ? 1 : 0) + (pic ? 1 : 0)})` : ""}
            </Button>
          </div>
          {/* Baris 2: filter + catatan dalam satu toolbar */}
          <div className={cx("mb-3 flex-wrap items-center gap-2 sm:flex", showFilters ? "flex" : "hidden")}>
            <Input ref={searchRef} icon={Search} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari kartu… ( / )" aria-label="Cari kartu" className="hidden h-8 sm:block sm:w-52" />
            <div className="inline-flex max-w-full items-center overflow-x-auto rounded-md bg-slate-100 p-0.5 [scrollbar-width:none]" role="group" aria-label="Filter bulan tenggat">
              <FilterChip on={month === "all"} onClick={() => setMonth("all")}>Semua</FilterChip>
              <span className={cx("inline-flex shrink-0 items-center rounded", month !== "all" && month !== "none" && "bg-white shadow-sm")}>
                <button className="rounded p-1 text-slate-500 hover:text-slate-900" onClick={() => setMonth((m) => shiftMonth(m === "all" || m === "none" ? monthKey(new Date()) : m, -1))} aria-label="Bulan sebelumnya"><ChevronLeft size={15} /></button>
                <button className={cx("h-7 px-1 text-[13px] font-medium whitespace-nowrap", month !== "all" && month !== "none" ? "text-slate-900" : "text-slate-500")} onClick={() => setMonth(monthKey(new Date()))}>
                  {month !== "all" && month !== "none" ? monthLabel(month) : "Bulan ini"}
                </button>
                <button className="rounded p-1 text-slate-500 hover:text-slate-900" onClick={() => setMonth((m) => shiftMonth(m === "all" || m === "none" ? monthKey(new Date()) : m, 1))} aria-label="Bulan berikutnya"><ChevronRight size={15} /></button>
              </span>
              <FilterChip on={month === "none"} onClick={() => setMonth("none")}>Tanpa tenggat</FilterChip>
            </div>
            <Select value={pic} onChange={(e) => setPic(e.target.value)} aria-label="Filter PIC" className="h-8 w-full sm:w-40">
              <option value="">Semua PIC</option>
              <option value="me">Kartu saya</option>
              <option value="none">Belum ada PIC</option>
              {b.members.filter((m) => m.id !== me?.id).map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
            </Select>
            {filtered && <Button variant="ghost" size="sm" onClick={() => { setMonth("all"); setPic(""); setQ(""); }}><X size={14} aria-hidden /> Reset</Button>}
            {/* Catatan & link divisi: yang di-pin langsung bisa dibuka. */}
            {(b.canEdit || b.notes.length > 0) && (
              <span className="flex min-w-0 flex-wrap items-center gap-1.5 sm:ml-auto">
                {b.notes.filter((n) => n.pinned).map((n) => {
                  const inner = <><Pin size={12} className="shrink-0 text-amber-600" aria-hidden /><span className="truncate">{n.title}</span>{n.url && <ExternalLink size={11} className="shrink-0 text-slate-400" aria-hidden />}</>;
                  const cls = "inline-flex max-w-48 items-center gap-1.5 rounded-md border border-amber-200 bg-amber-50 px-2 py-1 text-[12.5px] font-medium text-slate-800 hover:border-amber-300 hover:bg-amber-100";
                  return n.url
                    ? <a key={n.id} href={n.url} target="_blank" rel="noopener noreferrer" className={cls} title={n.body ?? n.url}>{inner}</a>
                    : <button key={n.id} onClick={() => setNotesOpen(true)} className={cls} title={n.body ?? undefined}>{inner}</button>;
                })}
                <Button variant="ghost" size="sm" onClick={() => setNotesOpen(true)}><StickyNote size={14} aria-hidden /> Catatan{b.notes.length ? ` (${b.notes.length})` : ""}</Button>
              </span>
            )}
          </div>
        </>
      )}
      {board.isLoading && <div className="flex gap-4 overflow-hidden">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-96 w-72 shrink-0 rounded-xl" />)}</div>}

      {b && prefs.view === "board" && (
        <div className="sticky top-14 z-20 -mx-4 mb-2 flex gap-1.5 overflow-x-auto border-b border-slate-200/70 bg-background/95 px-4 py-2 backdrop-blur-sm [scrollbar-width:none] sm:hidden" role="tablist" aria-label="Pilih kolom">
          {b.columns.map((col, ci) => (
            <button
              key={col.id}
              role="tab"
              aria-selected={colIdx === ci}
              onClick={() => (boardRef.current?.children[ci] as HTMLElement | undefined)?.scrollIntoView({ behavior: "smooth", inline: "start", block: "nearest" })}
              className={cx("inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1 text-[12.5px] font-medium transition", colIdx === ci ? "border-primary bg-primary text-white" : "border-slate-200 bg-white text-slate-600")}
            >
              <span className={cx("size-2 rounded-full", colIdx === ci ? "bg-white" : accentOf(col, ci))} aria-hidden />
              {col.name}<span className={cx("tabular-nums", colIdx === ci ? "text-white/80" : "text-slate-400")}>{cardsOf(col.id).length}</span>
            </button>
          ))}
        </div>
      )}

      {b && prefs.view === "list" && <ListView board={b} cards={shown} selectedId={openId} onOpen={(c) => setOpenId((id) => (id === c.id ? null : c.id))} />}
      {b && openId && prefs.view === "list" && b.cards.some((c) => c.id === openId) && (
        <CardPanel key={openId} card={b.cards.find((c) => c.id === openId)!} board={b} divisionId={divisionId} onClose={() => setOpenId(null)} onExpand={() => openPage(openId)} />
      )}

      {b && prefs.view === "board" && (
      <div className="flex items-start gap-4">
        <div
          ref={boardRef}
          onScroll={(e) => { const el = e.currentTarget; const w = (el.children[0] as HTMLElement | undefined)?.offsetWidth ?? 1; setColIdx(Math.round(el.scrollLeft / (w + 12))); }}
          style={{ "--col-h": colH } as React.CSSProperties}
          // Panel detail melayang di atas papan (fixed, berbayang), jadi kolom tidak ikut menyempit.
          className="-mx-4 flex min-w-0 flex-1 snap-x scroll-px-4 gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:scroll-px-0 sm:px-0 lg:gap-2 [scrollbar-width:thin]">
          {b.columns.map((col, ci) => (
            <ColumnView
              key={col.id}
              col={col}
              cards={cardsOf(col.id)}
              board={b}
              isFirst={ci === 0}
              isLast={ci === b.columns.length - 1}
              onOpen={(c) => setOpenId((id) => (id === c.id ? null : c.id))}
              selectedId={openId}
              onDrop={(id, index) => move.mutate({ id, columnId: col.id, index: dropAt(col.id, id, index) })}
              accent={accentOf(col, ci)}
              filtered={filtered}
              onRename={() => setRenaming(col)}
              onToggleDone={() => colAction.mutate({ col, body: { isDone: !col.isDone } })}
              onShift={(d) => colAction.mutate({ col, body: { position: ci + d } })}
              onDelete={async () => { if (await confirm({ title: `Hapus kolom "${col.name}"?`, desc: "Kolom harus kosong dulu.", confirmLabel: "Hapus", danger: true })) colAction.mutate({ col, del: true }); }}
              divisionId={divisionId}
              collapsed={collapsedCols.has(col.id)}
              onCollapse={() => toggleCol(col.id)}
              compact={prefs.compact}
              addSignal={col.id === firstOpenCol ? addSignal : 0}
              quick={quick}
            />
          ))}
          {b.canManage && (
            <button onClick={() => setRenaming("new")} aria-label="Tambah kolom" title="Tambah kolom" className="flex h-12 w-72 shrink-0 snap-start items-center justify-center gap-2 rounded-xl border-2 border-dashed lg:w-11 border-slate-200 text-[13px] font-medium text-slate-500 hover:border-slate-300 hover:text-slate-800">
              <Plus size={16} aria-hidden /> <span className="lg:hidden">Tambah kolom</span>
            </button>
          )}
        </div>
        {/* Detail kartu ala Jira: panel di samping papan (bukan modal); di HP tampil layar penuh. */}
        {openId && b.cards.some((c) => c.id === openId) && (
          <CardPanel key={openId} card={b.cards.find((c) => c.id === openId)!} board={b} divisionId={divisionId} onClose={() => setOpenId(null)} onExpand={() => openPage(openId)} />
        )}
      </div>
      )}
      <ColumnDialog target={renaming} divisionId={divisionId} onClose={() => setRenaming(null)} />
      {b && <NotesDialog open={notesOpen} board={b} divisionId={divisionId} onClose={() => setNotesOpen(false)} />}
      <Dialog open={helpOpen} onClose={() => setHelpOpen(false)} title="Shortcut keyboard" size="sm">
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2.5 text-[14px]">
          {[["N", "Kartu baru di kolom pertama"], ["/", "Cari kartu"], ["Esc", "Tutup detail kartu"], ["?", "Buka bantuan ini"]].map(([k, v]) => (
            <div key={k} className="contents"><dt><kbd className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[12px]">{k}</kbd></dt><dd className="text-slate-600">{v}</dd></div>
          ))}
        </dl>
      </Dialog>
      {confirmDialog}
    </>
  );
}

function ViewBtn({ on, onClick, icon: Icon, label }: { on: boolean; onClick: () => void; icon: React.ComponentType<{ size?: number }>; label: string }) {
  return (
    <button onClick={onClick} aria-pressed={on} className={cx("inline-flex h-7 items-center gap-1.5 rounded px-2.5 text-[13px] font-medium", on ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-900")}>
      <Icon size={14} /><span className="hidden sm:inline">{label}</span>
    </button>
  );
}

function FilterChip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button onClick={onClick} aria-pressed={on} className={cx("h-7 shrink-0 rounded px-3 text-[13px] font-medium whitespace-nowrap transition", on ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-900")}>
      {children}
    </button>
  );
}
