/**
 * UploadPanel: drag & drop / pilih banyak file meas (.xlsx), validasi sederhana,
 * baca ke ArrayBuffer, lalu serahkan ke parent untuk diproses worker.
 */
import { useCallback, useRef, useState } from "react";
import type { RawFile } from "../lib/protocol.ts";

interface Props {
  onFiles: (files: RawFile[]) => void;
  busy: boolean;
}

async function toRawFile(file: File): Promise<RawFile> {
  const buffer = await file.arrayBuffer();
  return { name: file.name, buffer };
}

export function UploadPanel({ onFiles, busy }: Props) {
  const [drag, setDrag] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const handle = useCallback(
    async (list: FileList | null) => {
      setError(null);
      if (!list || list.length === 0) return;
      const files = [...list].filter((f) => /\.xlsx?$/i.test(f.name));
      if (files.length === 0) {
        setError("Hanya file .xlsx / .xls yang didukung.");
        return;
      }
      setPicked(files.map((f) => f.name));
      const raws = await Promise.all(files.map(toRawFile));
      onFiles(raws);
    },
    [onFiles],
  );

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setDrag(true);
      }}
      onDragLeave={() => setDrag(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDrag(false);
        void handle(e.dataTransfer.files);
      }}
      className={`rounded-xl border-2 border-dashed p-6 text-center transition ${
        drag ? "border-blue-400 bg-blue-50" : "border-slate-300 bg-slate-50"
      }`}
    >
      <input
        ref={inputRef}
        type="file"
        accept=".xlsx,.xls"
        multiple
        className="hidden"
        onChange={(e) => void handle(e.target.files)}
      />
      <p className="text-sm text-slate-600">
        Tarik & lepas file <strong>meas 2G / 4G</strong> di sini, atau
      </p>
      <button
        type="button"
        disabled={busy}
        onClick={() => inputRef.current?.click()}
        className="mt-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
      >
        Pilih File
      </button>
      {picked.length > 0 && (
        <ul className="mt-3 space-y-1 text-left text-xs text-slate-500">
          {picked.map((n) => (
            <li key={n} className="truncate">
              • {n}
            </li>
          ))}
        </ul>
      )}
      {error && <p className="mt-2 text-xs text-red-600">{error}</p>}
      <p className="mt-3 text-[11px] text-slate-400">
        Semua proses berjalan di komputer Anda — data tidak dikirim ke mana pun.
      </p>
    </div>
  );
}
