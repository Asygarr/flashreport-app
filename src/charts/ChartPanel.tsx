/**
 * ChartPanel: render satu panel ECharts dari option (JSON) hasil engine Fase 2.
 * Init sekali, re-render saat option berubah, resize mengikuti container, dispose saat unmount.
 */
import { useEffect, useRef } from "react";
import * as echarts from "echarts";
import type { ChartPanelDTO } from "../lib/protocol.ts";

export function ChartPanel({ panel }: { panel: ChartPanelDTO }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const chart = echarts.init(el);
    chart.setOption(panel.option as echarts.EChartsOption, true);
    const ro = new ResizeObserver(() => chart.resize());
    ro.observe(el);
    return () => {
      ro.disconnect();
      chart.dispose();
    };
  }, [panel.option]);

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-2 shadow-sm">
      <div className="mb-1 flex items-center justify-between px-1">
        <span className="truncate text-xs font-medium text-slate-700" title={panel.title}>
          {panel.title}
        </span>
        {!panel.hasData && (
          <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-400">
            tanpa data
          </span>
        )}
      </div>
      <div ref={ref} style={{ width: "100%", height: 220 }} />
    </div>
  );
}
