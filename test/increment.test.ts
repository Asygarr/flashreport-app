import { describe, expect, it } from "vitest";
import {
  left,
  mid,
  n,
  right,
  safeRatio,
  textDate,
  textTime,
} from "../src/engine/excel-fns.ts";
import {
  aggregate,
  criteriaOf,
  growthCriteria,
  growthSimple,
  iconOf,
  remarkCriteria,
  remarkSimple,
} from "../src/engine/increment-engine.ts";
import type { ComputedRow } from "../src/engine/types.ts";
import type { KpiDef } from "../src/engine/increment-engine.ts";

describe("excel-fns", () => {
  it("left/right/mid 1-based seperti Excel", () => {
    expect(left("ABCDEF", 2)).toBe("AB");
    expect(right("ABCDEF", 2)).toBe("EF");
    expect(mid("ABCDEF", 2, 3)).toBe("BCD");
  });

  it("n strip persen & non-angka → 0", () => {
    expect(n("5%")).toBe(5);
    expect(n("x")).toBe(0);
    expect(n(3.5)).toBe(3.5);
  });

  it("safeRatio meniru IF(num>0,num/denum,0)", () => {
    expect(safeRatio(8, 10)).toBeCloseTo(0.8);
    expect(safeRatio(0, 10)).toBe(0);
    expect(safeRatio(5, 0)).toBe(0);
  });

  it("textDate/textTime", () => {
    const d = new Date(2026, 5, 16, 11, 5);
    expect(textDate(d)).toBe("16/06/26");
    expect(textTime(d)).toBe("11:05");
  });
});

describe("kriteria & remark", () => {
  it("criteriaOf higher-better", () => {
    expect(criteriaOf(89, true)).toBe("C1");
    expect(criteriaOf(94, true)).toBe("C2");
    expect(criteriaOf(96, true)).toBe("C3");
    expect(criteriaOf(98.5, true)).toBe("C4");
    expect(criteriaOf(100, true)).toBe("C5");
  });

  it("criteriaOf lower-better pakai 100-baseline", () => {
    // baseline 'buruk' 8% → 100-8=92 → C2
    expect(criteriaOf(8, false)).toBe("C2");
  });

  it("remarkCriteria sesuai ambang C3 (>5% / <-5%)", () => {
    expect(remarkCriteria("C3", 0.06)).toBe("IMPROVED");
    expect(remarkCriteria("C3", -0.06)).toBe("DEGRADED");
    expect(remarkCriteria("C3", 0.0)).toBe("MAINTAIN");
  });

  it("remarkSimple ambang ±5%", () => {
    expect(remarkSimple(0.06)).toBe("IMPROVED");
    expect(remarkSimple(-0.06)).toBe("DEGRADED");
    expect(remarkSimple(0.0)).toBe("MAINTAIN");
  });

  it("iconOf memetakan status", () => {
    expect(iconOf("IMPROVED")).toBe("🟢");
    expect(iconOf("MAINTAIN")).toBe("🟡");
    expect(iconOf("DEGRADED")).toBe("🔴");
  });
});

describe("growth", () => {
  it("growthSimple (P-O)/O, fallback 1 saat O=0", () => {
    expect(growthSimple(10, 12)).toBeCloseTo(0.2);
    expect(growthSimple(0, 5)).toBe(1);
  });

  it("growthCriteria higher-better Q>0", () => {
    // O=90% P=95% → ((1-.9)-(1-.95))/(1-.9) = .05/.1 = 0.5
    expect(growthCriteria(90, 95, true)).toBeCloseTo(0.5);
  });

  it("growthCriteria lower-better = O-P (pecahan)", () => {
    // O=8% P=2% → 0.06
    expect(growthCriteria(8, 2, false)).toBeCloseTo(0.06);
  });
});

describe("aggregate", () => {
  const mk = (raw: Record<string, unknown>): ComputedRow =>
    ({ raw } as unknown as ComputedRow);

  it("rate = Σnum/Σdenum ×100", () => {
    const def: KpiDef = {
      name: "x",
      kind: "rate",
      higherBetter: true,
      criteriaBased: true,
      num: (r) => n(r.raw["AY"]),
      den: (r) => n(r.raw["AZ"]),
    };
    const rows = [mk({ AY: 8, AZ: 10 }), mk({ AY: 9, AZ: 10 })];
    // (8+9)/(10+10)*100 = 85
    expect(aggregate(rows, def)).toBeCloseTo(85);
  });

  it("sum menjumlahkan value", () => {
    const def: KpiDef = {
      name: "x",
      kind: "sum",
      higherBetter: true,
      criteriaBased: false,
      value: (r) => n(r.raw["v"]),
    };
    const rows = [mk({ v: 1.5 }), mk({ v: 2.5 })];
    expect(aggregate(rows, def)).toBeCloseTo(4);
  });
});
