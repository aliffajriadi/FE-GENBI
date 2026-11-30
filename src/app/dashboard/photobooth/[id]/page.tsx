"use client";
import dynamic from "next/dynamic";
import Link from "next/link";
import { use, useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronLeft, Circle, Grid3x3, ImagePlus, Maximize, Minus, Redo2, ScanFace, Shapes, Square, SquareDashed, Type, Undo2, ZoomIn, ZoomOut } from "lucide-react";
import { Menu, MenuItem } from "@/components/menu";
import { useToast } from "@/components/toast";
import { Badge, Button, Card, cx, ErrorText, Input, Skeleton } from "@/components/ui";
import { uid, type Design, type El, type ShapeEl } from "@/components/photobooth/design";
import { api, publicFile, uploadFile } from "@/lib/api";
import { useHistory } from "./_lib/history";
import { Inspector } from "./_components/inspector";
import { LayersPanel } from "./_components/layers";
import { CanvasPanel } from "./_components/canvas-panel";

const DesignStage = dynamic(() => import("@/components/photobooth/stage").then((m) => m.DesignStage), { ssr: false });

const ZOOM_MIN = 0.25;
const ZOOM_MAX = 6;

type Tpl = { id: string; name: string; design: Design; published: boolean; canEdit: boolean };

export default function PhotoboothEditorPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const qc = useQueryClient();
  const toast = useToast();
  const q = useQuery({ queryKey: ["photobooth", id], queryFn: () => api<Tpl>(`/photobooth/${id}`) });
  const h = useHistory<Design>();
  const design = h.value;
  const [name, setName] = useState("");
  const [saved, setSaved] = useState<{ design: Design | null; name: string }>({ design: null, name: "" });
  const [selected, setSelected] = useState<string | null>(null);
  const [grid, setGrid] = useState(false);
  const [boxW, setBoxW] = useState(600);
  const [zoom, setZoom] = useState(1); // relatif terhadap "pas layar"
  const zoomBy = (k: number) => setZoom((z) => Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, Math.round(z * k * 100) / 100)));
  const box = useRef<HTMLDivElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const dirty = design !== saved.design || name.trim() !== saved.name;

  useEffect(() => {
    if (q.data && !design) { h.reset(q.data.design); setName(q.data.name); setSaved({ design: q.data.design, name: q.data.name }); }
  }, [q.data, design]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!box.current) return;
    const ro = new ResizeObserver(([e]) => setBoxW(e!.contentRect.width));
    ro.observe(box.current);
    return () => ro.disconnect();
  }, [design === null]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    addEventListener("beforeunload", warn);
    return () => removeEventListener("beforeunload", warn);
  }, [dirty]);

  const update = h.set;
  const setEl = (el: El, key?: string) => update((d) => ({ ...d, elements: d.elements.map((e) => (e.id === el.id ? el : e)) }), key);
  const add = (el: El) => { update((d) => ({ ...d, elements: [...d.elements, el] })); setSelected(el.id); };
  const remove = (elId: string) => { update((d) => ({ ...d, elements: d.elements.filter((e) => e.id !== elId) })); setSelected(null); };
  const move = (elId: string, dir: 1 | -1) => update((d) => {
    const i = d.elements.findIndex((e) => e.id === elId), j = i + dir;
    if (i < 0 || j < 0 || j >= d.elements.length) return d;
    const els = [...d.elements];
    [els[i], els[j]] = [els[j]!, els[i]!];
    return { ...d, elements: els };
  });
  const duplicate = (el: El) => add({ ...el, id: uid(), x: el.x + 30, y: el.y + 30, locked: false });

  // Ctrl/Cmd + scroll (atau pinch di trackpad) untuk zoom; perlu listener non-passive supaya browser tidak ikut zoom.
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => { if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); zoomBy(e.deltaY < 0 ? 1.1 : 1 / 1.1); };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [design === null]); // eslint-disable-line react-hooks/exhaustive-deps

  const save = useMutation({
    mutationFn: (body: { name: string; design: Design }) => api(`/photobooth/${id}`, { method: "PUT", body }),
    onSuccess: (_, body) => {
      setSaved(body);
      qc.invalidateQueries({ queryKey: ["photobooth"] });
      toast(q.data?.published ? "Disimpan. Perubahan langsung tampil di Photobooth (±1 menit)." : "Template disimpan");
    },
    onError: (e) => toast(e.message, { error: true }),
  });
  const canSave = dirty && name.trim().length >= 2 && !save.isPending;
  const doSave = () => { if (canSave && design) save.mutate({ name: name.trim(), design }); };

  // Pintasan keyboard ala editor desain; diabaikan saat mengetik di kolom.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey, k = e.key.toLowerCase();
      if (mod && k === "s") { e.preventDefault(); doSave(); return; }
      if ((e.target as HTMLElement).closest("input, textarea, select, [contenteditable]")) return;
      if (mod && k === "z") { e.preventDefault(); if (e.shiftKey) h.redo(); else h.undo(); return; }
      if (mod && k === "y") { e.preventDefault(); h.redo(); return; }
      if (e.key === "Escape") { setSelected(null); return; }
      const el = design?.elements.find((x) => x.id === selected);
      if (!el) return;
      if (e.key === "Delete" || e.key === "Backspace") { e.preventDefault(); remove(el.id); }
      else if (mod && k === "d") { e.preventDefault(); duplicate(el); }
      else if (mod && (e.key === "]" || e.key === "[")) { e.preventDefault(); move(el.id, e.key === "]" ? 1 : -1); }
      else if (e.key.startsWith("Arrow") && !el.locked) {
        e.preventDefault();
        const s = e.shiftKey ? 10 : 1;
        const dx = e.key === "ArrowLeft" ? -s : e.key === "ArrowRight" ? s : 0, dy = e.key === "ArrowUp" ? -s : e.key === "ArrowDown" ? s : 0;
        setEl({ ...el, x: el.x + dx, y: el.y + dy }, `${el.id}:nudge`);
      }
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }); // eslint-disable-line react-hooks/exhaustive-deps

  const upload = useMutation({
    mutationFn: async (file: File) => {
      const { url } = await uploadFile(file, { public: true });
      const img = new Image();
      img.src = publicFile(url);
      await img.decode();
      return { url, w: img.naturalWidth, h: img.naturalHeight };
    },
    onSuccess: ({ url, w, h: ih }) => {
      // Ukuran awal: muat di kanvas (frame PNG seukuran kanvas langsung pas).
      const s = Math.min(1, design!.width / w, design!.height / ih);
      add({ id: uid(), type: "image", url, x: 0, y: 0, w: Math.round(w * s), h: Math.round(ih * s), rotation: 0 });
    },
    onError: (e) => toast(e.message, { error: true }),
  });

  if (q.isLoading || (q.data && !design)) return <Skeleton className="h-[70vh]" />;
  if (!q.data || !design) return <ErrorText error={q.error} />;
  if (!q.data.canEdit) return <ErrorText error={new Error("Kamu tidak bisa mengubah template ini")} />;

  const fit = Math.min((boxW - 48) / design.width, (typeof window === "undefined" ? 800 : window.innerHeight - 250) / design.height);
  const scale = fit * zoom;
  const el = design.elements.find((e) => e.id === selected);
  const W = design.width;
  const center = (w: number, hh: number) => ({ x: Math.round((design.width - w) / 2), y: Math.round((design.height - hh) / 2) });
  const shape = (s: ShapeEl["shape"], w: number, hh: number, patch: Partial<ShapeEl> = {}) =>
    add({ id: uid(), type: "shape", shape: s, ...center(w, hh), w, h: hh, rotation: 0, fill: null, stroke: null, strokeWidth: 0, radius: 0, dash: false, ...patch });
  const thick = Math.max(4, Math.round(W / 150));

  return (
    <div className="-mt-2">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <Link href="/dashboard/photobooth" aria-label="Kembali ke daftar template" className="grid size-9 place-items-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900"><ChevronLeft size={18} /></Link>
        <Input aria-label="Nama template" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} className="h-9 max-w-xs border-transparent bg-transparent text-[15px] font-semibold shadow-none hover:border-slate-200 focus:border-slate-300" />
        <Badge tone={q.data.published ? "green" : "slate"}>{q.data.published ? "Tampil" : "Disembunyikan"}</Badge>
        <span className="ml-auto text-xs text-slate-500" aria-live="polite">{save.isPending ? "Menyimpan…" : dirty ? "Belum disimpan" : "Semua perubahan tersimpan"}</span>
        <Button loading={save.isPending} disabled={!canSave} onClick={doSave} title="Ctrl+S">Simpan</Button>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
        <Card className="overflow-hidden">
          <div className="flex flex-wrap items-center gap-1 border-b border-slate-100 px-2 py-1.5">
            <Tool icon={ScanFace} label="Slot foto" onClick={() => { const w = Math.round(W * 0.4), hh = Math.round(w * 0.75); add({ id: uid(), type: "photo", ...center(w, hh), w, h: hh, rotation: 0, radius: 0 }); }} />
            <Tool icon={Type} label="Teks" onClick={() => { const fs = Math.round(W / 12), w = Math.round(W * 0.8); add({ id: uid(), type: "text", text: "Teks baru", ...center(w, fs), w, h: Math.round(fs * 1.3), rotation: 0, fontSize: fs, fontFamily: "Inter", fontStyle: "bold", color: "#0f172a", align: "center" }); }} />
            <Menu align="start" trigger={() => <Tool icon={Shapes} label="Bentuk" />}>
              <MenuItem icon={Square} onClick={() => shape("rect", Math.round(W * 0.4), Math.round(W * 0.25), { fill: "#11418b" })}>Kotak</MenuItem>
              <MenuItem icon={Square} onClick={() => shape("rect", Math.round(W * 0.4), Math.round(W * 0.25), { fill: "#f8c537", radius: Math.round(W / 30) })}>Kotak sudut bulat</MenuItem>
              <MenuItem icon={SquareDashed} onClick={() => shape("rect", Math.round(W * 0.5), Math.round(W * 0.35), { stroke: "#0f172a", strokeWidth: thick })}>Bingkai (garis tepi)</MenuItem>
              <MenuItem icon={Circle} onClick={() => shape("ellipse", Math.round(W * 0.3), Math.round(W * 0.3), { fill: "#e11d48" })}>Lingkaran</MenuItem>
              <MenuItem icon={Minus} onClick={() => shape("line", Math.round(W * 0.6), 20, { stroke: "#0f172a", strokeWidth: thick })}>Garis</MenuItem>
              <MenuItem icon={Minus} onClick={() => shape("line", Math.round(W * 0.6), 20, { stroke: "#0f172a", strokeWidth: thick, dash: true })}>Garis putus-putus</MenuItem>
            </Menu>
            <Tool icon={ImagePlus} label={upload.isPending ? "Mengunggah…" : "Gambar"} disabled={upload.isPending} onClick={() => fileInput.current?.click()} />
            <input ref={fileInput} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) upload.mutate(f); e.target.value = ""; }} />
            <span className="mx-1 h-5 w-px bg-slate-200" aria-hidden />
            <Button size="icon" variant="ghost" className="size-8" aria-label="Undo" title="Undo (Ctrl+Z)" disabled={!h.canUndo} onClick={h.undo}><Undo2 size={16} /></Button>
            <Button size="icon" variant="ghost" className="size-8" aria-label="Redo" title="Redo (Ctrl+Shift+Z)" disabled={!h.canRedo} onClick={h.redo}><Redo2 size={16} /></Button>
            <span className="ml-auto" />
            <Button size="icon" variant="ghost" className={cx("size-8", grid && "bg-blue-50 text-primary")} aria-pressed={grid} aria-label="Garis bantu" title="Garis bantu" onClick={() => setGrid((g) => !g)}><Grid3x3 size={16} /></Button>
            <Button size="icon" variant="ghost" className="size-8" aria-label="Perkecil" title="Perkecil" disabled={zoom <= ZOOM_MIN} onClick={() => zoomBy(1 / 1.25)}><ZoomOut size={16} /></Button>
            <button type="button" className="w-12 rounded text-center text-xs font-medium tabular-nums text-slate-600 hover:bg-slate-100" title="Pas layar" onClick={() => setZoom(1)} aria-live="polite">{Math.round(scale * 100)}%</button>
            <Button size="icon" variant="ghost" className="size-8" aria-label="Perbesar" title="Perbesar" disabled={zoom >= ZOOM_MAX} onClick={() => zoomBy(1.25)}><ZoomIn size={16} /></Button>
            <Button size="icon" variant="ghost" className="size-8" aria-label="Pas layar" title="Pas layar" onClick={() => setZoom(1)}><Maximize size={15} /></Button>
          </div>
          {/* Area scroll: saat diperbesar, kanvas bisa digeser ke semua sisi (mx-auto jadi 0 saat meluap). */}
          <div ref={box} className="max-h-[calc(100dvh-200px)] overflow-auto bg-slate-100 bg-[radial-gradient(#cbd5e1_1px,transparent_1px)] bg-[length:16px_16px] p-6"
            onMouseDown={(e) => { if (e.target === e.currentTarget) setSelected(null); }}>
            <div className="mx-auto w-max shadow-[0_1px_3px_rgba(15,23,42,.12),0_12px_32px_-8px_rgba(15,23,42,.25)]">
              <DesignStage design={design} scale={scale} selectedId={selected} onSelect={setSelected} onChange={setEl} grid={grid} />
            </div>
          </div>
          <p className="border-t border-slate-100 px-3 py-1.5 text-[11px] text-slate-500">{design.width} × {design.height} px · {design.elements.length} elemen · Ctrl + scroll untuk zoom · elemen menempel otomatis ke tepi & tengah</p>
        </Card>

        <div className="grid content-start gap-4">
          <Card className="p-4">
            {el ? <Inspector el={el} design={design} onChange={setEl} onDelete={() => remove(el.id)} onMove={(d) => move(el.id, d)} onDuplicate={() => duplicate(el)} />
              : <CanvasPanel design={design} onChange={update} />}
          </Card>
          <Card className="p-3">
            <LayersPanel design={design} selected={selected} onSelect={setSelected} onToggleLock={(e) => setEl({ ...e, locked: !e.locked })} />
          </Card>
          <ErrorText error={save.error} />
        </div>
      </div>
    </div>
  );
}

function Tool({ icon: Icon, label, onClick, disabled }: { icon: React.ComponentType<{ size?: number }>; label: string; onClick?: () => void; disabled?: boolean }) {
  return (
    <button type="button" aria-label={label} title={label} onClick={onClick} disabled={disabled}
      className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-[13px] font-medium text-slate-700 transition hover:bg-slate-100 disabled:opacity-50">
      <Icon size={15} /> <span className="hidden sm:inline">{label}</span>
    </button>
  );
}
