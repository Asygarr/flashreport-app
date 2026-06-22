/**
 * png: ekspor tiap panel grafik sebagai PNG. Banyak panel dibungkus dalam satu ZIP
 * agar mudah diarsipkan ("folder Flash Report"). Acuan: plan 04 §2.3 & §2.5.
 */
import JSZip from "jszip";
import type { ChartPanelDTO } from "../lib/protocol.ts";
import type { FlashReportResult } from "../engine/index.ts";
import { renderPanelPng } from "./chart-image.ts";
import { base64FromDataUrl, downloadBlob, downloadDataUrl } from "./download.ts";
import { reportBaseName, safeFileToken } from "./filename.ts";

export interface ExportChartsInput {
  result: FlashReportResult;
  charts2G: ChartPanelDTO[];
  charts4G: ChartPanelDTO[];
}

/** Unduh semua panel (yang punya data) sebagai satu file ZIP berisi PNG. */
export async function exportChartsZip(input: ExportChartsInput): Promise<void> {
  const { result, charts2G, charts4G } = input;
  const zip = new JSZip();
  const base = reportBaseName(result.site, result.after.dateStart);

  let count = 0;
  const addGroup = async (prefix: string, panels: ChartPanelDTO[]) => {
    let idx = 1;
    for (const p of panels) {
      if (!p.hasData) continue;
      const img = await renderPanelPng(p);
      const name = `${prefix}/${String(idx).padStart(2, "0")}_${safeFileToken(p.title)}.png`;
      zip.file(name, base64FromDataUrl(img.dataUrl), { base64: true });
      idx++;
      count++;
    }
  };

  await addGroup("2G", charts2G);
  await addGroup("4G", charts4G);

  if (count === 0) {
    zip.file("README.txt", "Tidak ada panel grafik dengan data untuk diekspor.");
  }

  const blob = await zip.generateAsync({ type: "blob" });
  downloadBlob(blob, `${base}_charts.zip`);
}

/** Unduh satu panel grafik sebagai PNG tunggal. */
export async function exportSinglePng(
  site: string,
  afterDate: string,
  panel: ChartPanelDTO,
): Promise<void> {
  const img = await renderPanelPng(panel);
  const base = reportBaseName(site, afterDate);
  downloadDataUrl(img.dataUrl, `${base}_${safeFileToken(panel.title)}.png`);
}
