/**
 * index: orkestrasi engine Flash Report.
 * Menggabungkan parser meas + compute-rows + increment-engine menjadi
 * satu hasil FlashReportResult untuk satu site.
 */
import type {
  ComputedRow,
  FlashReportResult,
  KpiResult,
  MeasTable,
  Period,
  SitelistRow,
} from "./types.ts";
import { computeRows } from "./compute-rows.ts";
import {
  KPIS_2G,
  KPIS_4G,
  buildKpiResult,
  filterByPeriod,
} from "./increment-engine.ts";

export interface RunFlashReportInput {
  /** site ID (6 char) yang difokuskan; jika kosong → semua. */
  site?: string;
  meas2G?: MeasTable;
  meas4G?: MeasTable;
  sitelist?: Map<string, SitelistRow>;
  before: Period;
  after: Period;
}

function bySite(rows: ComputedRow[], site?: string): ComputedRow[] {
  if (!site) return rows;
  const target = site.toUpperCase();
  return rows.filter((r) => r.siteId.toUpperCase() === target);
}

export function runFlashReport(input: RunFlashReportInput): FlashReportResult {
  const ctx = { sitelist: input.sitelist };

  const all2G = input.meas2G ? computeRows("2G", input.meas2G.rows, ctx) : [];
  const all4G = input.meas4G ? computeRows("4G", input.meas4G.rows, ctx) : [];

  const rows2G = bySite(all2G, input.site);
  const rows4G = bySite(all4G, input.site);

  const kpi2G = buildKpiSet(rows2G, KPIS_2G, "2G", input.before, input.after);
  const kpi4G = buildKpiSet(rows4G, KPIS_4G, "4G", input.before, input.after);

  return {
    site: input.site ?? "ALL",
    before: input.before,
    after: input.after,
    kpi2G,
    kpi4G,
    summary: [],
    rows2G,
    rows4G,
  };
}

function buildKpiSet(
  rows: ComputedRow[],
  defs: typeof KPIS_2G,
  category: KpiResult["category"],
  before: Period,
  after: Period,
): KpiResult[] {
  const beforeRows = filterByPeriod(rows, before);
  const afterRows = filterByPeriod(rows, after);
  return defs.map((def) =>
    buildKpiResult({ category, def, beforeRows, afterRows }),
  );
}

export * from "./types.ts";
export { parseMeas } from "./meas-parser.ts";
export { parseSitelist } from "./sitelist-parser.ts";
export { computeRows } from "./compute-rows.ts";
export { aggregateChart, distinctSectors } from "./chart-aggregator.ts";
export type { ChartData, ChartSeries, AggregateChartOptions } from "./chart-aggregator.ts";
export {
  KPI_ACCESSORS,
  PANELS_2G,
  PANELS_4G,
  PANELS_5G,
  PANELS_ALL,
  panelsFor,
  groupTitle,
} from "./chart-config.ts";
export type { ChartType, PanelDef } from "./chart-config.ts";
export { buildPanelOption, SECTOR_COLORS } from "./chart-renderer.ts";
export type { EChartsOption, RenderOptions } from "./chart-renderer.ts";
export {
  buildSystemCharts,
  buildPrbSectorPanels,
  byCellSize,
  distinctCellSizes,
  chartsGroupTitle,
} from "./charts.ts";
export type { ChartPanel, BuildChartsOptions } from "./charts.ts";
