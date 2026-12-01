import type { Metadata } from "next";
import { Markdown } from "@/components/markdown";
import { type About, getPublic, publicImg } from "@/components/site/public-api";
import { SiteFooter, SiteHeader } from "@/components/site/site-shell";

const FALLBACK: About = { title: "Tentang GenBI", intro: "", image: null, imageAlt: "", body: "" };
const get = () => getPublic<About>("/public/about", FALLBACK, 60);

export async function generateMetadata(): Promise<Metadata> {
  const a = await get();
  const img = publicImg(a.image);
  return { title: `${a.title} · MyGenBI`, description: a.intro || undefined, openGraph: { title: a.title, description: a.intro || undefined, images: img ? [img] : undefined } };
}

// Halaman Tentang: isinya diatur admin di Pengaturan > Tentang. Hero meniru beranda; tanpa foto Tentang, pakai foto beranda.
export default async function AboutPage() {
  const [a, site] = await Promise.all([get(), getPublic<{ heroImage: string | null; heroAlt?: string }>("/public/site", { heroImage: null }, 60)]);
  const img = publicImg(a.image) ?? publicImg(site.heroImage);
  const alt = a.image ? a.imageAlt : (site.heroAlt ?? "");
  return (
    <div className="theme-light bg-white text-slate-900">
      <SiteHeader active="/tentang" overlay />
      <main className="pb-20">
        {/* Hero: gelap di atas untuk teks, memudar ke putih di bawah (sama dengan beranda). */}
        <section className="relative isolate overflow-hidden bg-slate-900">
          {img && <img src={img} alt={alt} className="absolute inset-0 -z-10 h-full w-full object-cover" fetchPriority="high" />}
          <div className="absolute inset-0 -z-10 bg-gradient-to-b from-slate-950/85 via-slate-950/60 via-55% to-slate-950/10" aria-hidden />
          <div className="absolute inset-x-0 bottom-0 -z-10 h-[40%] bg-gradient-to-b from-transparent via-white/75 to-white" aria-hidden />
          <div className="mx-auto max-w-3xl px-5 pt-36 pb-32 sm:px-6 sm:pt-44 sm:pb-44">
            <div className="rise">
              <h1 className="font-serif text-[44px] leading-[1.05] font-medium tracking-[-0.025em] text-balance text-white [text-shadow:0_2px_24px_rgb(0_0_0/0.35)] sm:text-[64px]">{a.title}</h1>
              {a.intro && <p className="mt-6 max-w-xl text-[18px] leading-relaxed text-white/90 [text-shadow:0_1px_12px_rgb(0_0_0/0.4)]">{a.intro}</p>}
            </div>
          </div>
        </section>
        <div className="mx-auto max-w-3xl px-5 sm:px-6">
          {a.body.trim() ? <Markdown>{a.body}</Markdown> : <p className="text-slate-400">Belum ada isi.</p>}
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
