/**
 * Replikasi fungsi Excel yang dipakai workbook Flash Report.
 * Semua mengikuti semantik Excel ID (lihat context.instructions.md Bagian 4).
 */

/** Konversi nilai apa pun ke string seperti Excel (number/bool/Date → teks). */
export function s(v: unknown): string {
  if (v === null || v === undefined) return "";
  if (v instanceof Date) return v.toISOString();
  return String(v);
}

/** Konversi ke number; non-numerik → 0 (perilaku aman engine). */
export function n(v: unknown): number {
  if (typeof v === "number") return v;
  if (typeof v === "string") {
    const t = v.trim().replace(/%$/, "");
    const p = Number(t);
    return Number.isFinite(p) ? p : 0;
  }
  return 0;
}

/** LEFT(text, [num]) — num default 1. */
export function left(text: unknown, num = 1): string {
  const str = s(text);
  return str.slice(0, Math.max(0, num));
}

/** RIGHT(text, [num]) — num default 1. */
export function right(text: unknown, num = 1): string {
  const str = s(text);
  if (num <= 0) return "";
  return str.slice(Math.max(0, str.length - num));
}

/** MID(text, start, len) — start 1-based seperti Excel. */
export function mid(text: unknown, start: number, len: number): string {
  const str = s(text);
  if (start < 1) return "";
  return str.slice(start - 1, start - 1 + len);
}

/** LEN(text). */
export function len(text: unknown): number {
  return s(text).length;
}

/**
 * IFERROR(value, fallback): jalankan fn; jika melempar, NaN, atau Infinity → fallback.
 */
export function ifError<T>(fn: () => T, fallback: T): T {
  try {
    const v = fn();
    if (typeof v === "number" && !Number.isFinite(v)) return fallback;
    return v;
  } catch {
    return fallback;
  }
}

/** AVERAGE(...nums) — mengabaikan argumen non-angka (seperti Excel). */
export function average(...nums: number[]): number {
  const vals = nums.filter((x) => typeof x === "number" && Number.isFinite(x));
  if (vals.length === 0) return 0;
  return vals.reduce((a, b) => a + b, 0) / vals.length;
}

/** SUM(...nums). */
export function sum(...nums: number[]): number {
  return nums.reduce((a, b) => a + (Number.isFinite(b) ? b : 0), 0);
}

/** ROUND(num, digits) — pembulatan half-away-from-zero seperti Excel. */
export function round(num: number, digits = 0): number {
  if (!Number.isFinite(num)) return num;
  const f = Math.pow(10, digits);
  const x = num * f;
  const r = Math.sign(x) * Math.round(Math.abs(x));
  return r / f;
}

const PAD = "00";
function pad2(x: number): string {
  return (PAD + x).slice(-2);
}

/** TEXT(date, "dd/mm/yy"). */
export function textDate(d: Date | null): string {
  if (!d || Number.isNaN(d.getTime())) return "";
  const dd = pad2(d.getDate());
  const mm = pad2(d.getMonth() + 1);
  const yy = pad2(d.getFullYear() % 100);
  return `${dd}/${mm}/${yy}`;
}

/** TEXT(date, "HH:mm"). */
export function textTime(d: Date | null): string {
  if (!d || Number.isNaN(d.getTime())) return "";
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

/**
 * VLOOKUP(key, table, returnField) dengan exact match (range_lookup=FALSE).
 * `table` = Map kunci → baris; mengembalikan undefined jika tidak ada (caller pakai ifError).
 */
export function vlookup<T>(
  key: string,
  table: Map<string, T>,
): T | undefined {
  return table.get(key);
}

/** Rasio aman num/denum: meniru `IF(num>0, num/denum, 0)` lalu IFERROR→0. */
export function safeRatio(num: number, denum: number): number {
  if (!(num > 0)) return 0;
  if (!Number.isFinite(denum) || denum === 0) return 0;
  return num / denum;
}
