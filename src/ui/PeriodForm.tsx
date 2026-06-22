/**
 * PeriodForm: input periode Before / After + pemilihan jam bersama.
 *
 * Catatan spesifikasi (context.instructions.md 5.3):
 *  - After  = tanggal Flash Report dibuat = tanggal data meas (diambil dari data, default terakhir).
 *  - Before = tanggal On Air / standarisasi parameter → DIINPUT MANUAL
 *             (Sitelist tidak menyimpan OA date). Berupa rentang (Multiple Items).
 *  - Jam Before HARUS sama dengan jam After → jam dipilih sekali, mengikuti jam yang
 *    benar-benar ada pada tanggal After di data meas, lalu dipakai untuk keduanya.
 *
 * Tata letak meniru template (2 grup slicer: Date_After & Date_Before), bukan 3 field sejajar.
 */
import type { LoadedMeta } from "../lib/protocol.ts";

export interface PeriodFormValue {
  beforeStart: string; // YYYY-MM-DD
  beforeEnd: string; // YYYY-MM-DD
  afterDate: string; // YYYY-MM-DD
  /** jam "HH" yang dipakai untuk Before & After. Kosong = semua jam. */
  hours: string[];
}

interface Props {
  meta: LoadedMeta;
  value: PeriodFormValue;
  onChange: (v: PeriodFormValue) => void;
}

/** Jam yang tersedia pada tanggal After (sesuai data meas); fallback ke seluruh jam. */
function afterHoursOf(meta: LoadedMeta, afterDate: string): string[] {
  const h = meta.hoursByDate[afterDate];
  return h && h.length > 0 ? h : meta.hours;
}

export function PeriodForm({ meta, value, onChange }: Props) {
  const set = (patch: Partial<PeriodFormValue>) => onChange({ ...value, ...patch });
  const afterHours = afterHoursOf(meta, value.afterDate);
  const allSelected = value.hours.length === 0 || value.hours.length === afterHours.length;

  /** Ganti tanggal After: jam ikut menyesuaikan jam pada tanggal tsb (default semua terpilih). */
  const changeAfter = (afterDate: string) => {
    set({ afterDate, hours: [...afterHoursOf(meta, afterDate)] });
  };

  const toggleHour = (h: string) => {
    const base = value.hours.length === 0 ? [...afterHours] : value.hours;
    const next = base.includes(h) ? base.filter((x) => x !== h) : [...base, h];
    // Jangan biarkan kosong (kosong = semua jam → memecah aturan "jam Before = jam After").
    set({ hours: next.length > 0 ? next.sort() : [...afterHours] });
  };

  return (
    <div className="space-y-4">
      {/* Grup 1 — After: tanggal FR dari data meas */}
      <fieldset className="rounded-lg border border-slate-200 p-3">
        <legend className="px-1 text-xs font-semibold uppercase text-slate-400">
          After — tanggal Flash Report (dari data meas)
        </legend>
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium text-slate-600">Tanggal After</span>
          <select
            value={value.afterDate}
            onChange={(e) => changeAfter(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          >
            {meta.dates.length === 0 && <option value="">(tidak ada tanggal)</option>}
            {meta.dates.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </label>
      </fieldset>

      {/* Grup 2 — Before: OA / standarisasi parameter (manual) */}
      <fieldset className="rounded-lg border border-slate-200 p-3">
        <legend className="px-1 text-xs font-semibold uppercase text-slate-400">
          Before — OA / standarisasi parameter (set manual)
        </legend>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <DateField
            label="Dari tanggal"
            value={value.beforeStart}
            onChange={(v) => set({ beforeStart: v })}
          />
          <DateField
            label="Sampai tanggal"
            value={value.beforeEnd}
            onChange={(v) => set({ beforeEnd: v })}
          />
        </div>
      </fieldset>

      {/* Jam bersama — mengikuti jam pada tanggal After */}
      <div>
        <div className="mb-1 flex items-center justify-between">
          <span className="text-sm font-medium text-slate-600">
            Jam (Before disamakan dengan After)
          </span>
          <button
            type="button"
            onClick={() =>
              set({ hours: allSelected ? [afterHours[0] ?? "00"] : [...afterHours] })
            }
            className="text-xs text-blue-600 hover:underline"
          >
            {allSelected ? "Pilih sebagian" : "Pilih semua"}
          </button>
        </div>
        <p className="mb-1.5 text-xs text-slate-400">
          Jam diambil dari data meas pada tanggal After ({value.afterDate || "—"}).
        </p>
        <div className="flex flex-wrap gap-1.5">
          {afterHours.map((h) => {
            const active = value.hours.length === 0 || value.hours.includes(h);
            return (
              <button
                key={h}
                type="button"
                onClick={() => toggleHour(h)}
                className={`rounded px-2 py-1 text-xs tabular-nums transition ${
                  active
                    ? "bg-blue-600 text-white"
                    : "bg-slate-100 text-slate-500 hover:bg-slate-200"
                }`}
              >
                {h}
              </button>
            );
          })}
          {afterHours.length === 0 && (
            <span className="text-xs text-slate-400">Tidak ada jam terbaca.</span>
          )}
        </div>
      </div>
    </div>
  );
}

function DateField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <label className="flex flex-col gap-1 text-sm">
      <span className="font-medium text-slate-600">{label}</span>
      <input
        type="date"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
      />
    </label>
  );
}
