/**
 * protocol: tipe pesan yang dibagi antara UI (main thread) dan Web Worker engine.
 * Worker menyimpan state hasil parse di memorinya; UI hanya mengirim file + parameter
 * dan menerima metadata ringkas / hasil + opsi grafik (semua serializable).
 */
import type { CellSize, EChartsOption, FlashReportResult, SystemType } from "../engine/index.ts";

export type { CellSize } from "../engine/index.ts";

/** Deskriptor file mentah yang dikirim ke worker. */
export interface RawFile {
  name: string;
  /** isi file (ArrayBuffer dipindahkan/transfer ke worker). */
  buffer: ArrayBuffer;
}

/** Metadata ringkas hasil load (untuk mengisi form periode & pilihan site). */
export interface LoadedMeta {
  systems: SystemType[];
  sites: string[];
  /** tanggal unik (YYYY-MM-DD) terurut, gabungan semua sistem. */
  dates: string[];
  /** jam unik ("HH") terurut. */
  hours: string[];
  /** jam ("HH") yang tersedia per tanggal (untuk menampilkan jam After sesuai data meas). */
  hoursByDate: Record<string, string[]>;
  /** ringkasan jumlah baris per sistem. */
  counts: Partial<Record<SystemType, number>>;
  /** cell size yang tersedia per site (urut MACRO → iMACRO → MICRO) — default filter grafik. */
  siteCellSizes: Record<string, CellSize[]>;
  /** peringatan (mis. 5G belum didukung engine, file tak dikenali). */
  warnings: string[];
}

/** Satu panel grafik yang dikirim balik ke UI (option ECharts murni JSON). */
export interface ChartPanelDTO {
  title: string;
  type: "line" | "area" | "bar";
  hasData: boolean;
  option: EChartsOption;
}

export interface RunResult {
  result: FlashReportResult;
  charts2G: ChartPanelDTO[];
  charts4G: ChartPanelDTO[];
}

/** Periode dari UI (dipakai untuk Before dan After). */
export interface PeriodInput {
  dateStart: string; // YYYY-MM-DD
  dateEnd: string; // YYYY-MM-DD
  hours: string[]; // "HH"
}

// ---- Pesan UI → Worker ----
export type WorkerIn =
  | { type: "load"; files: RawFile[]; sitelist?: RawFile }
  | {
      type: "run";
      site: string;
      before: PeriodInput;
      after: PeriodInput;
      /** filter cell size grafik; undefined = semua. */
      cellSizes?: CellSize[];
    };

// ---- Pesan Worker → UI ----
export type WorkerOut =
  | { type: "loaded"; meta: LoadedMeta }
  | { type: "result"; data: RunResult }
  | { type: "error"; message: string };
