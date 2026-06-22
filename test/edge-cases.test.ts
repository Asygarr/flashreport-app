/**
 * Edge & integrasi increment — data nyata TDE026 (Before 15/06 vs After 16/06).
 * Acuan: plan/05-testing-validation.md §3 (Integrasi increment, Edge).
 *
 * Catatan: workbook INCREMENT memakai periode usang (Des/Jan) yang tidak cocok data
 * Juni, sehingga nilai increment Excel tak dapat direproduksi (lihat DEVIATIONS.md).
 * Test ini memvalidasi konsistensi internal increment atas data R_2G/R_4G nyata.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { computeRow2G, computeRow4G } from "../src/engine/compute-rows.ts";
import {
  KPIS_2G,
  KPIS_4G,
  aggregate,
  buildKpiResult,
  filterByPeriod,
  iconOf,
} from "../src/engine/increment-engine.ts";
import type { ComputedRow, MeasRow, Period } from "../src/engine/types.ts";

interface Golden {
  r2g: { input: Record<string, unknown> }[];
  r4g: { input: Record<string, unknown> }[];
}
const golden = JSON.parse(
  readFileSync(new URL("./golden/TDE026.json", import.meta.url), "utf-8"),
) as Golden;

const rows2G: ComputedRow[] = golden.r2g.map((g) => computeRow2G(g.input as MeasRow));
const rows4G: ComputedRow[] = golden.r4g.map((g) => computeRow4G(g.input as MeasRow));

const BEFORE: Period = { dateStart: "2026-06-15", dateEnd: "2026-06-15", hours: [] };
const AFTER: Period = { dateStart: "2026-06-16", dateEnd: "2026-06-16", hours: [] };
const REMARKS = ["IMPROVED", "DEGRADED", "MAINTAIN"];

describe("increment — integrasi Before/After (TDE026 nyata)", () => {
  it("filter periode memisahkan 15/06 (15 baris) & 16/06 (30 baris)", () => {
    expect(filterByPeriod(rows2G, BEFORE).length).toBe(15);
    expect(filterByPeriod(rows2G, AFTER).length).toBe(30);
    expect(filterByPeriod(rows4G, BEFORE).length).toBe(15);
    expect(filterByPeriod(rows4G, AFTER).length).toBe(30);
  });

  it("filter jam membatasi ke jam tertentu", () => {
    const after = filterByPeriod(rows2G, AFTER);
    const hh = after[0]!.time.slice(0, 2); // jam pertama yang tersedia
    const oneHour: Period = { dateStart: "2026-06-16", dateEnd: "2026-06-16", hours: [hh] };
    const r = filterByPeriod(rows2G, oneHour);
    expect(r.length).toBe(3); // 3 sektor pada jam tsb
    expect(r.every((x) => x.time.startsWith(hh))).toBe(true);
  });

  it("KPI 2G — Delta = Current − Baseline, Remark & Ikon konsisten", () => {
    const before = filterByPeriod(rows2G, BEFORE);
    const after = filterByPeriod(rows2G, AFTER);
    for (const def of KPIS_2G) {
      const res = buildKpiResult({ category: "2G", def, beforeRows: before, afterRows: after });
      expect(res.delta).toBeCloseTo(res.current - res.baseline, 9);
      expect(REMARKS).toContain(res.remark);
      expect(res.icon).toBe(iconOf(res.remark));
      expect(Number.isFinite(res.growth)).toBe(true);
      if (def.criteriaBased) expect(res.criteria).toMatch(/^C[1-5]$/);
    }
  });

  it("KPI 4G — Delta = Current − Baseline, Remark & Ikon konsisten", () => {
    const before = filterByPeriod(rows4G, BEFORE);
    const after = filterByPeriod(rows4G, AFTER);
    for (const def of KPIS_4G) {
      const res = buildKpiResult({ category: "4G", def, beforeRows: before, afterRows: after });
      expect(res.delta).toBeCloseTo(res.current - res.baseline, 9);
      expect(REMARKS).toContain(res.remark);
      expect(res.icon).toBe(iconOf(res.remark));
      expect(Number.isFinite(res.growth)).toBe(true);
    }
  });
});

describe("edge cases", () => {
  it("pembagian 0 — KPI rate atas baris den=0 → 0", () => {
    const blank: ComputedRow = computeRow2G({} as MeasRow);
    // AY/AZ tidak ada → raw n() = 0 → safeRatio 0
    const avail = KPIS_2G.find((d) => d.name === "Availability (%)")!;
    expect(aggregate([blank], avail)).toBe(0);
  });

  it("baris kosong — computeRow tidak melempar, nilai aman", () => {
    const r = computeRow2G({} as MeasRow);
    expect(r.siteId).toBe("");
    expect(r.availability).toBe(0);
    expect(r.traffic).toBe(0);
    expect(r.date).toBe("");
    expect(r.beginTime).toBeNull();
    const r4 = computeRow4G({} as MeasRow);
    expect(r4.availability).toBe(0);
    expect(r4.retainability).toBe(100); // 100 - 0
  });

  it("periode kosong (tanpa baris) — baseline & current = 0, tidak melempar", () => {
    const def = KPIS_2G.find((d) => d.name === "Traffic (Erl)")!;
    const res = buildKpiResult({ category: "2G", def, beforeRows: [], afterRows: [] });
    expect(res.baseline).toBe(0);
    expect(res.current).toBe(0);
    expect(res.delta).toBe(0);
  });

  it("sektor < 3 — agregasi tetap jalan", () => {
    const twoSectors = rows2G.filter((r) => r.sector === "1" || r.sector === "2");
    const def = KPIS_2G.find((d) => d.name === "Payload (GB)")!;
    const total = aggregate(twoSectors, def);
    expect(total).toBeGreaterThan(0);
    expect(new Set(twoSectors.map((r) => r.sector)).size).toBe(2);
  });

  it("tanpa data 5G — hanya 2G/4G tersedia (kpi5G opsional)", () => {
    // Tidak ada baris 5G; KPI 5G tidak dibangun. Konsistensi sistem 2G/4G tetap.
    expect(rows2G.every((r) => r.system === "2G")).toBe(true);
    expect(rows4G.every((r) => r.system === "4G")).toBe(true);
  });
});
