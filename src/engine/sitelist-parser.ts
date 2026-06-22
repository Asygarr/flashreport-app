/**
 * sitelist-parser: baca sheet `Sitelist` dan bangun Map kunci VLOOKUP → {floor, cover}.
 * Acuan: context.instructions.md Bagian 5.6 (kol A=Unik Table POI, H=Floor, I=Cover/POI).
 */
import * as XLSX from "xlsx";
import type { SitelistRow } from "./types.ts";
import { normalizeHeader } from "./meas-parser.ts";

export interface SitelistParseOptions {
  sheetName?: string;
}

/** Parse buffer Sitelist → Map(unikTablePOI → SitelistRow). */
export function parseSitelist(
  data: ArrayBuffer | Uint8Array,
  opts: SitelistParseOptions = {},
): Map<string, SitelistRow> {
  const wb = XLSX.read(data, { type: "array", cellDates: true });
  const sheetName =
    opts.sheetName ??
    wb.SheetNames.find((s) => /sitelist/i.test(s)) ??
    wb.SheetNames[0]!;
  const ws = wb.Sheets[sheetName];
  if (!ws) throw new Error(`Sheet '${sheetName}' tidak ditemukan di Sitelist.`);

  const matrix = XLSX.utils.sheet_to_json<unknown[]>(ws, {
    header: 1,
    raw: true,
    defval: null,
    blankrows: false,
  });

  const map = new Map<string, SitelistRow>();
  // baris 0 = header; data mulai baris 1. Kol A=0, H=7, I=8.
  for (let i = 1; i < matrix.length; i++) {
    const arr = matrix[i] ?? [];
    const key = normalizeHeader(arr[0]);
    if (!key) continue;
    map.set(key, {
      unikTablePOI: key,
      floor: normalizeHeader(arr[7]),
      coverPOI: normalizeHeader(arr[8]),
    });
  }
  return map;
}
