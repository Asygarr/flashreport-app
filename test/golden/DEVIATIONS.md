# Penyimpangan Terdokumentasi — Validasi vs Excel (site TDE026)

Acuan: [`plan/05-testing-validation.md`](../../../plan/05-testing-validation.md) §5 (DoD) & §6 (Catatan).
Golden: [`TDE026.json`](./TDE026.json) — 45 baris per sistem (3 sektor × 15 jam), nilai cached Excel (`openpyxl data_only=True`).
Test: [`golden-compute.test.ts`](../golden-compute.test.ts), [`validation-units.test.ts`](../validation-units.test.ts), [`edge-cases.test.ts`](../edge-cases.test.ts).

## Ringkasan kecocokan

| Sistem | Kolom | Status |
|---|---|---|
| R_2G | A–K (identitas), L (Availability), O (Payload), P (Traffic) | ✅ Cocok persis |
| R_2G | N (Retainability) | ⚠️ Deviasi #1 (skala) — terverifikasi |
| R_2G | M (Accessibility) | ⚠️ Deviasi #2 (koreksi typo) — terverifikasi & **disengaja** |
| R_4G | A–P (semua) | ✅ Cocok persis |

100% KPI inti 2G & 4G cocok dalam toleransi, kecuali dua penyimpangan 2G di bawah yang **disetujui** dengan sebab jelas.

---

## Deviasi #1 — R_2G N (Retainability): skala ×100

- **Excel** menyimpan `N` sebagai **pecahan** (mis. `0.9388`); rumus sel `=IFERROR(IF(BK>0,BK/BL,0),0)` tanpa `×100`.
- **Engine** menyajikan sebagai **persen** (`93.88`) agar konsisten satuan dengan Availability (L) & sistem 4G.
- **Hubungan pasti:** `engine = Excel × 100` (terverifikasi seluruh 45 baris, lihat test "DEVIASI #1").
- **Sebab:** keputusan penyajian (unit %), bukan kesalahan perhitungan. **Disetujui.**

## Deviasi #2 — R_2G M (Accessibility): koreksi typo `BI/BJ`

- **Rumus Excel asli** komponen tengah (TBF_DL) ber-**typo** sehingga nilainya **0** untuk seluruh baris.
  Terbukti: `Excel_M = AVERAGE(SDSR=BG/BH, 0, 1−TCH_Block=1−BC/BD)` cocok **persis** semua 45 baris.
- **Engine** sengaja memakai versi **benar** `TBF_DL = BI/BJ` sesuai instruksi
  [`context.instructions.md`](../../../.github/instructions/context.instructions.md) §4.1
  ("rumus asli Excel ada typo `BG/BJ` … maksud sebenarnya `BI/BJ`. Replikasikan versi yang benar").
- **Hubungan:** `engine ≥ Excel` (menambah komponen `BI/BJ ≥ 0`); deviasi maksimum **< 0.5 poin persen**
  (terverifikasi, lihat test "DEVIASI #2"). Ditambah skala ×100 seperti Deviasi #1.
- **Sebab:** koreksi yang **disengaja & dimandatkan spec**. **Disetujui.**

---

## Keterbatasan — rantai penuh INCREMENT tidak direproduksi

- Sheet `INCREMENT` pada template memakai **label periode usang** (kolom O ≈ `27 Dec 25`,
  kolom P ≈ `01 Jan 26`) yang **tidak cocok** dengan data `R_2G`/`R_4G` (Juni 2026). Nilai increment
  cached berasal dari refresh pivot dataset lain, sehingga **tidak dapat direproduksi** dari baris R_* saat ini.
- **Mitigasi:** logika increment (Before/After/Delta/Growth/Remark/Ikon, kriteria C1–C5) divalidasi via
  **unit test** ([`validation-units.test.ts`](../validation-units.test.ts)) dan **integrasi konsistensi**
  atas data TDE026 nyata dengan split Before=15/06 vs After=16/06
  ([`edge-cases.test.ts`](../edge-cases.test.ts)). Kecocokan angka-per-angka vs Excel menanti template
  dengan periode increment yang sinkron dengan data meas.

## Catatan teknis

- Pembulatan `ROUND(...,2)` engine = half-away-from-zero (terverifikasi unit test `round`).
- Golden diekstrak ulang via [`_extract/extract_golden.py`](../../../../_extract/extract_golden.py).
