/**
 * SiteSelector: dropdown pilih site (6 char) dari metadata hasil load.
 */
interface Props {
  sites: string[];
  value: string;
  onChange: (site: string) => void;
}

export function SiteSelector({ sites, value, onChange }: Props) {
  return (
    <label className="flex flex-col gap-1 text-sm">
      <span className="font-medium text-slate-600">Site</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
      >
        {sites.length === 0 && <option value="">(tidak ada site)</option>}
        {sites.map((s) => (
          <option key={s} value={s}>
            {s}
          </option>
        ))}
      </select>
    </label>
  );
}
