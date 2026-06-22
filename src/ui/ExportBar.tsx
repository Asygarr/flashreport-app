/**
 * ExportBar: tombol ekspor Flash Report (PDF / PNG ZIP / XLSX).
 * Semua proses berjalan di browser; tidak ada panggilan jaringan.
 */
import { useState } from "react";
import type { RunResult } from "../lib/protocol.ts";
import { exportPdf } from "../export/pdf.ts";
import { exportChartsZip } from "../export/png.ts";
import { exportXlsx } from "../export/xlsx.ts";

type Job = "pdf" | "png" | "xlsx" | null;

export function ExportBar({ data }: { data: RunResult }) {
  const [busy, setBusy] = useState<Job>(null);
  const [error, setError] = useState<string | null>(null);

  const run = async (job: Exclude<Job, null>, fn: () => void | Promise<void>) => {
    setError(null);
    setBusy(job);
    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  };

  const disabled = busy !== null;

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        disabled={disabled}
        onClick={() =>
          void run("pdf", () =>
            exportPdf({ result: data.result, charts2G: data.charts2G, charts4G: data.charts4G }),
          )
        }
        className="rounded-lg bg-rose-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-rose-700 disabled:opacity-50"
      >
        {busy === "pdf" ? "Menyiapkan PDF…" : "Unduh PDF"}
      </button>

      <button
        type="button"
        disabled={disabled}
        onClick={() =>
          void run("png", () =>
            exportChartsZip({
              result: data.result,
              charts2G: data.charts2G,
              charts4G: data.charts4G,
            }),
          )
        }
        className="rounded-lg bg-indigo-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
      >
        {busy === "png" ? "Menyiapkan PNG…" : "Unduh PNG (ZIP)"}
      </button>

      <button
        type="button"
        disabled={disabled}
        onClick={() => void run("xlsx", () => exportXlsx(data.result))}
        className="rounded-lg bg-emerald-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
      >
        {busy === "xlsx" ? "Menyiapkan XLSX…" : "Unduh XLSX"}
      </button>

      {error && <span className="text-xs text-red-600">{error}</span>}
    </div>
  );
}
