/**
 * xlsx: ekspor tabel KPI/Increment ke file .xlsx (SheetJS), opsional pada Fase 4.
 * Acuan: plan 04 §2.4.
 */
import * as XLSX from "xlsx";
import type { FlashReportResult, KpiResult } from "../engine/index.ts";
import { downloadBlob } from "./download.ts";
import { reportBaseName } from "./filename.ts";

const HEADER = ["KPI", "Before", "After", "Delta", "Growth %", "Kriteria", "Status"];

function kpiSheet(rows: KpiResult[]): XLSX.WorkSheet {
  const aoa: (string | number)[][] = [HEADER];
  for (const r of rows) {
    aoa.push([
      r.name,
      round(r.baseline),
      round(r.current),
      round(r.delta),
      round(r.growth * 100),
      r.criteria ?? "",
      r.remark,
    ]);
  }
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  ws["!cols"] = [{ wch: 26 }, { wch: 12 }, { wch: 12 }, { wch: 12 }, { wch: 12 }, { wch: 12 }, { wch: 12 }];
  return ws;
}

function round(n: number): number {
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : 0;
}

/** Bangun & unduh workbook berisi Increment 2G/4G. */
export function exportXlsx(result: FlashReportResult): void {
  const wb = XLSX.utils.book_new();
  if (result.kpi2G.length > 0) {
    XLSX.utils.book_append_sheet(wb, kpiSheet(result.kpi2G), "Increment 2G");
  }
  if (result.kpi4G.length > 0) {
    XLSX.utils.book_append_sheet(wb, kpiSheet(result.kpi4G), "Increment 4G");
  }
  if (wb.SheetNames.length === 0) {
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([["Tidak ada data KPI"]]), "Info");
  }

  const out = XLSX.write(wb, { type: "array", bookType: "xlsx" }) as ArrayBuffer;
  const blob = new Blob([out], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  downloadBlob(blob, `${reportBaseName(result.site, result.after.dateStart)}.xlsx`);
}
