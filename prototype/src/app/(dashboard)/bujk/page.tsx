"use client";
import { useState, useEffect, useMemo } from "react";
import { 
  Building2, Search, Plus, Download, Eye, ChevronRight, ChevronLeft,
  Award, ShieldCheck, FileSpreadsheet, Database as DbIcon,
  CheckCircle2, AlertTriangle, Loader2, X
} from "lucide-react";
import Link from "next/link";
import { exportToSpreadsheet } from "@/lib/export-utils";
import { TEMPLATE_BUJK } from "@/lib/sipjaki-templates";
import BatchImportModal from "@/components/common/batch-import-modal";
import { ModalForm, BulkActionBar, BulkDeleteDialog } from "@/components/common";
import { 
  fetchBUJKList, createBUJK, importBUJKMasterDetailBatch, bulkDeleteBUJK, checkNIBExists,
  DataSourceStatus
} from "@/lib/services/master-data";
import { groupAndDeduplicateBUJKRows } from "@/lib/bujk-import-parser";
import { createClient } from "@/lib/supabase/client";
import { useAuth } from "@/lib/mock-auth";
import { canBulkDelete } from "@/lib/auth-types";
import { useTableSelection } from "@/lib/use-table-selection";
import { logDataActivity } from "@/lib/audit-log";

export default function BUJKPage() {
  const { user } = useAuth();
  const allowBulkDelete = canBulkDelete(user, "bujk");

  const [bujkList, setBujkList] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [dataStatus, setDataStatus] = useState<DataSourceStatus>({ 
    source: "fallback", 
    message: "Menghubungkan ke basis data..." 
  });
  const [search, setSearch] = useState("");
  const [filterQual, setFilterQual] = useState("Semua");
  const [currentPage, setCurrentPage] = useState(1);
  const [showImportModal, setShowImportModal] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [showBulkDeleteDialog, setShowBulkDeleteDialog] = useState(false);
  const [isBulkDeleting, setIsBulkDeleting] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [nibWarning, setNibWarning] = useState<string | null>(null);
  const [importFeedback, setImportFeedback] = useState<{
    type: "success" | "error";
    title: string;
    detail: string;
  } | null>(null);

  const PAGE_SIZE = 25;

  // Form State untuk Tambah BUJK Baru
  const [newBujk, setNewBujk] = useState({
    name: "",
    type: "PT",
    nib: "",
    npwp: "",
    leader: "",
    namaPjtbu: "",
    asosiasi: "",
    qualification: "Kecil",
    district: "Cibinong",
    address: "",
    phone: "",
    email: "",
    sbuCount: 1,
    sbuExpiry: "2027-12-31"
  });

  const handleNibChange = async (val: string) => {
    const cleanVal = val.trim();
    setNewBujk((prev) => ({ ...prev, nib: val }));

    if (cleanVal.length >= 8) {
      const localMatch = bujkList.find((b) => (b.nib || "").trim() === cleanVal);
      if (localMatch) {
        setNibWarning(`NIB ${cleanVal} sudah terdaftar atas nama "${localMatch.name}". Berdasarkan regulasi OSS-RBA, NIB bersifat tunggal/unik.`);
        return;
      }

      const res = await checkNIBExists(cleanVal);
      if (res.exists) {
        setNibWarning(`NIB ${cleanVal} sudah terdaftar atas nama "${res.bujkName}". Berdasarkan regulasi OSS-RBA, NIB bersifat tunggal/unik.`);
        return;
      }
    }
    setNibWarning(null);
  };

  const loadData = async () => {
    setLoading(true);
    try {
      const res = await fetchBUJKList();
      // Format data untuk tabel UI (kolom SBU AKTIF dihitung dari bujk_sbu yang masih aktif)
      const formatted = res.data.map((item) => ({
        id: item.id,
        name: item.nama_badan_usaha,
        type: item.bentuk_usaha || "-",
        nib: item.nib,
        npwp: item.npwp || "-",
        leader: item.nama_pjbu || item.penanggung_jawab || "-",
        namaPjtbu: item.nama_pjtbu || "-",
        asosiasi: item.asosiasi || "-",
        qualification: item.kualifikasi,
        district: item.kecamatan || "-",
        districtId: item.kode_kecamatan || "01",
        sbuCount: item.sbu_aktif_count ?? item.jumlah_sbu ?? 0,
        sbuTotalCount: item.sbu_total_count ?? item.jumlah_sbu ?? 0,
        status: item.status_verifikasi,
        phone: item.telepon || "-",
        email: item.email || "-",
        address: item.alamat || "-",
        sbuExpiry: item.tanggal_kedaluwarsa_sbu || "2027-12-31",
        projectsActive: item.proyek_aktif_count
      }));
      setBujkList(formatted);
      setDataStatus(res.status);
    } catch (err) {
      console.error("Gagal memuat data BUJK:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();

    // Supabase Realtime subscription untuk mendeteksi perubahan bujk & bujk_sbu secara otomatis
    const client = createClient();
    if (client) {
      const channel = client
        .channel("realtime-bujk-list")
        .on("postgres_changes", { event: "*", schema: "public", table: "bujk" }, () => {
          loadData();
        })
        .on("postgres_changes", { event: "*", schema: "public", table: "bujk_sbu" }, () => {
          loadData();
        })
        .subscribe();

      return () => {
        client.removeChannel(channel);
      };
    }
  }, []);

  const filtered = bujkList.filter((b) => {
    const q = search.toLowerCase();
    const matchSearch =
      !q ||
      (b.name || "").toLowerCase().includes(q) ||
      (b.nib || "").includes(search) ||
      (b.district || "").toLowerCase().includes(q) ||
      (b.leader || "").toLowerCase().includes(q) ||
      (b.asosiasi || "").toLowerCase().includes(q) ||
      (b.address || "").toLowerCase().includes(q);
    const matchQual = filterQual === "Semua" || b.qualification === filterQual;
    return matchSearch && matchQual;
  });

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safeCurrentPage = Math.min(currentPage, totalPages);
  const paginatedList = useMemo(
    () => filtered.slice((safeCurrentPage - 1) * PAGE_SIZE, safeCurrentPage * PAGE_SIZE),
    [filtered, safeCurrentPage]
  );

  const filteredIds = useMemo(() => filtered.map((b) => b.id), [filtered]);
  const pageIds = useMemo(() => paginatedList.map((b) => b.id), [paginatedList]);
  const selection = useTableSelection(filteredIds);
  const selectedBujkItems = useMemo(
    () => filtered.filter((b) => selection.isSelected(b.id)),
    [filtered, selection]
  );
  const isAllPageSelected = allowBulkDelete && selection.isAllPageSelected(pageIds);
  const isSomePageSelected = allowBulkDelete && selection.isSomePageSelected(pageIds);
  const allFilteredSelected =
    allowBulkDelete && filteredIds.length > 0 && filteredIds.every((id) => selection.isSelected(id));

  const handleBulkDeleteConfirm = async () => {
    if (!allowBulkDelete || selectedBujkItems.length === 0) return;
    setIsBulkDeleting(true);
    try {
      const ids = selectedBujkItems.map((b) => b.id);
      const res = await bulkDeleteBUJK(ids);
      if (res.success) {
        const idSet = new Set(ids);
        setBujkList((prev) => prev.filter((b) => !idSet.has(b.id)));
        logDataActivity({
          action: "delete",
          module: "Master Data BUJK",
          format: "db",
          recordCount: ids.length,
          user: user?.name || "Admin Dinas",
          status: "success",
          details: `Hapus massal ${ids.length} BUJK (${selectedBujkItems.slice(0, 4).map((b) => b.name).join(", ")}${ids.length > 4 ? ", ..." : ""})`
        });
        selection.clearSelection();
        setShowBulkDeleteDialog(false);
        alert(`${ids.length} data BUJK terpilih berhasil dihapus.`);
      } else {
        alert(res.error || "Gagal menghapus data BUJK terpilih");
      }
    } catch (err: any) {
      alert("Terjadi kesalahan: " + err.message);
    } finally {
      setIsBulkDeleting(false);
    }
  };

  const stats = [
    { label: "Total BUJK Terdaftar", value: bujkList.length, sub: "Tervalidasi OSS & LPJK", color: "#0F2E5C", bg: "#EBF2FA", icon: Building2 },
    { label: "Kualifikasi Besar", value: bujkList.filter((b) => b.qualification === "Besar").length, sub: "Kualifikasi B1 & B2", color: "#1E40AF", bg: "#EFF6FF", icon: Award },
    { label: "Kualifikasi Menengah", value: bujkList.filter((b) => b.qualification === "Menengah").length, sub: "Kualifikasi M1 & M2", color: "#D97706", bg: "#FFFBEB", icon: ShieldCheck },
    { label: "Kualifikasi Kecil", value: bujkList.filter((b) => b.qualification === "Kecil").length, sub: "Kualifikasi K1, K2 & K3", color: "#059669", bg: "#ECFDF5", icon: Building2 },
  ];

  const handleBatchCommit = async (parsedData: Record<string, any>[]) => {
    const grouped = groupAndDeduplicateBUJKRows(parsedData);
    const res = await importBUJKMasterDetailBatch(grouped.masterRecords, grouped.sbuRecords);

    if (res.success) {
      const totalSkipped = grouped.summary.duplicateSbuSkipped + res.sbuSkippedDuplicateCount;
      setImportFeedback({
        type: "success",
        title: "Impor Master BUJK & Rincian SBU Berhasil",
        detail: `${res.companyCount} perusahaan unik (NIB) diperbarui, ${res.sbuInsertedCount} rincian KBLI/SBU unik disimpan, dan ${totalSkipped} baris duplikat identik disaring.`
      });
    } else {
      setImportFeedback({
        type: "error",
        title: "Sebagian/Seluruh Impor Gagal Disimpan",
        detail: res.error || "Terjadi kesalahan saat menyimpan ke PostgreSQL."
      });
    }

    setCurrentPage(1);
    await loadData();
    setShowImportModal(false);
  };

  const handleCreateBUJK = async (e: React.FormEvent) => {
    e.preventDefault();
    if (nibWarning) {
      alert("Tidak dapat menyimpan data: " + nibWarning);
      return;
    }
    if ((newBujk.nib || "").trim().length < 13) {
      alert("Format NIB tidak valid. NIB OSS harus memiliki minimal 13 digit angka.");
      return;
    }
    setIsSubmitting(true);
    try {
      const generatedId = `BUJK-${newBujk.nib.trim()}`;
      const payload = {
        id: generatedId,
        nama_badan_usaha: newBujk.name,
        bentuk_usaha: newBujk.type as any,
        nib: newBujk.nib.trim(),
        npwp: newBujk.npwp || null,
        penanggung_jawab: newBujk.leader,
        nama_pjbu: newBujk.leader,
        nama_pjtbu: newBujk.namaPjtbu || null,
        asosiasi: newBujk.asosiasi || null,
        kualifikasi: newBujk.qualification as any,
        kecamatan: newBujk.district || null,
        kode_kecamatan: "01",
        alamat: newBujk.address,
        telepon: newBujk.phone || null,
        email: newBujk.email || null,
        jumlah_sbu: Number(newBujk.sbuCount) || 1,
        tanggal_kedaluwarsa_sbu: newBujk.sbuExpiry,
        status_verifikasi: "Aktif" as any,
        proyek_aktif_count: 0
      };

      const res = await createBUJK(payload);
      if (res.success) {
        setShowAddModal(false);
        setNewBujk({
          name: "",
          type: "PT",
          nib: "",
          npwp: "",
          leader: "",
          namaPjtbu: "",
          asosiasi: "",
          qualification: "Kecil",
          district: "Cibinong",
          address: "",
          phone: "",
          email: "",
          sbuCount: 1,
          sbuExpiry: "2027-12-31"
        });
        await loadData();
      } else {
        alert(res.error || "Gagal menyimpan BUJK baru");
      }
    } catch (err: any) {
      alert("Terjadi kesalahan: " + err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
      {/* Header Bar */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "16px" }}>
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "6px" }}>
            <span style={{ fontSize: "11px", fontWeight: 800, color: "#0F2E5C", backgroundColor: "#EBF2FA", padding: "3px 10px", borderRadius: "9999px", textTransform: "uppercase", letterSpacing: "0.5px" }}>
              Pilar 1: Tertib Usaha
            </span>

            {/* Indikator Status Database */}
            <span 
              style={{ 
                display: "inline-flex", 
                alignItems: "center", 
                gap: "5px",
                fontSize: "11px", 
                fontWeight: 700, 
                padding: "3px 10px", 
                borderRadius: "9999px",
                backgroundColor: dataStatus.source === "supabase" ? "#ECFDF5" : "#FFFBEB",
                color: dataStatus.source === "supabase" ? "#065F46" : "#B45309",
                border: `1px solid ${dataStatus.source === "supabase" ? "#A7F3D0" : "#FDE68A"}`
              }}
            >
              <DbIcon style={{ width: "12px", height: "12px" }} />
              {dataStatus.source === "supabase" ? "PostgreSQL (Live)" : "Mode Cadangan Lokal"}
            </span>
          </div>

          <h1 style={{ fontSize: "24px", fontWeight: 900, color: "#0F172A", margin: 0, letterSpacing: "-0.5px" }}>
            Master Data BUJK Kabupaten Bogor
          </h1>
          <p style={{ fontSize: "13px", color: "#64748B", margin: "4px 0 0 0" }}>
            Pangkalan data Badan Usaha Jasa Konstruksi yang beroperasi dan berdomisili di 40 Kecamatan
          </p>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          {/* Tombol Import Excel */}
          <button 
            type="button"
            onClick={() => setShowImportModal(true)}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "8px",
              borderRadius: "12px",
              backgroundColor: "#ECFDF5",
              border: "1px solid #A7F3D0",
              padding: "10px 18px",
              fontSize: "12px",
              fontWeight: 800,
              color: "#065F46",
              cursor: "pointer",
              boxShadow: "0 1px 2px rgba(0,0,0,0.04)"
            }}
          >
            <FileSpreadsheet style={{ width: "16px", height: "16px", color: "#059669" }} />
            <span>Import Excel</span>
          </button>

          {/* Tombol Export */}
          <button 
            type="button"
            onClick={() => exportToSpreadsheet({
              fileName: TEMPLATE_BUJK.exportFileName,
              sheetName: TEMPLATE_BUJK.sheetName,
              columns: TEMPLATE_BUJK.columns,
              data: bujkList,
              sipjakiMode: true,
              includeDataDictionary: true,
              dictionaryItems: TEMPLATE_BUJK.dictionaryItems
            })}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "8px",
              borderRadius: "12px",
              backgroundColor: "#FFFFFF",
              border: "1px solid #CBD5E1",
              padding: "10px 18px",
              fontSize: "12px",
              fontWeight: 700,
              color: "#334155",
              cursor: "pointer",
              boxShadow: "0 1px 2px rgba(0,0,0,0.04)"
            }}
          >
            <Download style={{ width: "16px", height: "16px" }} />
            <span>Export SIPJAKI</span>
          </button>

          <button 
            onClick={() => setShowAddModal(true)}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "8px",
              borderRadius: "12px",
              backgroundColor: "#0F2E5C",
              border: "none",
              borderBottom: "3px solid #FFC000",
              padding: "10px 20px",
              fontSize: "12px",
              fontWeight: 800,
              color: "#FFFFFF",
              cursor: "pointer",
              boxShadow: "0 4px 10px rgba(15, 46, 92, 0.2)"
            }}
          >
            <Plus style={{ width: "16px", height: "16px", color: "#FFC000" }} /> Tambah BUJK Baru
          </button>
        </div>
      </div>

      {/* Feedback Banner Pasca Import */}
      {importFeedback && (
        <div
          data-testid="bujk-import-feedback"
          style={{
            borderRadius: "14px",
            padding: "14px 18px",
            backgroundColor: importFeedback.type === "success" ? "#ECFDF5" : "#FEF2F2",
            border: `1px solid ${importFeedback.type === "success" ? "#A7F3D0" : "#FECACA"}`,
            color: importFeedback.type === "success" ? "#065F46" : "#991B1B",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "12px"
          }}
        >
          <div style={{ display: "flex", alignItems: "flex-start", gap: "10px" }}>
            <CheckCircle2 style={{ width: "18px", height: "18px", flexShrink: 0, marginTop: "2px" }} />
            <div>
              <p style={{ margin: 0, fontSize: "13px", fontWeight: 800 }}>{importFeedback.title}</p>
              <p style={{ margin: "2px 0 0 0", fontSize: "12px", fontWeight: 500 }}>{importFeedback.detail}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setImportFeedback(null)}
            style={{ background: "transparent", border: "none", cursor: "pointer", color: "inherit", padding: "4px" }}
            aria-label="Tutup notifikasi"
          >
            <X style={{ width: "16px", height: "16px" }} />
          </button>
        </div>
      )}

      {/* 4 Stats Cards */}
      <div 
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
          gap: "16px"
        }}
      >
        {stats.map((s) => {
          const Icon = s.icon;
          return (
            <div 
              key={s.label} 
              style={{
                borderRadius: "16px",
                border: "1px solid #E2E8F0",
                borderTop: `3px solid ${s.color}`,
                backgroundColor: "#FFFFFF",
                padding: "20px",
                boxShadow: "0 2px 10px rgba(15, 46, 92, 0.04)",
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between"
              }}
            >
              <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", marginBottom: "14px" }}>
                <span style={{ fontSize: "11px", fontWeight: 800, color: "#64748B", textTransform: "uppercase", letterSpacing: "0.5px" }}>
                  {s.label}
                </span>
                <div 
                  style={{
                    height: "40px",
                    width: "40px",
                    borderRadius: "10px",
                    backgroundColor: s.bg,
                    color: s.color,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    flexShrink: 0
                  }}
                >
                  <Icon style={{ width: "20px", height: "20px" }} />
                </div>
              </div>

              <div>
                <p style={{ fontSize: "24px", fontWeight: 900, color: s.color === "#0F2E5C" ? "#0F2E5C" : s.color, margin: 0, lineHeight: 1.2, whiteSpace: "nowrap" }}>
                  {loading ? "..." : `${s.value} BUJK`}
                </p>
                <div style={{ display: "flex", alignItems: "center", gap: "6px", marginTop: "10px" }}>
                  <span style={{ display: "inline-block", width: "6px", height: "6px", borderRadius: "50%", backgroundColor: s.color }} />
                  <span style={{ fontSize: "11px", color: "#64748B", fontWeight: 600 }}>
                    {s.sub}
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Filter and Search Bar */}
      <div 
        style={{
          borderRadius: "16px",
          border: "1px solid #E2E8F0",
          backgroundColor: "#FFFFFF",
          padding: "16px 20px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: "14px",
          boxShadow: "0 1px 3px rgba(0, 0, 0, 0.04)"
        }}
      >
        <div style={{ position: "relative", flex: 1, minWidth: "260px" }}>
          <Search style={{ position: "absolute", left: "14px", top: "50%", transform: "translateY(-50%)", width: "16px", height: "16px", color: "#94A3B8" }} />
          <input
            type="text" 
            value={search} 
            onChange={(e) => {
              setSearch(e.target.value);
              setCurrentPage(1);
            }}
            placeholder="Cari berdasarkan nama BUJK, NIB, PJBU, Asosiasi, atau Alamat..."
            style={{
              width: "100%",
              height: "40px",
              borderRadius: "10px",
              border: "1px solid #CBD5E1",
              backgroundColor: "#F8FAFC",
              paddingLeft: "40px",
              paddingRight: "16px",
              fontSize: "12px",
              color: "#0F172A",
              outline: "none"
            }}
          />
        </div>

        {/* Qualification Tabs */}
        <div style={{ display: "flex", alignItems: "center", gap: "6px", backgroundColor: "#F1F5F9", padding: "4px", borderRadius: "10px", flexWrap: "wrap" }}>
          {["Semua", "Besar", "Menengah", "Kecil", "Spesialis"].map((q) => {
            const isSelected = filterQual === q;
            return (
              <button
                key={q}
                onClick={() => {
                  setFilterQual(q);
                  setCurrentPage(1);
                }}
                style={{
                  padding: "6px 14px",
                  borderRadius: "8px",
                  fontSize: "11px",
                  fontWeight: 800,
                  border: "none",
                  cursor: "pointer",
                  backgroundColor: isSelected ? "#0F2E5C" : "transparent",
                  color: isSelected ? "#FFFFFF" : "#475569",
                  transition: "all 0.15s ease"
                }}
              >
                {q}
              </button>
            );
          })}
        </div>
      </div>

      {/* Bilah Aksi Multiple Select */}
      {allowBulkDelete && selection.selectedCount > 0 && (
        <BulkActionBar
          selectedCount={selection.selectedCount}
          entityLabel="BUJK"
          onClearSelection={selection.clearSelection}
          onDeleteClick={() => setShowBulkDeleteDialog(true)}
          disabled={isBulkDeleting}
          extraActions={
            filtered.length > paginatedList.length && !allFilteredSelected ? (
              <button
                type="button"
                onClick={() => selection.togglePage(filteredIds, true)}
                style={{
                  padding: "6px 12px",
                  borderRadius: "8px",
                  border: "1px solid #93C5FD",
                  backgroundColor: "#FFFFFF",
                  color: "#1E40AF",
                  fontSize: "11px",
                  fontWeight: 800,
                  cursor: "pointer"
                }}
              >
                Pilih semua {filtered.length} hasil terfilter
              </button>
            ) : undefined
          }
        />
      )}

      {/* Enterprise Data Table */}
      <div 
        style={{
          borderRadius: "18px",
          border: "1px solid #E2E8F0",
          backgroundColor: "#FFFFFF",
          overflow: "hidden",
          boxShadow: "0 1px 3px rgba(0, 0, 0, 0.04)"
        }}
      >
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "12px" }}>
            <thead>
              <tr style={{ backgroundColor: "#F8FAFC", borderBottom: "2px solid #E2E8F0", textAlign: "left" }}>
                {allowBulkDelete && (
                  <th style={{ padding: "14px 12px 14px 18px", width: "44px", textAlign: "center" }}>
                    <input
                      type="checkbox"
                      aria-label="Pilih semua BUJK di halaman ini"
                      disabled={loading || pageIds.length === 0}
                      checked={isAllPageSelected}
                      ref={(el) => {
                        if (el) el.indeterminate = isSomePageSelected;
                      }}
                      onChange={(e) => selection.togglePage(pageIds, e.target.checked)}
                      style={{
                        width: "16px",
                        height: "16px",
                        accentColor: "#0F2E5C",
                        cursor: loading || pageIds.length === 0 ? "not-allowed" : "pointer"
                      }}
                    />
                  </th>
                )}
                <th style={{ padding: "14px 18px", fontWeight: 800, color: "#475569", textTransform: "uppercase", fontSize: "11px", letterSpacing: "0.5px", width: "50px" }}>NO</th>
                <th style={{ padding: "14px 18px", fontWeight: 800, color: "#475569", textTransform: "uppercase", fontSize: "11px", letterSpacing: "0.5px" }}>NAMA BADAN USAHA & PIMPINAN</th>
                <th style={{ padding: "14px 18px", fontWeight: 800, color: "#475569", textTransform: "uppercase", fontSize: "11px", letterSpacing: "0.5px" }}>BENTUK</th>
                <th style={{ padding: "14px 18px", fontWeight: 800, color: "#475569", textTransform: "uppercase", fontSize: "11px", letterSpacing: "0.5px" }}>NIB</th>
                <th style={{ padding: "14px 18px", fontWeight: 800, color: "#475569", textTransform: "uppercase", fontSize: "11px", letterSpacing: "0.5px" }}>KUALIFIKASI</th>
                <th style={{ padding: "14px 18px", fontWeight: 800, color: "#475569", textTransform: "uppercase", fontSize: "11px", letterSpacing: "0.5px" }}>KECAMATAN</th>
                <th style={{ padding: "14px 18px", fontWeight: 800, color: "#475569", textTransform: "uppercase", fontSize: "11px", letterSpacing: "0.5px" }}>SBU AKTIF</th>
                <th style={{ padding: "14px 18px", fontWeight: 800, color: "#475569", textTransform: "uppercase", fontSize: "11px", letterSpacing: "0.5px" }}>STATUS</th>
                <th style={{ padding: "14px 18px", fontWeight: 800, color: "#475569", textTransform: "uppercase", fontSize: "11px", letterSpacing: "0.5px", textAlign: "center" }}>AKSI</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={allowBulkDelete ? 10 : 9} style={{ padding: "36px", textAlign: "center", color: "#64748B" }}>
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "10px" }}>
                      <Loader2 style={{ width: "20px", height: "20px", animation: "spin 1s linear infinite" }} />
                      <span style={{ fontWeight: 600 }}>Memuat data BUJK dari {dataStatus.message}...</span>
                    </div>
                  </td>
                </tr>
              ) : paginatedList.length === 0 ? (
                <tr>
                  <td colSpan={allowBulkDelete ? 10 : 9} style={{ padding: "36px", textAlign: "center", color: "#64748B" }}>
                    Tidak ada data BUJK yang sesuai dengan kriteria pencarian.
                  </td>
                </tr>
              ) : (
                paginatedList.map((b, i) => {
                  const isRowSelected = allowBulkDelete && selection.isSelected(b.id);
                  return (
                  <tr 
                    key={b.id} 
                    style={{
                      borderBottom: "1px solid #F1F5F9",
                      backgroundColor: isRowSelected ? "#EFF6FF" : undefined,
                      transition: "background-color 0.15s ease"
                    }}
                  >
                    {allowBulkDelete && (
                      <td style={{ padding: "16px 12px 16px 18px", textAlign: "center" }}>
                        <input
                          type="checkbox"
                          aria-label={`Pilih ${b.name}`}
                          checked={isRowSelected}
                          onChange={(e) => selection.toggleRow(b.id, e.target.checked)}
                          style={{ width: "16px", height: "16px", accentColor: "#0F2E5C", cursor: "pointer" }}
                        />
                      </td>
                    )}
                    <td style={{ padding: "16px 18px", color: "#64748B", fontWeight: 600 }}>
                      {(safeCurrentPage - 1) * PAGE_SIZE + i + 1}
                    </td>

                    <td style={{ padding: "16px 18px" }}>
                      <Link href={`/bujk/${b.id}`} style={{ fontWeight: 800, color: "#0F172A", textDecoration: "none", fontSize: "13px" }}>
                        {b.name}
                      </Link>
                      <span style={{ display: "block", fontSize: "11px", color: "#64748B", marginTop: "2px" }}>
                        PJBU: {b.leader}{b.asosiasi && b.asosiasi !== "-" ? ` • ${b.asosiasi}` : ""}
                      </span>
                    </td>

                    <td style={{ padding: "16px 18px" }}>
                      <span style={{ fontWeight: 700, backgroundColor: "#F1F5F9", color: "#334155", padding: "4px 8px", borderRadius: "6px", fontSize: "11px" }}>
                        {b.type || "-"}
                      </span>
                    </td>

                    <td style={{ padding: "16px 18px", fontFamily: "monospace", fontSize: "12px", color: "#334155", fontWeight: 600 }}>
                      {b.nib}
                    </td>

                    <td style={{ padding: "16px 18px" }}>
                      <span 
                        data-testid="bujk-qualification-badge"
                        style={{
                          display: "inline-block",
                          borderRadius: "9999px",
                          padding: "4px 12px",
                          fontSize: "11px",
                          fontWeight: 800,
                          backgroundColor:
                            b.qualification === "Besar" ? "#EFF6FF" :
                            b.qualification === "Menengah" ? "#FFFBEB" :
                            b.qualification === "Spesialis" ? "#F5F3FF" : "#ECFDF5",
                          color:
                            b.qualification === "Besar" ? "#1E40AF" :
                            b.qualification === "Menengah" ? "#B45309" :
                            b.qualification === "Spesialis" ? "#6D28D9" : "#059669"
                        }}
                      >
                        {b.qualification}
                      </span>
                    </td>

                    <td style={{ padding: "16px 18px", color: "#334155", fontWeight: 600 }}>
                      {b.district && b.district !== "-" ? b.district : (b.address || "-")}
                    </td>

                    <td style={{ padding: "16px 18px" }}>
                      <span style={{ fontWeight: 800, color: "#0F2E5C", backgroundColor: "#EBF2FA", padding: "4px 10px", borderRadius: "8px", fontSize: "12px", display: "inline-block" }}>
                        {b.sbuCount} SBU
                      </span>
                      {b.sbuTotalCount > b.sbuCount && (
                        <span style={{ display: "block", fontSize: "10px", color: "#64748B", marginTop: "3px" }}>
                          dari {b.sbuTotalCount} total SBU
                        </span>
                      )}
                    </td>

                    <td style={{ padding: "16px 18px" }}>
                      <span 
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "6px",
                          borderRadius: "9999px",
                          padding: "4px 10px",
                          fontSize: "11px",
                          fontWeight: 700,
                          backgroundColor: b.status === "Aktif" ? "#ECFDF5" : "#FFFBEB",
                          color: b.status === "Aktif" ? "#059669" : "#B45309"
                        }}
                      >
                        <span style={{ height: "6px", width: "6px", borderRadius: "9999px", backgroundColor: b.status === "Aktif" ? "#059669" : "#D97706" }} />
                        {b.status}
                      </span>
                    </td>

                    <td style={{ padding: "16px 18px", textAlign: "center" }}>
                      <Link 
                        href={`/bujk/${b.id}`}
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "4px",
                          fontSize: "11px",
                          fontWeight: 800,
                          color: "#0F2E5C",
                          backgroundColor: "#F1F5F9",
                          padding: "6px 12px",
                          borderRadius: "8px",
                          textDecoration: "none"
                        }}
                      >
                        <Eye style={{ width: "14px", height: "14px" }} /> Detail <ChevronRight style={{ width: "12px", height: "12px" }} />
                      </Link>
                    </td>
                  </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Table Pagination Footer */}
        {!loading && filtered.length > 0 && (
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "12px 18px", borderTop: "1px solid #E2E8F0", backgroundColor: "#F8FAFC", flexWrap: "wrap", gap: "10px" }}>
            <span style={{ fontSize: "12px", color: "#64748B", fontWeight: 600 }}>
              Menampilkan {(safeCurrentPage - 1) * PAGE_SIZE + 1}–{Math.min(safeCurrentPage * PAGE_SIZE, filtered.length)} dari {filtered.length} perusahaan (halaman {safeCurrentPage}/{totalPages})
            </span>
            {totalPages > 1 && (
              <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                <button
                  type="button"
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  disabled={safeCurrentPage <= 1}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "4px",
                    padding: "6px 10px",
                    borderRadius: "8px",
                    border: "1px solid #CBD5E1",
                    backgroundColor: "#FFFFFF",
                    color: safeCurrentPage <= 1 ? "#CBD5E1" : "#334155",
                    fontSize: "11px",
                    fontWeight: 700,
                    cursor: safeCurrentPage <= 1 ? "not-allowed" : "pointer"
                  }}
                >
                  <ChevronLeft style={{ width: "14px", height: "14px" }} /> Sebelumnya
                </button>
                <button
                  type="button"
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  disabled={safeCurrentPage >= totalPages}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "4px",
                    padding: "6px 10px",
                    borderRadius: "8px",
                    border: "1px solid #CBD5E1",
                    backgroundColor: "#FFFFFF",
                    color: safeCurrentPage >= totalPages ? "#CBD5E1" : "#334155",
                    fontSize: "11px",
                    fontWeight: 700,
                    cursor: safeCurrentPage >= totalPages ? "not-allowed" : "pointer"
                  }}
                >
                  Berikutnya <ChevronRight style={{ width: "14px", height: "14px" }} />
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Modal Tambah BUJK Baru */}
      <ModalForm
        isOpen={showAddModal}
        onClose={() => setShowAddModal(false)}
        title="Daftarkan BUJK Baru"
        subtitle="Registrasi data Badan Usaha Jasa Konstruksi ke dalam basis data SIJAKON Kabupaten Bogor"
        icon={Building2}
        size="lg"
        isLoading={isSubmitting}
        submitLabel="Simpan ke Database"
        onSubmit={handleCreateBUJK}
      >
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px" }}>
          <div style={{ gridColumn: "span 2" }}>
            <label style={{ display: "block", fontSize: "12px", fontWeight: 700, color: "#334155", marginBottom: "6px" }}>
              Nama Badan Usaha *
            </label>
            <input
              type="text"
              required
              placeholder="Contoh: PT. Adhi Cipta Nusantara"
              value={newBujk.name}
              onChange={(e) => setNewBujk({ ...newBujk, name: e.target.value })}
              style={{ width: "100%", height: "40px", borderRadius: "8px", border: "1px solid #CBD5E1", padding: "0 12px", fontSize: "13px" }}
            />
          </div>

          <div>
            <label style={{ display: "block", fontSize: "12px", fontWeight: 700, color: "#334155", marginBottom: "6px" }}>
              Bentuk Usaha *
            </label>
            <select
              value={newBujk.type}
              onChange={(e) => setNewBujk({ ...newBujk, type: e.target.value })}
              style={{ width: "100%", height: "40px", borderRadius: "8px", border: "1px solid #CBD5E1", padding: "0 12px", fontSize: "13px" }}
            >
              <option value="PT">PT (Perseroan Terbatas)</option>
              <option value="CV">CV (Commanditaire Vennootschap)</option>
              <option value="Firma">Firma</option>
              <option value="Koperasi">Koperasi</option>
              <option value="Perorangan">Perorangan</option>
            </select>
          </div>

          <div>
            <label style={{ display: "block", fontSize: "12px", fontWeight: 700, color: "#334155", marginBottom: "6px" }}>
              Kualifikasi Usaha *
            </label>
            <select
              value={newBujk.qualification}
              onChange={(e) => setNewBujk({ ...newBujk, qualification: e.target.value })}
              style={{ width: "100%", height: "40px", borderRadius: "8px", border: "1px solid #CBD5E1", padding: "0 12px", fontSize: "13px" }}
            >
              <option value="Kecil">Kecil (K1, K2, K3)</option>
              <option value="Menengah">Menengah (M1, M2)</option>
              <option value="Besar">Besar (B1, B2)</option>
              <option value="Spesialis">Spesialis</option>
            </select>
          </div>

          <div>
            <label style={{ display: "block", fontSize: "12px", fontWeight: 700, color: "#334155", marginBottom: "6px" }}>
              Nomor Induk Berusaha (NIB) * <span style={{ fontSize: "11px", fontWeight: 600, color: "#0F2E5C" }}>(Primary Key / Unik)</span>
            </label>
            <input
              type="text"
              required
              maxLength={13}
              placeholder="13 digit NIB OSS (Contoh: 1234567890123)"
              value={newBujk.nib}
              onChange={(e) => handleNibChange(e.target.value)}
              style={{ 
                width: "100%", 
                height: "40px", 
                borderRadius: "8px", 
                border: nibWarning ? "2px solid #EF4444" : "1px solid #CBD5E1", 
                padding: "0 12px", 
                fontSize: "13px",
                fontFamily: "monospace",
                backgroundColor: nibWarning ? "#FEF2F2" : "#FFFFFF"
              }}
            />
            {nibWarning ? (
              <div style={{ marginTop: "6px", padding: "8px 10px", borderRadius: "6px", backgroundColor: "#FEF2F2", border: "1px solid #FCA5A5", color: "#991B1B", fontSize: "11px", fontWeight: 700, display: "flex", alignItems: "flex-start", gap: "6px" }}>
                <AlertTriangle style={{ width: "14px", height: "14px", flexShrink: 0, marginTop: "2px" }} />
                <span>{nibWarning}</span>
              </div>
            ) : newBujk.nib.length === 13 ? (
              <span style={{ fontSize: "11px", color: "#059669", fontWeight: 700, display: "flex", alignItems: "center", gap: "4px", marginTop: "4px" }}>
                <CheckCircle2 style={{ width: "12px", height: "12px" }} /> Format NIB 13 digit valid dan belum terdaftar.
              </span>
            ) : (
              <span style={{ fontSize: "11px", color: "#94A3B8", display: "block", marginTop: "4px" }}>
                Kunci primer badan usaha sesuai izin OSS-RBA (13 digit).
              </span>
            )}
          </div>

          <div>
            <label style={{ display: "block", fontSize: "12px", fontWeight: 700, color: "#334155", marginBottom: "6px" }}>
              NPWP Perusahaan
            </label>
            <input
              type="text"
              placeholder="Format: 01.234.567.8-000.000 (Opsional)"
              value={newBujk.npwp}
              onChange={(e) => setNewBujk({ ...newBujk, npwp: e.target.value })}
              style={{ width: "100%", height: "40px", borderRadius: "8px", border: "1px solid #CBD5E1", padding: "0 12px", fontSize: "13px" }}
            />
          </div>

          <div>
            <label style={{ display: "block", fontSize: "12px", fontWeight: 700, color: "#334155", marginBottom: "6px" }}>
              Nama PJBU (Penanggung Jawab) *
            </label>
            <input
              type="text"
              required
              placeholder="Nama Lengkap Penanggung Jawab Badan Usaha"
              value={newBujk.leader}
              onChange={(e) => setNewBujk({ ...newBujk, leader: e.target.value })}
              style={{ width: "100%", height: "40px", borderRadius: "8px", border: "1px solid #CBD5E1", padding: "0 12px", fontSize: "13px" }}
            />
          </div>

          <div>
            <label style={{ display: "block", fontSize: "12px", fontWeight: 700, color: "#334155", marginBottom: "6px" }}>
              Nama PJTBU (Penanggung Jawab Teknik)
            </label>
            <input
              type="text"
              placeholder="Nama PJTBU (Opsional)"
              value={newBujk.namaPjtbu}
              onChange={(e) => setNewBujk({ ...newBujk, namaPjtbu: e.target.value })}
              style={{ width: "100%", height: "40px", borderRadius: "8px", border: "1px solid #CBD5E1", padding: "0 12px", fontSize: "13px" }}
            />
          </div>

          <div>
            <label style={{ display: "block", fontSize: "12px", fontWeight: 700, color: "#334155", marginBottom: "6px" }}>
              Asosiasi Badan Usaha
            </label>
            <input
              type="text"
              placeholder="Contoh: GAPENSI, INKINDO (Opsional)"
              value={newBujk.asosiasi}
              onChange={(e) => setNewBujk({ ...newBujk, asosiasi: e.target.value })}
              style={{ width: "100%", height: "40px", borderRadius: "8px", border: "1px solid #CBD5E1", padding: "0 12px", fontSize: "13px" }}
            />
          </div>

          <div>
            <label style={{ display: "block", fontSize: "12px", fontWeight: 700, color: "#334155", marginBottom: "6px" }}>
              Kecamatan Domisili *
            </label>
            <select
              value={newBujk.district}
              onChange={(e) => setNewBujk({ ...newBujk, district: e.target.value })}
              style={{ width: "100%", height: "40px", borderRadius: "8px", border: "1px solid #CBD5E1", padding: "0 12px", fontSize: "13px" }}
            >
              <option value="Cibinong">Cibinong</option>
              <option value="Gunung Putri">Gunung Putri</option>
              <option value="Cileungsi">Cileungsi</option>
              <option value="Citeureup">Citeureup</option>
              <option value="Sukaraja">Sukaraja</option>
              <option value="Parung">Parung</option>
              <option value="Ciawi">Ciawi</option>
              <option value="Bojong Gede">Bojong Gede</option>
              <option value="Kemang">Kemang</option>
              <option value="Leuwiliang">Leuwiliang</option>
              <option value="Jonggol">Jonggol</option>
            </select>
          </div>

          <div style={{ gridColumn: "span 2" }}>
            <label style={{ display: "block", fontSize: "12px", fontWeight: 700, color: "#334155", marginBottom: "6px" }}>
              Alamat Lengkap Kantor *
            </label>
            <textarea
              required
              rows={2}
              placeholder="Jalan, No, RT/RW, Kelurahan/Desa, Kecamatan..."
              value={newBujk.address}
              onChange={(e) => setNewBujk({ ...newBujk, address: e.target.value })}
              style={{ width: "100%", borderRadius: "8px", border: "1px solid #CBD5E1", padding: "8px 12px", fontSize: "13px", resize: "vertical" }}
            />
          </div>

          <div>
            <label style={{ display: "block", fontSize: "12px", fontWeight: 700, color: "#334155", marginBottom: "6px" }}>
              Telepon / WhatsApp
            </label>
            <input
              type="text"
              placeholder="08xxxxxxxxxx"
              value={newBujk.phone}
              onChange={(e) => setNewBujk({ ...newBujk, phone: e.target.value })}
              style={{ width: "100%", height: "40px", borderRadius: "8px", border: "1px solid #CBD5E1", padding: "0 12px", fontSize: "13px" }}
            />
          </div>

          <div>
            <label style={{ display: "block", fontSize: "12px", fontWeight: 700, color: "#334155", marginBottom: "6px" }}>
              Email Perusahaan
            </label>
            <input
              type="email"
              placeholder="info@perusahaan.co.id"
              value={newBujk.email}
              onChange={(e) => setNewBujk({ ...newBujk, email: e.target.value })}
              style={{ width: "100%", height: "40px", borderRadius: "8px", border: "1px solid #CBD5E1", padding: "0 12px", fontSize: "13px" }}
            />
          </div>
        </div>
      </ModalForm>

      {/* Batch Import Modal BUJK */}
      <BatchImportModal
        isOpen={showImportModal}
        onClose={() => setShowImportModal(false)}
        title="Impor Database BUJK (SIPJAKI)"
        subtitle="Unggah berkas Excel (.xlsx) atau CSV data Badan Usaha Jasa Konstruksi Kabupaten Bogor"
        templateFileName={TEMPLATE_BUJK.exportFileName}
        expectedColumns={TEMPLATE_BUJK.importColumns}
        sampleRows={TEMPLATE_BUJK.sampleRows}
        template={TEMPLATE_BUJK}
        onCommit={handleBatchCommit}
      />

      {/* Dialog Konfirmasi Hapus Massal BUJK */}
      <BulkDeleteDialog
        isOpen={showBulkDeleteDialog}
        onClose={() => !isBulkDeleting && setShowBulkDeleteDialog(false)}
        onConfirm={handleBulkDeleteConfirm}
        entityLabel="BUJK"
        isLoading={isBulkDeleting}
        requireConfirmWordForLargeBatch={true}
        largeBatchThreshold={5}
        warningText="Badan Usaha Jasa Konstruksi (BUJK) yang dipilih akan dihapus permanen beserta seluruh rincian KBLI & SBU terkait (cascade delete), dan tautannya pada riwayat paket pekerjaan akan dilepaskan."
        items={selectedBujkItems.map((b) => ({
          id: b.id,
          label: b.name,
          subLabel: `NIB: ${b.nib} • ${b.sbuCount} SBU Aktif`
        }))}
      />
    </div>
  );
}
