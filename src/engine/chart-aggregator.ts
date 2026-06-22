/**
 * chart-aggregator: mengganti pivot `Pv.<sys>_<KPI>` dengan agregasi kode.
 * Mengelompokkan baris terhitung per (sektor, jam) lalu mengagregasi tiap bucket
 * sesuai jenis KPI (sum / avg / rate=Σnum/Σdenum) — menghasilkan seri grafik.
 *
 * Acuan: context.instructions.md Bagian 6.
 */
import type { ComputedRow } from "./types.ts";
import type { KpiDef } from "./increment-engine.ts";
import { aggregate } from "./increment-engine.ts";

/** Satu seri grafik (satu sektor). */
export interface ChartSeries {
  sector: string;
  name: string;
  /** nilai per jam (sejajar dengan `hours`); null = tidak ada data pada jam itu. */
  data: (number | null)[];
}

/** Hasil agregasi satu KPI menjadi data grafik. */
export interface ChartData {
  /** label sumbu-X (jam), urut menaik. */
  hours: string[];
  series: ChartSeries[];
}

/** Label jam "HH:00" dari datetime. */
export function hourLabel(d: Date): string {
  return `${String(d.getHours()).padStart(2, "0")}:00`;
}

/** Urutkan daftar key grup (numerik bila memungkinkan, jika tidak alfabetis). */
function sortGroupKeys(keys: Iterable<string>): string[] {
  return [...keys].sort((a, b) => {
    const na = Number(a);
    const nb = Number(b);
    if (Number.isFinite(na) && Number.isFinite(nb)) return na - nb;
    return a.localeCompare(b);
  });
}

/** Daftar grup unik berdasar `keyFn` (urut numerik bila memungkinkan). */
function distinctGroups(rows: ComputedRow[], keyFn: (r: ComputedRow) => string): string[] {
  const set = new Set<string>();
  for (const r of rows) {
    const k = keyFn(r);
    if (k) set.add(k);
  }
  return sortGroupKeys(set);
}

/** Daftar sektor unik (urut numerik bila memungkinkan). */
export function distinctSectors(rows: ComputedRow[]): string[] {
  return distinctGroups(rows, (r) => r.sector);
}

/** Daftar jam unik (urut menaik berdasarkan jam-hari). */
function distinctHours(rows: ComputedRow[]): { keys: number[]; labels: string[] } {
  const set = new Set<number>();
  for (const r of rows) if (r.beginTime) set.add(r.beginTime.getHours());
  const keys = [...set].sort((a, b) => a - b);
  const labels = keys.map((h) => `${String(h).padStart(2, "0")}:00`);
  return { keys, labels };
}

export interface AggregateChartOptions {
  /** override nama seri (default "Sektor <n>"). */
  seriesName?: (group: string) => string;
  /**
   * Dasar pengelompokan seri:
   *  - "sector" (default): satu seri per sektor — perilaku Fase 2.
   *  - "band": satu seri per band — dipakai panel DL PRB Sec-N (lihat plan 07 §3.2/§3.3).
   */
  groupBy?: "sector" | "band";
}

/**
 * Agregasi baris → ChartData untuk satu KPI.
 * Seri = grup (sektor/band), sumbu-X = jam. Bucket kosong → null.
 * Field `ChartSeries.sector` tetap dipakai sebagai key grup (kompatibilitas Fase 2).
 */
export function aggregateChart(
  rows: ComputedRow[],
  def: KpiDef,
  opts: AggregateChartOptions = {},
): ChartData {
  const groupBy = opts.groupBy ?? "sector";
  const keyFn = groupBy === "band" ? (r: ComputedRow) => r.band : (r: ComputedRow) => r.sector;
  const groups = distinctGroups(rows, keyFn);
  const { keys: hourKeys, labels } = distinctHours(rows);
  const defaultName =
    groupBy === "band" ? (g: string) => g : (g: string) => `Sektor ${g}`;
  const nameOf = opts.seriesName ?? defaultName;

  // index bucket: grup → jam → baris[]
  const buckets = new Map<string, Map<number, ComputedRow[]>>();
  for (const g of groups) buckets.set(g, new Map());
  for (const r of rows) {
    const key = keyFn(r);
    if (!key || !r.beginTime) continue;
    const byHour = buckets.get(key);
    if (!byHour) continue;
    const h = r.beginTime.getHours();
    const arr = byHour.get(h);
    if (arr) arr.push(r);
    else byHour.set(h, [r]);
  }

  const series: ChartSeries[] = groups.map((g) => {
    const byHour = buckets.get(g)!;
    const data = hourKeys.map((h) => {
      const bucket = byHour.get(h);
      if (!bucket || bucket.length === 0) return null;
      return aggregate(bucket, def);
    });
    return { sector: g, name: nameOf(g), data };
  });

  return { hours: labels, series };
}
