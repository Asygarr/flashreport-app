/**
 * Unit validation — excel-fns (kasus tepi), siteId extraction, kriteria C1..C5.
 * Acuan: plan/05-testing-validation.md §3 (Unit).
 */
import { describe, expect, it } from "vitest";
import {
  average,
  ifError,
  left,
  len,
  mid,
  n,
  right,
  round,
  s,
  safeRatio,
  sum,
  textDate,
  textTime,
  vlookup,
} from "../src/engine/excel-fns.ts";
import { computeRow2G } from "../src/engine/compute-rows.ts";
import { criteriaOf, remarkCriteria } from "../src/engine/increment-engine.ts";
import type { MeasRow } from "../src/engine/types.ts";

describe("excel-fns — kasus tepi", () => {
  it("string kosong & batas", () => {
    expect(left("", 3)).toBe("");
    expect(right("", 3)).toBe("");
    expect(mid("ABC", 0, 2)).toBe(""); // start < 1
    expect(mid("ABC", 2, 10)).toBe("BC"); // len melebihi
    expect(right("ABC", 0)).toBe("");
    expect(len("")).toBe(0);
  });

  it("n — strip persen & non-angka → 0", () => {
    expect(n("5%")).toBe(5);
    expect(n("12.5")).toBe(12.5);
    expect(n("abc")).toBe(0);
    expect(n("")).toBe(0);
    expect(n(null)).toBe(0);
    expect(n(undefined)).toBe(0);
    expect(n(7)).toBe(7);
  });

  it("ifError — throw / NaN / Infinity → fallback", () => {
    expect(ifError(() => {
      throw new Error("x");
    }, 0)).toBe(0);
    expect(ifError(() => NaN, 0)).toBe(0);
    expect(ifError(() => Infinity, -1)).toBe(-1);
    expect(ifError(() => 42, 0)).toBe(42);
  });

  it("safeRatio — IF(num>0,num/den,0) lalu IFERROR→0", () => {
    expect(safeRatio(0, 5)).toBe(0); // num tidak > 0
    expect(safeRatio(5, 0)).toBe(0); // bagi 0
    expect(safeRatio(-3, 5)).toBe(0); // num negatif
    expect(safeRatio(10, 4)).toBe(2.5);
  });

  it("average — abaikan non-finite, kosong → 0", () => {
    expect(average(1, 2, 3)).toBe(2);
    expect(average(NaN, 2, 4)).toBe(3);
    expect(average()).toBe(0);
  });

  it("sum — abaikan non-finite", () => {
    expect(sum(1, 2, NaN, 3)).toBe(6);
  });

  it("round — half-away-from-zero", () => {
    expect(round(2.5, 0)).toBe(3);
    expect(round(-2.5, 0)).toBe(-3);
    expect(round(99.728, 2)).toBe(99.73);
    expect(round(0.125, 2)).toBe(0.13);
  });

  it("textDate / textTime — null aman", () => {
    expect(textDate(null)).toBe("");
    expect(textTime(null)).toBe("");
    const d = new Date(2026, 5, 15, 19, 0); // 15 Jun 2026 19:00 lokal
    expect(textDate(d)).toBe("15/06/26");
    expect(textTime(d)).toBe("19:00");
  });

  it("vlookup — miss → undefined", () => {
    const map = new Map<string, { v: number }>([["A", { v: 1 }]]);
    expect(vlookup("A", map)?.v).toBe(1);
    expect(vlookup("Z", map)).toBeUndefined();
  });

  it("s — Date/number/null → string", () => {
    expect(s(null)).toBe("");
    expect(s(5)).toBe("5");
  });
});

describe("siteId extraction (via computeRow2G kolom A)", () => {
  // AC = NodeB Name → SiteId 6 char dengan penanganan prefix '-'/'_'.
  function siteIdFrom(ac: string): string {
    const row: MeasRow = { AC: ac, AB: "x", R: null };
    return computeRow2G(row).siteId;
  }

  it("tanpa prefix → 6 char pertama", () => {
    expect(siteIdFrom("TDE026XYZ")).toBe("TDE026");
  });

  it("prefix '_' → lewati 2 char lalu ambil 6", () => {
    expect(siteIdFrom("C_TDE026M21_JikoCobo-TBG")).toBe("TDE026");
  });

  it("prefix '-' → lewati 2 char lalu ambil 6", () => {
    expect(siteIdFrom("C-TDE026M21")).toBe("TDE026");
  });
});

describe("kriteria C1..C5 (higher- & lower-is-better)", () => {
  it("higher-better — baseline menentukan kriteria", () => {
    expect(criteriaOf(85, true)).toBe("C1"); // ≤90
    expect(criteriaOf(93, true)).toBe("C2"); // ≤95
    expect(criteriaOf(96, true)).toBe("C3"); // ≤97
    expect(criteriaOf(98, true)).toBe("C4"); // ≤99
    expect(criteriaOf(99.5, true)).toBe("C5"); // ≤100
  });

  it("lower-better — pakai 100-baseline", () => {
    expect(criteriaOf(11, false)).toBe("C1"); // 100-11=89 ≤90
    expect(criteriaOf(6, false)).toBe("C2"); // 94 ≤95
    expect(criteriaOf(4, false)).toBe("C3"); // 96 ≤97
    expect(criteriaOf(2, false)).toBe("C4"); // 98 ≤99
    expect(criteriaOf(0.5, false)).toBe("C5"); // 99.5 ≤100
  });

  it("remark per kriteria — ambang IMPROVED/DEGRADED/MAINTAIN", () => {
    // C1: up 0.2, down 0
    expect(remarkCriteria("C1", 0.25)).toBe("IMPROVED");
    expect(remarkCriteria("C1", 0.1)).toBe("MAINTAIN");
    expect(remarkCriteria("C1", -0.01)).toBe("DEGRADED");
    // C2: up 0.1, down -0.02
    expect(remarkCriteria("C2", 0.15)).toBe("IMPROVED");
    expect(remarkCriteria("C2", 0)).toBe("MAINTAIN");
    expect(remarkCriteria("C2", -0.05)).toBe("DEGRADED");
    // C3: up 0.05, down -0.05
    expect(remarkCriteria("C3", 0.06)).toBe("IMPROVED");
    expect(remarkCriteria("C3", -0.06)).toBe("DEGRADED");
    // C4: up 0.02, down -0.1
    expect(remarkCriteria("C4", 0.03)).toBe("IMPROVED");
    expect(remarkCriteria("C4", -0.05)).toBe("MAINTAIN");
    expect(remarkCriteria("C4", -0.2)).toBe("DEGRADED");
    // C5: up 0, down -0.2
    expect(remarkCriteria("C5", 0.01)).toBe("IMPROVED");
    expect(remarkCriteria("C5", -0.1)).toBe("MAINTAIN");
    expect(remarkCriteria("C5", -0.25)).toBe("DEGRADED");
  });
});
