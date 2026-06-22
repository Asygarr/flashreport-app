/**
 * increment-engine: logika Before/After (INCREMENT).
 * Acuan: context.instructions.md Bagian 5 (paling kritikal).
 *
 * - Filter baris R_* per periode (rentang datetime, jam Before == jam After).
 * - Agregasi: SUM untuk traffic/payload; rate (%) sebagai Σnum/Σdenum; counter avg.
 * - Growth: dua tipe (sederhana higher-better, dan berbasis kriteria C1..C5).
 * - Status → ikon (🟢/🟡/🔴).
 */
import type { ComputedRow, KpiResult, Period, Remark, StatusIcon } from "./types.ts";
import { n, safeRatio } from "./excel-fns.ts";

/** Apakah baris masuk dalam periode (tanggal dalam rentang & jam termasuk). */
export function inPeriod(row: ComputedRow, p: Period): boolean {
  const d = row.beginTime;
  if (!d) return false;
  const ymd = toYMD(d);
  if (ymd < p.dateStart || ymd > p.dateEnd) return false;
  if (p.hours.length > 0) {
    const hh = String(d.getHours()).padStart(2, "0");
    if (!p.hours.includes(hh)) return false;
  }
  return true;
}

function toYMD(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate(),
  ).padStart(2, "0")}`;
}

export function filterByPeriod(rows: ComputedRow[], p: Period): ComputedRow[] {
  return rows.filter((r) => inPeriod(r, p));
}

// ---------- Agregasi KPI ----------

export type AggKind = "sum" | "avg" | "rate";

/** Definisi satu KPI: cara mengekstrak nilai dari baris + agregasi. */
export interface KpiDef {
  name: string;
  kind: AggKind;
  /** higher-is-better? (false untuk Block/Drop/ICM/PRB). */
  higherBetter: boolean;
  /** apakah KPI rate berbasis kriteria C1..C5 (Availability/SR/dst). */
  criteriaBased: boolean;
  /** untuk 'sum'/'avg': nilai per baris. */
  value?: (r: ComputedRow) => number;
  /** untuk 'rate': numerator & denominator per baris (Σnum/Σdenum). */
  num?: (r: ComputedRow) => number;
  den?: (r: ComputedRow) => number;
}

/** Agregasi sekumpulan baris untuk satu KPI → nilai tunggal. */
export function aggregate(rows: ComputedRow[], def: KpiDef): number {
  if (def.kind === "sum") {
    return rows.reduce((a, r) => a + (def.value!(r) || 0), 0);
  }
  if (def.kind === "avg") {
    if (rows.length === 0) return 0;
    return rows.reduce((a, r) => a + (def.value!(r) || 0), 0) / rows.length;
  }
  // rate: Σnum / Σdenum (×100 untuk persen)
  let sn = 0;
  let sd = 0;
  for (const r of rows) {
    sn += def.num!(r) || 0;
    sd += def.den!(r) || 0;
  }
  return safeRatio(sn, sd) * 100;
}

// ---------- Kriteria & Remark ----------

export type Criteria = "C1" | "C2" | "C3" | "C4" | "C5";

/** Tentukan kriteria dari baseline (%). lower-better memakai 100-baseline. */
export function criteriaOf(baselinePct: number, higherBetter: boolean): Criteria {
  const o = (higherBetter ? baselinePct : 100 - baselinePct) / 100; // ke pecahan
  if (o <= 0.9) return "C1";
  if (o <= 0.95) return "C2";
  if (o <= 0.97) return "C3";
  if (o <= 0.99) return "C4";
  return "C5";
}

const THRESHOLD: Record<Criteria, { up: number; down: number }> = {
  C1: { up: 0.2, down: 0.0 },
  C2: { up: 0.1, down: -0.02 },
  C3: { up: 0.05, down: -0.05 },
  C4: { up: 0.02, down: -0.1 },
  C5: { up: 0.0, down: -0.2 },
};

/** Remark untuk KPI berbasis kriteria. */
export function remarkCriteria(criteria: Criteria, growth: number): Remark {
  const t = THRESHOLD[criteria];
  if (growth > t.up) return "IMPROVED";
  if (growth < t.down) return "DEGRADED";
  return "MAINTAIN";
}

/** Remark untuk KPI sederhana (higher-better, ambang ±5%). */
export function remarkSimple(growth: number): Remark {
  if (growth > 0.05) return "IMPROVED";
  if (growth < -0.05) return "DEGRADED";
  return "MAINTAIN";
}

/** Remark untuk ringkasan gabungan (ambang ±2%). */
export function remarkSummary(growth: number): Remark {
  if (growth > 0.02) return "IMPROVED";
  if (growth < -0.02) return "DEGRADED";
  return "MAINTAIN";
}

export function iconOf(r: Remark): StatusIcon {
  return r === "IMPROVED" ? "🟢" : r === "DEGRADED" ? "🔴" : "🟡";
}

// ---------- Growth ----------

/** Growth KPI sederhana: (after-before)/before, fallback 1 bila error. */
export function growthSimple(before: number, after: number): number {
  if (!Number.isFinite(before) || before === 0) return 1;
  return (after - before) / before;
}

/**
 * Growth KPI berbasis kriteria. Nilai dalam persen (0..100).
 * higher-better: R = IF(Q>0, ((1-O)-(1-P))/(1-O), ((1-O)-(1-P))/O), dgn O,P pecahan.
 * lower-better : Q = O-P ; R = O-P (pecahan).
 */
export function growthCriteria(
  beforePct: number,
  afterPct: number,
  higherBetter: boolean,
): number {
  const o = beforePct / 100;
  const p = afterPct / 100;
  if (higherBetter) {
    const q = p - o;
    const numer = (1 - o) - (1 - p); // = p - o
    if (q > 0) {
      return o === 1 ? 0 : numer / (1 - o);
    }
    return o === 0 ? 0 : numer / o;
  }
  // lower-better: bekerja pada nilai "buruk" (mis. block/drop), growth = O - P
  return o - p;
}

// ---------- Bangun KpiResult ----------

export interface BuildKpiArgs {
  category: KpiResult["category"];
  def: KpiDef;
  beforeRows: ComputedRow[];
  afterRows: ComputedRow[];
}

export function buildKpiResult(args: BuildKpiArgs): KpiResult {
  const { category, def, beforeRows, afterRows } = args;
  const baseline = aggregate(beforeRows, def);
  const current = aggregate(afterRows, def);
  const delta = current - baseline;

  let growth: number;
  let remark: Remark;
  let criteria: string | undefined;

  if (def.kind === "rate" && def.criteriaBased) {
    const c = criteriaOf(baseline, def.higherBetter);
    criteria = c;
    growth = growthCriteria(baseline, current, def.higherBetter);
    remark = remarkCriteria(c, growth);
  } else {
    growth = growthSimple(baseline, current);
    remark = remarkSimple(growth);
  }

  return {
    category,
    name: def.name,
    baseline,
    current,
    delta,
    growth,
    criteria,
    remark,
    icon: iconOf(remark),
  };
}

// ---------- Definisi KPI standar 2G & 4G ----------
// Catatan: nilai num/den diambil dari counter mentah via huruf kolom R_*.
const raw = (r: ComputedRow, letter: string): number => n(r.raw[letter]);

export const KPIS_2G: KpiDef[] = [
  { name: "Traffic (Erl)", kind: "sum", higherBetter: true, criteriaBased: false, value: (r) => r.traffic },
  { name: "Payload (GB)", kind: "sum", higherBetter: true, criteriaBased: false, value: (r) => r.payload },
  { name: "Availability (%)", kind: "rate", higherBetter: true, criteriaBased: true, num: (r) => raw(r, "AY"), den: (r) => raw(r, "AZ") },
  { name: "SDSR (%)", kind: "rate", higherBetter: true, criteriaBased: true, num: (r) => raw(r, "BG"), den: (r) => raw(r, "BH") },
  { name: "TBF DL (%)", kind: "rate", higherBetter: true, criteriaBased: true, num: (r) => raw(r, "BI"), den: (r) => raw(r, "BJ") },
  { name: "TBF Comp (%)", kind: "rate", higherBetter: true, criteriaBased: true, num: (r) => raw(r, "BK"), den: (r) => raw(r, "BL") },
  { name: "TCH Block (%)", kind: "rate", higherBetter: false, criteriaBased: true, num: (r) => raw(r, "BC"), den: (r) => raw(r, "BD") },
];

export const KPIS_4G: KpiDef[] = [
  { name: "Payload (GB)", kind: "sum", higherBetter: true, criteriaBased: false, value: (r) => r.payload },
  { name: "Traffic VoLTE (Erl)", kind: "sum", higherBetter: true, criteriaBased: false, value: (r) => r.traffic },
  { name: "Availability (%)", kind: "rate", higherBetter: true, criteriaBased: true, num: (r) => raw(r, "AI"), den: (r) => raw(r, "AJ") },
  { name: "RRC SR (%)", kind: "rate", higherBetter: true, criteriaBased: true, num: (r) => raw(r, "AL"), den: (r) => raw(r, "AM") },
  { name: "ERAB SR (%)", kind: "rate", higherBetter: true, criteriaBased: true, num: (r) => raw(r, "AO"), den: (r) => raw(r, "AP") },
  { name: "CSSR (%)", kind: "rate", higherBetter: true, criteriaBased: true, num: (r) => raw(r, "AR"), den: (r) => raw(r, "AS") },
  { name: "ERAB Drop (%)", kind: "rate", higherBetter: false, criteriaBased: true, num: (r) => raw(r, "AU"), den: (r) => raw(r, "AV") },
];
