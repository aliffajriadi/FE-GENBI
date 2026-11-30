"use client";
import { useEffect, useRef, useState } from "react";
import type Konva from "konva";
import { Ellipse, Group, Image as KImage, Layer, Line, Rect, Stage, Text, Transformer } from "react-konva";
import { publicFile } from "@/lib/api";
import { coverCrop, fontCss, type Design, type El, type ShapeEl } from "./design";

export type Photos = Record<string, CanvasImageSource & { width: number; height: number }>;

type Props = {
  design: Design;
  scale: number; // ukuran tampil / ukuran asli kanvas
  photos?: Photos; // slot id → foto hasil jepret
  activeSlot?: string; // slot yang sedang diisi (ditandai)
  selectedId?: string | null;
  onSelect?: (id: string | null) => void;
  onChange?: (el: El) => void;
  grid?: boolean; // garis bantu editor, tidak ikut hasil
  stageRef?: React.Ref<Konva.Stage>;
};

function useImg(url: string) {
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  useEffect(() => {
    const i = new window.Image();
    i.crossOrigin = "anonymous"; // supaya kanvas tetap bisa diekspor
    i.onload = () => setImg(i);
    i.src = publicFile(url);
    return () => { i.onload = null; };
  }, [url]);
  return img;
}

function UrlImage(p: Omit<Konva.ImageConfig, "image"> & { url: string; ref?: React.Ref<Konva.Image> }) {
  const img = useImg(p.url);
  return <KImage {...p} image={img ?? undefined} />;
}

function Shape({ e, editable }: { e: ShapeEl; editable: boolean }) {
  const stroke = e.stroke && e.strokeWidth ? { stroke: e.stroke, strokeWidth: e.strokeWidth, dash: e.dash ? [e.strokeWidth * 3, e.strokeWidth * 2] : undefined } : {};
  // Isi transparan tetap bisa diklik di editor (Konva hanya mendeteksi area yang punya fill/stroke).
  const fill = e.fill ?? (editable ? "rgba(0,0,0,0)" : undefined);
  if (e.shape === "line") return <Line points={[0, e.h / 2, e.w, e.h / 2]} {...stroke} lineCap={e.dash ? "butt" : "round"} hitStrokeWidth={Math.max(20, e.strokeWidth)} />;
  if (e.shape === "ellipse") return <Ellipse x={e.w / 2} y={e.h / 2} radiusX={e.w / 2} radiusY={e.h / 2} fill={fill} {...stroke} />;
  return <Rect width={e.w} height={e.h} cornerRadius={e.radius} fill={fill} {...stroke} />;
}

type Guide = { v?: number; h?: number };
const SNAP = 6; // piksel layar

// Satu komponen untuk editor, pratinjau, dan hasil akhir supaya tampilan selalu sama persis.
export function DesignStage({ design, scale, photos, activeSlot, selectedId, onSelect, onChange, grid, stageRef }: Props) {
  const editable = !!onChange;
  const tr = useRef<Konva.Transformer>(null);
  const nodes = useRef(new Map<string, Konva.Node>());
  const layer = useRef<Konva.Layer>(null);
  const [guide, setGuide] = useState<Guide>({});
  const selected = design.elements.find((e) => e.id === selectedId);
  let slotNo = 0;

  useEffect(() => {
    const n = selected && !selected.locked ? nodes.current.get(selected.id) : undefined;
    tr.current?.nodes(n ? [n] : []);
    tr.current?.getLayer()?.batchDraw();
  }, [selectedId, design]); // eslint-disable-line react-hooks/exhaustive-deps

  // Font web bisa selesai dimuat setelah gambar pertama: gambar ulang.
  useEffect(() => { void document.fonts.ready.then(() => layer.current?.batchDraw()); }, []);

  // Tempel ke tepi/tengah kanvas & elemen lain saat digeser, dengan garis bantu.
  function snap(id: string, n: Konva.Node) {
    const r = n.getClientRect({ relativeTo: layer.current! });
    const others = design.elements.filter((o) => o.id !== id);
    const xs = [0, design.width / 2, design.width, ...others.flatMap((o) => [o.x, o.x + o.w / 2, o.x + o.w])];
    const ys = [0, design.height / 2, design.height, ...others.flatMap((o) => [o.y, o.y + o.h / 2, o.y + o.h])];
    const best = (targets: number[], edges: number[]) => {
      let hit: { d: number; at: number } | null = null;
      for (const t of targets) for (const e of edges) if (Math.abs(t - e) * scale < SNAP && (!hit || Math.abs(t - e) < Math.abs(hit.d))) hit = { d: t - e, at: t };
      return hit;
    };
    const bx = best(xs, [r.x, r.x + r.width / 2, r.x + r.width]);
    const by = best(ys, [r.y, r.y + r.height / 2, r.y + r.height]);
    n.position({ x: n.x() + (bx?.d ?? 0), y: n.y() + (by?.d ?? 0) });
    setGuide({ v: bx?.at, h: by?.at });
  }

  const common = (e: El) => ({
    x: e.x, y: e.y, rotation: e.rotation, opacity: e.opacity ?? 1, draggable: editable && !e.locked,
    ref: (n: Konva.Node | null) => { if (n) nodes.current.set(e.id, n); else nodes.current.delete(e.id); },
    onMouseDown: () => onSelect?.(e.id),
    onTap: () => onSelect?.(e.id),
    onDragMove: (ev: Konva.KonvaEventObject<DragEvent>) => { if (!ev.evt.altKey) snap(e.id, ev.target); else setGuide({}); },
    onDragEnd: (ev: Konva.KonvaEventObject<DragEvent>) => { setGuide({}); onChange?.({ ...e, x: Math.round(ev.target.x()), y: Math.round(ev.target.y()) }); },
    onTransformEnd: (ev: Konva.KonvaEventObject<Event>) => {
      const n = ev.target, sx = n.scaleX(), sy = n.scaleY();
      n.scale({ x: 1, y: 1 });
      const base = { ...e, x: Math.round(n.x()), y: Math.round(n.y()), rotation: Math.round(n.rotation()), w: Math.max(4, Math.round(e.w * sx)), h: Math.max(4, Math.round(e.h * sy)) };
      // Teks: tarik sudut = perbesar huruf, tarik sisi = lebar kotak.
      onChange?.(e.type === "text" ? { ...base, fontSize: Math.max(6, Math.round(e.fontSize * (Math.abs(sx - sy) < 0.01 ? sy : 1))), h: Math.round(e.h * (Math.abs(sx - sy) < 0.01 ? sy : 1)) } as El : (base as El));
    },
  });

  const line = 1 / scale; // garis bantu selalu 1 px di layar
  const step = Math.max(design.width, design.height) / 12;

  return (
    <Stage ref={stageRef} width={design.width * scale} height={design.height * scale} scaleX={scale} scaleY={scale}
      onMouseDown={(ev) => { if (ev.target === ev.target.getStage()) onSelect?.(null); }}
      onTouchStart={(ev) => { if (ev.target === ev.target.getStage()) onSelect?.(null); }}>
      <Layer ref={layer}>
        <Rect width={design.width} height={design.height} fill={design.background} listening={false} />
        {design.elements.map((e) => {
          if (e.type === "photo") {
            slotNo++;
            const src = photos?.[e.id];
            return src ? (
              <KImage key={e.id} {...common(e)} image={src} width={e.w} height={e.h} cornerRadius={e.radius} crop={coverCrop(src.width, src.height, e.w, e.h)} />
            ) : (
              <Group key={e.id} {...common(e)}>
                <Rect width={e.w} height={e.h} cornerRadius={e.radius} fill={e.id === activeSlot ? "#dbe7fb" : "#e2e8f0"} stroke={e.id === activeSlot ? "#11418b" : undefined} strokeWidth={6} />
                <Text width={e.w} height={e.h} align="center" verticalAlign="middle" text={`Foto ${slotNo}`} fontSize={Math.max(14, Math.min(e.w, e.h) / 6)} fill="#64748b" fontFamily={fontCss("Inter")} />
              </Group>
            );
          }
          if (e.type === "image") return <UrlImage key={e.id} {...common(e)} url={e.url} width={e.w} height={e.h} />;
          if (e.type === "shape") return <Group key={e.id} {...common(e)}><Shape e={e} editable={editable} /></Group>;
          return (
            <Text key={e.id} {...common(e)} text={e.text} width={e.w} fontSize={e.fontSize} fontFamily={fontCss(e.fontFamily)} fontStyle={e.fontStyle} fill={e.color} align={e.align} lineHeight={1.15} />
          );
        })}
        {editable && (
          <Transformer ref={tr} rotationSnaps={[0, 45, 90, 135, 180, 225, 270, 315]} anchorSize={9} anchorCornerRadius={5} borderStroke="#2563eb" anchorStroke="#2563eb"
            enabledAnchors={selected?.type === "shape" && selected.shape === "line" ? ["middle-left", "middle-right"] : undefined}
            keepRatio={selected?.type === "image"}
            boundBoxFunc={(o, n) => (n.width < 8 || n.height < 8 ? o : n)} />
        )}
      </Layer>
      {editable && (
        <Layer listening={false}>
          {grid && Array.from({ length: Math.ceil(design.width / step) - 1 }, (_, i) => <Line key={`gx${i}`} points={[(i + 1) * step, 0, (i + 1) * step, design.height]} stroke="#94a3b8" strokeWidth={line} opacity={0.5} />)}
          {grid && Array.from({ length: Math.ceil(design.height / step) - 1 }, (_, i) => <Line key={`gy${i}`} points={[0, (i + 1) * step, design.width, (i + 1) * step]} stroke="#94a3b8" strokeWidth={line} opacity={0.5} />)}
          {grid && <Line points={[design.width / 2, 0, design.width / 2, design.height]} stroke="#2563eb" strokeWidth={line} opacity={0.5} dash={[6 * line, 4 * line]} />}
          {grid && <Line points={[0, design.height / 2, design.width, design.height / 2]} stroke="#2563eb" strokeWidth={line} opacity={0.5} dash={[6 * line, 4 * line]} />}
          {guide.v != null && <Line points={[guide.v, 0, guide.v, design.height]} stroke="#e11d48" strokeWidth={line} />}
          {guide.h != null && <Line points={[0, guide.h, design.width, guide.h]} stroke="#e11d48" strokeWidth={line} />}
        </Layer>
      )}
    </Stage>
  );
}
