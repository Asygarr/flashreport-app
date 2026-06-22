/**
 * CLI engine Flash Report — untuk uji/validasi tanpa UI.
 *
 * Contoh:
 *   node --experimental-strip-types src/engine/cli.ts \
 *     --2g "FR/...2G...xlsx" --4g "FR/...4G_FDD...xlsx" \
 *     --sitelist "FR/...xlsx" --site TDE026 \
 *     --before 2026-06-01..2026-06-14 --after 2026-06-16 --hour 11
 */
import { readFileSync } from "node:fs";
import { parseMeas } from "./meas-parser.ts";
import { parseSitelist } from "./sitelist-parser.ts";
import { runFlashReport } from "./index.ts";
import { buildSystemCharts } from "./charts.ts";
import type { Period } from "./types.ts";

interface Args {
  [k: string]: string | true;
}

function parseArgs(argv: string[]): Args {
  const out: Args = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]!;
    if (a.startsWith("--")) {
      const key = a.slice(2);
      const next = argv[i + 1];
      if (next && !next.startsWith("--")) {
        out[key] = next;
        i++;
      } else {
        out[key] = true;
      }
    }
  }
  return out;
}

/** Parse "YYYY-MM-DD" atau rentang "YYYY-MM-DD..YYYY-MM-DD" + jam → Period. */
function toPeriod(spec: string, hours: string[]): Period {
  const [start, end] = spec.includes("..") ? spec.split("..") : [spec, spec];
  return { dateStart: start!.trim(), dateEnd: (end ?? start)!.trim(), hours };
}

function readBuf(path: string): Uint8Array {
  return new Uint8Array(readFileSync(path));
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  const path2G = args["2g"] as string | undefined;
  const path4G = args["4g"] as string | undefined;
  const pathSitelist = args["sitelist"] as string | undefined;
  const site = args["site"] as string | undefined;

  const hours =
    typeof args["hour"] === "string"
      ? (args["hour"] as string).split(",").map((h) => h.padStart(2, "0"))
      : [];

  const beforeSpec = (args["before"] as string) ?? "";
  const afterSpec = (args["after"] as string) ?? "";
  if (!beforeSpec || !afterSpec) {
    console.error("Wajib: --before <tgl|rentang> dan --after <tgl>");
    process.exit(1);
  }

  const before = toPeriod(beforeSpec, hours);
  const after = toPeriod(afterSpec, hours);

  const meas2G = path2G
    ? parseMeas(readBuf(path2G), { system: "2G", fileName: path2G })
    : undefined;
  const meas4G = path4G
    ? parseMeas(readBuf(path4G), { system: "4G", fileName: path4G })
    : undefined;
  const sitelist = pathSitelist ? parseSitelist(readBuf(pathSitelist)) : undefined;

  const result = runFlashReport({ site, meas2G, meas4G, sitelist, before, after });

  console.log(`\n=== Flash Report — site ${result.site} ===`);
  console.log(`Before: ${before.dateStart}..${before.dateEnd}  After: ${after.dateStart}` +
    (hours.length ? `  jam: ${hours.join(",")}` : "  jam: semua"));
  console.log(`Baris 2G: ${result.rows2G.length}  Baris 4G: ${result.rows4G.length}\n`);

  for (const [label, set] of [
    ["2G", result.kpi2G],
    ["4G", result.kpi4G],
  ] as const) {
    if (set.length === 0) continue;
    console.log(`-- KPI ${label} --`);
    for (const k of set) {
      const g = (k.growth * 100).toFixed(2);
      const crit = k.criteria ? ` [${k.criteria}]` : "";
      console.log(
        `${k.icon} ${k.name.padEnd(22)} O=${k.baseline.toFixed(3)}  P=${k.current.toFixed(3)}  ` +
          `Δ=${k.delta.toFixed(3)}  G=${g}%${crit}  ${k.remark}`,
      );
    }
    console.log("");
  }

  // Ringkasan grafik (Fase 2) — opsional via --charts.
  if (args["charts"]) {
    const markerHours = hours.map((h) => `${h}:00`);
    for (const [label, rows] of [
      ["2G", result.rows2G],
      ["4G", result.rows4G],
    ] as const) {
      if (rows.length === 0) continue;
      const panels = buildSystemCharts(label, rows, { site, markerHours });
      const mapped = panels.filter((p) => p.hasData);
      console.log(`-- Grafik ${label}: ${mapped.length}/${panels.length} panel berdata --`);
      for (const p of mapped) {
        const series = p.data.series
          .map((s) => `${s.name}(${s.data.filter((v) => v != null).length})`)
          .join(" ");
        console.log(`  [${p.panel.index}] ${p.panel.title.padEnd(28)} jam=${p.data.hours.length}  ${series}`);
      }
      console.log("");
    }
  }
}

main();
