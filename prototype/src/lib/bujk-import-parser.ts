import * as XLSX from "xlsx";
import { isValidNIB, BatchValidationSummary, RowValidation, CellError } from "./import-validators";
import type { BUJKInsert, BUJKSbuInsert } from "./services/master-data";
import { buildSbuDedupKey, isSbuActive } from "./services/master-data";

export interface OssBujkColumnDef {
  key: string;
  label: string;
  required?: boolean;
  aliases: string[];
}

export const OSS_BUJK_PREVIEW_COLUMNS: OssBujkColumnDef[] = [
  { key: "nama_bu", label: "Nama Badan Usaha", required: true, aliases: ["namabu", "namabadanusaha", "namabujk"] },
  { key: "nib", label: "NIB", required: true, aliases: ["nib", "nib13digit"] },
  { key: "kbli", label: "Kode KBLI", required: false, aliases: ["kbli", "kodekbli"] },
  { key: "judul_kbli", label: "Judul KBLI", required: false, aliases: ["judulkbli"] },
  { key: "kode_subklasifikasi", label: "Kode Subklasifikasi", required: false, aliases: ["kodesubklasifikasi"] },
  { key: "subklasifikasi", label: "Subklasifikasi", required: false, aliases: ["subklasifikasi", "namasubklasifikasi"] },
  { key: "nomor_registrasi", label: "No. Registrasi SBU", required: false, aliases: ["nomorregistrasi", "noregistrasisbu", "nomorregistrasisbu"] },
  { key: "kualifikasi", label: "Kualifikasi", required: false, aliases: ["kualifikasi", "kualifikasibujk"] },
  { key: "sifat", label: "Sifat", required: false, aliases: ["sifat"] },
  { key: "lokasi_usaha", label: "Alamat Usaha", required: false, aliases: ["lokasiusaha", "alamatusaha", "alamatkantor", "alamat"] },
  { key: "asosiasi", label: "Asosiasi", required: false, aliases: ["asosiasi"] },
  { key: "nama_pjbu", label: "Nama PJBU", required: false, aliases: ["namapjbu", "pjbu"] },
  { key: "nama_pjtbu", label: "Nama PJTBU", required: false, aliases: ["namapjtbu", "pjtbu"] },
  { key: "nama_pjskbu", label: "Nama PJSKBU", required: false, aliases: ["namapjskbu", "pjskbu"] },
  { key: "nama_pjskbu_2", label: "Nama PJSKBU 2", required: false, aliases: ["namapjskbu2", "pjskbu2"] },
  { key: "tanggal_ditetapkan", label: "Tanggal Ditetapkan", required: false, aliases: ["tanggalditetapkan", "tglditetapkan"] },
  { key: "tanggal_masa_berlaku", label: "Masa Berlaku", required: false, aliases: ["tanggalmasaberlaku", "masaberlaku", "tanggalkedaluwarsasbu"] }
];

export interface BujkDedupSummary {
  totalInputRows: number;
  validInputRows: number;
  uniqueCompanies: number;
  uniqueSbuRows: number;
  duplicateSbuSkipped: number;
}

export interface GroupedBujkImportPayload {
  masterRecords: BUJKInsert[];
  sbuRecords: Omit<BUJKSbuInsert, "bujk_id">[];
  summary: BujkDedupSummary;
}

export function normalizeHeaderToken(header: string): string {
  return String(header ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

/**
 * Mengonversi tanggal Excel serial number (misal: 45742, 46837), Date object,
 * atau string YYYY-MM-DD / DD/MM/YYYY menjadi string ISO YYYY-MM-DD.
 */
export function parseExcelDateToISO(value: unknown): string | null {
  if (value === null || value === undefined || value === "") return null;

  if (value instanceof Date && !isNaN(value.getTime())) {
    const y = value.getFullYear();
    const m = String(value.getMonth() + 1).padStart(2, "0");
    const d = String(value.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  if (typeof value === "number" && Number.isFinite(value) && value > 1000) {
    const parsed = XLSX.SSF.parse_date_code(value);
    if (parsed && parsed.y >= 1900 && parsed.m >= 1 && parsed.d >= 1) {
      return `${String(parsed.y).padStart(4, "0")}-${String(parsed.m).padStart(2, "0")}-${String(parsed.d).padStart(2, "0")}`;
    }
  }

  const str = String(value).trim();
  if (!str) return null;

  if (/^\d{4,6}(\.\d+)?$/.test(str)) {
    const num = Number(str);
    if (num > 1000) {
      const parsed = XLSX.SSF.parse_date_code(num);
      if (parsed && parsed.y >= 1900 && parsed.m >= 1 && parsed.d >= 1) {
        return `${String(parsed.y).padStart(4, "0")}-${String(parsed.m).padStart(2, "0")}-${String(parsed.d).padStart(2, "0")}`;
      }
    }
  }

  if (/^\d{4}-\d{2}-\d{2}/.test(str)) {
    return str.slice(0, 10);
  }

  const dmyMatch = str.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
  if (dmyMatch) {
    const day = Number(dmyMatch[1]);
    const month = Number(dmyMatch[2]);
    const year = Number(dmyMatch[3]);
    const dt = new Date(year, month - 1, day);
    if (!isNaN(dt.getTime()) && dt.getDate() === day && dt.getMonth() === month - 1) {
      return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    }
  }

  const fallback = new Date(str);
  if (!isNaN(fallback.getTime())) {
    const y = fallback.getFullYear();
    const m = String(fallback.getMonth() + 1).padStart(2, "0");
    const d = String(fallback.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  return null;
}

/**
 * Mendeteksi apakah spreadsheet menggunakan struktur OSS-RBA 17 kolom
 * (DATA BADAN USAHA DI KABUPATEN BOGOR.xlsx).
 */
export function detectBujkOssFormat(rawHeaders: string[]): boolean {
  const normSet = new Set(rawHeaders.map(normalizeHeaderToken).filter(Boolean));
  const detailMarkers = [
    "kbli",
    "judulkbli",
    "kodesubklasifikasi",
    "subklasifikasi",
    "nomorregistrasi",
    "namapjbu",
    "namapjtbu",
    "namapjskbu",
    "namabu",
    "lokasiusaha"
  ];
  const matched = detailMarkers.filter((m) => normSet.has(m)).length;
  return matched >= 2;
}

export function normalizeMasterQualification(
  raw: unknown
): "Besar" | "Menengah" | "Kecil" | "Spesialis" {
  const v = String(raw ?? "").trim().toLowerCase();
  if (v === "b" || v === "besar" || v.startsWith("b")) return "Besar";
  if (v === "m" || v === "menengah") return "Menengah";
  if (v === "spesialis" || v.includes("spesial")) return "Spesialis";
  return "Kecil";
}

function highestMasterQualification(
  quals: string[]
): "Besar" | "Menengah" | "Kecil" | "Spesialis" {
  const rank: Record<string, number> = {
    Besar: 4,
    Menengah: 3,
    Kecil: 2,
    Spesialis: 1
  };
  let best: "Besar" | "Menengah" | "Kecil" | "Spesialis" = "Kecil";
  let bestScore = 0;

  for (const q of quals) {
    const normalized = normalizeMasterQualification(q);
    const sc = rank[normalized] || 0;
    if (sc > bestScore) {
      bestScore = sc;
      best = normalized;
    }
  }
  return best;
}

function normalizeSbuQualification(raw: unknown): string {
  const clean = String(raw ?? "").trim();
  if (!clean) return "K";
  const upper = clean.toUpperCase();
  if (upper === "K" || upper === "M" || upper === "B") return upper;
  if (clean.toLowerCase() === "kecil") return "K";
  if (clean.toLowerCase() === "menengah") return "M";
  if (clean.toLowerCase() === "besar") return "B";
  if (clean.toLowerCase().includes("spesial")) return "Spesialis";
  return clean;
}

function deriveBentukUsaha(
  namaBu: string,
  explicitType?: unknown
): "PT" | "CV" | "Firma" | "Koperasi" | "Perorangan" | null {
  const raw = String(explicitType ?? "").trim().toUpperCase();
  if (raw === "PT") return "PT";
  if (raw === "CV") return "CV";
  if (raw === "FIRMA") return "Firma";
  if (raw === "KOPERASI") return "Koperasi";
  if (raw === "PERORANGAN") return "Perorangan";

  const upperName = String(namaBu ?? "").trim().toUpperCase();
  if (/^PT[\s.]/.test(upperName) || /\bPERSEROAN TERBATAS\b/.test(upperName)) return "PT";
  if (/^CV[\s.]/.test(upperName)) return "CV";
  if (/^FA[\s.]|^FIRMA\b/.test(upperName)) return "Firma";
  if (/\bKOPERASI\b/.test(upperName)) return "Koperasi";
  return null;
}

/**
 * Mengurai baris AOA Excel/CSV OSS-RBA ke array objek terstruktur dengan konversi tanggal serial.
 */
export function mapOssBujkMatrixToRows(
  rawHeaders: string[],
  dataRows: unknown[][]
): Record<string, unknown>[] {
  const normHeaders = rawHeaders.map(normalizeHeaderToken);
  const colIndexByKey = new Map<string, number>();

  OSS_BUJK_PREVIEW_COLUMNS.forEach((col) => {
    const idx = normHeaders.findIndex((h) => col.aliases.includes(h));
    if (idx !== -1) colIndexByKey.set(col.key, idx);
  });

  const parsed: Record<string, unknown>[] = [];
  for (const rowValues of dataRows) {
    if (
      !rowValues ||
      rowValues.length === 0 ||
      rowValues.every((v) => v === undefined || v === null || String(v).trim() === "")
    ) {
      continue;
    }

    const rowObj: Record<string, unknown> = { _ossFormat: true };
    OSS_BUJK_PREVIEW_COLUMNS.forEach((col) => {
      const idx = colIndexByKey.get(col.key);
      const rawVal = idx !== undefined ? rowValues[idx] : "";
      if (col.key === "tanggal_ditetapkan" || col.key === "tanggal_masa_berlaku") {
        rowObj[col.key] = parseExcelDateToISO(rawVal) || String(rawVal ?? "").trim();
      } else {
        rowObj[col.key] = rawVal === undefined || rawVal === null ? "" : String(rawVal).trim();
      }
    });

    parsed.push(rowObj);
  }

  return parsed;
}

/**
 * Mengelompokkan baris hasil upload menjadi data Master Perusahaan (unik berdasarkan NIB)
 * dan Rincian KBLI & SBU dengan penyaringan duplikat persis 5 kunci:
 * (nib + nomor_registrasi + kbli + judul_kbli + kode_subklasifikasi).
 */
export function groupAndDeduplicateBUJKRows(
  rows: Record<string, unknown>[]
): GroupedBujkImportPayload {
  const groupedByNib = new Map<string, Record<string, unknown>[]>();
  const sbuMap = new Map<string, Omit<BUJKSbuInsert, "bujk_id">>();
  let duplicateSbuSkipped = 0;
  let validInputRows = 0;

  for (const row of rows) {
    const nib = String(row.nib ?? "").trim();
    const namaBu = String(row.nama_bu || row.name || row.nama_badan_usaha || "").trim();
    if (!isValidNIB(nib) || !namaBu) {
      continue;
    }
    validInputRows++;

    if (!groupedByNib.has(nib)) {
      groupedByNib.set(nib, []);
    }
    groupedByNib.get(nib)!.push(row);

    const hasSbuFields = Boolean(
      String(row.kbli ?? "").trim() ||
      String(row.nomor_registrasi ?? "").trim() ||
      String(row.kode_subklasifikasi ?? "").trim() ||
      String(row.subklasifikasi ?? "").trim() ||
      String(row.tanggal_masa_berlaku ?? row.sbuExpiry ?? "").trim()
    );

    if (hasSbuFields) {
      const tglDitetapkan = parseExcelDateToISO(row.tanggal_ditetapkan);
      const tglMasaBerlaku = parseExcelDateToISO(row.tanggal_masa_berlaku ?? row.sbuExpiry);

      const sbuRecord: Omit<BUJKSbuInsert, "bujk_id"> = {
        nib,
        kbli: String(row.kbli ?? "").trim(),
        judul_kbli: String(row.judul_kbli ?? "").trim(),
        nomor_registrasi: String(row.nomor_registrasi ?? "").trim(),
        kode_subklasifikasi: String(row.kode_subklasifikasi ?? "").trim(),
        subklasifikasi: String(row.subklasifikasi ?? "").trim(),
        kualifikasi: normalizeSbuQualification(row.kualifikasi ?? row.qualification),
        sifat: String(row.sifat ?? "Umum").trim() || "Umum",
        asosiasi: String(row.asosiasi ?? "").trim() || null,
        nama_pjtbu: String(row.nama_pjtbu ?? "").trim() || null,
        nama_pjskbu: String(row.nama_pjskbu ?? "").trim() || null,
        nama_pjskbu_2: String(row.nama_pjskbu_2 ?? "").trim() || null,
        tanggal_ditetapkan: tglDitetapkan,
        tanggal_masa_berlaku: tglMasaBerlaku
      };

      const dedupKey = buildSbuDedupKey(sbuRecord);
      if (!sbuMap.has(dedupKey)) {
        sbuMap.set(dedupKey, sbuRecord);
      } else {
        duplicateSbuSkipped++;
      }
    }
  }

  const sbuRecords = Array.from(sbuMap.values());
  const sbuByNib = new Map<string, Omit<BUJKSbuInsert, "bujk_id">[]>();
  for (const sbu of sbuRecords) {
    const list = sbuByNib.get(sbu.nib) || [];
    list.push(sbu);
    sbuByNib.set(sbu.nib, list);
  }

  const masterRecords: BUJKInsert[] = [];
  for (const [nib, groupRows] of groupedByNib.entries()) {
    const first = groupRows[0];
    const companySbus = sbuByNib.get(nib) || [];

    const namaBu = String(first.nama_bu || first.name || first.nama_badan_usaha || "BUJK Baru").trim();
    const lokasi = String(first.lokasi_usaha || first.address || first.alamat || "").trim() || null;
    const asosiasi = String(first.asosiasi ?? "").trim() || null;
    const namaPjbu = String(first.nama_pjbu || first.leader || first.penanggung_jawab || "").trim() || null;
    const namaPjtbu = String(first.nama_pjtbu ?? "").trim() || null;

    const qualSource = companySbus.length > 0
      ? companySbus.map((s) => s.kualifikasi || "K")
      : groupRows.map((r) => String(r.kualifikasi || r.qualification || "K"));
    const masterQual = highestMasterQualification(qualSource);

    const activeCount = companySbus.length > 0
      ? companySbus.filter((s) => isSbuActive(s.tanggal_masa_berlaku)).length
      : (Number(first.sbuCount) || 1);

    const activeExpiries = companySbus
      .map((s) => s.tanggal_masa_berlaku)
      .filter((d): d is string => Boolean(d))
      .sort();
    const maxExpiry = activeExpiries.length > 0
      ? activeExpiries[activeExpiries.length - 1]
      : (parseExcelDateToISO(first.sbuExpiry) ?? null);

    masterRecords.push({
      id: String(first.id || `BUJK-${nib}`).trim(),
      nama_badan_usaha: namaBu,
      bentuk_usaha: deriveBentukUsaha(namaBu, first.type || first.bentuk_usaha),
      nib,
      npwp: String(first.npwp ?? "").trim() || null,
      penanggung_jawab: namaPjbu,
      nama_pjbu: namaPjbu,
      nama_pjtbu: namaPjtbu,
      asosiasi,
      kualifikasi: masterQual,
      kecamatan: String(first.district || first.kecamatan || "").trim() || null,
      kode_kecamatan: String(first.districtId || first.kode_kecamatan || "").trim() || null,
      alamat: lokasi,
      telepon: String(first.phone || first.telepon || "").trim() || null,
      email: String(first.email ?? "").trim() || null,
      jumlah_sbu: activeCount,
      tanggal_kedaluwarsa_sbu: maxExpiry,
      status_verifikasi: (String(first.status || "Aktif") as BUJKInsert["status_verifikasi"]),
      proyek_aktif_count: 0
    });
  }

  return {
    masterRecords,
    sbuRecords,
    summary: {
      totalInputRows: rows.length,
      validInputRows,
      uniqueCompanies: masterRecords.length,
      uniqueSbuRows: sbuRecords.length,
      duplicateSbuSkipped
    }
  };
}

/**
 * Validasi batch khusus format OSS-RBA 17 kolom tanpa memblokir multi-baris NIB yang sama.
 * Baris duplikat identik 5 kunci ditandai sebagai informasi (UNCHANGED) untuk disaring saat simpan.
 */
export function validateOssBujkBatch(rows: Record<string, unknown>[]): {
  summary: BatchValidationSummary;
  dedupSummary: BujkDedupSummary;
} {
  const seenSbuKeys = new Set<string>();
  const uniqueNibSet = new Set<string>();
  const rowResults: RowValidation[] = [];
  const validRows: Record<string, unknown>[] = [];
  const invalidRows: RowValidation[] = [];

  let warningCount = 0;
  let newCount = 0;
  let unchangedCount = 0;

  const allowedQuals = new Set(["k", "m", "b", "kecil", "menengah", "besar", "spesialis"]);

  rows.forEach((row, idx) => {
    const rowIndex = idx + 1;
    const errors: CellError[] = [];
    const namaBu = String(row.nama_bu ?? "").trim();
    const nib = String(row.nib ?? "").trim();
    const kualifikasi = String(row.kualifikasi ?? "").trim();

    if (!namaBu) {
      errors.push({
        columnKey: "nama_bu",
        columnLabel: "Nama Badan Usaha",
        value: namaBu,
        message: 'Kolom wajib "Nama Badan Usaha" (nama_bu) tidak boleh kosong.',
        severity: "error"
      });
    }

    if (!isValidNIB(nib)) {
      errors.push({
        columnKey: "nib",
        columnLabel: "NIB",
        value: nib,
        message: `NIB "${nib}" harus 13 digit angka numerik.`,
        severity: "error"
      });
    }

    if (kualifikasi && !allowedQuals.has(kualifikasi.toLowerCase())) {
      errors.push({
        columnKey: "kualifikasi",
        columnLabel: "Kualifikasi",
        value: kualifikasi,
        message: `Nilai kualifikasi "${kualifikasi}" tidak dikenal (diharapkan K, M, B, atau Spesialis).`,
        severity: "warning"
      });
    }

    const tglBerlakuRaw = String(row.tanggal_masa_berlaku ?? "").trim();
    if (tglBerlakuRaw && !/^\d{4}-\d{2}-\d{2}$/.test(tglBerlakuRaw)) {
      errors.push({
        columnKey: "tanggal_masa_berlaku",
        columnLabel: "Masa Berlaku",
        value: tglBerlakuRaw,
        message: `Format tanggal "${tglBerlakuRaw}" tidak dapat dikonversi ke YYYY-MM-DD.`,
        severity: "warning"
      });
    }

    const hasError = errors.some((e) => e.severity === "error");
    const hasWarning = errors.some((e) => e.severity === "warning");
    if (hasWarning) warningCount++;

    let diffStatus: "NEW" | "UNCHANGED" = "NEW";
    if (!hasError) {
      uniqueNibSet.add(nib);
      const key = buildSbuDedupKey(row);
      if (seenSbuKeys.has(key)) {
        diffStatus = "UNCHANGED";
        unchangedCount++;
      } else {
        seenSbuKeys.add(key);
        diffStatus = "NEW";
        newCount++;
      }
      validRows.push(row);
    }

    const rv: RowValidation = {
      rowIndex,
      originalRow: row,
      sanitizedRow: row,
      isValid: !hasError,
      hasWarning,
      errors,
      diffStatus,
      previousProgress: null,
      progressDelta: null,
      isRegression: false
    };

    rowResults.push(rv);
    if (hasError) invalidRows.push(rv);
  });

  return {
    summary: {
      totalRows: rows.length,
      validCount: validRows.length,
      errorCount: invalidRows.length,
      warningCount,
      newCount,
      updateCount: 0,
      unchangedCount,
      duplicateCount: 0,
      regressionCount: 0,
      rowResults,
      validRows,
      invalidRows
    },
    dedupSummary: {
      totalInputRows: rows.length,
      validInputRows: validRows.length,
      uniqueCompanies: uniqueNibSet.size,
      uniqueSbuRows: seenSbuKeys.size,
      duplicateSbuSkipped: unchangedCount
    }
  };
}
