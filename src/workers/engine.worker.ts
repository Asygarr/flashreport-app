/**
 * engine.worker.ts: menjalankan parsing meas + perhitungan KPI/INCREMENT + grafik
 * di luar main thread (lihat plan/03-phase3-frontend.md DoD "Web Worker untuk file besar").
 *
 * State hasil parse disimpan di memori worker antar-pesan agar transfer tetap ringan:
 *  - "load" → parse semua file, kumpulkan metadata (sites/dates/hours/warnings)
 *  - "run"  → bangun FlashReportResult + panel grafik untuk site terpilih
 */
import {
  buildSystemCharts,
  computeRows,
  parseMeas,
  parseSitelist,
  runFlashReport,
  type CellSize,
  type ChartPanel,
  type ComputedRow,
  type MeasTable,
  type SitelistRow,
  type SystemType,
} from "../engine/index.ts";
import type {
  ChartPanelDTO,
  LoadedMeta,
  PeriodInput,
  RawFile,
  WorkerIn,
  WorkerOut,
} from "../lib/protocol.ts";

// ---- state worker ----
interface State {
  meas2G?: MeasTable;
  meas4G?: MeasTable;
  sitelist?: Map<string, SitelistRow>;
  rows2G: ComputedRow[];
  rows4G: ComputedRow[];
}
const state: State = { rows2G: [], rows4G: [] };

const ctx = self as unknown as Worker;
function post(msg: WorkerOut): void {
  ctx.postMessage(msg);
}

function toYMD(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate(),
  ).padStart(2, "0")}`;
}

function panelType(p: ChartPanel): "line" | "area" | "bar" {
  return p.panel.type === "area" ? "area" : p.panel.type === "bar" ? "bar" : "line";
}

function toDTO(panels: ChartPanel[]): ChartPanelDTO[] {
  return panels.map((p) => ({
    title: p.panel.title,
    type: panelType(p),
    hasData: p.hasData,
    option: p.option,
  }));
}

function handleLoad(files: RawFile[], sitelist?: RawFile): void {
  state.meas2G = undefined;
  state.meas4G = undefined;
  state.rows2G = [];
  state.rows4G = [];
  state.sitelist = undefined;

  const warnings: string[] = [];

  if (sitelist) {
    try {
      state.sitelist = parseSitelist(sitelist.buffer);
    } catch (err) {
      warnings.push(`Sitelist '${sitelist.name}' gagal dibaca: ${asMsg(err)}`);
    }
  }

  for (const f of files) {
    try {
      const probe = parseMeas(f.buffer, { fileName: f.name });
      const system: SystemType = probe.system;
      if (system === "5G") {
        warnings.push(
          `File '${f.name}' terdeteksi 5G — engine 5G belum tersedia, file dilewati.`,
        );
        continue;
      }
      if (system === "2G") {
        state.meas2G = probe;
      } else {
        state.meas4G = probe;
      }
    } catch (err) {
      warnings.push(`File '${f.name}' tidak dapat diproses: ${asMsg(err)}`);
    }
  }

  const lookup = { sitelist: state.sitelist };
  state.rows2G = state.meas2G ? computeRows("2G", state.meas2G.rows, lookup) : [];
  state.rows4G = state.meas4G ? computeRows("4G", state.meas4G.rows, lookup) : [];

  const meta = buildMeta(warnings);
  post({ type: "loaded", meta });
}

function buildMeta(warnings: string[]): LoadedMeta {
  const all = [...state.rows2G, ...state.rows4G];
  const systems: SystemType[] = [];
  if (state.meas2G) systems.push("2G");
  if (state.meas4G) systems.push("4G");

  const sites = new Set<string>();
  const dates = new Set<string>();
  const hours = new Set<string>();
  const hoursByDateMap = new Map<string, Set<string>>();
  const sizeOrder: CellSize[] = ["MACRO", "iMACRO", "MICRO"];
  const sizesBySite = new Map<string, Set<string>>();
  for (const r of all) {
    if (r.siteId) {
      sites.add(r.siteId);
      if (r.macroMicro) {
        const set = sizesBySite.get(r.siteId) ?? new Set<string>();
        set.add(r.macroMicro);
        sizesBySite.set(r.siteId, set);
      }
    }
    if (r.beginTime) {
      const ymd = toYMD(r.beginTime);
      const hh = String(r.beginTime.getHours()).padStart(2, "0");
      dates.add(ymd);
      hours.add(hh);
      const byDate = hoursByDateMap.get(ymd) ?? new Set<string>();
      byDate.add(hh);
      hoursByDateMap.set(ymd, byDate);
    }
  }

  const siteCellSizes: Record<string, CellSize[]> = {};
  for (const [s, set] of sizesBySite) {
    siteCellSizes[s] = sizeOrder.filter((o) => set.has(o));
  }

  const hoursByDate: Record<string, string[]> = {};
  for (const [d, set] of hoursByDateMap) {
    hoursByDate[d] = [...set].sort();
  }

  if (all.length === 0) {
    warnings.push("Tidak ada baris valid yang terbaca dari file yang diunggah.");
  }

  return {
    systems,
    sites: [...sites].sort(),
    dates: [...dates].sort(),
    hours: [...hours].sort(),
    hoursByDate,
    counts: { "2G": state.rows2G.length, "4G": state.rows4G.length },
    siteCellSizes,
    warnings,
  };
}

function handleRun(
  site: string,
  before: PeriodInput,
  after: PeriodInput,
  cellSizes?: CellSize[],
): void {
  const result = runFlashReport({
    site: site || undefined,
    meas2G: state.meas2G,
    meas4G: state.meas4G,
    sitelist: state.sitelist,
    before: { dateStart: before.dateStart, dateEnd: before.dateEnd, hours: before.hours },
    after: { dateStart: after.dateStart, dateEnd: after.dateEnd, hours: after.hours },
  });

  const markerHours = before.hours.map((h) => `${h}:00`);
  const chartOpts = { site: site || undefined, markerHours, cellSizes };
  const charts2G = state.meas2G
    ? toDTO(buildSystemCharts("2G", state.rows2G, chartOpts))
    : [];
  const charts4G = state.meas4G
    ? toDTO(buildSystemCharts("4G", state.rows4G, chartOpts))
    : [];

  post({ type: "result", data: { result, charts2G, charts4G } });
}

function asMsg(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

ctx.onmessage = (e: MessageEvent) => {
  const msg = e.data as WorkerIn;
  try {
    if (msg.type === "load") {
      handleLoad(msg.files, msg.sitelist);
    } else if (msg.type === "run") {
      handleRun(msg.site, msg.before, msg.after, msg.cellSizes);
    }
  } catch (err) {
    post({ type: "error", message: asMsg(err) });
  }
};
