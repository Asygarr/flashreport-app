import { describe, expect, it } from "vitest";
import type { ComputedRow } from "../src/engine/types.ts";
import { aggregateChart } from "../src/engine/chart-aggregator.ts";
import { KPI_ACCESSORS, PANELS_2G, PANELS_4G } from "../src/engine/chart-config.ts";
import { buildPanelOption, SECTOR_COLORS } from "../src/engine/chart-renderer.ts";
import {
  buildSystemCharts,
  byCellSize,
  distinctCellSizes,
  buildPrbSectorPanels,
} from "../src/engine/charts.ts";

/** Bangun ComputedRow minimal untuk uji grafik. */
function mkRow(
  sector: string,
  hour: number,
  fields: Partial<ComputedRow> & { raw?: Record<string, unknown> },
): ComputedRow {
  return {
    system: "2G",
    siteId: "TDE026",
    neidSector: "",
    unikPOI: "",
    sector,
    band: "",
    macroMicro: "",
    date: "",
    time: "",
    key: "",
    floor: "",
    cover: "",
    availability: 0,
    accessibility: 0,
    retainability: 0,
    payload: 0,
    traffic: 0,
    beginTime: new Date(2026, 5, 16, hour, 0),
    raw: {},
    ...fields,
  } as ComputedRow;
}

describe("aggregateChart", () => {
  it("mengelompokkan per sektor & jam, sum payload", () => {
    const rows = [
      mkRow("1", 10, { payload: 2 }),
      mkRow("1", 10, { payload: 3 }),
      mkRow("1", 11, { payload: 1 }),
      mkRow("2", 10, { payload: 5 }),
    ];
    const data = aggregateChart(rows, KPI_ACCESSORS["2G_PAYLOAD"]!);
    expect(data.hours).toEqual(["10:00", "11:00"]);
    const s1 = data.series.find((s) => s.sector === "1")!;
    const s2 = data.series.find((s) => s.sector === "2")!;
    expect(s1.data).toEqual([5, 1]); // jam10=2+3, jam11=1
    expect(s2.data).toEqual([5, null]); // jam10=5, jam11 tak ada
  });

  it("rate diagregasi Σnum/Σdenum ×100", () => {
    const rows = [
      mkRow("1", 10, { raw: { AY: 8, AZ: 10 } }),
      mkRow("1", 10, { raw: { AY: 9, AZ: 10 } }),
    ];
    const data = aggregateChart(rows, KPI_ACCESSORS["2G_AVAIL"]!);
    expect(data.series[0]!.data[0]).toBeCloseTo(85); // (8+9)/(10+10)*100
  });

  it("hanya emit sektor yang ada (sektor < 3)", () => {
    const rows = [mkRow("1", 10, { payload: 1 })];
    const data = aggregateChart(rows, KPI_ACCESSORS["2G_PAYLOAD"]!);
    expect(data.series).toHaveLength(1);
    expect(data.series[0]!.sector).toBe("1");
  });
});

describe("chart-config katalog", () => {
  it("jumlah panel sesuai CHARTS.txt", () => {
    expect(PANELS_2G).toHaveLength(18);
    // 4G: 46 panel asli − 3 panel PRB statis + 1 marker dinamis = 44 (lihat plan 07 §3.3).
    expect(PANELS_4G).toHaveLength(44);
  });

  it("panel PRB statis diganti satu marker dinamis", () => {
    expect(PANELS_4G.filter((p) => p.prbSector)).toHaveLength(1);
    expect(PANELS_4G.some((p) => p.title === "DL PRB Sec-1")).toBe(false);
  });

  it("Payload bertipe area", () => {
    expect(PANELS_2G.find((p) => p.kpiKey === "2G_PAYLOAD")!.type).toBe("area");
    expect(PANELS_4G.find((p) => p.kpiKey === "4G_PAYLOAD")!.type).toBe("area");
  });
});

describe("chart-renderer", () => {
  it("area → line + areaStyle", () => {
    const data = { hours: ["10:00"], series: [{ sector: "1", name: "Sektor 1", data: [2] }] };
    const opt = buildPanelOption({ index: 2, title: "Payload", type: "area", kpiKey: "2G_PAYLOAD" }, data);
    const series = (opt["series"] as Record<string, unknown>[])[0]!;
    expect(series["type"]).toBe("line");
    expect(series["areaStyle"]).toBeDefined();
  });

  it("bar → type bar", () => {
    const data = { hours: ["10:00"], series: [{ sector: "1", name: "Sektor 1", data: [2] }] };
    const opt = buildPanelOption({ index: 17, title: "TA", type: "bar", kpiKey: null }, data);
    const series = (opt["series"] as Record<string, unknown>[])[0]!;
    expect(series["type"]).toBe("bar");
  });

  it("warna sektor sesuai template (merah/biru/hijau)", () => {
    const data = {
      hours: ["10:00"],
      series: [
        { sector: "1", name: "S1", data: [1] },
        { sector: "2", name: "S2", data: [2] },
        { sector: "3", name: "S3", data: [3] },
      ],
    };
    const opt = buildPanelOption({ index: 0, title: "Avail", type: "line", kpiKey: "2G_AVAIL" }, data);
    const series = opt["series"] as Record<string, unknown>[];
    expect((series[0]!["itemStyle"] as Record<string, unknown>)["color"]).toBe(SECTOR_COLORS["1"]);
    expect((series[1]!["itemStyle"] as Record<string, unknown>)["color"]).toBe(SECTOR_COLORS["2"]);
    expect((series[2]!["itemStyle"] as Record<string, unknown>)["color"]).toBe(SECTOR_COLORS["3"]);
  });

  it("markerHours menambah markPoint pada seri pertama", () => {
    const data = { hours: ["10:00", "11:00"], series: [{ sector: "1", name: "S1", data: [1, 2] }] };
    const opt = buildPanelOption(
      { index: 0, title: "Avail", type: "line", kpiKey: "2G_AVAIL" },
      data,
      { markerHours: ["11:00"] },
    );
    const series = (opt["series"] as Record<string, unknown>[])[0]!;
    expect(series["markPoint"]).toBeDefined();
  });
});

describe("buildSystemCharts", () => {
  it("memetakan panel berdata & menyaring site", () => {
    const rows = [
      mkRow("1", 10, { siteId: "TDE026", payload: 2, raw: { AY: 9, AZ: 10 } }),
      mkRow("1", 10, { siteId: "OTHER1", payload: 99, raw: { AY: 1, AZ: 10 } }),
    ];
    const panels = buildSystemCharts("2G", rows, { site: "TDE026" });
    expect(panels).toHaveLength(18);
    const payloadPanel = panels.find((p) => p.panel.kpiKey === "2G_PAYLOAD")!;
    expect(payloadPanel.hasData).toBe(true);
    // site OTHER1 tersaring → payload jam10 hanya 2
    expect(payloadPanel.data.series[0]!.data[0]).toBe(2);
    // panel tanpa kpiKey → tidak berdata
    expect(panels.find((p) => p.panel.kpiKey === null)!.hasData).toBe(false);
  });
});

describe("filter cell size (plan 07)", () => {
  it("byCellSize menyaring sesuai kategori; kosong = semua", () => {
    const rows = [
      mkRow("1", 10, { macroMicro: "MACRO" }),
      mkRow("17", 10, { macroMicro: "iMACRO" }),
    ];
    expect(byCellSize(rows)).toHaveLength(2);
    expect(byCellSize(rows, [])).toHaveLength(2);
    expect(byCellSize(rows, ["iMACRO"])).toHaveLength(1);
    expect(byCellSize(rows, ["iMACRO"])[0]!.sector).toBe("17");
  });

  it("distinctCellSizes urut MACRO → iMACRO → MICRO", () => {
    const rows = [
      mkRow("17", 10, { macroMicro: "iMACRO" }),
      mkRow("1", 10, { macroMicro: "MACRO" }),
    ];
    expect(distinctCellSizes(rows)).toEqual(["MACRO", "iMACRO"]);
  });
});

describe("aggregateChart groupBy band (plan 07)", () => {
  it("menghasilkan satu seri per band", () => {
    const rows = [
      mkRow("17", 10, { band: "L1800", payload: 3 }),
      mkRow("17", 10, { band: "E900", payload: 5 }),
      mkRow("17", 11, { band: "L1800", payload: 2 }),
    ];
    const data = aggregateChart(rows, KPI_ACCESSORS["4G_PAYLOAD"]!, { groupBy: "band" });
    expect(data.series.map((s) => s.sector).sort()).toEqual(["E900", "L1800"]);
    const l1800 = data.series.find((s) => s.sector === "L1800")!;
    expect(l1800.name).toBe("L1800");
    expect(l1800.data).toEqual([3, 2]);
  });
});

describe("buildPrbSectorPanels (plan 07)", () => {
  it("satu panel per sektor, judul mengikuti nomor sektor", () => {
    const rows = [
      mkRow("1", 10, { siteId: "TDE026", band: "L1800" }),
      mkRow("2", 10, { siteId: "TDE026", band: "L1800" }),
      mkRow("3", 10, { siteId: "TDE026", band: "L1800" }),
    ];
    const panels = buildPrbSectorPanels(rows);
    expect(panels.map((p) => p.panel.title)).toEqual([
      "DL PRB Sec-1",
      "DL PRB Sec-2",
      "DL PRB Sec-3",
    ]);
  });

  it("site iMACRO → judul DL PRB Sec-17", () => {
    const rows = [mkRow("17", 10, { siteId: "PIN025", band: "L1800", macroMicro: "iMACRO" })];
    const panels = buildPrbSectorPanels(rows);
    expect(panels).toHaveLength(1);
    expect(panels[0]!.panel.title).toBe("DL PRB Sec-17");
  });
});

describe("buildSystemCharts cell size + PRB dinamis (plan 07)", () => {
  it("cellSizes=['iMACRO'] hanya menampilkan panel PRB sektor iMACRO", () => {
    const rows = [
      mkRow("1", 10, { system: "4G", siteId: "PIN025", band: "L1800", macroMicro: "MACRO" }),
      mkRow("17", 10, { system: "4G", siteId: "PIN025", band: "L1800", macroMicro: "iMACRO" }),
    ];
    const panels = buildSystemCharts("4G", rows, { site: "PIN025", cellSizes: ["iMACRO"] });
    const prb = panels.filter((p) => p.panel.title.startsWith("DL PRB Sec-"));
    expect(prb.map((p) => p.panel.title)).toEqual(["DL PRB Sec-17"]);
  });

  it("default (tanpa cellSizes) tetap memunculkan panel PRB per sektor MACRO", () => {
    const rows = [
      mkRow("1", 10, { system: "4G", siteId: "PIN025", band: "L1800", macroMicro: "MACRO" }),
      mkRow("2", 10, { system: "4G", siteId: "PIN025", band: "L1800", macroMicro: "MACRO" }),
    ];
    const panels = buildSystemCharts("4G", rows, { site: "PIN025" });
    const prb = panels.filter((p) => p.panel.title.startsWith("DL PRB Sec-"));
    expect(prb.map((p) => p.panel.title)).toEqual(["DL PRB Sec-1", "DL PRB Sec-2"]);
  });
});
