"use client";
import { Radio, Wifi } from "lucide-react";
import { Avatar, EmptyState, Table, Td } from "@/components/ui";

export type Person = { name: string; email: string | null; nim: string | null; role: string | null; division: string | null };
export type Online = { id: string; user: Person | null; lastSeen: { at: number; ip: string; agent: string } | null; realtime: boolean };

const ago = (t: number) => {
  const s = Math.max(0, Math.round((Date.now() - t) / 1000));
  return s < 60 ? "baru saja" : `${Math.floor(s / 60)} mnt lalu`;
};

// Siapa yang sedang memakai aplikasi: request dalam 5 menit terakhir atau tersambung realtime.
export function OnlineUsers({ rows, onBlock, blocked }: { rows: Online[]; onBlock: (ip: string) => void; blocked: Set<string> }) {
  return (
    <div>
      <h2 className="mb-2 flex items-center gap-2 text-[14px] font-semibold">
        <span className="relative flex size-2"><span className="absolute inline-flex size-full animate-ping rounded-full bg-green-400 opacity-75" /><span className="relative inline-flex size-2 rounded-full bg-green-500" /></span>
        Sedang online · {rows.length}
      </h2>
      <Table head={["Pengguna", "Jabatan", "Perangkat", "IP", "Aktivitas terakhir"]} hideOnMobile={[1, 3]} empty={!rows.length && <EmptyState icon={Wifi} title="Tidak ada yang online" desc="Aktif = ada request dalam 5 menit terakhir." />}>
        {rows.map((r) => (
          <tr key={r.id}>
            <Td>
              <span className="flex items-center gap-2.5">
                <Avatar name={r.user?.name} size={28} />
                <span className="min-w-0"><span className="block truncate text-[13px] font-medium">{r.user?.name ?? "Akun terhapus"}</span><span className="block truncate text-xs text-slate-500">{r.user?.nim ?? r.user?.email}</span></span>
              </span>
            </Td>
            <Td className="text-[13px] text-slate-600">{[r.user?.role, r.user?.division].filter(Boolean).join(" · ") || "–"}</Td>
            <Td className="text-[13px]">
              {r.lastSeen?.agent || "–"}
              {r.realtime && <span className="ml-1.5 inline-flex items-center gap-1 rounded-full bg-green-50 px-1.5 py-0.5 text-[11px] text-green-700" title="Tersambung realtime (chat/planning)"><Radio size={10} aria-hidden /> live</span>}
            </Td>
            <Td className="font-mono text-xs">
              {r.lastSeen ? <>{r.lastSeen.ip}{!blocked.has(r.lastSeen.ip) && <button className="ml-2 font-sans text-red-600 hover:underline" onClick={() => onBlock(r.lastSeen!.ip)}>Blokir</button>}</> : "–"}
            </Td>
            <Td className="text-[13px] whitespace-nowrap text-slate-600">{r.lastSeen ? ago(r.lastSeen.at) : "realtime"}</Td>
          </tr>
        ))}
      </Table>
    </div>
  );
}
