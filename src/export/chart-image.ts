/**
 * chart-image: render satu panel ECharts ke PNG di luar layar (off-screen),
 * dipakai untuk ekspor PDF & PNG. Tidak bergantung pada komponen UI yang sedang tampil.
 */
import * as echarts from "echarts";
import type { ChartPanelDTO } from "../lib/protocol.ts";

export interface PngImage {
  title: string;
  /** data URL "data:image/png;base64,..." */
  dataUrl: string;
  width: number;
  height: number;
}

export interface RenderPngOptions {
  width?: number;
  height?: number;
  pixelRatio?: number;
}

/** Render satu panel menjadi PNG data URL. */
export async function renderPanelPng(
  panel: ChartPanelDTO,
  opts: RenderPngOptions = {},
): Promise<PngImage> {
  const width = opts.width ?? 640;
  const height = opts.height ?? 380;
  const pixelRatio = opts.pixelRatio ?? 2;

  const el = document.createElement("div");
  el.style.position = "fixed";
  el.style.left = "-10000px";
  el.style.top = "0";
  el.style.width = `${width}px`;
  el.style.height = `${height}px`;
  document.body.appendChild(el);

  const chart = echarts.init(el, undefined, { renderer: "canvas", width, height });
  try {
    const option = {
      ...(panel.option as Record<string, unknown>),
      animation: false,
    } as echarts.EChartsCoreOption;
    chart.setOption(option, true);
    // tunggu satu frame agar render selesai sebelum capture
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    const dataUrl = chart.getDataURL({
      type: "png",
      pixelRatio,
      backgroundColor: "#ffffff",
    });
    return { title: panel.title, dataUrl, width, height };
  } finally {
    chart.dispose();
    el.remove();
  }
}

/** Render banyak panel (hanya yang punya data) secara berurutan. */
export async function renderPanelsPng(
  panels: ChartPanelDTO[],
  opts: RenderPngOptions = {},
): Promise<PngImage[]> {
  const out: PngImage[] = [];
  for (const p of panels) {
    if (!p.hasData) continue;
    out.push(await renderPanelPng(p, opts));
  }
  return out;
}
