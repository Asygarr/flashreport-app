/**
 * charts: orkestrasi Fase 2 — dari baris terhitung (Fase 1) menjadi kumpulan
 * panel grafik siap render (ECharts option) per sistem.
 */
import type { CellSize, ComputedRow, SystemType } from "./types.ts";
import { aggregateChart, distinctSectors, type ChartData } from "./chart-aggregator.ts";
import {
  KPI_ACCESSORS,
  groupTitle,
  panelsFor,
  type PanelDef,
} from "./chart-config.ts";
import { buildPanelOption, type EChartsOption } from "./chart-renderer.ts";

/** Satu panel grafik hasil orkestrasi. */
export interface ChartPanel {
  panel: PanelDef;
  data: ChartData;
  option: EChartsOption;
  /** true bila KPI sudah dipetakan & ada data. */
  hasData: boolean;
}

export interface BuildChartsOptions {
  /** fokus satu site (6 char). Kosong = semua baris. */
  site?: string;
  /** jam Before untuk marker (label "HH:00"). */
  markerHours?: string[];
  /**
   * filter cell size (MACRO/iMACRO/MICRO). Kosong/undefined = tampilkan semua.
   * Lihat plan 07 §3.5 — default UI mengikuti cell size milik site.
   */
  cellSizes?: CellSize[];
}

function bySite(rows: ComputedRow[], site?: string): ComputedRow[] {
  if (!site) return rows;
  const t = site.toUpperCase();
  return rows.filter((r) => r.siteId.toUpperCase() === t);
}

/** Filter baris menurut cell size (`macroMicro`). `sizes` kosong = semua dilewatkan. */
export function byCellSize(rows: ComputedRow[], sizes?: CellSize[]): ComputedRow[] {
  if (!sizes || sizes.length === 0) return rows;
  const allow = new Set<string>(sizes);
  return rows.filter((r) => allow.has(r.macroMicro));
}

/** Daftar cell size unik yang ada pada baris (urut MACRO → iMACRO → MICRO). */
export function distinctCellSizes(rows: ComputedRow[]): CellSize[] {
  const order: CellSize[] = ["MACRO", "iMACRO", "MICRO"];
  const present = new Set<string>();
  for (const r of rows) if (r.macroMicro) present.add(r.macroMicro);
  return order.filter((o) => present.has(o));
}

/**
 * Expand panel placeholder "DL PRB Sec-N" menjadi satu panel per sektor nyata.
 * Judul mengikuti nomor sektor (mis. `DL PRB Sec-17`), seri dikelompokkan per band
 * (`<siteId> - <band>`). Counter PRB DL belum dipetakan (plan 07 §2/§6) → data masih
 * placeholder (kosong) sampai pemetaan counter tersedia.
 */
export function buildPrbSectorPanels(
  rows: ComputedRow[],
  opts: { markerHours?: string[] } = {},
): ChartPanel[] {
  const sectors = distinctSectors(rows);
  const siteId = rows.find((r) => r.siteId)?.siteId ?? "";
  return sectors.map((sector, i) => {
    // Counter PRB DL belum terverifikasi (plan 07 §2/§6) → belum ada accessor, data kosong.
    // Saat counter dipetakan, ganti dengan:
    //   aggregateChart(rows.filter((r) => r.sector === sector), PRB_DL_DEF,
    //     { groupBy: "band", seriesName: (b) => `${siteId} - ${b}` })
    void siteId;
    const data: ChartData = { hours: [], series: [] };
    const panel: PanelDef = {
      index: 19 + i,
      title: `DL PRB Sec-${sector}`,
      type: "line",
      kpiKey: null,
    };
    const hasData = data.series.some((s) => s.data.some((v) => v != null));
    const option = buildPanelOption(panel, data, { markerHours: opts.markerHours });
    return { panel, data, option, hasData };
  });
}

/** Bangun seluruh panel grafik untuk satu sistem. */
export function buildSystemCharts(
  system: SystemType,
  rows: ComputedRow[],
  opts: BuildChartsOptions = {},
): ChartPanel[] {
  const scoped = byCellSize(bySite(rows, opts.site), opts.cellSizes);
  const panels = panelsFor(system);

  const out: ChartPanel[] = [];
  for (const panel of panels) {
    if (panel.prbSector) {
      out.push(...buildPrbSectorPanels(scoped, { markerHours: opts.markerHours }));
      continue;
    }
    const def = panel.kpiKey ? KPI_ACCESSORS[panel.kpiKey] : undefined;
    const data: ChartData = def
      ? aggregateChart(scoped, def)
      : { hours: [], series: [] };
    const hasData = data.series.some((s) => s.data.some((v) => v != null));
    const option = buildPanelOption(panel, data, { markerHours: opts.markerHours });
    out.push({ panel, data, option, hasData });
  }
  return out;
}

/** Judul header grup (untuk layout multi-panel). */
export function chartsGroupTitle(siteId: string, system: SystemType): string {
  return groupTitle(siteId, system);
}
