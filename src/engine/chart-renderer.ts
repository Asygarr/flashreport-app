/**
 * chart-renderer: membangun objek `option` ECharts (JSON murni) dari hasil
 * agregasi + definisi panel. Engine tetap UI-free; frontend cukup memanggil
 * `echarts.setOption(option)`. Bisa juga dipakai headless untuk ekspor PNG (Fase 4).
 *
 * Acuan: context.instructions.md Bagian 6 (warna sektor & marker Before).
 */
import type { ChartData } from "./chart-aggregator.ts";
import type { ChartType, PanelDef } from "./chart-config.ts";

/** Tipe option ECharts (dilonggarkan agar engine tak bergantung paket echarts). */
export type EChartsOption = Record<string, unknown>;

/** Warna seri per sektor (sesuai template: 1=merah, 2=biru, 3=hijau). */
export const SECTOR_COLORS: Record<string, string> = {
  "1": "#c00000",
  "2": "#0070c0",
  "3": "#00b050",
};

const FALLBACK_COLORS = ["#c00000", "#0070c0", "#00b050", "#ffc000", "#7030a0"];

function colorFor(sector: string, idx: number): string {
  return SECTOR_COLORS[sector] ?? FALLBACK_COLORS[idx % FALLBACK_COLORS.length]!;
}

export interface RenderOptions {
  /** jam (label "HH:00") yang ditandai sebagai periode Before (titik merah). */
  markerHours?: string[];
}

/** Bangun konfigurasi seri ECharts untuk satu sektor. */
function buildSeries(
  data: ChartData,
  type: ChartType,
  opts: RenderOptions,
): Record<string, unknown>[] {
  return data.series.map((s, idx) => {
    const color = colorFor(s.sector, idx);
    const base: Record<string, unknown> = {
      name: s.name,
      type: type === "bar" ? "bar" : "line",
      data: s.data,
      connectNulls: false,
      showSymbol: type !== "area",
      smooth: false,
      itemStyle: { color },
      lineStyle: type === "bar" ? undefined : { color },
    };
    if (type === "area") {
      base["areaStyle"] = { opacity: 0.3, color };
      base["showSymbol"] = false;
    }
    // Marker Before hanya pada seri pertama agar tidak menumpuk.
    if (idx === 0 && opts.markerHours && opts.markerHours.length > 0) {
      const points = opts.markerHours
        .map((h) => data.hours.indexOf(h))
        .filter((i) => i >= 0)
        .map((i) => ({
          coord: [i, s.data[i] ?? 0],
          itemStyle: { color: "#ff0000" },
        }));
      if (points.length > 0) {
        base["markPoint"] = { symbol: "circle", symbolSize: 8, data: points };
      }
    }
    return base;
  });
}

/** Bangun option ECharts lengkap untuk satu panel. */
export function buildPanelOption(
  panel: PanelDef,
  data: ChartData,
  opts: RenderOptions = {},
): EChartsOption {
  const hasData = data.series.some((s) => s.data.some((v) => v != null));
  return {
    title: {
      text: panel.title,
      left: "center",
      textStyle: { fontSize: 12, fontWeight: "bold" },
      ...(hasData ? {} : { subtext: "(data belum dipetakan)", subtextStyle: { color: "#999" } }),
    },
    tooltip: { trigger: "axis" },
    legend: { bottom: 0, type: "scroll" },
    grid: { left: 40, right: 16, top: 36, bottom: 32, containLabel: true },
    xAxis: {
      type: "category",
      data: data.hours,
      boundaryGap: panel.type === "bar",
      axisLabel: { fontSize: 9, rotate: data.hours.length > 8 ? 45 : 0 },
    },
    yAxis: { type: "value", scale: true, axisLabel: { fontSize: 9 } },
    series: buildSeries(data, panel.type, opts),
  };
}
