// Motif latar form: SVG kecil berulang, diwarnai dengan warna aksen tipis supaya teks tetap terbaca.
export type Pattern = "none" | "dots" | "grid" | "diagonal" | "waves" | "zigzag" | "plus" | "kawung" | "confetti";

const TILES: Record<Exclude<Pattern, "none">, { size: string; svg: (c: string) => string }> = {
  dots: { size: "18px 18px", svg: (c) => `<svg xmlns='http://www.w3.org/2000/svg' width='18' height='18'><circle cx='3' cy='3' r='1.6' fill='${c}'/></svg>` },
  grid: { size: "28px 28px", svg: (c) => `<svg xmlns='http://www.w3.org/2000/svg' width='28' height='28'><path d='M28 .5H.5V28' fill='none' stroke='${c}'/></svg>` },
  diagonal: { size: "14px 14px", svg: (c) => `<svg xmlns='http://www.w3.org/2000/svg' width='14' height='14'><path d='M-2 2l4-4M0 14L14 0M12 16l4-4' stroke='${c}' stroke-width='1.5'/></svg>` },
  waves: { size: "40px 20px", svg: (c) => `<svg xmlns='http://www.w3.org/2000/svg' width='40' height='20'><path d='M0 10q10-10 20 0t20 0' fill='none' stroke='${c}' stroke-width='1.6'/></svg>` },
  zigzag: { size: "24px 14px", svg: (c) => `<svg xmlns='http://www.w3.org/2000/svg' width='24' height='14'><path d='M0 11l6-8 6 8 6-8 6 8' fill='none' stroke='${c}' stroke-width='1.6'/></svg>` },
  plus: { size: "26px 26px", svg: (c) => `<svg xmlns='http://www.w3.org/2000/svg' width='26' height='26'><path d='M13 8v10M8 13h10' stroke='${c}' stroke-width='1.6' stroke-linecap='round'/></svg>` },
  kawung: { size: "44px 44px", svg: (c) => `<svg xmlns='http://www.w3.org/2000/svg' width='44' height='44' fill='none' stroke='${c}' stroke-width='1.4'><ellipse cx='22' cy='10' rx='6' ry='9'/><ellipse cx='22' cy='34' rx='6' ry='9'/><ellipse cx='10' cy='22' rx='9' ry='6'/><ellipse cx='34' cy='22' rx='9' ry='6'/><circle cx='22' cy='22' r='2' fill='${c}'/><circle cx='0' cy='0' r='2' fill='${c}'/><circle cx='44' cy='0' r='2' fill='${c}'/><circle cx='0' cy='44' r='2' fill='${c}'/><circle cx='44' cy='44' r='2' fill='${c}'/></svg>` },
  confetti: { size: "70px 70px", svg: (c) => `<svg xmlns='http://www.w3.org/2000/svg' width='70' height='70' fill='${c}'><rect x='8' y='10' width='8' height='3' rx='1.5' transform='rotate(30 12 11)'/><circle cx='46' cy='14' r='2.5'/><rect x='30' y='38' width='9' height='3' rx='1.5' transform='rotate(-40 34 39)'/><circle cx='12' cy='52' r='2'/><rect x='54' y='52' width='8' height='3' rx='1.5' transform='rotate(70 58 53)'/><path d='M58 30l3 5h-6z'/></svg>` },
};

export const PATTERNS: { value: Pattern; label: string }[] = [
  { value: "none", label: "Polos" }, { value: "dots", label: "Titik" }, { value: "grid", label: "Kotak" }, { value: "diagonal", label: "Garis miring" },
  { value: "waves", label: "Ombak" }, { value: "zigzag", label: "Zigzag" }, { value: "plus", label: "Plus" }, { value: "kawung", label: "Batik kawung" }, { value: "confetti", label: "Konfeti" },
];

// Lebih tebal di latar gelap supaya motif tetap terlihat.
export function patternStyle(p: Pattern | undefined, color: string, dark: boolean): React.CSSProperties {
  if (!p || p === "none") return {};
  const tile = TILES[p];
  const svg = tile.svg(color).replace("<svg ", `<svg opacity='${dark ? 0.3 : 0.16}' `);
  return { backgroundImage: `url("data:image/svg+xml,${encodeURIComponent(svg)}")`, backgroundSize: tile.size };
}
