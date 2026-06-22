/**
 * ReportPreview: tampilan Flash Report — ringkasan periode, tabel INCREMENT 2G/4G,
 * dan panel grafik per KPI. Konsumsi langsung RunResult dari worker.
 */
import { useState } from "react";
import type { RunResult } from "../lib/protocol.ts";
import { KpiTable } from "./KpiTable.tsx";
import { ChartPanel } from "../charts/ChartPanel.tsx";
import { ExportBar } from "./ExportBar.tsx";
import { buildNarrative } from "../export/narrative.ts";

type Tab = "2G" | "4G";

export function ReportPreview({ data }: { data: RunResult }) {
  const { result, charts2G, charts4G } = data;
  const has2G = result.kpi2G.length > 0;
  const has4G = result.kpi4G.length > 0;
  const [tab, setTab] = useState<Tab>(has2G ? "2G" : "4G");

  const charts = tab === "2G" ? charts2G : charts4G;
  const withData = charts.filter((c) => c.hasData);

  return (
    <div className="space-y-5">
      <header className="rounded-lg bg-slate-800 px-4 py-3 text-white">
        <h2 className="text-lg font-semibold">Flash Report — {result.site}</h2>
        <p className="text-xs text-slate-300">
          Before {result.before.dateStart} … {result.before.dateEnd} · After{" "}
          {result.after.dateStart}
          {result.after.hours.length > 0 && ` · jam ${result.after.hours.join(", ")}`}
        </p>
      </header>

      <ExportBar data={data} />

      <p className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm leading-relaxed text-slate-600">
        {buildNarrative(result)}
      </p>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <KpiTable title="INCREMENT 2G" rows={result.kpi2G} />
        <KpiTable title="INCREMENT 4G" rows={result.kpi4G} />
      </div>

      <div>
        <div className="mb-3 flex gap-2">
          {has2G && <TabButton active={tab === "2G"} onClick={() => setTab("2G")} label="Grafik 2G" />}
          {has4G && <TabButton active={tab === "4G"} onClick={() => setTab("4G")} label="Grafik 4G" />}
        </div>
        {withData.length === 0 ? (
          <p className="rounded-lg bg-slate-50 p-4 text-sm text-slate-500">
            Tidak ada grafik dengan data untuk periode/site ini.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
            {withData.map((c, i) => (
              <ChartPanel key={`${c.title}-${i}`} panel={c} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function TabButton({
  active,
  onClick,
  label,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-lg px-4 py-1.5 text-sm font-medium transition ${
        active ? "bg-blue-600 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
      }`}
    >
      {label}
    </button>
  );
}
