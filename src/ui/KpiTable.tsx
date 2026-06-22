/**
 * KpiTable: tabel INCREMENT (Before | After | Delta | Growth | Status) dengan ikon 🟢🟡🔴.
 * Acuan layout: context.instructions.md Bagian 5 (O/P/Q/R/S).
 */
import type { KpiResult } from "../engine/index.ts";

const REMARK_STYLE: Record<KpiResult["remark"], string> = {
  IMPROVED: "bg-green-100 text-green-700",
  MAINTAIN: "bg-yellow-100 text-yellow-700",
  DEGRADED: "bg-red-100 text-red-700",
};

function fmt(n: number): string {
  if (!Number.isFinite(n)) return "-";
  return Math.abs(n) >= 1000 ? n.toFixed(0) : n.toFixed(2);
}

function pct(n: number): string {
  if (!Number.isFinite(n)) return "-";
  return `${(n * 100).toFixed(1)}%`;
}

export function KpiTable({ title, rows }: { title: string; rows: KpiResult[] }) {
  if (rows.length === 0) return null;
  return (
    <div className="overflow-hidden rounded-lg border border-slate-200">
      <div className="bg-slate-800 px-3 py-2 text-sm font-semibold text-white">{title}</div>
      <table className="w-full border-collapse text-sm">
        <thead>
          <tr className="bg-slate-100 text-left text-xs uppercase text-slate-500">
            <th className="px-3 py-2">KPI</th>
            <th className="px-3 py-2 text-right">Before</th>
            <th className="px-3 py-2 text-right">After</th>
            <th className="px-3 py-2 text-right">Delta</th>
            <th className="px-3 py-2 text-right">Growth</th>
            <th className="px-3 py-2">Kriteria</th>
            <th className="px-3 py-2">Status</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={`${r.name}-${i}`} className="border-t border-slate-100">
              <td className="px-3 py-1.5 font-medium text-slate-700">{r.name}</td>
              <td className="px-3 py-1.5 text-right tabular-nums">{fmt(r.baseline)}</td>
              <td className="px-3 py-1.5 text-right tabular-nums">{fmt(r.current)}</td>
              <td className="px-3 py-1.5 text-right tabular-nums">{fmt(r.delta)}</td>
              <td className="px-3 py-1.5 text-right tabular-nums">{pct(r.growth)}</td>
              <td className="px-3 py-1.5 text-slate-500">{r.criteria ?? "-"}</td>
              <td className="px-3 py-1.5">
                <span
                  className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-xs font-medium ${REMARK_STYLE[r.remark]}`}
                >
                  <span>{r.icon}</span>
                  {r.remark}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
