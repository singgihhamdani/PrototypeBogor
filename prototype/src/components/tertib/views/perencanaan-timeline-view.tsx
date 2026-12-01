"use client";
import React, { useState, useEffect, useRef } from "react";
import ModuleHeader from "@/components/layout/module-header";
import PerencanaanSubtabNav from "@/components/tertib/perencanaan-subtab-nav";
import { TertibType, TERTIB_CONFIGS } from "@/lib/tertib-config";
import { mockTimelineRecords, TimelineRecord } from "@/data/tertib-mock-data";
import { 
  StatusBadge, FileUploader, DataTableView, 
  ModalForm, ColumnDef, BatchImportModal,
  DocStatusBadge, DocumentUploadMiniModal, DocCompletionBar,
  BulkDeleteDialog
} from "@/components/common";
import { 
  Calendar, Plus, Download, FileText, Clock, 
  CheckCircle2, AlertCircle, Filter, Eye, TrendingUp, 
  FileSpreadsheet, Pencil, Trash2, MapPin, AlertTriangle, X
} from "lucide-react";
import { TEMPLATE_PERENCANAAN_TIMELINE } from "@/lib/sipjaki-templates";
import { logDataActivity } from "@/lib/audit-log";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { useAuth, canBulkDelete } from "@/lib/mock-auth";

interface PerencanaanTimelineViewProps {
  tertibType: TertibType;
}

export default function PerencanaanTimelineView({ tertibType }: PerencanaanTimelineViewProps) {
  const { user } = useAuth();
  const allowBulkDelete = canBulkDelete(user, "supervision");
  const config = TERTIB_CONFIGS[tertibType];
  const [data, setData] = useState<TimelineRecord[]>(() =>
    mockTimelineRecords.filter((r) => r.tertibType === tertibType).map((r) => ({
      ...r,
      wilayah: r.wilayah || "Kabupaten Bogor (40 Kecamatan)",
      tahun: r.tahun || "2026",
      _docStatus: r._docStatus || "complete"
    }))
  );
  const [filterStatus, setFilterStatus] = useState("Semua");
  const [searchQuery, setSearchQuery] = useState("");
  const [filterDocPending, setFilterDocPending] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [isBatchImportOpen, setIsBatchImportOpen] = useState(false);
  const [docUploadTarget, setDocUploadTarget] = useState<TimelineRecord | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Detail Modal State
  const [detailRecord, setDetailRecord] = useState<TimelineRecord | null>(null);

  // Edit Modal State
  const [showEditModal, setShowEditModal] = useState(false);
  const [editingRecord, setEditingRecord] = useState<TimelineRecord | null>(null);
  const [editKegiatan, setEditKegiatan] = useState("");
  const [editWilayah, setEditWilayah] = useState("");
  const [editTahun, setEditTahun] = useState("2026");
  const [editPeriode, setEditPeriode] = useState("");
  const [editBulanMulai, setEditBulanMulai] = useState("");
  const [editBulanSelesai, setEditBulanSelesai] = useState("");
  const [editTargetBujk, setEditTargetBujk] = useState("");
  const [editStatus, setEditStatus] = useState<"Terjadwal" | "Berjalan" | "Selesai">("Terjadwal");

  // Delete Confirmation State
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deletingRecord, setDeletingRecord] = useState<TimelineRecord | null>(null);
  const [bulkDeleteRows, setBulkDeleteRows] = useState<TimelineRecord[]>([]);
  const [isBulkDeleting, setIsBulkDeleting] = useState(false);
  const clearBulkSelectionRef = useRef<(() => void) | null>(null);

  // Form State Tambah
  const [formKegiatan, setFormKegiatan] = useState("");
  const [formWilayah, setFormWilayah] = useState("Kabupaten Bogor (40 Kecamatan)");
  const [formTahun, setFormTahun] = useState("2026");
  const [formPeriode, setFormPeriode] = useState("Triwulan I (Jan - Mar 2026)");
  const [formBulanMulai, setFormBulanMulai] = useState("Januari 2026");
  const [formBulanSelesai, setFormBulanSelesai] = useState("Maret 2026");
  const [formTargetBujk, setFormTargetBujk] = useState("");
  const [formStatus, setFormStatus] = useState<"Terjadwal" | "Berjalan" | "Selesai">("Terjadwal");
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);

  // Hybrid Dual-Engine: Cek apakah Supabase terhubung
  useEffect(() => {
    async function loadSupabaseData() {
      if (!isSupabaseConfigured()) return;
      try {
        const supabase = createClient();
        if (!supabase) return;
        const { data: dbData, error } = await supabase
          .from("pengawasan_timeline_perencanaan")
          .select("*")
          .eq("tertib_type", tertibType);

        if (!error && dbData && dbData.length > 0) {
          const mapped: TimelineRecord[] = dbData.map((row: any) => ({
            id: row.id,
            tertibType: row.tertib_type,
            wilayah: row.wilayah,
            tahun: row.tahun,
            kegiatan: row.kegiatan,
            periode: row.periode,
            bulanMulai: row.bulan_mulai,
            bulanSelesai: row.bulan_selesai,
            targetBujk: row.target_bujk,
            status: row.status,
            dokumenJadwal: row.dokumen_jadwal || "",
            _docStatus: row.dokumen_jadwal ? "complete" : "pending"
          }));
          setData(mapped);
        }
      } catch (err) {
        console.warn("Supabase query fallback to mock data:", err);
      }
    }
    loadSupabaseData();
  }, [tertibType]);

  const filteredData = data.filter((item) => {
    const matchStatus = filterStatus === "Semua" || item.status === filterStatus;
    const matchSearch = item.kegiatan.toLowerCase().includes(searchQuery.toLowerCase()) ||
                        item.periode.toLowerCase().includes(searchQuery.toLowerCase()) ||
                        (item.wilayah && item.wilayah.toLowerCase().includes(searchQuery.toLowerCase()));
    const matchDoc = !filterDocPending || item._docStatus === "pending" || !item.dokumenJadwal;
    return matchStatus && matchSearch && matchDoc;
  });

  const totalTarget = data.reduce((acc, curr) => acc + curr.targetBujk, 0);
  const totalSelesai = data.filter((d) => d.status === "Selesai").length;
  const totalBerjalan = data.filter((d) => d.status === "Berjalan").length;

  const handleBatchCommit = (parsedRows: any[]) => {
    const formatted: TimelineRecord[] = parsedRows.map((row, idx) => ({
      id: `TIME-${Date.now().toString().slice(-4)}-${idx + 1}`,
      tertibType,
      wilayah: row.wilayah || "Kabupaten Bogor (40 Kecamatan)",
      tahun: String(row.tahun || "2026"),
      kegiatan: row.kegiatan || "Agenda Pengawasan Lapangan",
      periode: row.periode || "Triwulan I (Jan - Mar 2026)",
      bulanMulai: row.bulanMulai || "Januari 2026",
      bulanSelesai: row.bulanSelesai || "Maret 2026",
      targetBujk: Number(row.targetBujk) || 10,
      status: (row.status as any) || "Terjadwal",
      dokumenJadwal: row.dokumenJadwal || "",
      _docStatus: row._docStatus || "pending"
    }));
    setData([...formatted, ...data]);
    logDataActivity({
      action: "import",
      module: `Perencanaan Timeline (${config.shortTitle})`,
      format: "xlsx",
      recordCount: formatted.length,
      user: "Admin Perencanaan Jakon",
      status: "success",
      fileName: `${TEMPLATE_PERENCANAAN_TIMELINE.exportFileName}.xlsx`,
      details: `Impor batch ${formatted.length} timeline jadwal (${config.shortTitle}) - dokumen KAK dapat disusulkan`
    });
    alert(`Berhasil mengimpor ${formatted.length} data timeline jadwal! Dokumen KAK dapat diunggah menyusul.`);
  };

  const handleSaveUploadedDoc = (files: Record<string, File | null>, fileNames: Record<string, string>) => {
    if (!docUploadTarget) return;
    const newDocName = fileNames["dokumenJadwal"] || docUploadTarget.dokumenJadwal || `Jadwal_${docUploadTarget.periode.replace(/\s+/g, "_")}.pdf`;
    setData((prev) =>
      prev.map((item) => {
        if (item.id === docUploadTarget.id) {
          return {
            ...item,
            dokumenJadwal: newDocName,
            _docStatus: "complete"
          };
        }
        return item;
      })
    );
    logDataActivity({
      action: "doc_upload",
      module: `Perencanaan Timeline (${config.shortTitle})`,
      format: "pdf",
      recordCount: 1,
      user: "Admin Perencanaan Jakon",
      status: "success",
      fileName: newDocName,
      details: `Upload dokumen susulan ${newDocName} untuk agenda ${docUploadTarget.kegiatan}`
    });
    alert(`Dokumen "${newDocName}" berhasil diunggah! Status kelengkapan diperbarui menjadi Lengkap.`);
    setDocUploadTarget(null);
  };

  // Handler Tambah Jadwal Baru
  const handleAddTimeline = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formKegiatan || !formTargetBujk) {
      alert("Mohon lengkapi Nama Kegiatan dan Target Jumlah Objek!");
      return;
    }

    setIsSubmitting(true);
    setTimeout(() => {
      const newRecord: TimelineRecord = {
        id: `TIME-${Date.now().toString().slice(-4)}`,
        tertibType,
        wilayah: formWilayah || "Kabupaten Bogor (40 Kecamatan)",
        tahun: formTahun || "2026",
        kegiatan: formKegiatan,
        periode: formPeriode,
        bulanMulai: formBulanMulai,
        bulanSelesai: formBulanSelesai,
        targetBujk: parseInt(formTargetBujk, 10),
        status: formStatus,
        dokumenJadwal: uploadedFile ? uploadedFile.name : `Jadwal_${formPeriode.replace(/\s+/g, "_")}.pdf`,
        _docStatus: uploadedFile ? "complete" : "pending"
      };

      setData([newRecord, ...data]);
      setIsSubmitting(false);
      setShowModal(false);
      setFormKegiatan("");
      setFormTargetBujk("");
      setUploadedFile(null);

      logDataActivity({
        action: "create",
        module: `Perencanaan Timeline (${config.shortTitle})`,
        format: "db",
        fileName: "pengawasan_timeline_perencanaan",
        recordCount: 1,
        user: "Admin Perencanaan Jakon",
        status: "success",
        details: `Menambahkan agenda baru "${formKegiatan}" (Target: ${formTargetBujk} Objek, Wilayah: ${formWilayah})`
      });

      alert(`Jadwal kegiatan "${formKegiatan}" berhasil ditambahkan ke rencana pengawasan!`);
    }, 500);
  };

  // Handler Buka Modal Edit
  const handleOpenEdit = (row: TimelineRecord) => {
    setEditingRecord(row);
    setEditKegiatan(row.kegiatan);
    setEditWilayah(row.wilayah || "Kabupaten Bogor (40 Kecamatan)");
    setEditTahun(row.tahun || "2026");
    setEditPeriode(row.periode);
    setEditBulanMulai(row.bulanMulai);
    setEditBulanSelesai(row.bulanSelesai);
    setEditTargetBujk(String(row.targetBujk));
    setEditStatus(row.status);
    setShowEditModal(true);
  };

  // Handler Simpan Perubahan Edit
  const handleSaveEditTimeline = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRecord || !editKegiatan || !editTargetBujk) {
      alert("Mohon lengkapi Nama Kegiatan dan Target Jumlah Objek!");
      return;
    }

    setIsSubmitting(true);
    setTimeout(() => {
      setData((prev) =>
        prev.map((item) => {
          if (item.id === editingRecord.id) {
            return {
              ...item,
              kegiatan: editKegiatan,
              wilayah: editWilayah,
              tahun: editTahun,
              periode: editPeriode,
              bulanMulai: editBulanMulai,
              bulanSelesai: editBulanSelesai,
              targetBujk: parseInt(editTargetBujk, 10),
              status: editStatus
            };
          }
          return item;
        })
      );

      logDataActivity({
        action: "update",
        module: `Perencanaan Timeline (${config.shortTitle})`,
        format: "db",
        fileName: "pengawasan_timeline_perencanaan",
        recordCount: 1,
        user: "Admin Perencanaan Jakon",
        status: "success",
        details: `Memperbarui jadwal "${editKegiatan}" (Target: ${editTargetBujk} Objek, Wilayah: ${editWilayah}, TA: ${editTahun})`
      });

      setIsSubmitting(false);
      setShowEditModal(false);
      setEditingRecord(null);
      alert(`Jadwal pengawasan "${editKegiatan}" berhasil diperbarui!`);
    }, 500);
  };

  // Handler Buka Dialog Konfirmasi Hapus
  const handleOpenDelete = (row: TimelineRecord) => {
    setDeletingRecord(row);
    setShowDeleteConfirm(true);
  };

  // Handler Eksekusi Hapus Data
  const handleConfirmDelete = () => {
    if (!deletingRecord) return;

    setData((prev) => prev.filter((item) => item.id !== deletingRecord.id));

    logDataActivity({
      action: "delete",
      module: `Perencanaan Timeline (${config.shortTitle})`,
      format: "db",
      fileName: "pengawasan_timeline_perencanaan",
      recordCount: 1,
      user: "Admin Perencanaan Jakon",
      status: "success",
      details: `Menghapus jadwal pengawasan "${deletingRecord.kegiatan}" (ID: ${deletingRecord.id})`
    });

    setShowDeleteConfirm(false);
    setDeletingRecord(null);
    alert(`Jadwal pengawasan berhasil dihapus dari perencanaan.`);
  };

  // Handler Eksekusi Hapus Massal Timeline
  const handleConfirmBulkDelete = async () => {
    if (bulkDeleteRows.length === 0) return;
    setIsBulkDeleting(true);
    try {
      const ids = bulkDeleteRows.map((r) => r.id);
      if (isSupabaseConfigured()) {
        try {
          const supabase = createClient();
          if (supabase) {
            await (supabase as any)
              .from("pengawasan_timeline_perencanaan")
              .delete()
              .in("id", ids);
          }
        } catch (err) {
          console.warn("Supabase bulk delete timeline error:", err);
        }
      }
      const idSet = new Set(ids);
      setData((prev) => prev.filter((item) => !idSet.has(item.id)));
      logDataActivity({
        action: "delete",
        module: `Perencanaan Timeline (${config.shortTitle})`,
        format: "db",
        fileName: "pengawasan_timeline_perencanaan",
        recordCount: ids.length,
        user: user?.name || "Admin Perencanaan Jakon",
        status: "success",
        details: `Hapus massal ${ids.length} jadwal pengawasan`
      });
      clearBulkSelectionRef.current?.();
      setBulkDeleteRows([]);
      alert(`${ids.length} jadwal pengawasan berhasil dihapus dari perencanaan.`);
    } finally {
      setIsBulkDeleting(false);
    }
  };

  // Kolom Tabel Harmonisasi SIPJAKI & SIJAKON
  const columns: ColumnDef<TimelineRecord>[] = [
    {
      key: "no",
      label: "NO",
      width: "45px",
      sortable: false,
      render: (_, idx) => <span style={{ fontWeight: 700, color: "#64748B" }}>{idx + 1}</span>
    },
    {
      key: "kegiatan",
      label: "KEGIATAN PENGAWASAN",
      sortable: true,
      render: (row) => (
        <div style={{ display: "flex", flexDirection: "column" }}>
          <span style={{ fontSize: "13px", fontWeight: 800, color: "#0F2E5C" }}>
            {row.kegiatan}
          </span>
          <span style={{ fontSize: "11px", color: "#64748B", marginTop: "2px" }}>
            Rentang Waktu: {row.bulanMulai} s/d {row.bulanSelesai}
          </span>
        </div>
      )
    },
    {
      key: "wilayah",
      label: "WILAYAH & TAHUN",
      sortable: true,
      render: (row) => (
        <div style={{ display: "flex", flexDirection: "column" }}>
          <span style={{ fontSize: "12px", fontWeight: 700, color: "#1E293B", display: "flex", alignItems: "center", gap: "4px" }}>
            <MapPin style={{ width: "12px", height: "12px", color: "#2563EB", flexShrink: 0 }} />
            {row.wilayah || "Kabupaten Bogor"}
          </span>
          <span style={{ fontSize: "11px", color: "#64748B", marginTop: "2px" }}>
            Tahun Anggaran {row.tahun || "2026"}
          </span>
        </div>
      )
    },
    {
      key: "periode",
      label: "PERIODE / SIKLUS",
      sortable: true,
      render: (row) => (
        <span style={{ fontSize: "12px", fontWeight: 700, color: "#1E293B" }}>
          {row.periode}
        </span>
      )
    },
    {
      key: "targetBujk",
      label: "TARGET OBJEK",
      align: "center",
      sortable: true,
      render: (row) => (
        <span
          style={{
            fontSize: "12px",
            fontWeight: 900,
            color: "#0F2E5C",
            backgroundColor: "#F1F5F9",
            padding: "4px 10px",
            borderRadius: "8px",
            whiteSpace: "nowrap"
          }}
        >
          {row.targetBujk} Objek
        </span>
      )
    },
    {
      key: "dokumenJadwal",
      label: "DOKUMEN RENCANA",
      sortable: false,
      render: (row) => (
        <DocStatusBadge
          status={row._docStatus || (row.dokumenJadwal ? "complete" : "pending")}
          fileName={row.dokumenJadwal}
          documentLabel="Kerangka Jadwal / KAK"
          onClick={() => setDocUploadTarget(row)}
        />
      )
    },
    {
      key: "status",
      label: "STATUS",
      align: "center",
      sortable: true,
      render: (row) => <StatusBadge status={row.status} size="sm" showDot />
    }
  ];

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
      {/* Header */}
      <ModuleHeader
        breadcrumbs={[
          { label: config.shortTitle, href: config.basePath },
          { label: "Perencanaan", href: `${config.basePath}/perencanaan` },
          { label: "Timeline Pelaksanaan" }
        ]}
        badgeText={config.pilar}
        badgeBg={config.badgeBg}
        badgeColor={config.badgeColor}
        title={`Timeline Pelaksanaan Pengawasan — ${config.shortTitle}`}
        description="Jadwal waktu operasional pengawasan berkala, audit kepatuhan lapangan, dan siklus pelaporan triwulanan TA 2026."
        legalBasis={config.legalBasis}
        actionButtons={[
          {
            label: "Import Batch (Excel)",
            icon: FileSpreadsheet,
            variant: "secondary",
            onClick: () => setIsBatchImportOpen(true)
          },
          {
            label: "Tambah Jadwal",
            icon: Plus,
            variant: "primary",
            onClick: () => setShowModal(true)
          },
          {
            label: "Unduh Jadwal (PDF)",
            icon: Download,
            onClick: () => alert("Mengunduh Jadwal Rencana Pengawasan Tahunan...")
          }
        ]}
      />

      {/* Subtab Navigation */}
      <PerencanaanSubtabNav tertibType={tertibType} activeSubtab="timeline" />

      {/* Metric Stat Cards (UI/UX Standardized) */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: "16px" }}>
        {/* Card 1: Total Agenda */}
        <div
          style={{
            backgroundColor: "#FFFFFF",
            borderRadius: "16px",
            padding: "20px",
            border: "1px solid #E2E8F0",
            borderTop: "3px solid #0F2E5C",
            boxShadow: "0 2px 10px rgba(15, 46, 92, 0.04)",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between"
          }}
        >
          <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", marginBottom: "14px" }}>
            <span style={{ fontSize: "11px", fontWeight: 800, color: "#64748B", textTransform: "uppercase", letterSpacing: "0.5px" }}>
              Total Agenda
            </span>
            <div
              style={{
                width: "40px",
                height: "40px",
                borderRadius: "10px",
                backgroundColor: "#EBF2FA",
                color: "#0F2E5C",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0
              }}
            >
              <Calendar style={{ width: "20px", height: "20px" }} />
            </div>
          </div>
          <div>
            <div style={{ fontSize: "24px", fontWeight: 900, color: "#0F2E5C", whiteSpace: "nowrap", lineHeight: 1.2 }}>
              {data.length} Siklus Jadwal
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: "6px", marginTop: "10px" }}>
              <span style={{ fontSize: "11px", color: "#64748B" }}>
                Tahun Anggaran 2026
              </span>
            </div>
          </div>
        </div>

        {/* Card 2: Target Objek */}
        <div
          style={{
            backgroundColor: "#FFFFFF",
            borderRadius: "16px",
            padding: "20px",
            border: "1px solid #E2E8F0",
            borderTop: "3px solid #2563EB",
            boxShadow: "0 2px 10px rgba(15, 46, 92, 0.04)",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between"
          }}
        >
          <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", marginBottom: "14px" }}>
            <span style={{ fontSize: "11px", fontWeight: 800, color: "#64748B", textTransform: "uppercase", letterSpacing: "0.5px" }}>
              Target Objek
            </span>
            <div
              style={{
                width: "40px",
                height: "40px",
                borderRadius: "10px",
                backgroundColor: "#DBEAFE",
                color: "#2563EB",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0
              }}
            >
              <Clock style={{ width: "20px", height: "20px" }} />
            </div>
          </div>
          <div>
            <div style={{ fontSize: "24px", fontWeight: 900, color: "#2563EB", whiteSpace: "nowrap", lineHeight: 1.2 }}>
              {totalTarget} Objek
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: "6px", marginTop: "10px" }}>
              <span style={{ fontSize: "11px", color: "#64748B" }}>
                Target kumulatif 3 Tertib
              </span>
            </div>
          </div>
        </div>

        {/* Card 3: Sedang Berjalan */}
        <div
          style={{
            backgroundColor: "#FFFFFF",
            borderRadius: "16px",
            padding: "20px",
            border: "1px solid #E2E8F0",
            borderTop: "3px solid #D97706",
            boxShadow: "0 2px 10px rgba(15, 46, 92, 0.04)",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between"
          }}
        >
          <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", marginBottom: "14px" }}>
            <span style={{ fontSize: "11px", fontWeight: 800, color: "#64748B", textTransform: "uppercase", letterSpacing: "0.5px" }}>
              Sedang Berjalan
            </span>
            <div
              style={{
                width: "40px",
                height: "40px",
                borderRadius: "10px",
                backgroundColor: "#FEF3C7",
                color: "#D97706",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0
              }}
            >
              <TrendingUp style={{ width: "20px", height: "20px" }} />
            </div>
          </div>
          <div>
            <div style={{ fontSize: "24px", fontWeight: 900, color: "#D97706", whiteSpace: "nowrap", lineHeight: 1.2 }}>
              {totalBerjalan} Kegiatan
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: "6px", marginTop: "10px" }}>
              <span style={{ display: "inline-block", width: "6px", height: "6px", borderRadius: "50%", backgroundColor: "#D97706" }} />
              <span style={{ fontSize: "11px", color: "#D97706", fontWeight: 700 }}>
                Aktivitas audit aktif
              </span>
            </div>
          </div>
        </div>

        {/* Card 4: Jadwal Tuntas */}
        <div
          style={{
            backgroundColor: "#FFFFFF",
            borderRadius: "16px",
            padding: "20px",
            border: "1px solid #E2E8F0",
            borderTop: "3px solid #059669",
            boxShadow: "0 2px 10px rgba(15, 46, 92, 0.04)",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between"
          }}
        >
          <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", marginBottom: "14px" }}>
            <span style={{ fontSize: "11px", fontWeight: 800, color: "#64748B", textTransform: "uppercase", letterSpacing: "0.5px" }}>
              Jadwal Tuntas
            </span>
            <div
              style={{
                width: "40px",
                height: "40px",
                borderRadius: "10px",
                backgroundColor: "#DCFCE7",
                color: "#059669",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0
              }}
            >
              <CheckCircle2 style={{ width: "20px", height: "20px" }} />
            </div>
          </div>
          <div>
            <div style={{ fontSize: "24px", fontWeight: 900, color: "#059669", whiteSpace: "nowrap", lineHeight: 1.2 }}>
              {totalSelesai} Tahapan
            </div>
            <div style={{ marginTop: "10px" }}>
              <div style={{ width: "100%", height: "6px", backgroundColor: "#E2E8F0", borderRadius: "999px", overflow: "hidden" }}>
                <div
                  style={{
                    width: `${data.length > 0 ? Math.round((totalSelesai / data.length) * 100) : 0}%`,
                    height: "100%",
                    backgroundColor: "#059669",
                    borderRadius: "999px"
                  }}
                />
              </div>
              <span style={{ fontSize: "11px", color: "#166534", fontWeight: 700, marginTop: "4px", display: "inline-block" }}>
                {data.length > 0 ? Math.round((totalSelesai / data.length) * 100) : 0}% Agenda selesai terlaksana
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div
        style={{
          backgroundColor: "#FFFFFF",
          borderRadius: "16px",
          padding: "14px 18px",
          border: "1px solid #E2E8F0",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: "12px"
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "10px", flex: "1 1 280px" }}>
          <span style={{ fontSize: "12px", fontWeight: 800, color: "#0F2E5C" }}>Status:</span>
          <div style={{ display: "inline-flex", gap: "6px" }}>
            {["Semua", "Berjalan", "Terjadwal", "Selesai"].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setFilterStatus(st)}
                style={{
                  padding: "5px 12px",
                  fontSize: "11px",
                  fontWeight: 800,
                  borderRadius: "8px",
                  border: "none",
                  cursor: "pointer",
                  transition: "all 0.15s ease",
                  backgroundColor: filterStatus === st ? "#0F2E5C" : "#F1F5F9",
                  color: filterStatus === st ? "#FFFFFF" : "#64748B"
                }}
              >
                {st}
              </button>
            ))}
          </div>
        </div>

        <div style={{ width: "100%", maxWidth: "260px" }}>
          <input
            type="text"
            placeholder="Cari kegiatan atau wilayah..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{
              width: "100%",
              height: "34px",
              borderRadius: "8px",
              border: "1px solid #CBD5E1",
              padding: "0 12px",
              fontSize: "12px",
              outline: "none"
            }}
          />
        </div>
      </div>

      {/* Indikator Kelengkapan Dokumen */}
      <DocCompletionBar
        records={data}
        label="Kelengkapan Dokumen Kerangka Jadwal (KAK / PDF)"
        filterActive={filterDocPending}
        onToggleFilter={() => setFilterDocPending(!filterDocPending)}
      />

      {/* Reusable DataTableView dengan Aksi Detail, Edit, dan Hapus (Paritas SIPJAKI) */}
      <DataTableView<TimelineRecord>
        title={`Matriks Jadwal & Siklus Pengawasan (${filteredData.length})`}
        subtitle="Rincian tahapan operasional audit kepatuhan lapangan berdasar Permen PUPR No. 1 Tahun 2023"
        data={filteredData}
        columns={columns}
        defaultPageSize={5}
        exportFileName={`Timeline_Pengawasan_${tertibType}`}
        sipjakiTemplate={TEMPLATE_PERENCANAAN_TIMELINE}
        exportColumns={[
          { key: "wilayah", label: "Wilayah Penugasan" },
          { key: "tahun", label: "Tahun Anggaran" },
          { key: "kegiatan", label: "Nama Kegiatan Pengawasan" },
          { key: "periode", label: "Periode" },
          { key: "bulanMulai", label: "Bulan Mulai" },
          { key: "bulanSelesai", label: "Bulan Selesai" },
          { key: "targetBujk", label: "Target Jumlah Objek" },
          { key: "dokumenJadwal", label: "Dokumen KAK / Jadwal" },
          { key: "status", label: "Status Pelaksanaan" }
        ]}
        selectable={allowBulkDelete}
        bulkEntityLabel="jadwal pengawasan"
        onBulkDelete={(rows, clearSelection) => {
          clearBulkSelectionRef.current = clearSelection;
          setBulkDeleteRows(rows);
        }}
        actionsHeader="AKSI"
        actionsRender={(row) => (
          <div style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
            {/* 1. Tombol Detail */}
            <button
              type="button"
              title="Lihat Detail Agenda"
              onClick={() => setDetailRecord(row)}
              style={{
                backgroundColor: "#EBF2FA",
                color: "#0F2E5C",
                border: "none",
                borderRadius: "6px",
                padding: "5px 8px",
                fontSize: "11px",
                fontWeight: 800,
                cursor: "pointer",
                display: "inline-flex",
                alignItems: "center",
                gap: "4px"
              }}
            >
              <Eye style={{ width: "12px", height: "12px" }} />
              <span className="hidden sm:inline">Detail</span>
            </button>

            {/* 2. Tombol Edit (Standar SIPJAKI) */}
            <button
              type="button"
              title="Ubah Jadwal Pengawasan"
              onClick={() => handleOpenEdit(row)}
              style={{
                backgroundColor: "#FEF3C7",
                color: "#B45309",
                border: "none",
                borderRadius: "6px",
                padding: "5px 8px",
                fontSize: "11px",
                fontWeight: 800,
                cursor: "pointer",
                display: "inline-flex",
                alignItems: "center",
                gap: "4px"
              }}
            >
              <Pencil style={{ width: "12px", height: "12px" }} />
              <span className="hidden sm:inline">Edit</span>
            </button>

            {/* 3. Tombol Hapus (Standar SIPJAKI) */}
            <button
              type="button"
              title="Hapus Jadwal Pengawasan"
              onClick={() => handleOpenDelete(row)}
              style={{
                backgroundColor: "#FEE2E2",
                color: "#DC2626",
                border: "none",
                borderRadius: "6px",
                padding: "5px 8px",
                fontSize: "11px",
                fontWeight: 800,
                cursor: "pointer",
                display: "inline-flex",
                alignItems: "center",
                gap: "4px"
              }}
            >
              <Trash2 style={{ width: "12px", height: "12px" }} />
              <span className="hidden sm:inline">Hapus</span>
            </button>
          </div>
        )}
      />

      {/* Modal Form Tambah Jadwal */}
      <ModalForm
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        title="Tambah Jadwal Pelaksanaan Pengawasan"
        subtitle={`Input agenda baru untuk siklus ${config.shortTitle}`}
        onSubmit={handleAddTimeline}
        submitLabel="Simpan Jadwal Rencana"
        isLoading={isSubmitting}
        size="lg"
      >
        <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
          {/* Nama Kegiatan */}
          <div>
            <label style={{ display: "block", fontSize: "12px", fontWeight: 800, color: "#1E293B", marginBottom: "6px" }}>
              Nama Kegiatan Pengawasan <span style={{ color: "#EF4444" }}>*</span>
            </label>
            <input
              type="text"
              required
              placeholder="Contoh: Audit Kesesuaian SKK & SMKK BUJK Menengah-Besar Tahap II"
              value={formKegiatan}
              onChange={(e) => setFormKegiatan(e.target.value)}
              style={{
                width: "100%",
                height: "38px",
                borderRadius: "8px",
                border: "1px solid #CBD5E1",
                padding: "0 12px",
                fontSize: "12px",
                outline: "none"
              }}
            />
          </div>

          {/* Grid Wilayah & Tahun (Standar SIPJAKI) */}
          <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: "14px" }}>
            <div>
              <label style={{ display: "block", fontSize: "12px", fontWeight: 800, color: "#1E293B", marginBottom: "6px" }}>
                Wilayah Penugasan <span style={{ color: "#EF4444" }}>*</span>
              </label>
              <input
                type="text"
                required
                placeholder="Contoh: Kabupaten Bogor (40 Kecamatan)"
                value={formWilayah}
                onChange={(e) => setFormWilayah(e.target.value)}
                style={{
                  width: "100%",
                  height: "38px",
                  borderRadius: "8px",
                  border: "1px solid #CBD5E1",
                  padding: "0 12px",
                  fontSize: "12px",
                  outline: "none"
                }}
              />
            </div>

            <div>
              <label style={{ display: "block", fontSize: "12px", fontWeight: 800, color: "#1E293B", marginBottom: "6px" }}>
                Tahun Anggaran <span style={{ color: "#EF4444" }}>*</span>
              </label>
              <input
                type="text"
                required
                placeholder="2026"
                value={formTahun}
                onChange={(e) => setFormTahun(e.target.value)}
                style={{
                  width: "100%",
                  height: "38px",
                  borderRadius: "8px",
                  border: "1px solid #CBD5E1",
                  padding: "0 12px",
                  fontSize: "12px",
                  outline: "none"
                }}
              />
            </div>
          </div>

          {/* Grid Periode & Target */}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "14px" }}>
            <div>
              <label style={{ display: "block", fontSize: "12px", fontWeight: 800, color: "#1E293B", marginBottom: "6px" }}>
                Siklus Periode
              </label>
              <select
                value={formPeriode}
                onChange={(e) => setFormPeriode(e.target.value)}
                style={{
                  width: "100%",
                  height: "38px",
                  borderRadius: "8px",
                  border: "1px solid #CBD5E1",
                  padding: "0 10px",
                  fontSize: "12px",
                  outline: "none",
                  backgroundColor: "#FFFFFF"
                }}
              >
                <option value="Triwulan I (Jan - Mar 2026)">Triwulan I (Jan - Mar 2026)</option>
                <option value="Triwulan II (Apr - Jun 2026)">Triwulan II (Apr - Jun 2026)</option>
                <option value="Triwulan III (Jul - Sep 2026)">Triwulan III (Jul - Sep 2026)</option>
                <option value="Triwulan IV (Okt - Des 2026)">Triwulan IV (Okt - Des 2026)</option>
                <option value="Semester I 2026">Semester I 2026</option>
                <option value="Semester II 2026">Semester II 2026</option>
              </select>
            </div>

            <div>
              <label style={{ display: "block", fontSize: "12px", fontWeight: 800, color: "#1E293B", marginBottom: "6px" }}>
                Target Jumlah Objek <span style={{ color: "#EF4444" }}>*</span>
              </label>
              <input
                type="number"
                required
                min="1"
                placeholder="Contoh: 45"
                value={formTargetBujk}
                onChange={(e) => setFormTargetBujk(e.target.value)}
                style={{
                  width: "100%",
                  height: "38px",
                  borderRadius: "8px",
                  border: "1px solid #CBD5E1",
                  padding: "0 12px",
                  fontSize: "12px",
                  outline: "none"
                }}
              />
            </div>
          </div>

          {/* Grid Bulan Mulai & Selesai */}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "14px" }}>
            <div>
              <label style={{ display: "block", fontSize: "12px", fontWeight: 800, color: "#1E293B", marginBottom: "6px" }}>
                Bulan Mulai
              </label>
              <input
                type="text"
                placeholder="Contoh: April 2026"
                value={formBulanMulai}
                onChange={(e) => setFormBulanMulai(e.target.value)}
                style={{
                  width: "100%",
                  height: "38px",
                  borderRadius: "8px",
                  border: "1px solid #CBD5E1",
                  padding: "0 12px",
                  fontSize: "12px",
                  outline: "none"
                }}
              />
            </div>

            <div>
              <label style={{ display: "block", fontSize: "12px", fontWeight: 800, color: "#1E293B", marginBottom: "6px" }}>
                Bulan Selesai
              </label>
              <input
                type="text"
                placeholder="Contoh: Juni 2026"
                value={formBulanSelesai}
                onChange={(e) => setFormBulanSelesai(e.target.value)}
                style={{
                  width: "100%",
                  height: "38px",
                  borderRadius: "8px",
                  border: "1px solid #CBD5E1",
                  padding: "0 12px",
                  fontSize: "12px",
                  outline: "none"
                }}
              />
            </div>
          </div>

          {/* Status Awal */}
          <div>
            <label style={{ display: "block", fontSize: "12px", fontWeight: 800, color: "#1E293B", marginBottom: "6px" }}>
              Status Operasional
            </label>
            <select
              value={formStatus}
              onChange={(e) => setFormStatus(e.target.value as "Terjadwal" | "Berjalan" | "Selesai")}
              style={{
                width: "100%",
                height: "38px",
                borderRadius: "8px",
                border: "1px solid #CBD5E1",
                padding: "0 10px",
                fontSize: "12px",
                outline: "none",
                backgroundColor: "#FFFFFF"
              }}
            >
              <option value="Terjadwal">Terjadwal</option>
              <option value="Berjalan">Berjalan</option>
              <option value="Selesai">Selesai</option>
            </select>
          </div>

          {/* File Uploader */}
          <FileUploader
            label="Unggah Dokumen Kerangka Jadwal / KAK (PDF)"
            accept=".pdf"
            maxSizeMb={2}
            onFileSelect={(file) => setUploadedFile(file)}
            hint="Format berkas PDF rencana kerja pengawasan (Maksimal 2 MB)"
          />
        </div>
      </ModalForm>

      {/* Modal Form Edit Jadwal (Standar SIPJAKI: Fitur Edit) */}
      <ModalForm
        isOpen={showEditModal}
        onClose={() => {
          setShowEditModal(false);
          setEditingRecord(null);
        }}
        title="Ubah Jadwal Pelaksanaan Pengawasan"
        subtitle={`Perbarui data rencana agenda untuk ${editingRecord?.kegiatan || ""}`}
        onSubmit={handleSaveEditTimeline}
        submitLabel="Simpan Perubahan Jadwal"
        isLoading={isSubmitting}
        size="lg"
      >
        <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
          {/* Nama Kegiatan */}
          <div>
            <label style={{ display: "block", fontSize: "12px", fontWeight: 800, color: "#1E293B", marginBottom: "6px" }}>
              Nama Kegiatan Pengawasan <span style={{ color: "#EF4444" }}>*</span>
            </label>
            <input
              type="text"
              required
              value={editKegiatan}
              onChange={(e) => setEditKegiatan(e.target.value)}
              style={{
                width: "100%",
                height: "38px",
                borderRadius: "8px",
                border: "1px solid #CBD5E1",
                padding: "0 12px",
                fontSize: "12px",
                outline: "none"
              }}
            />
          </div>

          {/* Grid Wilayah & Tahun (Standar SIPJAKI) */}
          <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: "14px" }}>
            <div>
              <label style={{ display: "block", fontSize: "12px", fontWeight: 800, color: "#1E293B", marginBottom: "6px" }}>
                Wilayah Penugasan <span style={{ color: "#EF4444" }}>*</span>
              </label>
              <input
                type="text"
                required
                value={editWilayah}
                onChange={(e) => setEditWilayah(e.target.value)}
                style={{
                  width: "100%",
                  height: "38px",
                  borderRadius: "8px",
                  border: "1px solid #CBD5E1",
                  padding: "0 12px",
                  fontSize: "12px",
                  outline: "none"
                }}
              />
            </div>

            <div>
              <label style={{ display: "block", fontSize: "12px", fontWeight: 800, color: "#1E293B", marginBottom: "6px" }}>
                Tahun Anggaran <span style={{ color: "#EF4444" }}>*</span>
              </label>
              <input
                type="text"
                required
                value={editTahun}
                onChange={(e) => setEditTahun(e.target.value)}
                style={{
                  width: "100%",
                  height: "38px",
                  borderRadius: "8px",
                  border: "1px solid #CBD5E1",
                  padding: "0 12px",
                  fontSize: "12px",
                  outline: "none"
                }}
              />
            </div>
          </div>

          {/* Grid Periode & Target */}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "14px" }}>
            <div>
              <label style={{ display: "block", fontSize: "12px", fontWeight: 800, color: "#1E293B", marginBottom: "6px" }}>
                Siklus Periode
              </label>
              <select
                value={editPeriode}
                onChange={(e) => setEditPeriode(e.target.value)}
                style={{
                  width: "100%",
                  height: "38px",
                  borderRadius: "8px",
                  border: "1px solid #CBD5E1",
                  padding: "0 10px",
                  fontSize: "12px",
                  outline: "none",
                  backgroundColor: "#FFFFFF"
                }}
              >
                <option value="Triwulan I (Jan - Mar 2026)">Triwulan I (Jan - Mar 2026)</option>
                <option value="Triwulan II (Apr - Jun 2026)">Triwulan II (Apr - Jun 2026)</option>
                <option value="Triwulan III (Jul - Sep 2026)">Triwulan III (Jul - Sep 2026)</option>
                <option value="Triwulan IV (Okt - Des 2026)">Triwulan IV (Okt - Des 2026)</option>
                <option value="Semester I 2026">Semester I 2026</option>
                <option value="Semester II 2026">Semester II 2026</option>
              </select>
            </div>

            <div>
              <label style={{ display: "block", fontSize: "12px", fontWeight: 800, color: "#1E293B", marginBottom: "6px" }}>
                Target Jumlah Objek <span style={{ color: "#EF4444" }}>*</span>
              </label>
              <input
                type="number"
                required
                min="1"
                value={editTargetBujk}
                onChange={(e) => setEditTargetBujk(e.target.value)}
                style={{
                  width: "100%",
                  height: "38px",
                  borderRadius: "8px",
                  border: "1px solid #CBD5E1",
                  padding: "0 12px",
                  fontSize: "12px",
                  outline: "none"
                }}
              />
            </div>
          </div>

          {/* Grid Bulan Mulai & Selesai */}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "14px" }}>
            <div>
              <label style={{ display: "block", fontSize: "12px", fontWeight: 800, color: "#1E293B", marginBottom: "6px" }}>
                Bulan Mulai
              </label>
              <input
                type="text"
                value={editBulanMulai}
                onChange={(e) => setEditBulanMulai(e.target.value)}
                style={{
                  width: "100%",
                  height: "38px",
                  borderRadius: "8px",
                  border: "1px solid #CBD5E1",
                  padding: "0 12px",
                  fontSize: "12px",
                  outline: "none"
                }}
              />
            </div>

            <div>
              <label style={{ display: "block", fontSize: "12px", fontWeight: 800, color: "#1E293B", marginBottom: "6px" }}>
                Bulan Selesai
              </label>
              <input
                type="text"
                value={editBulanSelesai}
                onChange={(e) => setEditBulanSelesai(e.target.value)}
                style={{
                  width: "100%",
                  height: "38px",
                  borderRadius: "8px",
                  border: "1px solid #CBD5E1",
                  padding: "0 12px",
                  fontSize: "12px",
                  outline: "none"
                }}
              />
            </div>
          </div>

          {/* Status Pelaksanaan */}
          <div>
            <label style={{ display: "block", fontSize: "12px", fontWeight: 800, color: "#1E293B", marginBottom: "6px" }}>
              Status Pelaksanaan
            </label>
            <select
              value={editStatus}
              onChange={(e) => setEditStatus(e.target.value as "Terjadwal" | "Berjalan" | "Selesai")}
              style={{
                width: "100%",
                height: "38px",
                borderRadius: "8px",
                border: "1px solid #CBD5E1",
                padding: "0 10px",
                fontSize: "12px",
                outline: "none",
                backgroundColor: "#FFFFFF"
              }}
            >
              <option value="Terjadwal">Terjadwal</option>
              <option value="Berjalan">Berjalan</option>
              <option value="Selesai">Selesai</option>
            </select>
          </div>
        </div>
      </ModalForm>

      {/* Modal Dialog Detail Kegiatan */}
      {detailRecord && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 9999,
            backgroundColor: "rgba(15, 23, 42, 0.6)",
            backdropFilter: "blur(4px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "20px"
          }}
          onClick={() => setDetailRecord(null)}
        >
          <div
            style={{
              backgroundColor: "#FFFFFF",
              borderRadius: "16px",
              maxWidth: "520px",
              width: "100%",
              boxShadow: "0 20px 25px -5px rgba(0, 0, 0, 0.2)",
              overflow: "hidden"
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ backgroundColor: "#0F2E5C", padding: "18px 20px", color: "#FFFFFF", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div>
                <span style={{ fontSize: "11px", fontWeight: 700, color: "#93C5FD", textTransform: "uppercase", letterSpacing: "0.5px" }}>
                  Detail Rencana Pengawasan
                </span>
                <h3 style={{ fontSize: "16px", fontWeight: 800, margin: 0, color: "#FFFFFF" }}>
                  {detailRecord.kegiatan}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setDetailRecord(null)}
                style={{ background: "none", border: "none", color: "#FFFFFF", cursor: "pointer", padding: "4px" }}
              >
                <X style={{ width: "20px", height: "20px" }} />
              </button>
            </div>

            <div style={{ padding: "20px", display: "flex", flexDirection: "column", gap: "14px" }}>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
                <div style={{ backgroundColor: "#F8FAFC", padding: "10px 14px", borderRadius: "8px" }}>
                  <span style={{ fontSize: "11px", color: "#64748B", display: "block" }}>Wilayah Penugasan</span>
                  <span style={{ fontSize: "13px", fontWeight: 700, color: "#1E293B" }}>{detailRecord.wilayah || "Kabupaten Bogor"}</span>
                </div>
                <div style={{ backgroundColor: "#F8FAFC", padding: "10px 14px", borderRadius: "8px" }}>
                  <span style={{ fontSize: "11px", color: "#64748B", display: "block" }}>Tahun Anggaran</span>
                  <span style={{ fontSize: "13px", fontWeight: 700, color: "#1E293B" }}>TA {detailRecord.tahun || "2026"}</span>
                </div>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
                <div style={{ backgroundColor: "#F8FAFC", padding: "10px 14px", borderRadius: "8px" }}>
                  <span style={{ fontSize: "11px", color: "#64748B", display: "block" }}>Periode / Siklus</span>
                  <span style={{ fontSize: "13px", fontWeight: 700, color: "#1E293B" }}>{detailRecord.periode}</span>
                </div>
                <div style={{ backgroundColor: "#F8FAFC", padding: "10px 14px", borderRadius: "8px" }}>
                  <span style={{ fontSize: "11px", color: "#64748B", display: "block" }}>Target Objek</span>
                  <span style={{ fontSize: "13px", fontWeight: 800, color: "#2563EB" }}>{detailRecord.targetBujk} Objek Pengawasan</span>
                </div>
              </div>

              <div style={{ backgroundColor: "#F8FAFC", padding: "10px 14px", borderRadius: "8px" }}>
                <span style={{ fontSize: "11px", color: "#64748B", display: "block" }}>Jadwal Rentang Bulan</span>
                <span style={{ fontSize: "13px", fontWeight: 700, color: "#1E293B" }}>{detailRecord.bulanMulai} s/d {detailRecord.bulanSelesai}</span>
              </div>

              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", paddingTop: "6px" }}>
                <div>
                  <span style={{ fontSize: "11px", color: "#64748B", display: "block", marginBottom: "4px" }}>Status Pelaksanaan</span>
                  <StatusBadge status={detailRecord.status} size="sm" showDot />
                </div>
                <div>
                  <span style={{ fontSize: "11px", color: "#64748B", display: "block", marginBottom: "4px" }}>Dokumen Jadwal</span>
                  <DocStatusBadge
                    status={detailRecord._docStatus || (detailRecord.dokumenJadwal ? "complete" : "pending")}
                    fileName={detailRecord.dokumenJadwal}
                    documentLabel="Kerangka Jadwal / KAK"
                    onClick={() => {
                      const tgt = detailRecord;
                      setDetailRecord(null);
                      setDocUploadTarget(tgt);
                    }}
                  />
                </div>
              </div>
            </div>

            <div style={{ padding: "12px 20px", backgroundColor: "#F1F5F9", display: "flex", justifyContent: "flex-end" }}>
              <button
                type="button"
                onClick={() => setDetailRecord(null)}
                style={{
                  backgroundColor: "#0F2E5C",
                  color: "#FFFFFF",
                  border: "none",
                  borderRadius: "8px",
                  padding: "8px 16px",
                  fontSize: "12px",
                  fontWeight: 700,
                  cursor: "pointer"
                }}
              >
                Tutup Jendela
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Dialog Konfirmasi Hapus (Standar SIPJAKI: Fitur Hapus) */}
      {showDeleteConfirm && deletingRecord && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 9999,
            backgroundColor: "rgba(15, 23, 42, 0.6)",
            backdropFilter: "blur(4px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "20px"
          }}
          onClick={() => setShowDeleteConfirm(false)}
        >
          <div
            style={{
              backgroundColor: "#FFFFFF",
              borderRadius: "16px",
              maxWidth: "460px",
              width: "100%",
              boxShadow: "0 20px 25px -5px rgba(0, 0, 0, 0.2)",
              overflow: "hidden"
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ padding: "24px 20px", display: "flex", gap: "16px" }}>
              <div
                style={{
                  width: "44px",
                  height: "44px",
                  borderRadius: "12px",
                  backgroundColor: "#FEE2E2",
                  color: "#DC2626",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0
                }}
              >
                <AlertTriangle style={{ width: "24px", height: "24px" }} />
              </div>
              <div>
                <h4 style={{ fontSize: "16px", fontWeight: 800, color: "#1E293B", margin: "0 0 6px 0" }}>
                  Konfirmasi Hapus Jadwal
                </h4>
                <p style={{ fontSize: "13px", color: "#64748B", margin: 0, lineHeight: 1.5 }}>
                  Apakah Anda yakin ingin menghapus agenda pengawasan:  
                  <strong style={{ color: "#0F2E5C", display: "block", marginTop: "4px" }}>
                    &ldquo;{deletingRecord.kegiatan}&rdquo;
                  </strong>  
                  Tindakan ini akan dicatat ke dalam audit log dan menghapus data dari rencana pengawasan.
                </p>
              </div>
            </div>

            <div style={{ padding: "12px 20px", backgroundColor: "#F8FAFC", display: "flex", justifyContent: "flex-end", gap: "10px", borderTop: "1px solid #E2E8F0" }}>
              <button
                type="button"
                onClick={() => setShowDeleteConfirm(false)}
                style={{
                  backgroundColor: "#FFFFFF",
                  color: "#64748B",
                  border: "1px solid #CBD5E1",
                  borderRadius: "8px",
                  padding: "8px 14px",
                  fontSize: "12px",
                  fontWeight: 700,
                  cursor: "pointer"
                }}
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                style={{
                  backgroundColor: "#DC2626",
                  color: "#FFFFFF",
                  border: "none",
                  borderRadius: "8px",
                  padding: "8px 16px",
                  fontSize: "12px",
                  fontWeight: 700,
                  cursor: "pointer",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px"
                }}
              >
                <Trash2 style={{ width: "14px", height: "14px" }} />
                <span>Ya, Hapus Agenda</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mini Modal Unggah Dokumen Susulan */}
      {docUploadTarget && (
        <DocumentUploadMiniModal
          isOpen={!!docUploadTarget}
          onClose={() => setDocUploadTarget(null)}
          title={`Unggah Dokumen Jadwal: ${docUploadTarget.kegiatan}`}
          documentFields={TEMPLATE_PERENCANAAN_TIMELINE.documentFields || []}
          existingDocuments={{
            dokumenJadwal: docUploadTarget.dokumenJadwal
          }}
          onSave={handleSaveUploadedDoc}
        />
      )}

      {/* Dialog Konfirmasi Hapus Massal Timeline */}
      <BulkDeleteDialog
        isOpen={bulkDeleteRows.length > 0}
        onClose={() => setBulkDeleteRows([])}
        onConfirm={handleConfirmBulkDelete}
        isLoading={isBulkDeleting}
        entityLabel="jadwal pengawasan"
        items={bulkDeleteRows.map((r) => ({
          id: r.id,
          label: r.kegiatan,
          subLabel: `${r.periode} (${r.bulanMulai} - ${r.bulanSelesai}) • TA ${r.tahun}`
        }))}
      />

      {/* Modal Batch Import Excel */}
      <BatchImportModal
        isOpen={isBatchImportOpen}
        onClose={() => setIsBatchImportOpen(false)}
        template={TEMPLATE_PERENCANAAN_TIMELINE}
        onCommit={handleBatchCommit}
      />
    </div>
  );
}