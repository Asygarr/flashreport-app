/**
 * Integrasi — compute-rows vs golden (Excel data_only) untuk site TDE026.
 * Acuan: plan/05-testing-validation.md §3 (Integrasi compute-rows), §4 (regression).
 *
 * Golden = test/golden/TDE026.json: 'input' kolom mentah R.. → diumpankan ke engine,
 * 'expected' kolom biru A..P = nilai cached Excel (sumber kebenaran).
 *
 * Deviasi terdokumentasi (lihat test/golden/DEVIATIONS.md):
 *   R_2G kolom M (Accessibility) & N (Retainability): Excel = PECAHAN (0..1),
 *   engine menyajikan ×100 (persen). Diverifikasi sebagai engine ≈ excel × 100.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { computeRow2G, computeRow4G } from "../src/engine/compute-rows.ts";
import type { MeasRow } from "../src/engine/types.ts";

interface GoldenRow {
  input: Record<string, unknown>;
  expected: Record<string, unknown>;
}
interface Golden {
  site: string;
  r2g: GoldenRow[];
  r4g: GoldenRow[];
}

const golden = JSON.parse(
  readFileSync(new URL("./golden/TDE026.json", import.meta.url), "utf-8"),
) as Golden;

/** Faktor skala deviasi engine/excel per kolom numerik (engine = excel × faktor). */
const SCALE_2G: Record<string, number> = { M: 100, N: 100 };
const SCALE_4G: Record<string, number> = {};

/** Pemetaan kolom biru A..P → field ComputedRow. */
const COL_FIELD: Record<string, string> = {
  A: "siteId",
  B: "neidSector",
  C: "unikPOI",
  D: "sector",
  E: "band",
  F: "macroMicro",
  G: "date",
  H: "time",
  I: "key",
  J: "floor",
  K: "cover",
  L: "availability",
  M: "accessibility",
  N: "retainability",
  O: "payload",
  P: "traffic",
};
const NUMERIC_COLS = new Set(["L", "M", "N", "O", "P"]);
const TOL = 1e-6;

function norm(v: unknown): string {
  return v == null ? "" : String(v);
}

function compareRows(
  rows: GoldenRow[],
  compute: (r: MeasRow) => Record<string, unknown>,
  scale: Record<string, number>,
  exclude: Set<string> = new Set(),
): string[] {
  const mismatches: string[] = [];
  rows.forEach((gr, idx) => {
    const out = compute(gr.input as MeasRow);
    for (const [col, field] of Object.entries(COL_FIELD)) {
      if (exclude.has(col)) continue;
      const exp = gr.expected[col];
      const got = out[field];
      if (NUMERIC_COLS.has(col)) {
        const factor = scale[col] ?? 1;
        const expNum = (exp == null ? 0 : Number(exp)) * factor;
        const gotNum = typeof got === "number" ? got : Number(got);
        const tol = Math.max(TOL, Math.abs(expNum) * 1e-9);
        if (!(Math.abs(gotNum - expNum) <= tol)) {
          mismatches.push(
            `row#${idx} ${col}(${field}): engine=${gotNum} expected=${expNum}` +
              (factor !== 1 ? ` [skala×${factor}]` : ""),
          );
        }
      } else {
        if (norm(got) !== norm(exp)) {
          mismatches.push(`row#${idx} ${col}(${field}): engine="${norm(got)}" expected="${norm(exp)}"`);
        }
      }
    }
  });
  return mismatches;
}

describe("golden compute-rows vs Excel (TDE026)", () => {
  it("golden dataset memuat 45 baris per sistem", () => {
    expect(golden.r2g.length).toBe(45);
    expect(golden.r4g.length).toBe(45);
  });

  it("R_2G — kolom A..P cocok golden (N diperhitungkan skala ×100; M dikecualikan, lihat test deviasi)", () => {
    const m = compareRows(
      golden.r2g,
      (r) => computeRow2G(r) as unknown as Record<string, unknown>,
      SCALE_2G,
      new Set(["M"]), // M = deviasi terdokumentasi (koreksi typo spec §4.1)
    );
    expect(m).toEqual([]);
  });

  it("R_4G — semua kolom A..P cocok golden", () => {
    const m = compareRows(golden.r4g, (r) => computeRow4G(r) as unknown as Record<string, unknown>, SCALE_4G);
    expect(m).toEqual([]);
  });

  // ── Deviasi terdokumentasi (lihat test/golden/DEVIATIONS.md) ──
  const sr = (num: number, den: number) => (num > 0 && den ? num / den : 0);
  const num = (row: Record<string, unknown>, k: string) => {
    const v = row[k];
    return v == null ? 0 : Number(v);
  };

  it("DEVIASI #1 — R_2G N (Retainability): engine = Excel × 100 (persen vs pecahan)", () => {
    for (const gr of golden.r2g) {
      const out = computeRow2G(gr.input as MeasRow);
      const expN = Number(gr.expected.N);
      expect(expN).toBeLessThan(1.5); // Excel = pecahan
      expect(out.retainability).toBeCloseTo(expN * 100, 6); // engine = persen
    }
  });

  it("DEVIASI #2 — R_2G M (Accessibility): Excel komponen TBF_DL = 0, engine pakai BI/BJ (koreksi typo §4.1)", () => {
    let maxDevPP = 0;
    for (const gr of golden.r2g) {
      const inp = gr.input as Record<string, unknown>;
      const expM = Number(gr.expected.M); // pecahan
      const sdsr = sr(num(inp, "BG"), num(inp, "BH"));
      const tbfDl = sr(num(inp, "BI"), num(inp, "BJ"));
      const tchBlock = sr(num(inp, "BC"), num(inp, "BD"));
      // (a) Excel cached = AVERAGE(SDSR, 0, 1-TCH_Block) — komponen tengah nol
      const excelFormula = (sdsr + 0 + (1 - tchBlock)) / 3;
      expect(excelFormula).toBeCloseTo(expM, 9);
      // (b) Engine = AVERAGE(SDSR, BI/BJ, 1-TCH_Block) × 100
      const engineFraction = (sdsr + tbfDl + (1 - tchBlock)) / 3;
      const out = computeRow2G(gr.input as MeasRow);
      expect(out.accessibility).toBeCloseTo(engineFraction * 100, 6);
      // (c) Engine ≥ Excel (menambah BI/BJ ≥ 0); deviasi kecil & terbatas
      expect(engineFraction).toBeGreaterThanOrEqual(expM - 1e-12);
      maxDevPP = Math.max(maxDevPP, Math.abs(engineFraction - expM) * 100);
    }
    // Deviasi maksimum < 0.5 poin persen (terdokumentasi & disetujui)
    expect(maxDevPP).toBeLessThan(0.5);
  });
});
