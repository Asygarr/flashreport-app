/**
 * filename: penamaan file ekspor otomatis.
 * Pola: FlashReport_<SiteId>_<tanggalAfter>.<ext>  (context.instructions.md Bagian 9, plan 04 §2.5).
 */

/** Bersihkan teks agar aman dipakai sebagai nama file. */
export function safeFileToken(s: string): string {
  return s.replace(/[^A-Za-z0-9._-]+/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "");
}

/** Nama dasar laporan tanpa ekstensi: FlashReport_<site>_<YYYYMMDD>. */
export function reportBaseName(site: string, afterDate: string): string {
  const date = (afterDate || "").replace(/-/g, "");
  return `FlashReport_${safeFileToken(site || "site")}_${date || "tanpa-tanggal"}`;
}
