/**
 * meas-parser: baca file meas (.xlsx) sheet `Sheet0` dan petakan setiap baris ke
 * map "huruf kolom R_*" → nilai. Penempelan meas bersifat positional mulai kolom R
 * (kolom ke-18), jadi meas index ke-i menempati kolom R_* = colLetter(18 + i).
 * Pendekatan ini mereplikasi referensi formula Excel (mis. AC2, AY2) secara persis.
 *
 * Acuan: context.instructions.md Bagian 3.
 */
import * as XLSX from "xlsx";
import type { MeasTable, SystemType } from "./types.ts";

const FIRST_DATA_COL = 18; // kolom 'R'

/** Konversi nomor kolom (1-based) ke huruf Excel (1→A, 27→AA). */
export function colLetter(num: number): string {
  let s = "";
  let n = num;
  while (n > 0) {
    const rem = (n - 1) % 26;
    s = String.fromCharCode(65 + rem) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

/** Normalisasi teks header: buang NBSP/karakter kontrol & rapikan spasi. */
export function normalizeHeader(h: unknown): string {
  return String(h ?? "")
    .replace(/\u00a0/g, " ")
    .replace(/[\u0000-\u001f]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Deteksi tipe sistem dari nama file / header. */
export function detectSystem(fileName: string, headers: string[]): SystemType {
  const f = fileName.toLowerCase();
  if (/2g/.test(f)) return "2G";
  if (/5g|nr/.test(f)) return "5G";
  if (/4g|lte|fdd|tdd/.test(f)) return "4G";
  const joined = headers.join(" ").toLowerCase();
  if (joined.includes("e-utran") || joined.includes("erab") || joined.includes("rrc")) return "4G";
  if (joined.includes("tch") || joined.includes("sdcch")) return "2G";
  return "4G";
}

/** Parse nilai Begin Time menjadi Date (menerima Date, serial Excel, atau string). */
export function parseBeginTime(v: unknown): Date | null {
  if (v instanceof Date) return Number.isNaN(v.getTime()) ? null : v;
  if (typeof v === "number") {
    // serial Excel → ms epoch (epoch 1899-12-30)
    const ms = Math.round((v - 25569) * 86400 * 1000);
    const d = new Date(ms);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  if (typeof v === "string" && v.trim()) {
    const d = new Date(v.replace(" ", "T"));
    return Number.isNaN(d.getTime()) ? null : d;
  }
  return null;
}

export interface ParseOptions {
  /** Override deteksi sistem. */
  system?: SystemType;
  /** Nama sheet (default 'Sheet0'). */
  sheetName?: string;
  /** Nama file (untuk deteksi sistem). */
  fileName?: string;
}

/**
 * Parse buffer/ArrayBuffer meas → MeasTable.
 * `rows[i]` = map huruf kolom R_* → nilai (mis. row["AC"], row["R"]).
 */
export function parseMeas(
  data: ArrayBuffer | Uint8Array,
  opts: ParseOptions = {},
): MeasTable {
  const wb = XLSX.read(data, { type: "array", cellDates: true });
  const sheetName = opts.sheetName ?? "Sheet0";
  const ws = wb.Sheets[sheetName] ?? wb.Sheets[wb.SheetNames[0]!];
  if (!ws) throw new Error(`Sheet '${sheetName}' tidak ditemukan di file meas.`);

  const matrix = XLSX.utils.sheet_to_json<unknown[]>(ws, {
    header: 1,
    raw: true,
    defval: null,
    blankrows: false,
  });
  if (matrix.length === 0) throw new Error("File meas kosong.");

  const rawHeaders = (matrix[0] ?? []).map(normalizeHeader);
  const headers = rawHeaders.map((h, i) => h || `col_${colLetter(FIRST_DATA_COL + i)}`);
  const system = opts.system ?? detectSystem(opts.fileName ?? "", headers);

  const rows = matrix.slice(1).map((arr) => {
    const row: Record<string, unknown> = {};
    for (let i = 0; i < arr.length; i++) {
      const letter = colLetter(FIRST_DATA_COL + i);
      row[letter] = arr[i] ?? null;
      // simpan juga akses berbasis nama header (untuk debugging / ketahanan)
      const hdr = headers[i];
      if (hdr) row[`@${hdr}`] = arr[i] ?? null;
    }
    return row;
  });

  return { system, headers, rows };
}
