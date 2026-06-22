/**
 * narrative: bangun ringkasan naratif Flash Report ("Berikut summary flash report <site> ...").
 * Acuan: context.instructions.md Bagian 9.
 */
import type { FlashReportResult, KpiResult } from "../engine/index.ts";

interface Tally {
  improved: number;
  degraded: number;
  maintain: number;
  total: number;
}

function tally(rows: KpiResult[]): Tally {
  let improved = 0;
  let degraded = 0;
  let maintain = 0;
  for (const r of rows) {
    if (r.remark === "IMPROVED") improved++;
    else if (r.remark === "DEGRADED") degraded++;
    else maintain++;
  }
  return { improved, degraded, maintain, total: rows.length };
}

function names(rows: KpiResult[], remark: KpiResult["remark"]): string[] {
  return rows.filter((r) => r.remark === remark).map((r) => r.name);
}

/** Satu paragraf ringkasan untuk seluruh KPI (2G + 4G). */
export function buildNarrative(result: FlashReportResult): string {
  const all: KpiResult[] = [...result.kpi2G, ...result.kpi4G];
  if (all.length === 0) {
    return `Berikut summary flash report ${result.site}: tidak ada KPI yang dapat dihitung untuk periode yang dipilih.`;
  }

  const t = tally(all);
  const periode =
    `Before ${result.before.dateStart}` +
    (result.before.dateEnd && result.before.dateEnd !== result.before.dateStart
      ? `–${result.before.dateEnd}`
      : "") +
    ` vs After ${result.after.dateStart}` +
    (result.after.hours.length > 0 ? ` (jam ${result.after.hours.join(", ")})` : "");

  const parts: string[] = [];
  parts.push(
    `Berikut summary flash report ${result.site} (${periode}). ` +
      `Dari ${t.total} KPI yang dievaluasi: ${t.improved} IMPROVED, ${t.maintain} MAINTAIN, dan ${t.degraded} DEGRADED.`,
  );

  const degraded = names(all, "DEGRADED");
  if (degraded.length > 0) {
    parts.push(`KPI yang mengalami penurunan: ${degraded.join(", ")}.`);
  } else {
    parts.push(`Tidak ada KPI yang mengalami degradasi.`);
  }

  const improved = names(all, "IMPROVED");
  if (improved.length > 0) {
    parts.push(`KPI yang membaik: ${improved.join(", ")}.`);
  }

  return parts.join(" ");
}
