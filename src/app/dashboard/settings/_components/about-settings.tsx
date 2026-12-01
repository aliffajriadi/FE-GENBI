"use client";
import { useEffect, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { ExternalLink, ImagePlus, Loader2, Trash2 } from "lucide-react";
import { Markdown } from "@/components/markdown";
import { useToast } from "@/components/toast";
import { Button, Card, CardHeader, ErrorText, Field, Input, Tabs, Textarea } from "@/components/ui";
import { type About } from "@/components/site/public-api";
import { api, publicFile, uploadFile } from "@/lib/api";
import { resizeJpeg } from "@/lib/image";

// Isi halaman Tentang (/tentang) di web publik.
export function AboutSettings() {
  const toast = useToast();
  const q = useQuery({ queryKey: ["about"], queryFn: () => api<About>("/public/about") });
  const [d, setD] = useState<About | null>(null);
  const [uploading, setUploading] = useState(false);
  const [mode, setMode] = useState<"write" | "preview">("write");
  useEffect(() => { if (q.data && !d) setD(q.data); }, [q.data, d]);
  const save = useMutation({
    mutationFn: (x: About) => api("/about", { method: "PUT", body: x }),
    onSuccess: () => toast("Halaman Tentang disimpan. Muncul di web dalam ±1 menit."),
  });
  if (!d) return <Card className="p-6"><Loader2 className="animate-spin text-slate-400" aria-hidden /></Card>;
  const img = publicFile(d.image);

  return (
    <Card className="max-w-3xl">
      <CardHeader title="Halaman Tentang" desc="Tampil di menu “Tentang” web publik."
        action={<a href="/tentang" target="_blank" className="inline-flex items-center gap-1 text-[13px] font-medium text-primary hover:underline">Lihat di web <ExternalLink size={13} aria-hidden /></a>} />
      <form className="grid gap-5 p-5" onSubmit={(e) => { e.preventDefault(); save.mutate(d); }}>
        <Field label="Judul"><Input value={d.title} onChange={(e) => setD({ ...d, title: e.target.value })} required minLength={3} maxLength={120} /></Field>
        <Field label="Kalimat pembuka" hint="Satu-dua kalimat di bawah judul. Juga dipakai sebagai deskripsi saat link dibagikan.">
          <Textarea value={d.intro} onChange={(e) => setD({ ...d, intro: e.target.value })} maxLength={300} rows={2} />
        </Field>
        <div className="grid gap-2">
          <span className="text-[13px] font-medium text-slate-700">Foto latar</span>
          <span className="text-xs text-slate-500">Jadi latar judul seperti di beranda. Kosong = pakai foto beranda.</span>
          {img && <img src={img} alt="" className="aspect-[16/9] w-full max-w-md rounded-lg object-cover" />}
          <div className="flex flex-wrap gap-2">
            <label className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 text-sm text-slate-700 shadow-xs hover:bg-slate-50 focus-within:outline-2 focus-within:outline-ring">
              {uploading ? <Loader2 size={15} className="animate-spin" aria-hidden /> : <ImagePlus size={15} aria-hidden />} {d.image ? "Ganti foto" : "Upload foto"}
              <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={uploading} onChange={async (e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (!f) return;
                setUploading(true);
                try { const up = await uploadFile(await resizeJpeg(f), { public: true }); setD({ ...d, image: up.url }); } catch (err) { toast((err as Error).message, { error: true }); } finally { setUploading(false); }
              }} />
            </label>
            {d.image && <Button type="button" variant="ghost" onClick={() => setD({ ...d, image: null })}><Trash2 size={15} aria-hidden /> Hapus foto</Button>}
          </div>
        </div>
        {d.image && <Field label="Deskripsi foto" hint="Dibacakan pembaca layar."><Input value={d.imageAlt} onChange={(e) => setD({ ...d, imageAlt: e.target.value })} maxLength={200} /></Field>}
        <div className="grid gap-2">
          <div className="flex items-center justify-between gap-3">
            <span className="text-[13px] font-medium text-slate-700">Isi</span>
            <Tabs value={mode} onChange={setMode} items={[{ value: "write", label: "Tulis" }, { value: "preview", label: "Pratinjau" }]} />
          </div>
          {mode === "write" ? (
            <Textarea value={d.body} onChange={(e) => setD({ ...d, body: e.target.value })} maxLength={20000} rows={16} className="font-mono text-[13px]"
              placeholder={"## Siapa kami\nGenBI Kepri adalah …\n\n## Visi\n…\n\n## Misi\n- …\n- …"} />
          ) : (
            <div className="min-h-40 rounded-lg border border-slate-200 p-4">{d.body.trim() ? <Markdown>{d.body}</Markdown> : <p className="text-sm text-slate-400">Belum ada isi.</p>}</div>
          )}
          <span className="text-xs text-slate-500">Format Markdown: <code>## Judul</code>, <code>**tebal**</code>, <code>- daftar</code>, <code>[teks](https://link)</code>.</span>
        </div>
        <ErrorText error={save.error} />
        <div className="flex justify-end"><Button type="submit" loading={save.isPending}>Simpan</Button></div>
      </form>
    </Card>
  );
}
