/**
 * download: helper memicu unduhan file di browser (frontend-only, tanpa server).
 */

/** Unduh sebuah Blob dengan nama tertentu. */
export function downloadBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  // beri waktu browser memproses sebelum revoke
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Unduh sebuah data URL (mis. PNG dari ECharts) dengan nama tertentu. */
export function downloadDataUrl(dataUrl: string, fileName: string): void {
  const a = document.createElement("a");
  a.href = dataUrl;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

/** Ambil bagian base64 dari data URL "data:...;base64,XXXX". */
export function base64FromDataUrl(dataUrl: string): string {
  const i = dataUrl.indexOf(",");
  return i >= 0 ? dataUrl.slice(i + 1) : dataUrl;
}
