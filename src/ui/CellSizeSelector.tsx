/**
 * CellSizeSelector: filter cell size grafik (MACRO / iMACRO / MICRO).
 * Hanya tampil bila site punya >1 kategori cell size. Default mengikuti site
 * (semua kategori yang dimiliki site = "Keduanya"). Lihat plan 07 §3.7.
 */
import type { CellSize } from "../lib/protocol.ts";

interface Props {
  /** kategori yang tersedia untuk site terpilih (urut MACRO → iMACRO → MICRO). */
  available: CellSize[];
  /** kategori yang sedang aktif (subset dari `available`). */
  value: CellSize[];
  onChange: (sizes: CellSize[]) => void;
}

export function CellSizeSelector({ available, value, onChange }: Props) {
  // Tak ada pilihan bermakna bila site hanya punya satu kategori.
  if (available.length <= 1) return null;

  const active = new Set(value);

  function toggle(size: CellSize): void {
    const next = new Set(active);
    if (next.has(size)) next.delete(size);
    else next.add(size);
    // Pertahankan urutan kanonis & cegah kosong (kembalikan ke semua bila kosong).
    const ordered = available.filter((s) => next.has(s));
    onChange(ordered.length > 0 ? ordered : available);
  }

  return (
    <div className="flex flex-col gap-1 text-sm">
      <span className="font-medium text-slate-600">Cell size grafik</span>
      <div className="flex flex-wrap gap-2">
        {available.map((size) => {
          const on = active.has(size);
          return (
            <button
              key={size}
              type="button"
              onClick={() => toggle(size)}
              className={
                "rounded-lg border px-3 py-1.5 text-xs font-medium transition " +
                (on
                  ? "border-green-600 bg-green-50 text-green-700"
                  : "border-slate-300 bg-white text-slate-500 hover:bg-slate-50")
              }
            >
              {size}
            </button>
          );
        })}
      </div>
    </div>
  );
}
