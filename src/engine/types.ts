/**
 * Tipe data inti engine Flash Report (Fase 1).
 * Acuan: .github/instructions/context.instructions.md Bagian 4 & 5.
 */

export type SystemType = "2G" | "4G" | "5G";

/** Kategori cell size (kolom F `macroMicro`) — dasar filter grafik (plan 07). */
export type CellSize = "MACRO" | "iMACRO" | "MICRO";

export type Remark = "IMPROVED" | "DEGRADED" | "MAINTAIN";
export type StatusIcon = "🟢" | "🟡" | "🔴";

/** Baris meas mentah: peta header(ternormalisasi) → nilai. */
export type MeasRow = Record<string, unknown>;

/** Tabel meas hasil parse. */
export interface MeasTable {
  system: SystemType;
  /** Header asli (sesudah normalisasi). */
  headers: string[];
  rows: MeasRow[];
}

/** Satu baris Sitelist (untuk VLOOKUP Floor/Cover). */
export interface SitelistRow {
  unikTablePOI: string; // kol A — kunci VLOOKUP
  floor: string; // kol H
  coverPOI: string; // kol I
}

/** Baris terhitung (kolom biru A–P) untuk R_2G / R_4G. */
export interface ComputedRow {
  system: SystemType;
  siteId: string; // A
  neidSector: string; // B
  unikPOI: string; // C
  sector: string; // D
  band: string; // E
  macroMicro: string; // F
  date: string; // G (dd/mm/yy)
  time: string; // H (HH:mm)
  key: string; // I
  floor: string; // J
  cover: string; // K
  availability: number; // L (%)
  accessibility: number; // M (%)
  retainability: number; // N (%)
  payload: number; // O (GB)
  traffic: number; // P
  /** datetime asli dari Begin Time (untuk filter periode). */
  beginTime: Date | null;
  /** akses ke nilai counter mentah (untuk agregasi Σnum/Σdenum). */
  raw: MeasRow;
}

/** Periode Before/After: tanggal + himpunan jam (jam Before == jam After). */
export interface Period {
  /** rentang tanggal inklusif untuk filter (YYYY-MM-DD). */
  dateStart: string;
  dateEnd: string;
  /** daftar jam "HH" yang diikutkan; kosong = semua jam. */
  hours: string[];
}

export interface KpiResult {
  category: SystemType | "SUMMARY";
  name: string;
  baseline: number; // O (Before)
  current: number; // P (After)
  delta: number; // Q = P-O
  growth: number; // R (%)
  criteria?: string; // U (C1..C5) bila tipe kriteria
  remark: Remark; // S
  icon: StatusIcon;
}

export interface FlashReportResult {
  site: string;
  before: Period;
  after: Period;
  kpi2G: KpiResult[];
  kpi4G: KpiResult[];
  kpi5G?: KpiResult[];
  summary: KpiResult[];
  rows2G: ComputedRow[];
  rows4G: ComputedRow[];
}
