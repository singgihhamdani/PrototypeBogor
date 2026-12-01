"use client";
import { use, useEffect, useState, useMemo } from "react";
import { 
  ArrowLeft, Building2, FileText, Award, Briefcase, MapPin, Phone, 
  Mail, Loader2, Sparkles, ArrowUpDown, Eye,
  Search, CheckCircle2, XCircle, ShieldCheck, Hash, Users
} from "lucide-react";
import Link from "next/link";
import { formatDate, formatCurrency } from "@/lib/utils";
import {
  fetchBUJKById, fetchBUJKSbuList, fetchPaketListByBUJK,
  isSbuActive, BUJKSbuItem, PaketItem
} from "@/lib/services/master-data";

export default function BUJKDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [bujk, setBujk] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);

  // Rincian KBLI & SBU Dimiliki (Many-to-One dari tabel bujk_sbu)
  const [sbuList, setSbuList] = useState<BUJKSbuItem[]>([]);
  const [loadingSbu, setLoadingSbu] = useState(true);
  const [sbuSearch, setSbuSearch] = useState("");
  const [sbuStatusFilter, setSbuStatusFilter] = useState<"Semua" | "Aktif" | "Kedaluwarsa">("Semua");

  // Data Riwayat Proyek Terhubung
  const [projects, setProjects] = useState<PaketItem[]>([]);
  const [loadingProjects, setLoadingProjects] = useState(true);
  const [filterYear, setFilterYear] = useState<string>("Semua");
  const [filterStatus, setFilterStatus] = useState<string>("Semua");
  const [sortBy, setSortBy] = useState<"terbaru" | "terlama" | "nilai_tertinggi">("terbaru");

  useEffect(() => {
    let isMounted = true;
    async function loadDetail() {
      setLoading(true);
      try {
        const item = await fetchBUJKById(id);
        if (isMounted) {
          if (item) {
            const asosiasiList = item.asosiasi_list && item.asosiasi_list.length > 0
              ? item.asosiasi_list
              : (item.asosiasi ? [item.asosiasi] : []);

            setBujk({
              id: item.id,
              name: item.nama_badan_usaha,
              type: item.bentuk_usaha || "-",
              nib: item.nib,
              npwp: item.npwp || "-",
              leader: item.nama_pjbu || item.penanggung_jawab || "-",
              namaPjbu: item.nama_pjbu || item.penanggung_jawab || "-",
              namaPjtbu: item.nama_pjtbu || "-",
              asosiasi: item.asosiasi || asosiasiList[0] || "-",
              asosiasiList,
              qualification: item.kualifikasi,
              district: item.kecamatan || "-",
              districtId: item.kode_kecamatan || "01",
              sbuCount: item.sbu_aktif_count ?? item.jumlah_sbu ?? 0,
              status: item.status_verifikasi,
              phone: item.telepon || "-",
              email: item.email || "-",
              address: item.alamat || "-",
              sbuExpiry: item.tanggal_kedaluwarsa_sbu || "-",
              projectsActive: item.proyek_aktif_count
            });

            // Muat rincian KBLI & SBU + riwayat proyek secara paralel
            setLoadingSbu(true);
            setLoadingProjects(true);
            const [resSbu, resProjects] = await Promise.allSettled([
              fetchBUJKSbuList(item.id, item.nib),
              fetchPaketListByBUJK(item.id, item.nib, item.nama_badan_usaha)
            ]);

            if (isMounted) {
              if (resSbu.status === "fulfilled") {
                setSbuList(resSbu.value);
              } else {
                console.error("Gagal memuat rincian SBU BUJK:", resSbu.reason);
              }
              setLoadingSbu(false);

              if (resProjects.status === "fulfilled") {
                setProjects(resProjects.value.data);
              } else {
                console.error("Gagal memuat proyek BUJK:", resProjects.reason);
              }
              setLoadingProjects(false);
            }
          } else {
            setBujk(null);
            setLoadingSbu(false);
            setLoadingProjects(false);
          }
        }
      } catch (err) {
        console.error("Gagal memuat detail BUJK:", err);
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    loadDetail();
    return () => { isMounted = false; };
  }, [id]);

  const sbuCounts = useMemo(() => {
    let aktif = 0;
    let kedaluwarsa = 0;
    for (const s of sbuList) {
      if (isSbuActive(s.tanggal_masa_berlaku)) aktif++;
      else kedaluwarsa++;
    }
    return { total: sbuList.length, aktif, kedaluwarsa };
  }, [sbuList]);

  const filteredSbuList = useMemo(() => {
    const q = sbuSearch.trim().toLowerCase();
    return sbuList.filter((s) => {
      const aktif = isSbuActive(s.tanggal_masa_berlaku);
      const matchStatus =
        sbuStatusFilter === "Semua" ||
        (sbuStatusFilter === "Aktif" && aktif) ||
        (sbuStatusFilter === "Kedaluwarsa" && !aktif);

      const matchQuery =
        !q ||
        (s.kbli || "").toLowerCase().includes(q) ||
        (s.judul_kbli || "").toLowerCase().includes(q) ||
        (s.kode_subklasifikasi || "").toLowerCase().includes(q) ||
        (s.subklasifikasi || "").toLowerCase().includes(q) ||
        (s.nomor_registrasi || "").toLowerCase().includes(q) ||
        (s.nama_pjskbu || "").toLowerCase().includes(q) ||
        (s.nama_pjskbu_2 || "").toLowerCase().includes(q);

      return matchStatus && matchQuery;
    });
  }, [sbuList, sbuSearch, sbuStatusFilter]);

  // Filter & Urutan Riwayat Proyek (Default: Kronologis Terbalik / Pekerjaan Terakhir di Atas)
  const filteredProjects = useMemo(() => {
    return projects
      .filter((p) => {
        const matchYear = filterYear === "Semua" || String(p.tahun_anggaran) === filterYear;
        const matchStatus = filterStatus === "Semua" || p.status_pekerjaan === filterStatus;
        return matchYear && matchStatus;
      })
      .sort((a, b) => {
        if (sortBy === "terbaru") {
          // Setting Default: Kronologis Terbalik
          if ((b.tahun_anggaran || 0) !== (a.tahun_anggaran || 0)) {
            return (b.tahun_anggaran || 0) - (a.tahun_anggaran || 0);
          }
          const dateA = new Date(a.tanggal_mulai || 0).getTime();
          const dateB = new Date(b.tanggal_mulai || 0).getTime();
          if (dateB !== dateA) return dateB - dateA;
          return new Date(b.updated_at || 0).getTime() - new Date(a.updated_at || 0).getTime();
        } else if (sortBy === "terlama") {
          if ((a.tahun_anggaran || 0) !== (b.tahun_anggaran || 0)) {
            return (a.tahun_anggaran || 0) - (b.tahun_anggaran || 0);
          }
          return new Date(a.tanggal_mulai || 0).getTime() - new Date(b.tanggal_mulai || 0).getTime();
        } else if (sortBy === "nilai_tertinggi") {
          return (Number(b.nilai_kontrak) || 0) - (Number(a.nilai_kontrak) || 0);
        }
        return 0;
      });
  }, [projects, filterYear, filterStatus, sortBy]);

  if (loading) {
    return (
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", minHeight: "50vh", gap: "12px" }}>
        <Loader2 style={{ width: "28px", height: "28px", color: "#0F2E5C", animation: "spin 1s linear infinite" }} />
        <p style={{ color: "#64748B", fontSize: "14px", fontWeight: 600 }}>Memuat profil Badan Usaha...</p>
      </div>
    );
  }

  if (!bujk) return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", minHeight: "50vh", gap: "12px" }}>
      <Building2 style={{ width: "40px", height: "40px", color: "#CBD5E1" }} />
      <p style={{ color: "#94A3B8", fontSize: "14px", fontWeight: 600 }}>BUJK dengan ID {id} tidak ditemukan.</p>
      <Link href="/bujk" style={{ fontSize: "12px", color: "#0F2E5C", fontWeight: 700 }}>Kembali ke Daftar BUJK</Link>
    </div>
  );

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
      <Link 
        href="/bujk" 
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: "8px",
          fontSize: "13px",
          fontWeight: 700,
          color: "#0F2E5C",
          textDecoration: "none"
        }}
      >
        <ArrowLeft style={{ width: "16px", height: "16px" }} /> Kembali ke Master Data BUJK
      </Link>

      {/* BAGIAN ATAS: Header Card & Profil Perusahaan (Cukup 1x, tidak diulang pada tabel rincian) */}
      <div 
        data-testid="bujk-master-profile-section"
        style={{
          borderRadius: "18px",
          border: "1px solid #E2E8F0",
          backgroundColor: "#FFFFFF",
          padding: "24px 28px",
          boxShadow: "0 1px 3px rgba(0, 0, 0, 0.04)",
          display: "flex",
          flexDirection: "column",
          gap: "20px"
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "16px", borderBottom: "1px solid #F1F5F9", paddingBottom: "18px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
            <div 
              style={{
                height: "56px",
                width: "56px",
                borderRadius: "16px",
                backgroundColor: "#0F2E5C",
                color: "#FFC000",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontWeight: 900,
                fontSize: "20px",
                flexShrink: 0
              }}
            >
              {bujk.type && bujk.type !== "-" ? bujk.type : "BU"}
            </div>
            <div>
              <h1 style={{ fontSize: "22px", fontWeight: 900, color: "#0F172A", margin: 0, letterSpacing: "-0.5px" }}>
                {bujk.name}
              </h1>
              <div style={{ display: "flex", alignItems: "center", gap: "10px", marginTop: "6px", flexWrap: "wrap" }}>
                <span style={{ fontFamily: "monospace", fontSize: "12px", color: "#0F2E5C", fontWeight: 700, backgroundColor: "#EBF2FA", padding: "3px 10px", borderRadius: "6px" }}>
                  NIB: {bujk.nib}
                </span>
                <span 
                  style={{
                    fontSize: "11px",
                    fontWeight: 800,
                    padding: "3px 10px",
                    borderRadius: "9999px",
                    backgroundColor: bujk.status === "Aktif" ? "#ECFDF5" : "#FFFBEB",
                    color: bujk.status === "Aktif" ? "#059669" : "#B45309"
                  }}
                >
                  {bujk.status}
                </span>
                <span
                  style={{
                    fontSize: "11px",
                    fontWeight: 800,
                    padding: "3px 10px",
                    borderRadius: "9999px",
                    backgroundColor: "#EFF6FF",
                    color: "#1E40AF"
                  }}
                >
                  {sbuCounts.total > 0 ? sbuCounts.aktif : bujk.sbuCount} SBU Aktif
                </span>
              </div>
            </div>
          </div>

          <span 
            style={{
              fontSize: "12px",
              fontWeight: 800,
              padding: "8px 16px",
              borderRadius: "10px",
              backgroundColor:
                bujk.qualification === "Besar" ? "#EFF6FF" :
                bujk.qualification === "Menengah" ? "#FFFBEB" :
                bujk.qualification === "Spesialis" ? "#F5F3FF" : "#ECFDF5",
              color:
                bujk.qualification === "Besar" ? "#1E40AF" :
                bujk.qualification === "Menengah" ? "#B45309" :
                bujk.qualification === "Spesialis" ? "#6D28D9" : "#059669",
              border: "1px solid rgba(0,0,0,0.06)"
            }}
          >
            Kualifikasi: {bujk.qualification}
          </span>
        </div>

        {/* Grid Profil Perusahaan (6 Field Master OSS-RBA: Nama BU, NIB, Alamat Usaha, Asosiasi, Nama PJBU, Nama PJTBU) */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(260px, 100%), 1fr))", gap: "16px" }}>
          {[
            { label: "Nama Badan Usaha (Nama BU)", value: bujk.name, icon: Building2, mono: false },
            { label: "Nomor Induk Berusaha (NIB)", value: bujk.nib, icon: Hash, mono: true },
            { label: "Alamat Usaha", value: bujk.address, icon: MapPin, mono: false },
            { label: "Nama PJBU (Penanggung Jawab BU)", value: bujk.namaPjbu, icon: Briefcase, mono: false },
            { label: "Nama PJTBU (Penanggung Jawab Teknik BU)", value: bujk.namaPjtbu, icon: ShieldCheck, mono: false },
          ].map((item) => (
            <div
              key={item.label}
              style={{
                backgroundColor: "#F8FAFC",
                border: "1px solid #E2E8F0",
                borderRadius: "12px",
                padding: "12px 14px",
                display: "flex",
                alignItems: "flex-start",
                gap: "10px"
              }}
            >
              <item.icon style={{ width: "16px", height: "16px", color: "#0F2E5C", marginTop: "2px", flexShrink: 0 }} />
              <div style={{ minWidth: 0 }}>
                <p style={{ fontSize: "11px", color: "#64748B", margin: 0, fontWeight: 700 }}>{item.label}</p>
                <p
                  style={{
                    fontSize: "13px",
                    color: "#0F172A",
                    margin: "3px 0 0 0",
                    fontWeight: 800,
                    fontFamily: item.mono ? "monospace" : "inherit",
                    wordBreak: "break-word"
                  }}
                >
                  {item.value || "-"}
                </p>
              </div>
            </div>
          ))}

          {/* Asosiasi (mendukung 1 atau multi-asosiasi unik tanpa mengulang di tabel bawah) */}
          <div
            style={{
              backgroundColor: "#F8FAFC",
              border: "1px solid #E2E8F0",
              borderRadius: "12px",
              padding: "12px 14px",
              display: "flex",
              alignItems: "flex-start",
              gap: "10px"
            }}
          >
            <Users style={{ width: "16px", height: "16px", color: "#0F2E5C", marginTop: "2px", flexShrink: 0 }} />
            <div style={{ minWidth: 0 }}>
              <p style={{ fontSize: "11px", color: "#64748B", margin: 0, fontWeight: 700 }}>Asosiasi</p>
              {bujk.asosiasiList && bujk.asosiasiList.length > 1 ? (
                <div style={{ display: "flex", flexWrap: "wrap", gap: "5px", marginTop: "5px" }}>
                  {bujk.asosiasiList.map((a: string) => (
                    <span
                      key={a}
                      style={{
                        fontSize: "11px",
                        fontWeight: 800,
                        color: "#0F2E5C",
                        backgroundColor: "#EBF2FA",
                        padding: "2px 8px",
                        borderRadius: "6px"
                      }}
                    >
                      {a}
                    </span>
                  ))}
                </div>
              ) : (
                <p style={{ fontSize: "13px", color: "#0F172A", margin: "3px 0 0 0", fontWeight: 800 }}>
                  {bujk.asosiasi || "-"}
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Metadata pelengkap non-duplikat (NPWP, Kecamatan, Kontak) jika tersedia */}
        {(bujk.npwp !== "-" || bujk.district !== "-" || bujk.phone !== "-" || bujk.email !== "-") && (
          <div style={{ display: "flex", flexWrap: "wrap", gap: "18px", paddingTop: "8px", borderTop: "1px dashed #E2E8F0", fontSize: "12px", color: "#475569" }}>
            {bujk.npwp !== "-" && (
              <span style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
                <FileText style={{ width: "14px", height: "14px", color: "#94A3B8" }} />
                <b>NPWP:</b> {bujk.npwp}
              </span>
            )}
            {bujk.district !== "-" && (
              <span style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
                <MapPin style={{ width: "14px", height: "14px", color: "#94A3B8" }} />
                <b>Kecamatan:</b> Kec. {bujk.district}
              </span>
            )}
            {bujk.phone !== "-" && (
              <span style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
                <Phone style={{ width: "14px", height: "14px", color: "#94A3B8" }} />
                <b>Telp:</b> {bujk.phone}
              </span>
            )}
            {bujk.email !== "-" && (
              <span style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
                <Mail style={{ width: "14px", height: "14px", color: "#94A3B8" }} />
                <b>Email:</b> {bujk.email}
              </span>
            )}
          </div>
        )}
      </div>

      {/* BAGIAN BAWAH: Daftar KBLI & SBU Dimiliki */}
      <div
        data-testid="bujk-sbu-section"
        style={{
          borderRadius: "18px",
          border: "1px solid #E2E8F0",
          backgroundColor: "#FFFFFF",
          padding: "24px 28px",
          boxShadow: "0 1px 3px rgba(0,0,0,0.04)"
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "12px", marginBottom: "16px" }}>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
              <h2 style={{ fontSize: "16px", fontWeight: 800, color: "#0F172A", margin: 0, display: "flex", alignItems: "center", gap: "8px" }}>
                <Award style={{ width: "18px", height: "18px", color: "#0F2E5C" }} />
                Daftar KBLI &amp; SBU Dimiliki ({sbuCounts.total} Rincian)
              </h2>
              <span style={{ fontSize: "11px", fontWeight: 800, color: "#059669", backgroundColor: "#ECFDF5", border: "1px solid #A7F3D0", padding: "2px 9px", borderRadius: "9999px" }}>
                {sbuCounts.aktif} Aktif
              </span>
              {sbuCounts.kedaluwarsa > 0 && (
                <span style={{ fontSize: "11px", fontWeight: 800, color: "#DC2626", backgroundColor: "#FEF2F2", border: "1px solid #FECACA", padding: "2px 9px", borderRadius: "9999px" }}>
                  {sbuCounts.kedaluwarsa} Kedaluwarsa
                </span>
              )}
            </div>
            <p style={{ fontSize: "12px", color: "#64748B", margin: "4px 0 0 0" }}>
              Seluruh klasifikasi KBLI, subklasifikasi SBU, nomor registrasi, PJSKBU, dan masa berlaku sertifikat badan usaha.
            </p>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
            <div style={{ position: "relative", minWidth: "230px" }}>
              <Search style={{ position: "absolute", left: "10px", top: "50%", transform: "translateY(-50%)", width: "14px", height: "14px", color: "#94A3B8" }} />
              <input
                type="text"
                value={sbuSearch}
                onChange={(e) => setSbuSearch(e.target.value)}
                placeholder="Cari KBLI, subklasifikasi, reg SBU..."
                style={{
                  width: "100%",
                  height: "34px",
                  borderRadius: "8px",
                  border: "1px solid #CBD5E1",
                  backgroundColor: "#F8FAFC",
                  paddingLeft: "30px",
                  paddingRight: "10px",
                  fontSize: "12px",
                  color: "#0F172A",
                  outline: "none"
                }}
              />
            </div>

            <div style={{ display: "inline-flex", backgroundColor: "#F1F5F9", padding: "3px", borderRadius: "8px", gap: "4px" }}>
              {(["Semua", "Aktif", "Kedaluwarsa"] as const).map((st) => {
                const active = sbuStatusFilter === st;
                return (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setSbuStatusFilter(st)}
                    style={{
                      padding: "4px 10px",
                      borderRadius: "6px",
                      border: "none",
                      fontSize: "11px",
                      fontWeight: 700,
                      cursor: "pointer",
                      backgroundColor: active ? "#0F2E5C" : "transparent",
                      color: active ? "#FFFFFF" : "#475569"
                    }}
                  >
                    {st}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div style={{ border: "1px solid #E2E8F0", borderRadius: "12px", overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "12px", textAlign: "left" }}>
            <thead>
              <tr style={{ backgroundColor: "#F8FAFC", borderBottom: "1px solid #E2E8F0", color: "#475569", fontWeight: 800, fontSize: "11px", textTransform: "uppercase" }}>
                <th style={{ padding: "12px 14px", width: "44px", textAlign: "center" }}>NO</th>
                <th style={{ padding: "12px 14px" }}>KODE &amp; JUDUL KBLI</th>
                <th style={{ padding: "12px 14px" }}>SUBKLASIFIKASI (KODE &amp; NAMA)</th>
                <th style={{ padding: "12px 14px" }}>NOMOR REGISTRASI SBU</th>
                <th style={{ padding: "12px 14px" }}>KUALIFIKASI &amp; SIFAT</th>
                <th style={{ padding: "12px 14px" }}>PJSKBU</th>
                <th style={{ padding: "12px 14px" }}>MASA BERLAKU</th>
              </tr>
            </thead>
            <tbody>
              {loadingSbu ? (
                <tr>
                  <td colSpan={7} style={{ padding: "32px", textAlign: "center", color: "#64748B" }}>
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "8px" }}>
                      <Loader2 style={{ width: "18px", height: "18px", animation: "spin 1s linear infinite", color: "#0F2E5C" }} />
                      <span>Memuat rincian KBLI &amp; SBU...</span>
                    </div>
                  </td>
                </tr>
              ) : filteredSbuList.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ padding: "32px", textAlign: "center", color: "#94A3B8" }}>
                    {sbuList.length === 0
                      ? "Belum ada rincian KBLI & SBU yang tercatat untuk badan usaha ini."
                      : "Tidak ada rincian KBLI & SBU yang cocok dengan filter pencarian."}
                  </td>
                </tr>
              ) : (
                filteredSbuList.map((s, idx) => {
                  const active = isSbuActive(s.tanggal_masa_berlaku);
                  return (
                    <tr key={s.id || `${s.nomor_registrasi}-${s.kbli}-${s.kode_subklasifikasi}-${idx}`} style={{ borderBottom: "1px solid #F1F5F9" }}>
                      <td style={{ padding: "12px 14px", textAlign: "center", fontWeight: 700, color: "#64748B" }}>
                        {idx + 1}
                      </td>

                      <td style={{ padding: "12px 14px", minWidth: "200px" }}>
                        <span style={{ display: "inline-block", fontFamily: "monospace", fontSize: "11px", fontWeight: 800, color: "#0F2E5C", backgroundColor: "#EBF2FA", padding: "2px 7px", borderRadius: "5px" }}>
                          {s.kbli || "-"}
                        </span>
                        <span style={{ display: "block", marginTop: "4px", fontWeight: 700, color: "#0F172A", lineHeight: 1.4 }}>
                          {s.judul_kbli || "-"}
                        </span>
                      </td>

                      <td style={{ padding: "12px 14px", minWidth: "220px" }}>
                        <span style={{ display: "inline-block", fontFamily: "monospace", fontSize: "11px", fontWeight: 800, color: "#334155", backgroundColor: "#F1F5F9", padding: "2px 7px", borderRadius: "5px" }}>
                          {s.kode_subklasifikasi || "-"}
                        </span>
                        <span style={{ display: "block", marginTop: "4px", color: "#334155", fontWeight: 600, lineHeight: 1.4 }}>
                          {s.subklasifikasi || "-"}
                        </span>
                      </td>

                      <td style={{ padding: "12px 14px", fontFamily: "monospace", fontSize: "11px", fontWeight: 700, color: "#0F2E5C", whiteSpace: "nowrap" }}>
                        {s.nomor_registrasi || "-"}
                      </td>

                      <td style={{ padding: "12px 14px", whiteSpace: "nowrap" }}>
                        <span
                          style={{
                            display: "inline-block",
                            padding: "3px 9px",
                            borderRadius: "9999px",
                            fontSize: "11px",
                            fontWeight: 800,
                            backgroundColor:
                              s.kualifikasi === "B" || s.kualifikasi === "Besar" ? "#EFF6FF" :
                              s.kualifikasi === "M" || s.kualifikasi === "Menengah" ? "#FFFBEB" :
                              s.kualifikasi === "Spesialis" ? "#F5F3FF" : "#ECFDF5",
                            color:
                              s.kualifikasi === "B" || s.kualifikasi === "Besar" ? "#1E40AF" :
                              s.kualifikasi === "M" || s.kualifikasi === "Menengah" ? "#B45309" :
                              s.kualifikasi === "Spesialis" ? "#6D28D9" : "#059669"
                          }}
                        >
                          {s.kualifikasi || "-"}
                        </span>
                        <span style={{ display: "block", fontSize: "11px", color: "#64748B", marginTop: "4px", fontWeight: 600 }}>
                          Sifat: {s.sifat || "-"}
                        </span>
                      </td>

                      <td style={{ padding: "12px 14px", minWidth: "160px" }}>
                        <span style={{ fontWeight: 700, color: "#0F172A", display: "block" }}>
                          {s.nama_pjskbu || "-"}
                        </span>
                        {s.nama_pjskbu_2 && (
                          <span style={{ display: "block", fontSize: "11px", color: "#64748B", marginTop: "2px" }}>
                            PJSKBU 2: {s.nama_pjskbu_2}
                          </span>
                        )}
                      </td>

                      <td style={{ padding: "12px 14px", whiteSpace: "nowrap" }}>
                        <div style={{ fontSize: "11px", color: "#334155", fontWeight: 600, marginBottom: "5px" }}>
                          {s.tanggal_ditetapkan ? formatDate(s.tanggal_ditetapkan) : "-"}
                          <span style={{ color: "#94A3B8" }}> s.d. </span>
                          {s.tanggal_masa_berlaku ? formatDate(s.tanggal_masa_berlaku) : "-"}
                        </div>
                        <span
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "4px",
                            padding: "2px 9px",
                            borderRadius: "9999px",
                            fontSize: "10px",
                            fontWeight: 800,
                            backgroundColor: active ? "#DCFCE7" : "#FEE2E2",
                            color: active ? "#166534" : "#991B1B"
                          }}
                        >
                          {active ? (
                            <CheckCircle2 style={{ width: "11px", height: "11px" }} />
                          ) : (
                            <XCircle style={{ width: "11px", height: "11px" }} />
                          )}
                          {active ? "Aktif" : "Kedaluwarsa"}
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Tabel Riwayat Paket Pekerjaan Terhubung (Urutan Default: Pekerjaan Terakhir) */}
      <div 
        style={{
          borderRadius: "18px",
          border: "1px solid #E2E8F0",
          backgroundColor: "#FFFFFF",
          padding: "24px 28px",
          boxShadow: "0 1px 3px rgba(0,0,0,0.04)"
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "12px", marginBottom: "16px" }}>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <h3 style={{ fontSize: "16px", fontWeight: 800, color: "#0F172A", margin: 0 }}>
                Riwayat Portofolio Paket Pekerjaan ({projects.length} Total Riwayat)
              </h3>
              <span style={{ fontSize: "10px", fontWeight: 800, color: "#1E40AF", backgroundColor: "#EFF6FF", border: "1px solid #BFDBFE", padding: "2px 8px", borderRadius: "6px", display: "inline-flex", alignItems: "center", gap: "4px" }}>
                <Sparkles style={{ width: "12px", height: "12px" }} /> Default: Pekerjaan Terakhir (DESC)
              </span>
            </div>
            <p style={{ fontSize: "12px", color: "#64748B", margin: "4px 0 0 0" }}>
              Tersinkronisasi otomatis dengan modul Paket Pekerjaan dan SPSE / SIPJAKI Kementerian PUPR
            </p>
          </div>

          {/* Kontrol Filter & Sorting */}
          <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
            <select
              value={filterYear}
              onChange={(e) => setFilterYear(e.target.value)}
              style={{
                height: "34px",
                padding: "0 10px",
                borderRadius: "8px",
                border: "1px solid #CBD5E1",
                fontSize: "12px",
                backgroundColor: "#F8FAFC",
                fontWeight: 600,
                color: "#334155",
                outline: "none"
              }}
            >
              <option value="Semua">Semua Tahun</option>
              <option value="2026">TA 2026</option>
              <option value="2025">TA 2025</option>
              <option value="2024">TA 2024</option>
            </select>

            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              style={{
                height: "34px",
                padding: "0 10px",
                borderRadius: "8px",
                border: "1px solid #CBD5E1",
                fontSize: "12px",
                backgroundColor: "#F8FAFC",
                fontWeight: 600,
                color: "#334155",
                outline: "none"
              }}
            >
              <option value="Semua">Semua Status</option>
              <option value="Pelaksanaan">Pelaksanaan</option>
              <option value="Selesai">Selesai</option>
            </select>

            <div style={{ display: "flex", alignItems: "center", gap: "6px", backgroundColor: "#F1F5F9", padding: "3px 8px", borderRadius: "8px" }}>
              <ArrowUpDown style={{ width: "12px", height: "12px", color: "#64748B" }} />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as any)}
                style={{
                  height: "28px",
                  border: "none",
                  backgroundColor: "transparent",
                  fontSize: "11px",
                  fontWeight: 700,
                  color: "#0F2E5C",
                  outline: "none",
                  cursor: "pointer"
                }}
              >
                <option value="terbaru">Pekerjaan Terakhir (Default)</option>
                <option value="terlama">Pekerjaan Terlama</option>
                <option value="nilai_tertinggi">Nilai Tertinggi</option>
              </select>
            </div>
          </div>
        </div>

        {/* Tabel */}
        <div style={{ border: "1px solid #E2E8F0", borderRadius: "12px", overflow: "hidden" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "12px", textAlign: "left" }}>
            <thead>
              <tr style={{ backgroundColor: "#F8FAFC", borderBottom: "1px solid #E2E8F0", color: "#64748B", fontWeight: 800 }}>
                <th style={{ padding: "12px 14px", width: "40px", textAlign: "center" }}>NO</th>
                <th style={{ padding: "12px 16px" }}>ID & Paket Pekerjaan</th>
                <th style={{ padding: "12px 14px" }}>Tahun / Sumber</th>
                <th style={{ padding: "12px 16px" }}>Nilai Kontrak</th>
                <th style={{ padding: "12px 16px" }}>Progres Fisik</th>
                <th style={{ padding: "12px 14px" }}>Periode Pelaksanaan</th>
                <th style={{ padding: "12px 14px", textAlign: "center" }}>Status</th>
                <th style={{ padding: "12px 16px", textAlign: "center" }}>Detail</th>
              </tr>
            </thead>
            <tbody>
              {loadingProjects ? (
                <tr>
                  <td colSpan={8} style={{ padding: "32px", textAlign: "center", color: "#64748B" }}>
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "8px" }}>
                      <Loader2 style={{ width: "18px", height: "18px", animation: "spin 1s linear infinite", color: "#0F2E5C" }} />
                      <span>Memuat riwayat paket pekerjaan terkini...</span>
                    </div>
                  </td>
                </tr>
              ) : filteredProjects.length === 0 ? (
                <tr>
                  <td colSpan={8} style={{ padding: "32px", textAlign: "center", color: "#94A3B8" }}>
                    Tidak ada riwayat pekerjaan yang tercatat untuk kriteria ini.
                  </td>
                </tr>
              ) : (
                filteredProjects.map((p, idx) => {
                  const isLatest = idx === 0 && sortBy === "terbaru";
                  const isActive = p.status_pekerjaan === "Pelaksanaan";
                  return (
                    <tr 
                      key={p.id} 
                      style={{ 
                        borderBottom: "1px solid #F1F5F9",
                        backgroundColor: isLatest ? "#F8FAFC" : "transparent"
                      }}
                    >
                      <td style={{ padding: "12px 14px", textAlign: "center", fontWeight: 700, color: "#64748B" }}>
                        {idx + 1}
                      </td>

                      <td style={{ padding: "12px 16px" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: "6px", marginBottom: "2px" }}>
                          <span style={{ fontSize: "11px", fontFamily: "monospace", color: "#0F2E5C", fontWeight: 800 }}>
                            {p.id}
                          </span>
                          {isLatest && (
                            <span style={{ fontSize: "9px", fontWeight: 800, color: "#1E40AF", backgroundColor: "#DBEAFE", padding: "1px 6px", borderRadius: "4px" }}>
                              Pekerjaan Terakhir
                            </span>
                          )}
                          {isActive && (
                            <span style={{ fontSize: "9px", fontWeight: 800, color: "#059669", backgroundColor: "#D1FAE5", padding: "1px 6px", borderRadius: "4px" }}>
                              Aktif
                            </span>
                          )}
                        </div>
                        <span style={{ fontWeight: 800, color: "#0F172A", display: "block" }}>
                          {p.nama_paket}
                        </span>
                        <span style={{ fontSize: "11px", color: "#64748B" }}>
                          {p.nama_instansi} • {p.kecamatan || "Kabupaten Bogor"}
                        </span>
                      </td>

                      <td style={{ padding: "12px 14px" }}>
                        <span style={{ fontWeight: 800, color: "#0F2E5C", display: "block" }}>
                          TA {p.tahun_anggaran}
                        </span>
                        <span style={{ fontSize: "10px", fontWeight: 700, color: "#64748B", backgroundColor: "#F1F5F9", padding: "2px 6px", borderRadius: "4px" }}>
                          {p.sumber_dana}
                        </span>
                      </td>

                      <td style={{ padding: "12px 16px", fontWeight: 800, color: "#0F2E5C" }}>
                        {formatCurrency(Number(p.nilai_kontrak) || 0)}
                      </td>

                      <td style={{ padding: "12px 16px" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                          <div style={{ flex: 1, height: "6px", backgroundColor: "#E2E8F0", borderRadius: "9999px", overflow: "hidden" }}>
                            <div 
                              style={{ 
                                width: `${Math.min(100, Number(p.progres_fisik) || 0)}%`, 
                                height: "100%", 
                                backgroundColor: Number(p.progres_fisik) >= 100 ? "#10B981" : "#2563EB" 
                              }} 
                            />
                          </div>
                          <span style={{ fontWeight: 800, color: Number(p.progres_fisik) >= 100 ? "#059669" : "#2563EB" }}>
                            {Number(p.progres_fisik).toFixed(1)}%
                          </span>
                        </div>
                      </td>

                      <td style={{ padding: "12px 14px", fontSize: "11px", color: "#475569" }}>
                        <span>{p.tanggal_mulai ? formatDate(p.tanggal_mulai) : "-"}</span>
                        <span style={{ color: "#94A3B8", display: "block" }}>
                          s/d {p.tanggal_selesai ? formatDate(p.tanggal_selesai) : "-"}
                        </span>
                      </td>

                      <td style={{ padding: "12px 14px", textAlign: "center" }}>
                        <span 
                          style={{ 
                            fontSize: "10px", 
                            fontWeight: 800, 
                            color: isActive ? "#0284C7" : "#059669", 
                            backgroundColor: isActive ? "#E0F2FE" : "#ECFDF5", 
                            padding: "3px 10px", 
                            borderRadius: "9999px" 
                          }}
                        >
                          {p.status_pekerjaan}
                        </span>
                      </td>

                      <td style={{ padding: "12px 16px", textAlign: "center" }}>
                        <Link 
                          href={`/paket-pekerjaan/${p.id}`}
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "4px",
                            fontSize: "11px",
                            fontWeight: 700,
                            color: "#0F2E5C",
                            backgroundColor: "#F1F5F9",
                            padding: "5px 10px",
                            borderRadius: "6px",
                            textDecoration: "none"
                          }}
                        >
                          <Eye style={{ width: "13px", height: "13px" }} /> Detail
                        </Link>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
