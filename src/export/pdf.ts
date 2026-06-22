/**
 * pdf: susun Flash Report menjadi PDF siap kirim (jsPDF + jspdf-autotable + PNG ECharts).
 *
 * Pendekatan terstruktur (bukan html2canvas) supaya:
 *  - tabel & grafik tidak terpotong (autotable memecah halaman otomatis),
 *  - tidak terpengaruh warna `oklch` Tailwind v4 yang gagal di html2canvas.
 * Acuan: plan 04 §2.1–2.2, context.instructions.md Bagian 9.
 */
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import type { FlashReportResult, KpiResult } from "../engine/index.ts";
import type { ChartPanelDTO } from "../lib/protocol.ts";
import { renderPanelsPng, type PngImage } from "./chart-image.ts";
import { buildNarrative } from "./narrative.ts";
import { reportBaseName } from "./filename.ts";

const MARGIN = 12; // mm
const PAGE_W = 210;
const PAGE_H = 297;
const CONTENT_W = PAGE_W - MARGIN * 2;

const STATUS_FILL: Record<KpiResult["remark"], [number, number, number]> = {
  IMPROVED: [220, 252, 231],
  MAINTAIN: [254, 249, 195],
  DEGRADED: [254, 226, 226],
};

function fmt(n: number): string {
  if (!Number.isFinite(n)) return "-";
  return Math.abs(n) >= 1000 ? n.toFixed(0) : n.toFixed(2);
}

function kpiBody(rows: KpiResult[]): (string)[][] {
  return rows.map((r) => [
    r.name,
    fmt(r.baseline),
    fmt(r.current),
    fmt(r.delta),
    `${(r.growth * 100).toFixed(1)}%`,
    r.criteria ?? "-",
    r.remark,
  ]);
}

function lastY(doc: jsPDF): number {
  const t = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable;
  return t ? t.finalY : MARGIN;
}

function kpiTable(doc: jsPDF, title: string, rows: KpiResult[], startY: number): number {
  if (rows.length === 0) return startY;
  autoTable(doc, {
    startY,
    head: [[title, "Before", "After", "Delta", "Growth", "Kriteria", "Status"]],
    body: kpiBody(rows),
    margin: { left: MARGIN, right: MARGIN },
    styles: { fontSize: 8, cellPadding: 1.5 },
    headStyles: { fillColor: [30, 41, 59], textColor: 255, fontSize: 8 },
    columnStyles: {
      0: { cellWidth: 44 },
      1: { halign: "right" },
      2: { halign: "right" },
      3: { halign: "right" },
      4: { halign: "right" },
    },
    didParseCell: (data) => {
      if (data.section === "body" && data.column.index === 6) {
        const remark = data.cell.raw as KpiResult["remark"];
        const fill = STATUS_FILL[remark];
        if (fill) data.cell.styles.fillColor = fill;
      }
    },
  });
  return lastY(doc) + 6;
}

/** Tata letak grid gambar grafik; pecah halaman bila perlu. */
function placeImages(doc: jsPDF, heading: string, images: PngImage[], startY: number): number {
  if (images.length === 0) return startY;

  let y = startY;
  ensureSpace(doc, y, 10);
  if (y + 10 > PAGE_H - MARGIN) {
    doc.addPage();
    y = MARGIN;
  }
  doc.setFontSize(11);
  doc.setTextColor(30, 41, 59);
  doc.text(heading, MARGIN, y);
  y += 4;

  const cols = 2;
  const gap = 6;
  const cellW = (CONTENT_W - gap * (cols - 1)) / cols;
  const cellH = (cellW * 380) / 640; // jaga rasio render off-screen

  let col = 0;
  for (const img of images) {
    if (y + cellH > PAGE_H - MARGIN) {
      doc.addPage();
      y = MARGIN;
      col = 0;
    }
    const x = MARGIN + col * (cellW + gap);
    doc.addImage(img.dataUrl, "PNG", x, y, cellW, cellH);
    col++;
    if (col >= cols) {
      col = 0;
      y += cellH + gap;
    }
  }
  if (col !== 0) y += cellH + gap;
  return y;
}

function ensureSpace(doc: jsPDF, y: number, needed: number): void {
  if (y + needed > PAGE_H - MARGIN) {
    doc.addPage();
  }
}

export interface BuildPdfInput {
  result: FlashReportResult;
  charts2G: ChartPanelDTO[];
  charts4G: ChartPanelDTO[];
}

/** Bangun & unduh PDF Flash Report untuk satu site. */
export async function exportPdf(input: BuildPdfInput): Promise<void> {
  const { result, charts2G, charts4G } = input;
  const doc = new jsPDF({ unit: "mm", format: "a4" });

  // Header
  doc.setFontSize(16);
  doc.setTextColor(15, 23, 42);
  doc.text(`FLASH REPORT — ${result.site}`, MARGIN, MARGIN + 4);

  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  const periodLine =
    `Before: ${result.before.dateStart}` +
    (result.before.dateEnd && result.before.dateEnd !== result.before.dateStart
      ? ` … ${result.before.dateEnd}`
      : "") +
    `   |   After: ${result.after.dateStart}` +
    (result.after.hours.length > 0 ? `   |   Jam: ${result.after.hours.join(", ")}` : "");
  doc.text(periodLine, MARGIN, MARGIN + 10);

  // Ringkasan naratif
  let y = MARGIN + 16;
  doc.setFontSize(9);
  doc.setTextColor(30, 41, 59);
  const narrative = doc.splitTextToSize(buildNarrative(result), CONTENT_W);
  doc.text(narrative, MARGIN, y);
  y += narrative.length * 4.4 + 4;

  // Tabel Increment
  y = kpiTable(doc, "INCREMENT 2G", result.kpi2G, y);
  y = kpiTable(doc, "INCREMENT 4G", result.kpi4G, y);

  // Grafik (render PNG off-screen lalu tempel)
  const imgs2G = await renderPanelsPng(charts2G);
  const imgs4G = await renderPanelsPng(charts4G);
  y = placeImages(doc, "Grafik 2G", imgs2G, y);
  y = placeImages(doc, "Grafik 4G", imgs4G, y);

  // Footer halaman
  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFontSize(7);
    doc.setTextColor(148, 163, 184);
    doc.text(
      `Flash Report ${result.site} — dibuat di browser (offline) — hal. ${i}/${pageCount}`,
      MARGIN,
      PAGE_H - 6,
    );
  }

  doc.save(`${reportBaseName(result.site, result.after.dateStart)}.pdf`);
}
