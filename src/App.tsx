/**
 * App: orkestrasi UI Flash Report (Fase 3).
 * Alur: upload meas → worker parse (metadata) → atur periode + site → Generate → preview.
 * Frontend-only; semua komputasi di Web Worker pada mesin pengguna.
 */
import { useCallback, useMemo, useRef, useState } from "react";
import { EngineClient } from "./lib/engine-client.ts";
import type { CellSize, LoadedMeta, RawFile, RunResult } from "./lib/protocol.ts";
import { UploadPanel } from "./ui/UploadPanel.tsx";
import { PeriodForm, type PeriodFormValue } from "./ui/PeriodForm.tsx";
import { SiteSelector } from "./ui/SiteSelector.tsx";
import { CellSizeSelector } from "./ui/CellSizeSelector.tsx";
import { ReportPreview } from "./ui/ReportPreview.tsx";

function defaultPeriod(meta: LoadedMeta): PeriodFormValue {
  const dates = meta.dates;
  const first = dates[0] ?? "";
  const last = dates[dates.length - 1] ?? first;
  // After = tanggal data meas terbaru (tanggal FR). Before = rentang sebelum After (proxy OA,
  // dapat diubah manual). Jam mengikuti jam yang ada pada tanggal After di data meas.
  const beforeEnd = dates.length > 1 ? dates[dates.length - 2]! : first;
  const afterHours = meta.hoursByDate[last] ?? meta.hours;
  return {
    beforeStart: first,
    beforeEnd,
    afterDate: last,
    hours: [...afterHours],
  };
}

export default function App() {
  const clientRef = useRef<EngineClient | null>(null);
  const [meta, setMeta] = useState<LoadedMeta | null>(null);
  const [period, setPeriod] = useState<PeriodFormValue | null>(null);
  const [site, setSite] = useState("");
  const [cellSizes, setCellSizes] = useState<CellSize[]>([]);
  const [result, setResult] = useState<RunResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const client = () => {
    if (!clientRef.current) clientRef.current = new EngineClient();
    return clientRef.current;
  };

  /** Ganti site + setel ulang filter cell size ke kategori milik site (default "Keduanya"). */
  const selectSite = useCallback(
    (next: string) => {
      setSite(next);
      setCellSizes(meta?.siteCellSizes[next] ?? []);
    },
    [meta],
  );

  const handleFiles = useCallback(async (files: RawFile[]) => {
    setError(null);
    setResult(null);
    setLoading(true);
    try {
      const m = await client().load(files);
      setMeta(m);
      setPeriod(defaultPeriod(m));
      const firstSite = m.sites[0] ?? "";
      setSite(firstSite);
      setCellSizes(m.siteCellSizes[firstSite] ?? []);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setMeta(null);
    } finally {
      setLoading(false);
    }
  }, []);

  const canGenerate = useMemo(
    () => !!meta && !!period && !!site && !loading,
    [meta, period, site, loading],
  );

  const generate = useCallback(async () => {
    if (!period || !site) return;
    setError(null);
    setLoading(true);
    try {
      const before = {
        dateStart: period.beforeStart,
        dateEnd: period.beforeEnd,
        hours: period.hours,
      };
      const after = {
        dateStart: period.afterDate,
        dateEnd: period.afterDate,
        hours: period.hours,
      };
      const r = await client().run(site, before, after, cellSizes.length > 0 ? cellSizes : undefined);
      setResult(r);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, [period, site, cellSizes]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-6">
      <header className="mb-6">
        <h1 className="text-2xl font-bold text-slate-800">Flash Report — Performa Site</h1>
        <p className="text-sm text-slate-500">
          Otomatisasi KPI 2G / 4G · Before-After · grafik · 100% di browser Anda.
        </p>
      </header>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[360px_1fr]">
        <aside className="space-y-5">
          <section>
            <h2 className="mb-2 text-sm font-semibold uppercase text-slate-400">1. Unggah meas</h2>
            <UploadPanel onFiles={(f) => void handleFiles(f)} busy={loading} />
          </section>

          {meta && period && (
            <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-4">
              <h2 className="text-sm font-semibold uppercase text-slate-400">2. Periode &amp; site</h2>
              <div className="flex flex-wrap gap-2 text-xs text-slate-500">
                {meta.systems.map((s) => (
                  <span key={s} className="rounded bg-slate-100 px-2 py-0.5">
                    {s}: {meta.counts[s] ?? 0} baris
                  </span>
                ))}
              </div>
              <SiteSelector sites={meta.sites} value={site} onChange={selectSite} />
              <CellSizeSelector
                available={meta.siteCellSizes[site] ?? []}
                value={cellSizes}
                onChange={setCellSizes}
              />
              <PeriodForm meta={meta} value={period} onChange={setPeriod} />
              <button
                type="button"
                disabled={!canGenerate}
                onClick={() => void generate()}
                className="w-full rounded-lg bg-green-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-green-700 disabled:opacity-50"
              >
                {loading ? "Memproses…" : "Generate Flash Report"}
              </button>
            </section>
          )}

          {meta?.warnings.map((w, i) => (
            <p key={i} className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-700">
              {w}
            </p>
          ))}
          {error && (
            <p className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">{error}</p>
          )}
        </aside>

        <main>
          {result ? (
            <ReportPreview data={result} />
          ) : (
            <div className="flex h-full min-h-[300px] items-center justify-center rounded-xl border border-dashed border-slate-200 text-sm text-slate-400">
              {meta ? "Atur periode & site, lalu klik Generate." : "Unggah file meas untuk mulai."}
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
