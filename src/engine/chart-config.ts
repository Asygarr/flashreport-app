/**
 * chart-config: katalog panel grafik (port dari `_extract/CHARTS.txt`) +
 * registry accessor KPI yang sudah terverifikasi pada Fase 1.
 *
 * Catatan kepatuhan: hanya KPI dengan pemetaan kolom terverifikasi yang diberi
 * `kpiKey`. Panel KPI yang counter mentahnya belum dipetakan dibiarkan
 * `kpiKey: null` (render placeholder) agar tidak menghasilkan angka keliru.
 * Acuan: context.instructions.md Bagian 6 & 8.
 */
import type { ComputedRow, SystemType } from "./types.ts";
import type { KpiDef } from "./increment-engine.ts";
import { n } from "./excel-fns.ts";

export type ChartType = "line" | "area" | "bar";

/** Definisi satu panel grafik. */
export interface PanelDef {
  /** indeks panel sesuai CHARTS.txt (untuk telusur balik). */
  index: number;
  title: string;
  type: ChartType;
  /** kunci accessor KPI di `KPI_ACCESSORS`; null = belum dipetakan. */
  kpiKey: string | null;
  /**
   * Penanda panel placeholder grup "DL PRB Sec-N" yang di-expand dinamis saat build
   * menjadi satu panel per sektor nyata (seri per band). Lihat plan 07 §3.3.
   */
  prbSector?: boolean;
}

const raw = (r: ComputedRow, letter: string): number => n(r.raw[letter]);

export const KPI_ACCESSORS: Record<string, KpiDef> = {
  // ---- 2G ----
  "2G_AVAIL": { name: "Availability (%)", kind: "rate", higherBetter: true, criteriaBased: true, num: (r) => raw(r, "AY"), den: (r) => raw(r, "AZ") },
  "2G_TRAFFIC": { name: "TCH Traffic (Erl)", kind: "sum", higherBetter: true, criteriaBased: false, value: (r) => r.traffic },
  "2G_PAYLOAD": { name: "Payload (GB)", kind: "sum", higherBetter: true, criteriaBased: false, value: (r) => r.payload },
  "2G_SDSR": { name: "SDSR (%)", kind: "rate", higherBetter: true, criteriaBased: true, num: (r) => raw(r, "BG"), den: (r) => raw(r, "BH") },
  "2G_TCH_BLOCK": { name: "TCH Block (%)", kind: "rate", higherBetter: false, criteriaBased: true, num: (r) => raw(r, "BC"), den: (r) => raw(r, "BD") },
  "2G_TBF_DL": { name: "TBF DL (%)", kind: "rate", higherBetter: true, criteriaBased: true, num: (r) => raw(r, "BI"), den: (r) => raw(r, "BJ") },
  "2G_TBF_COMP": { name: "TBF Comp (%)", kind: "rate", higherBetter: true, criteriaBased: true, num: (r) => raw(r, "BK"), den: (r) => raw(r, "BL") },
  "2G_ACCES": { name: "Accessibility (%)", kind: "avg", higherBetter: true, criteriaBased: false, value: (r) => r.accessibility },
  "2G_RETAIN": { name: "Retainability (%)", kind: "avg", higherBetter: true, criteriaBased: false, value: (r) => r.retainability },
  // ---- 4G ----
  "4G_AVAIL": { name: "Availability (%)", kind: "rate", higherBetter: true, criteriaBased: true, num: (r) => raw(r, "AI"), den: (r) => raw(r, "AJ") },
  "4G_PAYLOAD": { name: "Payload (GB)", kind: "sum", higherBetter: true, criteriaBased: false, value: (r) => r.payload },
  "4G_TRAFFIC": { name: "Traffic VoLTE (Erl)", kind: "sum", higherBetter: true, criteriaBased: false, value: (r) => r.traffic },
  "4G_RRC_SR": { name: "RRC SR (%)", kind: "rate", higherBetter: true, criteriaBased: true, num: (r) => raw(r, "AL"), den: (r) => raw(r, "AM") },
  "4G_ERAB_SR": { name: "E-Rab SR (%)", kind: "rate", higherBetter: true, criteriaBased: true, num: (r) => raw(r, "AO"), den: (r) => raw(r, "AP") },
  "4G_CSSR": { name: "CSSR (%)", kind: "rate", higherBetter: true, criteriaBased: true, num: (r) => raw(r, "AR"), den: (r) => raw(r, "AS") },
  "4G_ERAB_DROP": { name: "Erab Drop (%)", kind: "rate", higherBetter: false, criteriaBased: true, num: (r) => raw(r, "AU"), den: (r) => raw(r, "AV") },
  "4G_ACCES": { name: "Accessibility (%)", kind: "avg", higherBetter: true, criteriaBased: false, value: (r) => r.accessibility },
  "4G_RETAIN": { name: "Retainability (%)", kind: "avg", higherBetter: true, criteriaBased: false, value: (r) => r.retainability },
};

/** Panel Graph_2G (18) — port dari CHARTS.txt. */
export const PANELS_2G: PanelDef[] = [
  { index: 0, title: "Cell Availability (%)", type: "line", kpiKey: "2G_AVAIL" },
  { index: 1, title: "TCH Traffic (Erl)", type: "line", kpiKey: "2G_TRAFFIC" },
  { index: 2, title: "Payload (MB)", type: "area", kpiKey: "2G_PAYLOAD" },
  { index: 3, title: "SDSR (%)", type: "line", kpiKey: "2G_SDSR" },
  { index: 4, title: "SDCCH Block ( % )", type: "line", kpiKey: null },
  { index: 5, title: "TCH Block ( % )", type: "line", kpiKey: "2G_TCH_BLOCK" },
  { index: 6, title: "TCH Drop ( % )", type: "line", kpiKey: null },
  { index: 7, title: "HOSR ( % )", type: "line", kpiKey: null },
  { index: 8, title: "TBF DL Establish SR ( % )", type: "line", kpiKey: "2G_TBF_DL" },
  { index: 9, title: "TBF UL Establish SR ( % )", type: "line", kpiKey: null },
  { index: 10, title: "TBF Completion SR ( % )", type: "line", kpiKey: "2G_TBF_COMP" },
  { index: 11, title: "ICM Interference ( % )", type: "line", kpiKey: null },
  { index: 12, title: "GPRS DL Throughput ( Kbps )", type: "line", kpiKey: null },
  { index: 13, title: "EDGE DL Throughput ( Kbps )", type: "line", kpiKey: null },
  { index: 14, title: "Fastreturn to LTE", type: "line", kpiKey: null },
  { index: 15, title: "SD to TCH (%)", type: "line", kpiKey: null },
  { index: 16, title: "Fastreturn to 3G", type: "line", kpiKey: null },
  { index: 17, title: "2G Packet Loss (%)", type: "line", kpiKey: null },
];

/** Panel Graph_4G (46) — port dari CHARTS.txt. */
export const PANELS_4G: PanelDef[] = [
  { index: 0, title: "Average CPU Utilization Rate (%)", type: "line", kpiKey: null },
  { index: 1, title: "Cell Availability (%)", type: "line", kpiKey: "4G_AVAIL" },
  { index: 2, title: "Max Number of RRC User (#)", type: "line", kpiKey: null },
  { index: 3, title: "Total Cell Payload (GB)", type: "area", kpiKey: "4G_PAYLOAD" },
  { index: 4, title: "S1 SR (%)", type: "line", kpiKey: null },
  { index: 5, title: "PRB DL Utilization (%)", type: "line", kpiKey: null },
  { index: 6, title: "PRB UL Utilization (%)", type: "line", kpiKey: null },
  { index: 7, title: "RRC Setup SR (%)", type: "line", kpiKey: "4G_RRC_SR" },
  { index: 8, title: "E-Rab Setup SR (%)", type: "line", kpiKey: "4G_ERAB_SR" },
  { index: 9, title: "CSSR (%)", type: "line", kpiKey: "4G_CSSR" },
  { index: 10, title: "CSFB (%)", type: "line", kpiKey: null },
  { index: 11, title: "Service Drop (%)", type: "line", kpiKey: null },
  { index: 12, title: "Erab_Drop (%)", type: "line", kpiKey: "4G_ERAB_DROP" },
  { index: 13, title: "IFHO (%)", type: "line", kpiKey: null },
  { index: 14, title: "Total Payload CA", type: "line", kpiKey: null },
  { index: 15, title: "Avg. CQI (#)", type: "line", kpiKey: null },
  { index: 16, title: "Spectrum Eficiency (bits/s-Hz)", type: "line", kpiKey: null },
  { index: 17, title: "Average NI of Carrier (dBm)", type: "line", kpiKey: null },
  { index: 18, title: "Number of Re-Direction Request to GSM (#)", type: "line", kpiKey: null },
  // Placeholder grup PRB DL per-sektor: di-expand dinamis (DL PRB Sec-<sector>, seri per band).
  { index: 19, title: "DL PRB Sec-N", type: "line", kpiKey: null, prbSector: true },
  { index: 22, title: "Number of Re-Direction Request to GSM (#)", type: "line", kpiKey: null },
  { index: 23, title: "Average NI of Carrier (dBm)", type: "line", kpiKey: null },
  { index: 24, title: "User DL Thp (Mbps)", type: "line", kpiKey: null },
  { index: 25, title: "User UL Thp (Mbps)", type: "line", kpiKey: null },
  { index: 26, title: "Peak CPU Utilization Rate (%)", type: "line", kpiKey: null },
  { index: 27, title: "4G Payload (GB)", type: "line", kpiKey: null },
  { index: 28, title: "DL Modulation Usage (%)", type: "line", kpiKey: null },
  { index: 29, title: "Accesbility (%)", type: "line", kpiKey: "4G_ACCES" },
  { index: 30, title: "Total Payload (GB)", type: "area", kpiKey: null },
  { index: 31, title: "Max Number of RRC User (#)", type: "line", kpiKey: null },
  { index: 32, title: "Avail, S1 Signaling & Erab Drop (%)", type: "line", kpiKey: null },
  { index: 33, title: "Spectrum Eficiency (bits/s-Hz)", type: "line", kpiKey: null },
  { index: 34, title: "User Throughput (Mbps)", type: "line", kpiKey: null },
  { index: 35, title: "PRB Utilization (%)", type: "line", kpiKey: null },
  { index: 36, title: "Mobility (%)", type: "line", kpiKey: null },
  { index: 37, title: "CSSR (%)", type: "line", kpiKey: null },
  { index: 38, title: "Service Drop (%)", type: "line", kpiKey: null },
  { index: 39, title: "Avg. CQI (#)", type: "line", kpiKey: null },
  { index: 40, title: "RRC Setup SR (%)", type: "line", kpiKey: null },
  { index: 41, title: "CSFB (%)", type: "line", kpiKey: null },
  { index: 42, title: "PRB UL Utilization (%)", type: "line", kpiKey: null },
  { index: 43, title: "Peak CPU Utilization Rate (%)", type: "line", kpiKey: null },
  { index: 44, title: "Average CPU Utilization Rate (%)", type: "line", kpiKey: null },
  { index: 45, title: "Average Cell RSSI (dBm)", type: "line", kpiKey: null },
];

/** Panel Graph_5G (20) — port dari CHARTS.txt. (accessor 5G belum dibuat di Fase 1) */
export const PANELS_5G: PanelDef[] = [
  { index: 0, title: "Cell Availability (%)", type: "line", kpiKey: null },
  { index: 1, title: "Intra Handover SR (%)", type: "line", kpiKey: null },
  { index: 2, title: "PRB DL Utilization (%)", type: "line", kpiKey: null },
  { index: 3, title: "SN Setup Success Rate (%)", type: "line", kpiKey: null },
  { index: 4, title: "Max Number of RRC User (#)", type: "line", kpiKey: null },
  { index: 5, title: "PRB UL Utilization (%)", type: "line", kpiKey: null },
  { index: 6, title: "Total_Payload(GB)", type: "area", kpiKey: null },
  { index: 7, title: "NR Retainability (%)", type: "line", kpiKey: null },
  { index: 8, title: "Avg. CQI (#)", type: "line", kpiKey: null },
  { index: 9, title: "Inter Handover SR (%)", type: "line", kpiKey: null },
  { index: 10, title: "Spectrum Eficiency (bps/Hz)", type: "line", kpiKey: null },
  { index: 11, title: "User DL Thp (Mbps)", type: "line", kpiKey: null },
  { index: 12, title: "User UL Thp (Mbps)", type: "line", kpiKey: null },
  { index: 13, title: "Uplink Interference (dBm)", type: "line", kpiKey: null },
  { index: 14, title: "Payload UL (GB)", type: "area", kpiKey: null },
  { index: 15, title: "Payload DL (GB)", type: "area", kpiKey: null },
  { index: 16, title: "Active User Number (#)", type: "line", kpiKey: null },
  { index: 17, title: "TA", type: "bar", kpiKey: null },
  { index: 18, title: "Cell DL Thp (Mbps)", type: "line", kpiKey: null },
  { index: 19, title: "Cell UL Thp (Mbps)", type: "line", kpiKey: null },
];

/** Panel Graph_All (5) — gabungan lintas sistem (butuh R_All, di luar scope Fase 2 ini). */
export const PANELS_ALL: PanelDef[] = [
  { index: 0, title: "Accesbility (%)", type: "line", kpiKey: null },
  { index: 1, title: "Retainability (%)", type: "line", kpiKey: null },
  { index: 2, title: "Payload (GB)", type: "line", kpiKey: null },
  { index: 3, title: "Payload (GB)", type: "area", kpiKey: null },
  { index: 4, title: "Payload (GB)", type: "area", kpiKey: null },
];

/** Ambil katalog panel untuk satu sistem. */
export function panelsFor(system: SystemType): PanelDef[] {
  if (system === "2G") return PANELS_2G;
  if (system === "4G") return PANELS_4G;
  return PANELS_5G;
}

/** Judul header grup grafik: "<SiteId> - <2G/4G/5G> KEY PERFORMANCE INDICATOR". */
export function groupTitle(siteId: string, system: SystemType): string {
  return `${siteId} - ${system} KEY PERFORMANCE INDICATOR`;
}
