/**
 * compute-rows: replikasi kolom biru A–P pada sheet R_2G / R_4G.
 * Referensi sel mengikuti huruf kolom R_* (sama dengan formula Excel).
 *
 * Acuan: context.instructions.md Bagian 4 (rumus terverifikasi).
 */
import type { ComputedRow, MeasRow, SitelistRow, SystemType } from "./types.ts";
import { parseBeginTime } from "./meas-parser.ts";
import {
  ifError,
  left,
  len,
  mid,
  n,
  right,
  s,
  safeRatio,
  sum,
  textDate,
  textTime,
  vlookup,
} from "./excel-fns.ts";

/** Ambil nilai sel berdasarkan huruf kolom R_*. */
function cell(row: MeasRow, letter: string): unknown {
  return row[letter] ?? null;
}

/** SiteId: 6 char dari NodeB/Managed Element, dengan penanganan prefix '-'/'_'. */
function computeSiteId(src: string): string {
  const firstTwoLast = right(left(src, 2), 1);
  if (firstTwoLast === "-" || firstTwoLast === "_") {
    return left(right(src, len(src) - 2), 6);
  }
  return left(src, 6);
}

/** Sektor 2G dari BTS Name (kol AB). */
function sector2G(ab: string): string {
  // =IF(LEFT(RIGHT(AB,2))="0",RIGHT(AB),RIGHT(AB,2))
  return left(right(ab, 2), 1) === "0" ? right(ab, 1) : right(ab, 2);
}

/** Sektor 4G dari Cell Name (kol AB) dengan penanganan VL/VR. */
function sector4G(ab: string): string {
  const r4 = left(right(ab, 4), 2);
  if (r4 === "VL" || r4 === "VR") return left(right(ab, 2), 1);
  return left(right(ab, 2), 1) === "0" ? right(ab, 1) : right(ab, 2);
}

/** Band 2G: cek MID(AB,...) → D=DCS, G=GSM. */
function band2G(ab: string): string {
  const probe =
    mid(ab, 2, 1) === "_"
      ? mid(ab, 10, 1)
      : mid(ab, 2, 1) === "-"
        ? mid(ab, 10, 1)
        : mid(ab, 8, 1);
  if (probe === "D") return "DCS";
  if (probe === "G") return "GSM";
  return "check";
}

/** Band 4G dari B(neid) & cellId(AE). */
function band4G(b: string, ae: string): string {
  if (mid(b, 8, 1) === "V") return "L2300 F3";
  const last = right(ae, 1);
  const map: Record<string, string> = {
    "1": "L1800",
    "2": "L900",
    "3": "L2100",
    "4": "L2300 F1",
    "5": "L2300 F2",
  };
  return map[last] ?? "";
}

/** Macro/Micro: dari LEFT(RIGHT(AB,4),1). */
function macroMicro(ab: string, is4G: boolean): string {
  const c = left(right(ab, 4), 1);
  if (c === "E") return "iMACRO";
  if (c === "I") return "MICRO";
  if (is4G && c === "Q") return "MICRO";
  return "MACRO";
}

/** NEID-Sector. */
function neidSector(siteId: string, ab: string, is4G: boolean): string {
  const code = left(right(ab, 4), 2);
  const sec = is4G ? sector4G(ab) : right(ab, 1);
  return siteId + code + sec;
}

export interface ComputeContext {
  sitelist?: Map<string, SitelistRow>;
}

/** Hitung satu baris R_2G. */
export function computeRow2G(row: MeasRow, ctx: ComputeContext = {}): ComputedRow {
  const ab = s(cell(row, "AB")); // BTS Name
  const ac = s(cell(row, "AC")); // NodeB Name
  const beginRaw = cell(row, "R"); // Begin Time
  const beginTime = parseBeginTime(beginRaw);

  const siteId = computeSiteId(ac);
  const sector = sector2G(ab);
  const macro = macroMicro(ab, false);
  const unikPOI = `${siteId}_${sector}_${macro}`;
  const date = textDate(beginTime);
  const time = textTime(beginTime);

  const sl = ctx.sitelist ? vlookup(unikPOI, ctx.sitelist) : undefined;

  // L Availability = IFERROR(IF(AY>0,AY/AZ,0),0)*100  (AY=Num, AZ=Denum TCH Avail)
  const availability = safeRatio(n(cell(row, "AY")), n(cell(row, "AZ"))) * 100;

  // M Accessibility = AVERAGE(SDSR=BG/BH, TBF_DL=BI/BJ, 100% - TCH_Block=BC/BD)
  const sdsr = safeRatio(n(cell(row, "BG")), n(cell(row, "BH")));
  const tbfDl = safeRatio(n(cell(row, "BI")), n(cell(row, "BJ")));
  const tchBlock = safeRatio(n(cell(row, "BC")), n(cell(row, "BD")));
  const accessibility = ((sdsr + tbfDl + (1 - tchBlock)) / 3) * 100;

  // N Retainability = IFERROR(IF(BK>0,BK/BL,0),0) (TBF Comp)  — disajikan sebagai %
  const retainability = safeRatio(n(cell(row, "BK")), n(cell(row, "BL"))) * 100;

  // O Payload = SUM(AO:AP)/1024  (GPRS+EDGE MB → GB)
  const payload = sum(n(cell(row, "AO")), n(cell(row, "AP"))) / 1024;

  // P Traffic = AN (TCH Traffic Erl)
  const traffic = n(cell(row, "AN"));

  return {
    system: "2G",
    siteId,
    neidSector: neidSector(siteId, ab, false),
    unikPOI,
    sector,
    band: band2G(ab),
    macroMicro: macro,
    date,
    time,
    key: `${siteId}-${date}-${time}`,
    floor: sl?.floor ?? "",
    cover: sl?.coverPOI ?? "",
    availability,
    accessibility,
    retainability,
    payload,
    traffic,
    beginTime,
    raw: row,
  };
}

/** Hitung satu baris R_4G. */
export function computeRow4G(row: MeasRow, ctx: ComputeContext = {}): ComputedRow {
  const x = s(cell(row, "X")); // Managed Element
  const ab = s(cell(row, "AB")); // E-UTRAN FDD Cell Name
  const ae = s(cell(row, "AE")); // cellId
  const beginTime = parseBeginTime(cell(row, "R"));

  const siteId = computeSiteId(x);
  const sector = sector4G(ab);
  const macro = macroMicro(ab, true);
  const unikPOI = `${siteId}_${sector}_${macro}`;
  const date = textDate(beginTime);
  const time = textTime(beginTime);
  const bVal = neidSector(siteId, ab, true);

  const sl = ctx.sitelist ? vlookup(unikPOI, ctx.sitelist) : undefined;

  // L Availability = IFERROR(AI/AJ*100,0)
  const availability = ifError(() => (n(cell(row, "AI")) / n(cell(row, "AJ"))) * 100, 0);

  // M Accessibility = (RRC + ERAB + CSSR)/3 ; tiap = IFERROR(num/denum*100,0)
  const rrc = ifError(() => (n(cell(row, "AL")) / n(cell(row, "AM"))) * 100, 0);
  const erab = ifError(() => (n(cell(row, "AO")) / n(cell(row, "AP"))) * 100, 0);
  const cssr = ifError(() => (n(cell(row, "AR")) / n(cell(row, "AS"))) * 100, 0);
  const accessibility = (rrc + erab + cssr) / 3;

  // N Retainability = 100 - IFERROR(AU/AV*100,0)  (100 - ERAB Drop)
  const retainability = 100 - ifError(() => (n(cell(row, "AU")) / n(cell(row, "AV"))) * 100, 0);

  // O Payload = AH/1028  (4G Payload MByte)
  const payload = n(cell(row, "AH")) / 1028;

  // P Traffic = EK (VoLTE Traffic Erl)
  const traffic = n(cell(row, "EK"));

  return {
    system: "4G",
    siteId,
    neidSector: bVal,
    unikPOI,
    sector,
    band: band4G(bVal, ae),
    macroMicro: macro,
    date,
    time,
    key: `${siteId}-${date}-${time}`,
    floor: sl?.floor ?? "",
    cover: sl?.coverPOI ?? "",
    availability,
    accessibility,
    retainability,
    payload,
    traffic,
    beginTime,
    raw: row,
  };
}

/** Hitung seluruh baris untuk satu sistem. */
export function computeRows(
  system: SystemType,
  rows: MeasRow[],
  ctx: ComputeContext = {},
): ComputedRow[] {
  const fn = system === "2G" ? computeRow2G : computeRow4G;
  return rows
    .filter((r) => r["R"] != null || r["AB"] != null || r["AC"] != null)
    .map((r) => fn(r, ctx));
}
