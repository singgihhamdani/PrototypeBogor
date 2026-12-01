import { createClient, isSupabaseConfigured } from "../supabase/client";
import type { Database } from "../supabase/types";
import bujkFallback from "@/data/bujk.json";
import projectsFallback from "@/data/projects.json";
import { fetchKecelakaanList } from "./kecelakaan-service";

export type BUJKItem = Database["public"]["Tables"]["bujk"]["Row"];
export type BUJKInsert = Database["public"]["Tables"]["bujk"]["Insert"];
export type BUJKSbuItem = Database["public"]["Tables"]["bujk_sbu"]["Row"];
export type BUJKSbuInsert = Database["public"]["Tables"]["bujk_sbu"]["Insert"];
export type PaketItem = Database["public"]["Tables"]["paket_pekerjaan"]["Row"];
export type PaketInsert = Database["public"]["Tables"]["paket_pekerjaan"]["Insert"];
export type TKKItem = Database["public"]["Tables"]["tkk"]["Row"];

export interface BUJKWithStats extends BUJKItem {
  sbu_aktif_count: number;
  sbu_total_count: number;
  asosiasi_list?: string[];
}

export interface BUJKMasterDetailImportResult {
  success: boolean;
  companyCount: number;
  sbuInsertedCount: number;
  sbuSkippedDuplicateCount: number;
  error?: string;
}

export interface DataSourceStatus {
  source: "supabase" | "fallback";
  message: string;
}

// =============================================================================
// 1. BUJK & BUJK_SBU DATA SERVICES
// =============================================================================

const LOCAL_BUJK_CACHE_KEY = "ciptabintar_bujk_master_v1";
const LOCAL_BUJK_SBU_CACHE_KEY = "ciptabintar_bujk_sbu_v1";
const LOCAL_BUJK_DELETED_IDS_KEY = "ciptabintar_bujk_deleted_ids_v1";

let memoryBujkCache: BUJKItem[] | null = null;
let memoryBujkSbuCache: BUJKSbuItem[] | null = null;
let memoryDeletedBujkIds: Set<string> | null = null;

function readOfflineDeletedBujkIds(): Set<string> {
  if (memoryDeletedBujkIds) return memoryDeletedBujkIds;
  const ids = new Set<string>();
  if (typeof window !== "undefined") {
    try {
      const raw = window.localStorage.getItem(LOCAL_BUJK_DELETED_IDS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as string[];
        if (Array.isArray(parsed)) {
          parsed.forEach((id) => {
            if (id) ids.add(String(id));
          });
        }
      }
    } catch {
      // Ignore storage read errors
    }
  }
  memoryDeletedBujkIds = ids;
  return memoryDeletedBujkIds;
}

function writeOfflineDeletedBujkIds(ids: Set<string>) {
  memoryDeletedBujkIds = ids;
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(LOCAL_BUJK_DELETED_IDS_KEY, JSON.stringify(Array.from(ids)));
    } catch {
      // Ignore storage write errors
    }
  }
}

export function getTodayISODate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function isSbuActive(tanggalMasaBerlaku?: string | null, refDate: string = getTodayISODate()): boolean {
  if (!tanggalMasaBerlaku) return false;
  const clean = String(tanggalMasaBerlaku).trim().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(clean)) return false;
  return clean >= refDate;
}

export function buildSbuDedupKey(row: {
  nib?: string | null;
  nomor_registrasi?: string | null;
  kbli?: string | null;
  judul_kbli?: string | null;
  kode_subklasifikasi?: string | null;
}): string {
  return [
    String(row.nib ?? "").trim(),
    String(row.nomor_registrasi ?? "").trim(),
    String(row.kbli ?? "").trim(),
    String(row.judul_kbli ?? "").trim(),
    String(row.kode_subklasifikasi ?? "").trim()
  ].join("||");
}

function mapJsonToBUJKItem(b: (typeof bujkFallback)[number]): BUJKItem {
  const nowIso = new Date().toISOString();
  return {
    id: b.id,
    nama_badan_usaha: b.name,
    bentuk_usaha: (b.type as any) || "PT",
    nib: b.nib,
    npwp: b.npwp,
    penanggung_jawab: b.leader,
    nama_pjbu: b.leader,
    nama_pjtbu: b.leader,
    asosiasi: "GAPENSI",
    kualifikasi: (b.qualification as any) || "Kecil",
    kecamatan: b.district,
    kode_kecamatan: b.districtId,
    alamat: b.address,
    telepon: b.phone,
    email: b.email,
    jumlah_sbu: b.sbuCount,
    tanggal_kedaluwarsa_sbu: b.sbuExpiry,
    status_verifikasi: (b.status as any) || "Aktif",
    proyek_aktif_count: b.projectsActive,
    dokumen_legalitas_url: null,
    created_at: nowIso,
    updated_at: nowIso
  };
}

function readOfflineBujkMaster(): BUJKItem[] {
  const deletedIds = readOfflineDeletedBujkIds();
  if (memoryBujkCache) return memoryBujkCache.filter((m) => !deletedIds.has(m.id));

  const baseMap = new Map<string, BUJKItem>();
  bujkFallback.forEach((b) => {
    const item = mapJsonToBUJKItem(b);
    if (!deletedIds.has(item.id)) {
      baseMap.set(item.nib.trim(), item);
    }
  });

  if (typeof window !== "undefined") {
    try {
      const raw = window.localStorage.getItem(LOCAL_BUJK_CACHE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as BUJKItem[];
        if (Array.isArray(parsed)) {
          parsed.forEach((item) => {
            if (item?.nib && !deletedIds.has(item.id)) {
              baseMap.set(item.nib.trim(), item);
            }
          });
        }
      }
    } catch {
      // Ignore storage read errors
    }
  }

  memoryBujkCache = Array.from(baseMap.values());
  return memoryBujkCache;
}

function writeOfflineBujkMaster(items: BUJKItem[]) {
  memoryBujkCache = items;
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(LOCAL_BUJK_CACHE_KEY, JSON.stringify(items));
    } catch {
      // Tetap gunakan memoryBujkCache jika kapasitas localStorage penuh
    }
  }
}

function buildSeedSbuForFallbackBujk(item: BUJKItem): BUJKSbuItem[] {
  const count = Math.max(1, Number(item.jumlah_sbu) || 1);
  const qualCode =
    item.kualifikasi === "Besar" ? "B" :
    item.kualifikasi === "Menengah" ? "M" :
    item.kualifikasi === "Spesialis" ? "Spesialis" : "K";
  const samples = [
    { kbli: "41016", judul: "Konstruksi Gedung Pendidikan", kode: "BG006", sub: "Konstruksi Gedung Pendidikan" },
    { kbli: "42101", judul: "Konstruksi Bangunan Sipil Jalan", kode: "BS001", sub: "Konstruksi Bangunan Sipil Jalan" },
    { kbli: "71101", judul: "Aktivitas Arsitektur", kode: "AR001", sub: "Jasa Arsitektural Bangunan Gedung Hunian dan Non Hunian" },
    { kbli: "71102", judul: "Aktivitas Keinsinyuran Dan Konsultasi Teknis Ybdi", kode: "RK001", sub: "Jasa Rekayasa Konstruksi Bangunan Gedung Hunian dan Non Hunian" },
    { kbli: "42201", judul: "Konstruksi Jaringan Irigasi Dan Drainase", kode: "BS004", sub: "Konstruksi Jaringan Irigasi dan Drainase" }
  ];
  const nowIso = new Date().toISOString();
  const expiry = item.tanggal_kedaluwarsa_sbu || "2027-12-31";
  const rows: BUJKSbuItem[] = [];

  for (let i = 0; i < count; i++) {
    const ref = samples[i % samples.length];
    rows.push({
      id: `seed-sbu-${item.id}-${i + 1}`,
      bujk_id: item.id,
      nib: item.nib,
      kbli: ref.kbli,
      judul_kbli: ref.judul,
      nomor_registrasi: `F.1.01.${ref.kode.slice(0, 2)}.${qualCode}.01.2025.${String(1000 + i).padStart(7, "0")}`,
      kode_subklasifikasi: ref.kode,
      subklasifikasi: ref.sub,
      kualifikasi: qualCode,
      sifat: qualCode === "Spesialis" ? "Spesialis" : "Umum",
      asosiasi: item.asosiasi || "GAPENSI",
      nama_pjtbu: item.nama_pjtbu || item.penanggung_jawab || "-",
      nama_pjskbu: item.penanggung_jawab || "-",
      nama_pjskbu_2: null,
      tanggal_ditetapkan: "2025-03-01",
      tanggal_masa_berlaku: expiry,
      created_at: nowIso,
      updated_at: nowIso
    });
  }

  return rows;
}

function readOfflineBujkSbu(): BUJKSbuItem[] {
  if (memoryBujkSbuCache) return memoryBujkSbuCache;

  if (typeof window !== "undefined") {
    try {
      const raw = window.localStorage.getItem(LOCAL_BUJK_SBU_CACHE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as BUJKSbuItem[];
        if (Array.isArray(parsed)) {
          memoryBujkSbuCache = parsed;
          return memoryBujkSbuCache;
        }
      }
    } catch {
      // Ignore storage read errors
    }
  }

  memoryBujkSbuCache = [];
  return memoryBujkSbuCache;
}

function writeOfflineBujkSbu(items: BUJKSbuItem[]) {
  memoryBujkSbuCache = items;
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(LOCAL_BUJK_SBU_CACHE_KEY, JSON.stringify(items));
    } catch {
      // Tetap gunakan memoryBujkSbuCache jika kapasitas localStorage penuh
    }
  }
}

async function fetchAllPaginated<T>(
  fetchPage: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: any }>,
  pageSize: number = 1000
): Promise<{ data: T[]; error: any }> {
  const allRows: T[] = [];
  let from = 0;

  while (true) {
    const to = from + pageSize - 1;
    const { data, error } = await fetchPage(from, to);
    if (error) {
      return { data: allRows, error };
    }
    const batch = data || [];
    allRows.push(...batch);
    if (batch.length < pageSize) {
      break;
    }
    from += pageSize;
  }

  return { data: allRows, error: null };
}

function attachSbuStatsToBujkList(
  bujkRows: BUJKItem[],
  sbuRows: Array<{ bujk_id: string; nib: string; tanggal_masa_berlaku: string | null; asosiasi?: string | null }>,
  useExistingJumlahWhenEmpty: boolean
): BUJKWithStats[] {
  const today = getTodayISODate();
  const statsByBujkId = new Map<string, { aktif: number; total: number; asosiasiSet: Set<string> }>();

  for (const s of sbuRows) {
    const key = s.bujk_id;
    let entry = statsByBujkId.get(key);
    if (!entry) {
      entry = { aktif: 0, total: 0, asosiasiSet: new Set() };
      statsByBujkId.set(key, entry);
    }
    entry.total += 1;
    if (isSbuActive(s.tanggal_masa_berlaku, today)) {
      entry.aktif += 1;
    }
    const cleanAsosiasi = String(s.asosiasi ?? "").trim();
    if (cleanAsosiasi) entry.asosiasiSet.add(cleanAsosiasi);
  }

  return bujkRows.map((b) => {
    const st = statsByBujkId.get(b.id);
    if (!st && useExistingJumlahWhenEmpty) {
      return {
        ...b,
        sbu_aktif_count: Number(b.jumlah_sbu) || 0,
        sbu_total_count: Number(b.jumlah_sbu) || 0,
        asosiasi_list: b.asosiasi ? [b.asosiasi] : []
      };
    }

    const aktifCount = st ? st.aktif : 0;
    const totalCount = st ? st.total : 0;
    const asosiasiList = st && st.asosiasiSet.size > 0
      ? Array.from(st.asosiasiSet)
      : (b.asosiasi ? [b.asosiasi] : []);

    return {
      ...b,
      jumlah_sbu: st ? aktifCount : (useExistingJumlahWhenEmpty ? (Number(b.jumlah_sbu) || 0) : 0),
      sbu_aktif_count: st ? aktifCount : (useExistingJumlahWhenEmpty ? (Number(b.jumlah_sbu) || 0) : 0),
      sbu_total_count: st ? totalCount : (useExistingJumlahWhenEmpty ? (Number(b.jumlah_sbu) || 0) : 0),
      asosiasi_list: asosiasiList
    };
  });
}

export async function fetchBUJKList(): Promise<{ data: BUJKWithStats[]; status: DataSourceStatus }> {
  if (isSupabaseConfigured()) {
    try {
      const client = createClient();
      if (client) {
        const bujkRes = await fetchAllPaginated<BUJKItem>((from, to) =>
          client.from("bujk").select("*").order("nama_badan_usaha", { ascending: true }).range(from, to)
        );

        if (!bujkRes.error && bujkRes.data && bujkRes.data.length > 0) {
          const sbuRes = await fetchAllPaginated<{ bujk_id: string; nib: string; tanggal_masa_berlaku: string | null; asosiasi: string | null }>((from, to) =>
            (client.from("bujk_sbu") as any)
              .select("bujk_id, nib, tanggal_masa_berlaku, asosiasi")
              .range(from, to)
          );

          const hasSbuTable = !sbuRes.error;
          const enriched = attachSbuStatsToBujkList(
            bujkRes.data,
            hasSbuTable ? sbuRes.data : [],
            !hasSbuTable || sbuRes.data.length === 0
          );

          return {
            data: enriched,
            status: { source: "supabase", message: "Live PostgreSQL Database" }
          };
        }
      }
    } catch (err) {
      console.warn("Gagal terhubung ke Supabase bujk, menggunakan data fallback:", err);
    }
  }

  const offlineMaster = readOfflineBujkMaster();
  const offlineSbu = readOfflineBujkSbu();
  const enrichedFallback = attachSbuStatsToBujkList(offlineMaster, offlineSbu, true);

  return {
    data: enrichedFallback,
    status: { source: "fallback", message: "Data Cadangan Lokal (Offline/Fallback Mode)" }
  };
}

export async function fetchBUJKSbuList(bujkId: string, nib?: string): Promise<BUJKSbuItem[]> {
  if (isSupabaseConfigured()) {
    try {
      const client = createClient();
      if (client) {
        const res = await fetchAllPaginated<BUJKSbuItem>((from, to) => {
          let q = (client.from("bujk_sbu") as any).select("*");
          if (bujkId && nib) {
            q = q.or(`bujk_id.eq.${bujkId},nib.eq.${nib.trim()}`);
          } else if (nib) {
            q = q.eq("nib", nib.trim());
          } else {
            q = q.eq("bujk_id", bujkId);
          }
          return q
            .order("tanggal_masa_berlaku", { ascending: false, nullsFirst: false })
            .order("kbli", { ascending: true })
            .order("kode_subklasifikasi", { ascending: true })
            .range(from, to);
        });

        if (!res.error) {
          return res.data;
        }
      }
    } catch (err) {
      console.warn("Gagal memuat bujk_sbu dari Supabase, menggunakan fallback:", err);
    }
  }

  const cleanNib = (nib || "").trim();
  const offlineSbu = readOfflineBujkSbu().filter(
    (s) => s.bujk_id === bujkId || (cleanNib && s.nib.trim() === cleanNib)
  );
  if (offlineSbu.length > 0) {
    return offlineSbu.sort((a, b) =>
      String(b.tanggal_masa_berlaku || "").localeCompare(String(a.tanggal_masa_berlaku || ""))
    );
  }

  // Fallback SBU deterministik untuk data bawaan bujk.json (B001-B010) jika belum ada data impor
  const seedMaster = bujkFallback.find((b) => b.id === bujkId || (cleanNib && b.nib.trim() === cleanNib));
  if (seedMaster) {
    return buildSeedSbuForFallbackBujk(mapJsonToBUJKItem(seedMaster));
  }

  return [];
}

export async function checkNIBExists(
  nib: string, 
  currentId?: string
): Promise<{ exists: boolean; bujkName?: string; id?: string }> {
  const cleanNib = (nib || "").trim();
  if (!cleanNib) return { exists: false };

  if (isSupabaseConfigured()) {
    try {
      const client = createClient();
      if (client) {
        let query = (client.from("bujk") as any).select("id, nama_badan_usaha, nib").eq("nib", cleanNib);
        if (currentId) {
          query = query.neq("id", currentId);
        }
        const { data, error } = await query.maybeSingle();
        if (!error && data) {
          const row = data as { id: string; nama_badan_usaha: string; nib: string };
          return {
            exists: true,
            bujkName: row.nama_badan_usaha,
            id: row.id
          };
        }
      }
    } catch (err) {
      console.warn("Gagal mengecek keunikan NIB di Supabase:", err);
    }
  }

  const found = readOfflineBujkMaster().find(
    (b) => b.nib.trim() === cleanNib && (!currentId || b.id !== currentId)
  );

  if (found) {
    return {
      exists: true,
      bujkName: found.nama_badan_usaha,
      id: found.id
    };
  }

  return { exists: false };
}

function isSchemaMissingError(err: any): boolean {
  const msg = String(err?.message || "").toLowerCase();
  return err?.code === "PGRST204" || err?.code === "42703" || err?.code === "42P01" || msg.includes("column") || msg.includes("schema cache");
}

function stripExtendedBujkColumns(row: BUJKInsert): Record<string, unknown> {
  const clone: Record<string, unknown> = {
    ...row,
    npwp: row.npwp || "-",
    kecamatan: row.kecamatan || "Kabupaten Bogor",
    bentuk_usaha: row.bentuk_usaha || "PT",
    penanggung_jawab: row.penanggung_jawab || "-",
    alamat: row.alamat || "-"
  };
  delete clone.asosiasi;
  delete clone.nama_pjbu;
  delete clone.nama_pjtbu;
  return clone;
}

export async function createBUJK(item: BUJKInsert): Promise<{ success: boolean; data?: BUJKItem; error?: string }> {
  // 1. Validasi Keunikan NIB (Standar OSS-RBA & PP No. 5/2021)
  const nibCheck = await checkNIBExists(item.nib);
  if (nibCheck.exists) {
    return {
      success: false,
      error: `Nomor NIB ${item.nib} sudah terdaftar atas nama "${nibCheck.bujkName}". Berdasarkan regulasi OSS-RBA, NIB bersifat tunggal/unik dan tidak boleh ganda.`
    };
  }

  const normalizedItem: BUJKInsert = {
    ...item,
    nama_pjbu: item.nama_pjbu ?? item.penanggung_jawab ?? null,
    penanggung_jawab: item.penanggung_jawab ?? item.nama_pjbu ?? null
  };

  if (isSupabaseConfigured()) {
    try {
      const client = createClient();
      if (client) {
        let { data, error } = await (client.from("bujk") as any)
          .insert(normalizedItem)
          .select()
          .single();

        if (error && isSchemaMissingError(error)) {
          const retry = await (client.from("bujk") as any)
            .insert(stripExtendedBujkColumns(normalizedItem))
            .select()
            .single();
          data = retry.data;
          error = retry.error;
        }

        if (error) throw error;
        return { success: true, data };
      }
    } catch (err: any) {
      console.error("Error creating BUJK on Supabase:", err);
      return { success: false, error: err.message || "Gagal menyimpan ke basis data PostgreSQL" };
    }
  }

  const nowIso = new Date().toISOString();
  const created: BUJKItem = {
    id: normalizedItem.id,
    nama_badan_usaha: normalizedItem.nama_badan_usaha,
    bentuk_usaha: normalizedItem.bentuk_usaha ?? "PT",
    nib: normalizedItem.nib,
    npwp: normalizedItem.npwp ?? null,
    penanggung_jawab: normalizedItem.penanggung_jawab ?? null,
    nama_pjbu: normalizedItem.nama_pjbu ?? null,
    nama_pjtbu: normalizedItem.nama_pjtbu ?? null,
    asosiasi: normalizedItem.asosiasi ?? null,
    kualifikasi: normalizedItem.kualifikasi,
    kecamatan: normalizedItem.kecamatan ?? null,
    kode_kecamatan: normalizedItem.kode_kecamatan ?? null,
    alamat: normalizedItem.alamat ?? null,
    telepon: normalizedItem.telepon ?? null,
    email: normalizedItem.email ?? null,
    jumlah_sbu: normalizedItem.jumlah_sbu ?? 0,
    tanggal_kedaluwarsa_sbu: normalizedItem.tanggal_kedaluwarsa_sbu ?? null,
    status_verifikasi: normalizedItem.status_verifikasi ?? "Aktif",
    proyek_aktif_count: normalizedItem.proyek_aktif_count ?? 0,
    dokumen_legalitas_url: normalizedItem.dokumen_legalitas_url ?? null,
    created_at: nowIso,
    updated_at: nowIso
  };

  const deletedIds = readOfflineDeletedBujkIds();
  if (deletedIds.has(created.id)) {
    deletedIds.delete(created.id);
    writeOfflineDeletedBujkIds(deletedIds);
  }
  const existing = readOfflineBujkMaster();
  writeOfflineBujkMaster([...existing, created]);

  return {
    success: true,
    data: created
  };
}

export async function fetchBUJKById(id: string): Promise<BUJKWithStats | null> {
  if (isSupabaseConfigured()) {
    try {
      const client = createClient();
      if (client) {
        const { data, error } = await (client.from("bujk") as any)
          .select("*")
          .eq("id", id)
          .maybeSingle();

        if (!error && data) {
          const row = data as BUJKItem;
          const sbuList = await fetchBUJKSbuList(row.id, row.nib);
          const enriched = attachSbuStatsToBujkList([row], sbuList, sbuList.length === 0);
          return enriched[0];
        }
      }
    } catch (err) {
      console.warn("Gagal fetch bujk by id:", err);
    }
  }

  const found = readOfflineBujkMaster().find((b) => b.id === id);
  if (!found) return null;
  const offlineSbu = readOfflineBujkSbu().filter((s) => s.bujk_id === found.id || s.nib.trim() === found.nib.trim());
  const enriched = attachSbuStatsToBujkList([found], offlineSbu, offlineSbu.length === 0);
  return enriched[0];
}

export async function batchInsertBUJK(items: BUJKInsert[]): Promise<{ success: boolean; count: number; error?: string }> {
  if (isSupabaseConfigured() && items.length > 0) {
    try {
      const client = createClient();
      if (client) {
        let total = 0;
        const chunkSize = 300;
        for (let i = 0; i < items.length; i += chunkSize) {
          const chunk = items.slice(i, i + chunkSize);
          const { data, error } = await (client.from("bujk") as any)
            .upsert(chunk, { onConflict: "id" })
            .select("id");

          if (error) throw error;
          total += data?.length || chunk.length;
        }
        return { success: true, count: total };
      }
    } catch (err: any) {
      console.error("Batch insert error on Supabase:", err);
      return { success: false, count: 0, error: err.message };
    }
  }

  const map = new Map<string, BUJKItem>();
  readOfflineBujkMaster().forEach((m) => map.set(m.nib.trim(), m));
  const nowIso = new Date().toISOString();
  items.forEach((it) => {
    const cleanNib = it.nib.trim();
    const prev = map.get(cleanNib);
    map.set(cleanNib, {
      id: prev?.id || it.id,
      nama_badan_usaha: it.nama_badan_usaha,
      bentuk_usaha: it.bentuk_usaha ?? prev?.bentuk_usaha ?? "PT",
      nib: cleanNib,
      npwp: it.npwp ?? prev?.npwp ?? null,
      penanggung_jawab: it.penanggung_jawab ?? it.nama_pjbu ?? prev?.penanggung_jawab ?? null,
      nama_pjbu: it.nama_pjbu ?? it.penanggung_jawab ?? prev?.nama_pjbu ?? null,
      nama_pjtbu: it.nama_pjtbu ?? prev?.nama_pjtbu ?? null,
      asosiasi: it.asosiasi ?? prev?.asosiasi ?? null,
      kualifikasi: it.kualifikasi,
      kecamatan: it.kecamatan ?? prev?.kecamatan ?? null,
      kode_kecamatan: it.kode_kecamatan ?? prev?.kode_kecamatan ?? null,
      alamat: it.alamat ?? prev?.alamat ?? null,
      telepon: it.telepon ?? prev?.telepon ?? null,
      email: it.email ?? prev?.email ?? null,
      jumlah_sbu: it.jumlah_sbu ?? prev?.jumlah_sbu ?? 1,
      tanggal_kedaluwarsa_sbu: it.tanggal_kedaluwarsa_sbu ?? prev?.tanggal_kedaluwarsa_sbu ?? null,
      status_verifikasi: it.status_verifikasi ?? prev?.status_verifikasi ?? "Aktif",
      proyek_aktif_count: it.proyek_aktif_count ?? prev?.proyek_aktif_count ?? 0,
      dokumen_legalitas_url: it.dokumen_legalitas_url ?? prev?.dokumen_legalitas_url ?? null,
      created_at: prev?.created_at || nowIso,
      updated_at: nowIso
    });
  });
  writeOfflineBujkMaster(Array.from(map.values()));

  return { success: true, count: items.length };
}

export async function importBUJKMasterDetailBatch(
  masterRecords: BUJKInsert[],
  sbuRecords: Omit<BUJKSbuInsert, "bujk_id">[]
): Promise<BUJKMasterDetailImportResult> {
  // Deduplikasi sbuRecords berdasarkan 5 kolom unik sebelum dikirim ke database/store
  const dedupMap = new Map<string, Omit<BUJKSbuInsert, "bujk_id">>();
  let inBatchSkipped = 0;

  for (const sbu of sbuRecords) {
    const cleanRow: Omit<BUJKSbuInsert, "bujk_id"> = {
      ...sbu,
      nib: String(sbu.nib ?? "").trim(),
      nomor_registrasi: String(sbu.nomor_registrasi ?? "").trim(),
      kbli: String(sbu.kbli ?? "").trim(),
      judul_kbli: String(sbu.judul_kbli ?? "").trim(),
      kode_subklasifikasi: String(sbu.kode_subklasifikasi ?? "").trim(),
      subklasifikasi: String(sbu.subklasifikasi ?? "").trim()
    };
    const key = buildSbuDedupKey(cleanRow);
    if (!dedupMap.has(key)) {
      dedupMap.set(key, cleanRow);
    } else {
      inBatchSkipped++;
    }
  }
  const uniqueSbu = Array.from(dedupMap.values());

  if (isSupabaseConfigured()) {
    try {
      const client = createClient();
      if (client) {
        // 1. Ambil record eksisting agar id, npwp, kecamatan, kontak lama tidak tertimpa
        const existingRes = await fetchAllPaginated<BUJKItem>((from, to) =>
          client.from("bujk").select("*").range(from, to)
        );
        const existingByNib = new Map<string, BUJKItem>();
        (existingRes.data || []).forEach((row) => {
          if (row.nib) existingByNib.set(row.nib.trim(), row);
        });

        const nowIso = new Date().toISOString();
        const mergedMasters: BUJKInsert[] = masterRecords.map((m) => {
          const cleanNib = m.nib.trim();
          const prev = existingByNib.get(cleanNib);
          return {
            id: prev?.id || m.id || `BUJK-${cleanNib}`,
            nama_badan_usaha: m.nama_badan_usaha,
            bentuk_usaha: m.bentuk_usaha ?? prev?.bentuk_usaha ?? null,
            nib: cleanNib,
            npwp: m.npwp ?? prev?.npwp ?? null,
            penanggung_jawab: m.penanggung_jawab ?? m.nama_pjbu ?? prev?.penanggung_jawab ?? null,
            nama_pjbu: m.nama_pjbu ?? m.penanggung_jawab ?? prev?.nama_pjbu ?? null,
            nama_pjtbu: m.nama_pjtbu ?? prev?.nama_pjtbu ?? null,
            asosiasi: m.asosiasi ?? prev?.asosiasi ?? null,
            kualifikasi: m.kualifikasi,
            kecamatan: m.kecamatan ?? prev?.kecamatan ?? null,
            kode_kecamatan: m.kode_kecamatan ?? prev?.kode_kecamatan ?? null,
            alamat: m.alamat ?? prev?.alamat ?? null,
            telepon: m.telepon ?? prev?.telepon ?? null,
            email: m.email ?? prev?.email ?? null,
            jumlah_sbu: m.jumlah_sbu ?? prev?.jumlah_sbu ?? 0,
            tanggal_kedaluwarsa_sbu: m.tanggal_kedaluwarsa_sbu ?? prev?.tanggal_kedaluwarsa_sbu ?? null,
            status_verifikasi: m.status_verifikasi ?? prev?.status_verifikasi ?? "Aktif",
            proyek_aktif_count: m.proyek_aktif_count ?? prev?.proyek_aktif_count ?? 0,
            dokumen_legalitas_url: prev?.dokumen_legalitas_url ?? null,
            updated_at: nowIso
          };
        });

        // 2. Chunked upsert master perusahaan berdasarkan nib
        const nibToId = new Map<string, string>();
        existingByNib.forEach((v, k) => nibToId.set(k, v.id));

        const masterChunkSize = 300;
        for (let i = 0; i < mergedMasters.length; i += masterChunkSize) {
          const chunk = mergedMasters.slice(i, i + masterChunkSize);
          let { data, error } = await (client.from("bujk") as any)
            .upsert(chunk, { onConflict: "nib" })
            .select("id, nib");

          if (error && isSchemaMissingError(error) && uniqueSbu.length === 0) {
            const legacyChunk = chunk.map(stripExtendedBujkColumns);
            const retry = await (client.from("bujk") as any)
              .upsert(legacyChunk, { onConflict: "nib" })
              .select("id, nib");
            data = retry.data;
            error = retry.error;
          }

          if (error) throw error;
          (data || []).forEach((row: { id: string; nib: string }) => {
            nibToId.set(row.nib.trim(), row.id);
          });
        }

        // 3. Chunked upsert detail KBLI & SBU dengan ignoreDuplicates: true
        const sbuPayloads: BUJKSbuInsert[] = uniqueSbu
          .map((s) => {
            const bujkId = nibToId.get(s.nib.trim());
            if (!bujkId) return null;
            return {
              ...s,
              bujk_id: bujkId,
              updated_at: nowIso
            };
          })
          .filter(Boolean) as BUJKSbuInsert[];

        let insertedCount = 0;
        const sbuChunkSize = 500;
        for (let i = 0; i < sbuPayloads.length; i += sbuChunkSize) {
          const chunk = sbuPayloads.slice(i, i + sbuChunkSize);
          const { data, error } = await (client.from("bujk_sbu") as any)
            .upsert(chunk, {
              onConflict: "nib,nomor_registrasi,kbli,judul_kbli,kode_subklasifikasi",
              ignoreDuplicates: true
            })
            .select("id");
          if (error) {
            if (isSchemaMissingError(error)) {
              throw new Error("Tabel public.bujk_sbu belum ditemukan. Jalankan migrasi SQL 029_bujk_master_sbu_detail_schema.sql pada Supabase terlebih dahulu.");
            }
            throw error;
          }
          insertedCount += data?.length || 0;
        }

        return {
          success: true,
          companyCount: mergedMasters.length,
          sbuInsertedCount: insertedCount,
          sbuSkippedDuplicateCount: inBatchSkipped + Math.max(0, sbuPayloads.length - insertedCount)
        };
      }
    } catch (err: any) {
      console.error("Import Master-Detail BUJK error on Supabase:", err);
      return {
        success: false,
        companyCount: 0,
        sbuInsertedCount: 0,
        sbuSkippedDuplicateCount: 0,
        error: err.message || "Gagal mengimpor data BUJK & SBU ke PostgreSQL"
      };
    }
  }

  // Fallback offline store (menggunakan NIB sebagai kunci unik perusahaan + 5-kolom untuk SBU)
  const nowIso = new Date().toISOString();
  const masterMap = new Map<string, BUJKItem>();
  readOfflineBujkMaster().forEach((m) => masterMap.set(m.nib.trim(), m));

  const sbuMap = new Map<string, BUJKSbuItem>();
  readOfflineBujkSbu().forEach((s) => sbuMap.set(buildSbuDedupKey(s), s));

  const nibToId = new Map<string, string>();
  masterMap.forEach((v, k) => nibToId.set(k, v.id));

  for (const m of masterRecords) {
    const cleanNib = m.nib.trim();
    const prev = masterMap.get(cleanNib);
    const id = prev?.id || m.id || `BUJK-${cleanNib}`;
    nibToId.set(cleanNib, id);

    masterMap.set(cleanNib, {
      id,
      nama_badan_usaha: m.nama_badan_usaha,
      bentuk_usaha: m.bentuk_usaha ?? prev?.bentuk_usaha ?? null,
      nib: cleanNib,
      npwp: m.npwp ?? prev?.npwp ?? null,
      penanggung_jawab: m.penanggung_jawab ?? m.nama_pjbu ?? prev?.penanggung_jawab ?? null,
      nama_pjbu: m.nama_pjbu ?? m.penanggung_jawab ?? prev?.nama_pjbu ?? null,
      nama_pjtbu: m.nama_pjtbu ?? prev?.nama_pjtbu ?? null,
      asosiasi: m.asosiasi ?? prev?.asosiasi ?? null,
      kualifikasi: m.kualifikasi,
      kecamatan: m.kecamatan ?? prev?.kecamatan ?? null,
      kode_kecamatan: m.kode_kecamatan ?? prev?.kode_kecamatan ?? null,
      alamat: m.alamat ?? prev?.alamat ?? null,
      telepon: m.telepon ?? prev?.telepon ?? null,
      email: m.email ?? prev?.email ?? null,
      jumlah_sbu: m.jumlah_sbu ?? prev?.jumlah_sbu ?? 0,
      tanggal_kedaluwarsa_sbu: m.tanggal_kedaluwarsa_sbu ?? prev?.tanggal_kedaluwarsa_sbu ?? null,
      status_verifikasi: m.status_verifikasi ?? prev?.status_verifikasi ?? "Aktif",
      proyek_aktif_count: m.proyek_aktif_count ?? prev?.proyek_aktif_count ?? 0,
      dokumen_legalitas_url: prev?.dokumen_legalitas_url ?? null,
      created_at: prev?.created_at || nowIso,
      updated_at: nowIso
    });
  }

  let newSbuInserted = 0;
  let existingSkipped = 0;
  uniqueSbu.forEach((s, idx) => {
    const cleanNib = s.nib.trim();
    const key = buildSbuDedupKey(s);
    if (sbuMap.has(key)) {
      existingSkipped++;
      return;
    }
    const bujkId = nibToId.get(cleanNib);
    if (!bujkId) return;
    newSbuInserted++;
    sbuMap.set(key, {
      id: `local-sbu-${cleanNib}-${sbuMap.size + idx + 1}`,
      bujk_id: bujkId,
      nib: cleanNib,
      kbli: s.kbli ?? "",
      judul_kbli: s.judul_kbli ?? "",
      nomor_registrasi: s.nomor_registrasi ?? "",
      kode_subklasifikasi: s.kode_subklasifikasi ?? "",
      subklasifikasi: s.subklasifikasi ?? "",
      kualifikasi: s.kualifikasi ?? "K",
      sifat: s.sifat ?? "Umum",
      asosiasi: s.asosiasi ?? null,
      nama_pjtbu: s.nama_pjtbu ?? null,
      nama_pjskbu: s.nama_pjskbu ?? null,
      nama_pjskbu_2: s.nama_pjskbu_2 ?? null,
      tanggal_ditetapkan: s.tanggal_ditetapkan ?? null,
      tanggal_masa_berlaku: s.tanggal_masa_berlaku ?? null,
      created_at: nowIso,
      updated_at: nowIso
    });
  });

  const allSbu = Array.from(sbuMap.values());
  const today = getTodayISODate();
  const activeCountByBujk = new Map<string, number>();
  for (const s of allSbu) {
    if (isSbuActive(s.tanggal_masa_berlaku, today)) {
      activeCountByBujk.set(s.bujk_id, (activeCountByBujk.get(s.bujk_id) || 0) + 1);
    }
  }
  masterMap.forEach((m, nibKey) => {
    if (activeCountByBujk.has(m.id) || allSbu.some((s) => s.bujk_id === m.id)) {
      masterMap.set(nibKey, {
        ...m,
        jumlah_sbu: activeCountByBujk.get(m.id) || 0
      });
    }
  });

  const deletedIds = readOfflineDeletedBujkIds();
  let deletedChanged = false;
  masterMap.forEach((m) => {
    if (deletedIds.has(m.id)) {
      deletedIds.delete(m.id);
      deletedChanged = true;
    }
  });
  if (deletedChanged) writeOfflineDeletedBujkIds(deletedIds);

  writeOfflineBujkMaster(Array.from(masterMap.values()));
  writeOfflineBujkSbu(allSbu);

  return {
    success: true,
    companyCount: masterRecords.length,
    sbuInsertedCount: newSbuInserted,
    sbuSkippedDuplicateCount: inBatchSkipped + existingSkipped
  };
}

export async function deleteBUJK(id: string): Promise<{ success: boolean; error?: string }> {
  const res = await bulkDeleteBUJK([id]);
  return { success: res.success, error: res.error };
}

export async function bulkDeleteBUJK(
  ids: string[]
): Promise<{ success: boolean; count: number; error?: string }> {
  const uniqueIds = Array.from(new Set(ids.map((id) => String(id).trim()).filter(Boolean)));
  if (uniqueIds.length === 0) return { success: true, count: 0 };

  if (isSupabaseConfigured()) {
    try {
      const client = createClient();
      if (client) {
        const chunkSize = 100;
        for (let i = 0; i < uniqueIds.length; i += chunkSize) {
          const chunk = uniqueIds.slice(i, i + chunkSize);
          const { error } = await (client.from("bujk") as any)
            .delete()
            .in("id", chunk);

          if (error) throw error;
        }
        return { success: true, count: uniqueIds.length };
      }
    } catch (err: any) {
      console.error("Error bulk deleting BUJK on Supabase:", err);
      return { success: false, count: 0, error: err.message || "Gagal menghapus data BUJK terpilih" };
    }
  }

  // Fallback offline store: hapus master BUJK & lakukan cascade delete ke bujk_sbu lokal
  const idSet = new Set(uniqueIds);
  const currentMasters = readOfflineBujkMaster();
  const removedNibs = new Set(
    currentMasters.filter((m) => idSet.has(m.id)).map((m) => m.nib.trim())
  );

  const nextMasters = currentMasters.filter((m) => !idSet.has(m.id));
  const nextSbu = readOfflineBujkSbu().filter(
    (s) => !idSet.has(s.bujk_id) && !removedNibs.has(s.nib.trim())
  );

  const deletedIds = readOfflineDeletedBujkIds();
  uniqueIds.forEach((id) => deletedIds.add(id));
  writeOfflineDeletedBujkIds(deletedIds);
  writeOfflineBujkMaster(nextMasters);
  writeOfflineBujkSbu(nextSbu);

  return { success: true, count: uniqueIds.length };
}

// =============================================================================
// 2. PAKET PEKERJAAN DATA SERVICES
// =============================================================================

export async function fetchPaketList(): Promise<{ data: PaketItem[]; status: DataSourceStatus }> {
  if (isSupabaseConfigured()) {
    try {
      const client = createClient();
      if (client) {
        const { data, error } = await client
          .from("paket_pekerjaan")
          .select("*")
          .order("updated_at", { ascending: false });

        if (!error && data && data.length > 0) {
          return {
            data: data as PaketItem[],
            status: { source: "supabase", message: "Live PostgreSQL Database" }
          };
        }
      }
    } catch (err) {
      console.warn("Gagal terhubung ke Supabase paket_pekerjaan, fallback:", err);
    }
  }

  // Fallback ke local projects.json (Diurutkan dari pembaruan terkini)
  const sortedFallback = [...projectsFallback].sort((a: any, b: any) => {
    const timeA = new Date(a.updatedAt || a.startDate || 0).getTime();
    const timeB = new Date(b.updatedAt || b.startDate || 0).getTime();
    return timeB - timeA;
  });

  const mappedFallback: PaketItem[] = sortedFallback.map((p: any) => ({
    id: p.id,
    nama_paket: p.name,
    tahun_anggaran: p.fiscalYear,
    sumber_dana: (p.source as any) || "APBD",
    nama_instansi: p.owner,
    bujk_id: p.contractorId,
    nama_penyedia: p.contractor,
    nib_penyedia: p.nib,
    nilai_kontrak: p.contractValue,
    jenis_kontrak: p.contractType || "Harga Satuan",
    sifat_kontrak: p.contractChar || "Tahun Tunggal",
    karakteristik_kontrak: p.contractChar || "Tahun Tunggal",
    propinsi: p.province || "Jawa Barat",
    kab_kota: p.city || "Kabupaten Bogor",
    tanggal_mulai: p.startDate,
    tanggal_selesai: p.endDate,
    progres_fisik: p.physProgress,
    progres_keuangan: p.finProgress,
    bulan_progres: p.physMonth || "Agustus",
    bulan_progres_keuangan: p.finMonth || p.physMonth || "Agustus",
    status_pekerjaan: (p.status as any) || "Pelaksanaan",
    kode_kecamatan: p.districtId,
    kecamatan: "Kabupaten Bogor",
    lat: p.lat,
    lng: p.lng,
    kurva_s_rencana: p.planProgress,
    kurva_s_realisasi: p.realProgress,
    created_at: p.updatedAt || new Date().toISOString(),
    updated_at: p.updatedAt || new Date().toISOString()
  }));

  return {
    data: mappedFallback,
    status: { source: "fallback", message: "Data Cadangan Lokal (Offline/Fallback Mode)" }
  };
}

export async function fetchPaketListByBUJK(
  bujkId?: string,
  nib?: string,
  bujkName?: string
): Promise<{ data: PaketItem[]; status: DataSourceStatus }> {
  // 1. Coba ambil dari Supabase jika terkonfigurasi
  if (isSupabaseConfigured()) {
    try {
      const client = createClient();
      if (client) {
        let query = client.from("paket_pekerjaan").select("*");

        if (bujkId && nib) {
          query = query.or(`bujk_id.eq.${bujkId},nib_penyedia.eq.${nib}`);
        } else if (bujkId) {
          query = query.eq("bujk_id", bujkId);
        } else if (nib) {
          query = query.eq("nib_penyedia", nib);
        }

        // Setting Default Filter: Urutan awal diambil dari pekerjaan terakhir (DESC)
        query = query
          .order("tanggal_mulai", { ascending: false, nullsFirst: false })
          .order("tahun_anggaran", { ascending: false })
          .order("updated_at", { ascending: false });

        const { data, error } = await query;
        if (!error && data && data.length > 0) {
          return {
            data: data as PaketItem[],
            status: { source: "supabase", message: "Live PostgreSQL Database" }
          };
        }
      }
    } catch (err) {
      console.warn("Gagal terhubung ke Supabase paket_pekerjaan by BUJK, fallback:", err);
    }
  }

  // 2. Fallback dari projectsFallback
  const cleanNib = (nib || "").trim();
  const cleanId = (bujkId || "").trim();
  const cleanName = (bujkName || "").toLowerCase().trim();

  let filtered = projectsFallback.filter((p: any) => {
    if (cleanNib && p.nib && p.nib.trim() === cleanNib) return true;
    if (cleanId && p.contractorId && p.contractorId.trim() === cleanId) return true;
    if (cleanName && p.contractor && p.contractor.toLowerCase().includes(cleanName)) return true;
    return false;
  });

  // Jika tidak ditemukan secara spesifik, tetap berikan data representatif B001 jika diminta B001
  if (filtered.length === 0 && (cleanId === "B001" || cleanNib === "1234567890123")) {
    filtered = projectsFallback.filter((p: any) => p.contractorId === "B001" || p.nib === "1234567890123");
  }

  // Setting Default Filter: Kronologis Terbalik (Pekerjaan Terakhir / Mutakhir di Urutan Paling Atas)
  const sorted = [...filtered].sort((a: any, b: any) => {
    if ((b.fiscalYear || 0) !== (a.fiscalYear || 0)) {
      return (b.fiscalYear || 0) - (a.fiscalYear || 0);
    }
    const dateA = new Date(a.startDate || 0).getTime();
    const dateB = new Date(b.startDate || 0).getTime();
    if (dateB !== dateA) return dateB - dateA;
    const timeA = new Date(a.updatedAt || 0).getTime();
    const timeB = new Date(b.updatedAt || 0).getTime();
    return timeB - timeA;
  });

  const mapped: PaketItem[] = sorted.map((p: any) => ({
    id: p.id,
    nama_paket: p.name,
    tahun_anggaran: p.fiscalYear,
    sumber_dana: (p.source as any) || "APBD",
    nama_instansi: p.owner,
    bujk_id: p.contractorId,
    nama_penyedia: p.contractor,
    nib_penyedia: p.nib,
    nilai_kontrak: p.contractValue,
    jenis_kontrak: p.contractType || "Harga Satuan",
    sifat_kontrak: p.contractChar || "Tahun Tunggal",
    karakteristik_kontrak: p.contractChar || "Tahun Tunggal",
    propinsi: p.province || "Jawa Barat",
    kab_kota: p.city || "Kabupaten Bogor",
    tanggal_mulai: p.startDate,
    tanggal_selesai: p.endDate,
    progres_fisik: p.physProgress,
    progres_keuangan: p.finProgress,
    bulan_progres: p.physMonth || "Agustus",
    bulan_progres_keuangan: p.finMonth || p.physMonth || "Agustus",
    status_pekerjaan: (p.status as any) || "Pelaksanaan",
    kode_kecamatan: p.districtId,
    kecamatan: "Kabupaten Bogor",
    lat: p.lat,
    lng: p.lng,
    kurva_s_rencana: p.planProgress,
    kurva_s_realisasi: p.realProgress,
    created_at: p.updatedAt || new Date().toISOString(),
    updated_at: p.updatedAt || new Date().toISOString()
  }));

  return {
    data: mapped,
    status: { source: "fallback", message: "Data Cadangan Lokal (Offline/Fallback Mode)" }
  };
}

export async function createPaket(item: PaketInsert): Promise<{ success: boolean; data?: PaketItem; error?: string }> {
  if (isSupabaseConfigured()) {
    try {
      const client = createClient();
      if (client) {
        const { data, error } = await (client.from("paket_pekerjaan") as any)
          .insert(item)
          .select()
          .single();

        if (error) throw error;
        return { success: true, data: data as PaketItem };
      }
    } catch (err: any) {
      console.error("Error creating Paket on Supabase:", err);
      return { success: false, error: err.message || "Gagal menyimpan ke basis data PostgreSQL" };
    }
  }

  return {
    success: true,
    data: {
      ...item,
      bujk_id: item.bujk_id || null,
      nib_penyedia: item.nib_penyedia || null,
      jenis_kontrak: item.jenis_kontrak || "Harga Satuan",
      sifat_kontrak: item.sifat_kontrak || "Tahun Tunggal",
      karakteristik_kontrak: item.karakteristik_kontrak || "Tahun Tunggal",
      propinsi: item.propinsi || "Jawa Barat",
      kab_kota: item.kab_kota || "Kabupaten Bogor",
      progres_fisik: item.progres_fisik || 0,
      progres_keuangan: item.progres_keuangan || 0,
      bulan_progres: item.bulan_progres || "Agustus",
      bulan_progres_keuangan: item.bulan_progres_keuangan || "Agustus",
      status_pekerjaan: item.status_pekerjaan || "Pelaksanaan",
      kode_kecamatan: item.kode_kecamatan || null,
      kecamatan: item.kecamatan || "Kabupaten Bogor",
      lat: item.lat || null,
      lng: item.lng || null,
      kurva_s_rencana: item.kurva_s_rencana || [],
      kurva_s_realisasi: item.kurva_s_realisasi || [],
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    }
  };
}

export async function updatePaket(
  id: string,
  payload: Partial<PaketInsert>
): Promise<{ success: boolean; data?: PaketItem; error?: string }> {
  if (isSupabaseConfigured()) {
    try {
      const client = createClient();
      if (client) {
        const updatePayload = {
          ...payload,
          updated_at: new Date().toISOString()
        };
        const { data, error } = await (client.from("paket_pekerjaan") as any)
          .update(updatePayload)
          .eq("id", id)
          .select()
          .single();

        if (error) throw error;
        return { success: true, data: data as PaketItem };
      }
    } catch (err: any) {
      console.error("Error updating Paket on Supabase:", err);
      return { success: false, error: err.message || "Gagal memperbarui paket pekerjaan" };
    }
  }

  return { success: true };
}

export async function deletePaket(id: string): Promise<{ success: boolean; error?: string }> {
  if (isSupabaseConfigured()) {
    try {
      const client = createClient();
      if (client) {
        const { error } = await (client.from("paket_pekerjaan") as any)
          .delete()
          .eq("id", id);

        if (error) throw error;
        return { success: true };
      }
    } catch (err: any) {
      console.error("Error deleting Paket on Supabase:", err);
      return { success: false, error: err.message || "Gagal menghapus paket pekerjaan" };
    }
  }

  return { success: true };
}

export async function bulkDeletePaket(
  ids: string[]
): Promise<{ success: boolean; count: number; error?: string }> {
  if (ids.length === 0) return { success: true, count: 0 };

  if (isSupabaseConfigured()) {
    try {
      const client = createClient();
      if (client) {
        const { error } = await (client.from("paket_pekerjaan") as any)
          .delete()
          .in("id", ids);

        if (error) throw error;
        return { success: true, count: ids.length };
      }
    } catch (err: any) {
      console.error("Error bulk deleting Paket on Supabase:", err);
      return { success: false, count: 0, error: err.message || "Gagal menghapus paket pekerjaan terpilih" };
    }
  }

  return { success: true, count: ids.length };
}

export async function batchInsertPaket(items: PaketInsert[]): Promise<{ success: boolean; count: number; error?: string }> {
  if (isSupabaseConfigured() && items.length > 0) {
    try {
      const client = createClient();
      if (client) {
        const { data, error } = await (client.from("paket_pekerjaan") as any)
          .upsert(items, { onConflict: "id" })
          .select();

        if (error) throw error;
        return { success: true, count: data?.length || items.length };
      }
    } catch (err: any) {
      console.error("Batch insert error paket on Supabase:", err);
      return { success: false, count: 0, error: err.message };
    }
  }

  return { success: true, count: items.length };
}

// =============================================================================
// 3. TKK DATA SERVICES
// =============================================================================

export async function fetchTKKList(): Promise<{ data: TKKItem[]; status: DataSourceStatus }> {
  if (isSupabaseConfigured()) {
    try {
      const client = createClient();
      if (client) {
        const { data, error } = await client
          .from("tkk")
          .select("*")
          .order("nama_lengkap", { ascending: true });

        if (!error && data && data.length > 0) {
          return {
            data,
            status: { source: "supabase", message: "Live PostgreSQL Database" }
          };
        }
      }
    } catch (err) {
      console.warn("Gagal terhubung ke Supabase tkk, fallback:", err);
    }
  }

  return {
    data: [],
    status: { source: "fallback", message: "Data Cadangan Lokal (Offline/Fallback Mode)" }
  };
}

// =============================================================================
// 4. LIVE DASHBOARD AGGREGATE SERVICES
// =============================================================================

export interface DashboardStats {
  bujk: {
    total: number;
    besar: number;
    menengah: number;
    kecil: number;
    spesialis: number;
  };
  paket: {
    total: number;
    pelaksanaan: number;
    selesai: number;
    nilaiTotalMiliar: number;
  };
  tkk: {
    total: number;
    pesertaTerdaftar: number;
    target: number;
    percent: number;
  };
  fatalitas: {
    total: number;
    totalInsiden: number;
    lukaBerat: number;
    lukaRingan: number;
    nirKorban: number;
    dalamPemantauan: number;
  };
  recentProjects: Array<{
    id: string;
    name: string;
    contractor: string;
    progress: number;
    plan: number;
    value: string;
    status: string;
    district: string;
    tanggalUpdate: string;
  }>;
  pilar: Array<{
    label: string;
    value: number;
    desc: string;
    status: string;
    color: string;
  }>;
  overallScore: number;
  source: "supabase" | "fallback";
}

async function fetchBujkDashboardCounts(): Promise<{
  total: number;
  besar: number;
  menengah: number;
  kecil: number;
  spesialis: number;
  source: "supabase" | "fallback";
}> {
  let rows: Array<{ kualifikasi: string }> = [];
  let source: "supabase" | "fallback" = "fallback";

  if (isSupabaseConfigured()) {
    try {
      const client = createClient();
      if (client) {
        const res = await fetchAllPaginated<{ kualifikasi: string }>((from, to) =>
          (client.from("bujk") as any).select("kualifikasi").range(from, to)
        );
        if (!res.error && res.data && res.data.length > 0) {
          rows = res.data;
          source = "supabase";
        }
      }
    } catch (err) {
      console.warn("Gagal mengambil ringkasan BUJK dashboard:", err);
    }
  }

  if (rows.length === 0) {
    rows = readOfflineBujkMaster().map((b) => ({ kualifikasi: b.kualifikasi }));
    source = "fallback";
  }

  let besar = 0;
  let menengah = 0;
  let kecil = 0;
  let spesialis = 0;

  for (const r of rows) {
    const q = String(r.kualifikasi || "").toLowerCase();
    if (q === "besar" || q === "b") besar++;
    else if (q === "menengah" || q === "m") menengah++;
    else if (q === "spesialis") spesialis++;
    else kecil++;
  }

  return {
    total: rows.length,
    besar,
    menengah,
    kecil,
    spesialis,
    source
  };
}

async function fetchPelatihanPesertaCount(): Promise<number> {
  if (!isSupabaseConfigured()) return 0;
  try {
    const client = createClient();
    if (!client) return 0;
    const { count, error } = await (client.from("pelatihan_peserta") as any)
      .select("id", { count: "exact", head: true });
    if (!error && typeof count === "number") return count;
  } catch {
    // Abaikan jika tabel belum tersedia
  }
  return 0;
}

export async function fetchDashboardStats(selectedYear?: string): Promise<DashboardStats> {
  const [bujkCounts, paketRes, tkkRes, pesertaCount, kecelakaanRes] = await Promise.all([
    fetchBujkDashboardCounts(),
    fetchPaketList(),
    fetchTKKList(),
    fetchPelatihanPesertaCount(),
    fetchKecelakaanList()
  ]);

  const filterByYear = Boolean(selectedYear && selectedYear !== "Semua");
  const targetYearNum = filterByYear ? Number(selectedYear) : null;

  const filteredPaket = targetYearNum
    ? paketRes.data.filter((p) => Number(p.tahun_anggaran) === targetYearNum)
    : paketRes.data;

  const sortedPaket = [...filteredPaket].sort((a, b) => {
    const timeA = new Date(a.updated_at || a.tanggal_mulai || 0).getTime();
    const timeB = new Date(b.updated_at || b.tanggal_mulai || 0).getTime();
    return timeB - timeA;
  });

  const pelaksanaan = filteredPaket.filter((p) => p.status_pekerjaan === "Pelaksanaan").length;
  const selesai = filteredPaket.filter((p) => p.status_pekerjaan === "Selesai").length;
  const totalNilai = filteredPaket.reduce((acc, p) => acc + (Number(p.nilai_kontrak) || 0), 0);
  const nilaiTotalMiliar = Math.round((totalNilai / 1_000_000_000) * 10) / 10;

  const tkkCount = tkkRes.data.length;
  const targetTkk = 50;
  const tkkPercent = Math.min(100, Math.round((tkkCount / targetTkk) * 100));

  const filteredKecelakaan = filterByYear && selectedYear
    ? kecelakaanRes.data.filter((k) => String(k.tanggal || "").startsWith(selectedYear))
    : kecelakaanRes.data;

  const fatalitasCount = filteredKecelakaan.filter(
    (k) => String(k.kategori_kerugian || "").toLowerCase().includes("fatal")
  ).length;
  const lukaBerat = filteredKecelakaan.filter((k) => k.kategori_kerugian === "Luka Berat").length;
  const lukaRingan = filteredKecelakaan.filter((k) => k.kategori_kerugian === "Luka Ringan").length;
  const nirKorban = filteredKecelakaan.filter((k) => String(k.kategori_kerugian || "").includes("Nir-Korban")).length;
  const dalamPemantauan = filteredKecelakaan.filter(
    (k) => k.status === "Dalam Pemantauan" || k.status === "Dalam Investigasi"
  ).length;

  const recent = sortedPaket.slice(0, 6).map((p) => {
    const prog = Number(p.progres_fisik) || 0;
    const valM = (Number(p.nilai_kontrak) || 0) / 1_000_000_000;
    const rawDate = p.updated_at || p.tanggal_mulai || "";
    const tanggalUpdate = rawDate ? String(rawDate).slice(0, 10) : "-";
    return {
      id: p.id,
      name: p.nama_paket,
      contractor: p.nama_penyedia,
      progress: prog,
      plan: Math.min(100, Math.round(prog * 0.95)),
      value: valM >= 1 ? `Rp ${valM.toFixed(2)} M` : `Rp ${(valM * 1000).toFixed(0)} Jt`,
      status: prog >= 80 ? "Ahead" : prog >= 50 ? "On Track" : "Behind",
      district: p.kecamatan || "Cibinong",
      tanggalUpdate
    };
  });

  const pilar = [
    { label: "Tertib Usaha", value: 85, desc: "Kesesuaian Izin, NIB & SBU", status: "Sangat Baik", color: "#0F2E5C" },
    { label: "Tertib Penyelenggaraan", value: 78, desc: "Kontrak Kerja & K3 SMKK", status: "Baik", color: "#1E40AF" },
    { label: "Tertib Pemanfaatan", value: 72, desc: "Fungsi & Umur Konstruksi", status: "Baik", color: "#D97706" },
    { label: "Kepatuhan Pengawasan", value: 90, desc: "Keterpaduan Audit SIMAK", status: "Sangat Baik", color: "#059669" },
    { label: "Fasilitasi SDM / TKK", value: 82, desc: "Sertifikasi SKK BNSP", status: "Baik", color: "#0F2E5C" },
  ];

  const overallScore = Math.round(pilar.reduce((acc, p) => acc + p.value, 0) / pilar.length);

  return {
    bujk: {
      total: bujkCounts.total,
      besar: bujkCounts.besar,
      menengah: bujkCounts.menengah,
      kecil: bujkCounts.kecil,
      spesialis: bujkCounts.spesialis
    },
    paket: {
      total: filteredPaket.length,
      pelaksanaan,
      selesai,
      nilaiTotalMiliar
    },
    tkk: {
      total: tkkCount,
      pesertaTerdaftar: pesertaCount,
      target: targetTkk,
      percent: tkkPercent
    },
    fatalitas: {
      total: fatalitasCount,
      totalInsiden: filteredKecelakaan.length,
      lukaBerat,
      lukaRingan,
      nirKorban,
      dalamPemantauan
    },
    recentProjects: recent,
    pilar,
    overallScore,
    source: bujkCounts.source
  };
}
