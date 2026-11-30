import { useRef, useState } from "react";

// Riwayat undo/redo. Perubahan beruntun dengan `key` sama dalam 600 ms (mengetik, geser slider) digabung jadi satu langkah.
const LIMIT = 100;

export function useHistory<T>() {
  const [s, setS] = useState<{ past: T[]; present: T | null; future: T[] }>({ past: [], present: null, future: [] });
  const last = useRef({ at: 0, key: "" });
  return {
    value: s.present,
    canUndo: s.past.length > 0,
    canRedo: s.future.length > 0,
    reset: (v: T) => { last.current = { at: 0, key: "" }; setS({ past: [], present: v, future: [] }); },
    set: (fn: (v: T) => T, key = "") => {
      const now = Date.now();
      const merge = !!key && key === last.current.key && now - last.current.at < 600;
      last.current = { at: now, key };
      setS((h) => {
        if (h.present === null) return h;
        const next = fn(h.present);
        if (next === h.present) return h;
        return { past: merge ? h.past : [...h.past.slice(-LIMIT + 1), h.present], present: next, future: [] };
      });
    },
    undo: () => { last.current.key = ""; setS((h) => (h.past.length ? { past: h.past.slice(0, -1), present: h.past.at(-1)!, future: [h.present!, ...h.future] } : h)); },
    redo: () => { last.current.key = ""; setS((h) => (h.future.length ? { past: [...h.past, h.present!], present: h.future[0]!, future: h.future.slice(1) } : h)); },
  };
}
