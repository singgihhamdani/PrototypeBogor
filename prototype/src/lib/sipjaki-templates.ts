import { ExportColumn, DataDictionaryItem, formatRupiah, formatTanggalIndo } from "./export-utils";
import { BatchColumnDef } from "@/components/common/batch-import-modal";

export interface DocumentFieldDef {
  key: string;           // e.g. "dokumenBAP", "dokumenRka"
  label: string;         // e.g. "Berita Acara Pemeriksaan (BAP)"
  accept?: string;       // e.g. ".pdf" (default)
  maxSizeMb?: number;    // default 5
  required?: boolean;    // apakah wajib diisi sebelum verifikasi
}

export interface SipjakiTemplate {
  id: string;
  moduleName: string;
  exportFileName: string;
  sheetName: string;
  columns: ExportColumn[];
  importColumns: BatchColumnDef[];
  sampleRows: Record<string, any>[];
  enumValidation: Record<string, string[]>;
  dictionaryItems: DataDictionaryItem[];
  instructions?: string[];
  documentFields?: DocumentFieldDef[];
}

// ==========================================
// 1. TEMPLATE: PAKET PEKERJAAN KONSTRUKSI
// ==========================================
export const TEMPLATE_PAKET_PEKERJAAN: SipjakiTemplate = {
  id: "paket-pekerjaan",
  moduleName: "Data Paket Pekerjaan Konstruksi",
  exportFileName: "Data_Paket_Pekerjaan_SIPJAKI_Kab_Bogor",
  sheetName: "DATA PAKET",
  enumValidation: {
    source: ["APBD", "DAK", "Banprov", "APBN", "Lainnya"],
    status: ["Tender", "Pelaksanaan", "Selesai", "Putus Kontrak"],
    contractType: ["Pengadaan Barang", "Konstruksi", "Konsultansi"],
    contractChar: ["Lump Sum", "Harga Satuan", "Gabungan", "Kontrak Payung"],
    physMonth: [
      "Januari", "Februari", "Maret", "April", "Mei", "Juni",
      "Juli", "Agustus", "September", "Oktober", "November", "Desember"
    ],
    finMonth: [
      "Januari", "Februari", "Maret", "April", "Mei", "Juni",
      "Juli", "Agustus", "September", "Oktober", "November", "Desember"
    ]
  },
  columns: [
    {
      key: "fiscalYear",
      label: "Tahun Anggaran",
      sipjakiLabel: "tahun_anggaran",
      dataType: "Integer (YYYY)",
      description: "Tahun anggaran pelaksanaan proyek"
    },
    {
      key: "name",
      label: "Nama Pekerjaan",
      sipjakiLabel: "nama_pekerjaan",
      dataType: "String (Max 255)",
      description: "Nama paket pekerjaan sesuai kontrak/RUP"
    },
    {
      key: "source",
      label: "Sumber Dana",
      sipjakiLabel: "sumber_dana",
      dataType: "Enum",
      allowedValues: ["APBD", "DAK", "Banprov", "APBN", "Lainnya"],
      description: "Sumber pendanaan paket konstruksi"
    },
    {
      key: "owner",
      label: "Pengguna Jasa",
      sipjakiLabel: "pengguna_jasa",
      dataType: "String",
      description: "Nama OPD / Bidang pemilik pekerjaan"
    },
    {
      key: "contractor",
      label: "Nama Penyedia",
      sipjakiLabel: "nama_penyedia",
      dataType: "String",
      description: "Nama resmi kontraktor/konsultan pelaksana"
    },
    {
      key: "nib",
      label: "NIB Penyedia",
      sipjakiLabel: "nib_penyedia",
      dataType: "String (13 digit)",
      description: "Nomor Induk Berusaha penyedia jasa"
    },
    {
      key: "contractValue",
      label: "Nilai Kontrak (Rp)",
      sipjakiLabel: "nilai_kontrak",
      dataType: "BigInt / Numerik",
      transform: (v) => formatRupiah(v),
      description: "Nilai kontrak final termasuk PPN"
    },
    {
      key: "status",
      label: "Status Paket",
      sipjakiLabel: "status_paket",
      dataType: "Enum",
      allowedValues: ["Tender", "Pelaksanaan", "Selesai", "Putus Kontrak"],
      description: "Status progres pengadaan dan fisik"
    },
    {
      key: "contractType",
      label: "Jenis Kontrak",
      sipjakiLabel: "jenis_kontrak",
      dataType: "Enum",
      allowedValues: ["Pengadaan Barang", "Konstruksi", "Konsultansi"],
      description: "Klasifikasi pengadaan jasa konstruksi"
    },
    {
      key: "contractChar",
      label: "Karakteristik Kontrak",
      sipjakiLabel: "karakteristik_kontrak",
      dataType: "Enum",
      allowedValues: ["Lump Sum", "Harga Satuan", "Gabungan", "Kontrak Payung"],
      description: "Karakteristik pembayaran kontrak"
    },
    {
      key: "startDate",
      label: "Tanggal Mulai (SPMK)",
      sipjakiLabel: "tanggal_mulai",
      dataType: "Date (YYYY-MM-DD)",
      description: "Tanggal Surat Perintah Mulai Kerja"
    },
    {
      key: "endDate",
      label: "Tanggal Selesai (PHO)",
      sipjakiLabel: "tanggal_selesai",
      dataType: "Date (YYYY-MM-DD)",
      description: "Tanggal serah terima pekerjaan pertama"
    },
    {
      key: "physProgress",
      label: "Progress Fisik (%)",
      sipjakiLabel: "progress_fisik",
      dataType: "Decimal (0.00 - 100.00)",
      description: "Persentase realisasi fisik lapangan"
    },
    {
      key: "physMonth",
      label: "Bulan Progres Fisik",
      sipjakiLabel: "bulan_progress_fisik",
      dataType: "Enum",
      allowedValues: ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"],
      description: "Bulan pelaporan capaian fisik"
    },
    {
      key: "finProgress",
      label: "Progress Keuangan (%)",
      sipjakiLabel: "progress_keuangan",
      dataType: "Decimal (0.00 - 100.00)",
      description: "Persentase realisasi penyerapan anggaran"
    },
    {
      key: "finMonth",
      label: "Bulan Progres Keuangan",
      sipjakiLabel: "bulan_progress_keuangan",
      dataType: "Enum",
      allowedValues: ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"],
      description: "Bulan pelaporan penyerapan keuangan"
    }
  ],
  importColumns: [
    { key: "fiscalYear", label: "Tahun Anggaran", required: true, example: "2026" },
    { key: "name", label: "Nama Pekerjaan", required: true, example: "Pembangunan Jembatan Gantung Desa Karang Asem" },
    { key: "source", label: "Sumber Dana", required: true, example: "APBD" },
    { key: "owner", label: "Pengguna Jasa", required: true, example: "DPU Kab. Bogor" },
    { key: "contractor", label: "Nama Penyedia", required: true, example: "PT. Graha Cipta Prima" },
    { key: "nib", label: "NIB Penyedia", required: true, example: "1234567890123" },
    { key: "contractValue", label: "Nilai Kontrak (Rp)", required: true, example: "2450000000" },
    { key: "status", label: "Status Paket", required: true, example: "Pelaksanaan" },
    { key: "contractType", label: "Jenis Kontrak", required: false, example: "Konstruksi" },
    { key: "contractChar", label: "Karakteristik Kontrak", required: false, example: "Harga Satuan" },
    { key: "startDate", label: "Tanggal Mulai", required: false, example: "2026-04-01" },
    { key: "endDate", label: "Tanggal Selesai", required: false, example: "2026-11-30" },
    { key: "physProgress", label: "Progress Fisik (%)", required: false, example: "35" },
    { key: "physMonth", label: "Bulan Progres Fisik", required: false, example: "April" },
    { key: "finProgress", label: "Progress Keuangan (%)", required: false, example: "30" },
    { key: "finMonth", label: "Bulan Progres Keuangan", required: false, example: "April" }
  ],
  sampleRows: [
    {
      fiscalYear: 2026,
      name: "Pembangunan Jembatan Gantung Desa Karang Asem",
      source: "APBD",
      owner: "DPU Kab. Bogor",
      contractor: "PT. Graha Cipta Prima",
      nib: "1234567890123",
      contractValue: 2450000000,
      status: "Pelaksanaan",
      contractType: "Konstruksi",
      contractChar: "Harga Satuan",
      startDate: "2026-04-01",
      endDate: "2026-11-30",
      physProgress: 35,
      physMonth: "April",
      finProgress: 30,
      finMonth: "April"
    },
    {
      fiscalYear: 2026,
      name: "Rehabilitasi Saluran Sekunder Cileungsi Hulu",
      source: "DAK",
      owner: "DPU Kab. Bogor",
      contractor: "CV. Tirta Mandiri Jaya",
      nib: "2345678901234",
      contractValue: 1250000000,
      status: "Pelaksanaan",
      contractType: "Konstruksi",
      contractChar: "Lump Sum",
      startDate: "2026-03-15",
      endDate: "2026-09-15",
      physProgress: 52,
      physMonth: "April",
      finProgress: 45,
      finMonth: "April"
    }
  ],
  dictionaryItems: [
    {
      field: "tahun_anggaran",
      label: "Tahun Anggaran",
      type: "Integer",
      description: "Tahun pelaksanaan proyek (e.g. 2026)"
    },
    {
      field: "nama_pekerjaan",
      label: "Nama Pekerjaan",
      type: "String (max 255)",
      description: "Nama paket pekerjaan sesuai kontrak/RUP"
    },
    {
      field: "sumber_dana",
      label: "Sumber Dana",
      type: "Enum",
      description: "Pilihan sumber pendanaan proyek",
      allowedValues: ["APBD", "DAK", "Banprov", "APBN", "Lainnya"]
    },
    {
      field: "pengguna_jasa",
      label: "Pengguna Jasa",
      type: "String",
      description: "Nama OPD / Pemilik Pekerjaan"
    },
    {
      field: "nama_penyedia",
      label: "Nama Penyedia",
      type: "String",
      description: "Nama kontraktor pelaksana"
    },
    {
      field: "nib_penyedia",
      label: "NIB Penyedia",
      type: "String (13 digit)",
      description: "Nomor Induk Berusaha OSS RBA (harus 13 digit numerik)"
    },
    {
      field: "nilai_kontrak",
      label: "Nilai Kontrak (Rp)",
      type: "BigInt",
      description: "Nilai kontrak final termasuk PPN dalam satuan Rupiah (angka bulat)"
    },
    {
      field: "status_paket",
      label: "Status Paket",
      type: "Enum",
      description: "Tahapan pekerjaan saat ini",
      allowedValues: ["Tender", "Pelaksanaan", "Selesai", "Putus Kontrak"]
    }
  ]
};

// ==========================================
// 2. TEMPLATE: PELAPORAN KECELAKAAN KERJA K3
// ==========================================
export const TEMPLATE_KECELAKAAN: SipjakiTemplate = {
  id: "kecelakaan",
  moduleName: "Pelaporan Kecelakaan Kerja K3",
  exportFileName: "Data_Kecelakaan_K3_SIPJAKI_Kab_Bogor",
  sheetName: "DATA KECELAKAAN",
  enumValidation: {
    source: ["APBD Kab. Bogor", "APBD Prov", "APBN", "Swasta"],
    severity: ["Luka Ringan", "Luka Berat", "Meninggal Dunia", "Nir Korban"]
  },
  columns: [
    {
      key: "projectName",
      label: "Nama Pekerjaan Proyek",
      sipjakiLabel: "nama_pekerjaan",
      dataType: "String",
      description: "Nama proyek tempat insiden terjadi"
    },
    {
      key: "contractor",
      label: "Perusahaan Penyedia (BUJK)",
      sipjakiLabel: "perusahaan_penyedia",
      dataType: "String",
      description: "Nama kontraktor / BUJK pelaksana"
    },
    {
      key: "district",
      label: "Kecamatan / Wilayah",
      sipjakiLabel: "lokasi_wilayah",
      dataType: "String",
      description: "Kecamatan lokasi kejadian"
    },
    {
      key: "locationDetail",
      label: "Detail Lokasi Kejadian",
      sipjakiLabel: "lokasi_kejadian",
      dataType: "Text",
      description: "STA proyek atau alamat detail lokasi kejadian"
    },
    {
      key: "date",
      label: "Tanggal Kejadian",
      sipjakiLabel: "tanggal_kejadian",
      dataType: "Date (YYYY-MM-DD)",
      description: "Tanggal insiden"
    },
    {
      key: "time",
      label: "Waktu Kejadian",
      sipjakiLabel: "waktu_kejadian",
      dataType: "Time (HH:mm)",
      description: "Jam kejadian insiden"
    },
    {
      key: "incidentType",
      label: "Jenis Insiden",
      sipjakiLabel: "jenis_insiden",
      dataType: "String",
      description: "Kategori kecelakaan kerja"
    },
    {
      key: "severity",
      label: "Tingkat Keparahan Korban",
      sipjakiLabel: "dampak_kerugian",
      dataType: "Enum",
      allowedValues: ["Luka Ringan", "Luka Berat", "Meninggal Dunia", "Nir Korban"],
      description: "Tingkat cedera dan dampak"
    },
    {
      key: "victimName",
      label: "Nama Korban & Usia",
      sipjakiLabel: "data_korban",
      dataType: "String",
      description: "Nama lengkap dan umur korban"
    },
    {
      key: "chronology",
      label: "Kronologi Kejadian",
      sipjakiLabel: "kronologi",
      dataType: "Text",
      description: "Penjelasan kronologi lengkap alur insiden"
    },
    {
      key: "correctiveAction",
      label: "Tindakan Penanganan",
      sipjakiLabel: "tindakan_penanganan",
      dataType: "Text",
      description: "Pertolongan pertama, evakuasi medis, dan perbaikan metode"
    },
    {
      key: "status",
      label: "Status Investigasi",
      sipjakiLabel: "status_penyelidikan",
      dataType: "String",
      description: "Proses investigasi K3"
    },
    {
      key: "sipjakiRef",
      label: "Nomor Referensi SIPJAKI",
      sipjakiLabel: "no_referensi_sipjaki",
      dataType: "String",
      description: "Kode bukti catat dari sistem SIPJAKI"
    }
  ],
  importColumns: [
    { key: "projectName", label: "Nama Pekerjaan Proyek", required: true, example: "Rekonstruksi Jalan Raya Cibinong - Citeureup" },
    { key: "contractor", label: "Perusahaan Penyedia", required: true, example: "PT Bangun Jaya Konstruksi" },
    { key: "date", label: "Tanggal Kejadian", required: true, example: "2026-05-14" },
    { key: "time", label: "Waktu Kejadian", required: false, example: "14:30" },
    { key: "district", label: "Kecamatan", required: true, example: "Cibinong" },
    { key: "locationDetail", label: "Detail Lokasi Kejadian", required: false, example: "STA 04+250 Depan Pasar Citeureup" },
    { key: "incidentType", label: "Jenis Insiden", required: true, example: "Tertimpa Material / Benda Jatuh" },
    { key: "severity", label: "Tingkat Keparahan", required: true, example: "Luka Ringan" },
    { key: "victimName", label: "Nama Korban", required: false, example: "Sutrisno (34 th)" },
    { key: "chronology", label: "Kronologi", required: true, example: "Sling crane berguncang saat unloading besi beton." },
    { key: "correctiveAction", label: "Tindakan Penanganan", required: true, example: "Korban dirawat di RSUD Cibinong dan dilakukan evaluasi SOP crane." }
  ],
  sampleRows: [
    {
      projectName: "Rekonstruksi Jalan Raya Cibinong - Citeureup",
      contractor: "PT Bangun Jaya Konstruksi",
      district: "Cibinong",
      locationDetail: "STA 04+250 Depan Pasar Citeureup",
      date: "2026-05-14",
      time: "14:30",
      incidentType: "Tertimpa Material / Benda Jatuh",
      severity: "Luka Ringan",
      victimName: "Sutrisno (34 th)",
      chronology: "Saat dilakukan unloading besi tulangan menggunakan mobil crane, sling mengalami guncangan dan menyenggol pekerja.",
      correctiveAction: "Pekerja segera dibawa ke RSUD Cibinong. Dilakukan toolbox meeting ulang mengenai zona aman radius crane.",
      status: "Selesai (Investigasi Ditutup)",
      sipjakiRef: "SIPJAKI-K3-2026-0491"
    }
  ],
  dictionaryItems: [
    {
      field: "nama_pekerjaan",
      label: "Nama Pekerjaan Proyek",
      type: "String",
      description: "Nama proyek konstruksi tempat terjadinya insiden"
    },
    {
      field: "perusahaan_penyedia",
      label: "Perusahaan Penyedia",
      type: "String",
      description: "Nama BUJK pelaksana konstruksi"
    },
    {
      field: "dampak_kerugian",
      label: "Tingkat Keparahan",
      type: "Enum",
      description: "Kategori dampak keselamatan korban",
      allowedValues: ["Luka Ringan", "Luka Berat", "Meninggal Dunia", "Nir Korban"]
    },
    {
      field: "kronologi",
      label: "Kronologi",
      type: "Text",
      description: "Deskripsi runtutan insiden kecelakaan"
    },
    {
      field: "tindakan_penanganan",
      label: "Tindakan Penanganan",
      type: "Text",
      description: "Langkah pertolongan pertama, evakuasi, dan jaminan BPJS Ketenagakerjaan"
    }
  ]
};

// ==========================================
// 3. TEMPLATE: BADAN USAHA JASA KONSTRUKSI (BUJK)
// ==========================================
export const TEMPLATE_BUJK: SipjakiTemplate = {
  id: "bujk",
  moduleName: "Data Badan Usaha Jasa Konstruksi (BUJK)",
  exportFileName: "Data_BUJK_Kab_Bogor_SIPJAKI",
  sheetName: "DATA BUJK",
  enumValidation: {
    type: ["PT", "CV", "Firma", "Koperasi", "Perorangan"],
    qualification: ["Kecil", "Menengah", "Besar", "Spesialis", "K", "M", "B"],
    status: ["Aktif", "Menunggu Verifikasi", "Masa Tenggang", "Dibekukan"]
  },
  columns: [
    {
      key: "name",
      label: "Nama Badan Usaha",
      sipjakiLabel: "nama_bujk",
      dataType: "String",
      description: "Nama resmi perusahaan sesuai akta pendirian"
    },
    {
      key: "type",
      label: "Bentuk Badan Usaha",
      sipjakiLabel: "bentuk_usaha",
      dataType: "Enum",
      allowedValues: ["PT", "CV", "Firma", "Koperasi", "Perorangan"],
      description: "Bentuk badan hukum"
    },
    {
      key: "nib",
      label: "Nomor Induk Berusaha (NIB)",
      sipjakiLabel: "nib",
      dataType: "String (13 digit)",
      description: "Nomor Induk Berusaha OSS RBA"
    },
    {
      key: "npwp",
      label: "NPWP Perusahaan",
      sipjakiLabel: "npwp",
      dataType: "String",
      description: "Nomor Pokok Wajib Pajak 15/16 digit"
    },
    {
      key: "qualification",
      label: "Kualifikasi BUJK",
      sipjakiLabel: "kualifikasi",
      dataType: "Enum",
      allowedValues: ["Kecil", "Menengah", "Besar"],
      description: "Kualifikasi permodalan & kemampuan usaha"
    },
    {
      key: "leader",
      label: "Penanggung Jawab / Direktur",
      sipjakiLabel: "penanggung_jawab",
      dataType: "String",
      description: "Nama pimpinan perusahaan"
    },
    {
      key: "district",
      label: "Kecamatan Domisili",
      sipjakiLabel: "kecamatan",
      dataType: "String",
      description: "Kecamatan kantor operasional di Kab. Bogor"
    },
    {
      key: "address",
      label: "Alamat Kantor",
      sipjakiLabel: "alamat_kantor",
      dataType: "Text",
      description: "Alamat lengkap perusahaan"
    },
    {
      key: "phone",
      label: "No. Telepon / WhatsApp",
      sipjakiLabel: "no_kontak",
      dataType: "String",
      description: "Nomor kontak resmi perusahaan"
    },
    {
      key: "email",
      label: "Alamat Email",
      sipjakiLabel: "email",
      dataType: "Email",
      description: "Email resmi korespondensi"
    },
    {
      key: "sbuCount",
      label: "Jumlah SBU Aktif",
      sipjakiLabel: "jumlah_sbu",
      dataType: "Integer",
      description: "Jumlah Sertifikat Badan Usaha yang terdaftar"
    },
    {
      key: "sbuExpiry",
      label: "Masa Berlaku SBU",
      sipjakiLabel: "kadaluarsa_sbu",
      dataType: "Date (YYYY-MM-DD)",
      description: "Batas akhir masa berlaku SBU terdekat"
    },
    {
      key: "status",
      label: "Status Kepatuhan",
      sipjakiLabel: "status_operasional",
      dataType: "Enum",
      allowedValues: ["Aktif", "Menunggu Verifikasi", "Masa Tenggang", "Dibekukan"],
      description: "Status keaktifan izin berusaha"
    }
  ],
  importColumns: [
    { key: "name", label: "Nama Badan Usaha", required: true, example: "PT Bangun Jaya Konstruksi" },
    { key: "type", label: "Bentuk Usaha", required: true, example: "PT" },
    { key: "nib", label: "NIB (13 digit)", required: true, example: "1234567890123" },
    { key: "npwp", label: "NPWP Perusahaan", required: true, example: "01.234.567.8-012.000" },
    { key: "qualification", label: "Kualifikasi", required: true, example: "Besar" },
    { key: "leader", label: "Penanggung Jawab", required: false, example: "Ir. Ahmad Suryadi" },
    { key: "district", label: "Kecamatan", required: true, example: "Cibinong" },
    { key: "address", label: "Alamat Kantor", required: false, example: "Jl. Raya Bogor No. 123" },
    { key: "phone", label: "No. Kontak", required: false, example: "081234567890" },
    { key: "email", label: "Email", required: false, example: "info@bangunjaya.co.id" },
    { key: "sbuCount", label: "Jumlah SBU", required: false, example: "3" },
    { key: "sbuExpiry", label: "Masa Berlaku SBU", required: false, example: "2027-06-15" },
    { key: "status", label: "Status", required: false, example: "Aktif" }
  ],
  sampleRows: [
    {
      name: "PT Bangun Jaya Konstruksi",
      type: "PT",
      nib: "1234567890123",
      npwp: "01.234.567.8-012.000",
      qualification: "Besar",
      leader: "Ir. Ahmad Suryadi",
      district: "Cibinong",
      address: "Jl. Raya Bogor No. 123, Cibinong",
      phone: "081234567890",
      email: "info@bangunjaya.co.id",
      sbuCount: 3,
      sbuExpiry: "2027-06-15",
      status: "Aktif"
    }
  ],
  dictionaryItems: [
    {
      field: "nama_bujk",
      label: "Nama Badan Usaha",
      type: "String",
      description: "Nama perusahaan BUJK terdaftar"
    },
    {
      field: "nib",
      label: "NIB",
      type: "String (13 digit)",
      description: "Nomor Induk Berusaha pada OSS-RBA (tepat 13 angka)"
    },
    {
      field: "kualifikasi",
      label: "Kualifikasi",
      type: "Enum",
      description: "Tingkatan modal dan klasifikasi usaha",
      allowedValues: ["Kecil", "Menengah", "Besar"]
    },
    {
      field: "status_operasional",
      label: "Status Kepatuhan",
      type: "Enum",
      description: "Status legalitas SBU",
      allowedValues: ["Aktif", "Menunggu Verifikasi", "Masa Tenggang", "Dibekukan"]
    }
  ]
};

// ==========================================
// 4. TEMPLATE: PELATIHAN & TKK SIPJAKI
// ==========================================
export const TEMPLATE_PELATIHAN: SipjakiTemplate = {
  id: "pelatihan",
  moduleName: "Pelatihan & Sertifikasi Tenaga Kerja Konstruksi",
  exportFileName: "Data_Pelatihan_TKK_SIPJAKI_Kab_Bogor",
  sheetName: "DATA PELATIHAN",
  enumValidation: {
    status: ["Rencana", "Berjalan", "Selesai"],
    skkLevel: [
      "Jenjang 1-2 (Operator/Tukang)",
      "Jenjang 3-4 (Teknisi Muda)",
      "Jenjang 5 (Teknisi/Analis)",
      "Jenjang 6 (Teknisi Ahli)",
      "Jenjang 7 (Ahli Muda)",
      "Jenjang 8 (Ahli Madya)",
      "Jenjang 9 (Ahli Utama)"
    ]
  },
  columns: [
    {
      key: "title",
      label: "Nama Kegiatan Pelatihan",
      sipjakiLabel: "nama_kegiatan",
      dataType: "String",
      description: "Judul kegiatan bimtek / sertifikasi TKK"
    },
    {
      key: "category",
      label: "Kategori Bidang",
      sipjakiLabel: "kategori_keahlian",
      dataType: "String",
      description: "Bidang keilmuan (K3, Tenaga Terampil, Pengawas, dll.)"
    },
    {
      key: "skkLevel",
      label: "Jenjang Kualifikasi SKK",
      sipjakiLabel: "jenjang_skk",
      dataType: "Enum",
      allowedValues: [
        "Jenjang 1-2 (Operator/Tukang)",
        "Jenjang 3-4 (Teknisi Muda)",
        "Jenjang 5 (Teknisi/Analis)",
        "Jenjang 6 (Teknisi Ahli)",
        "Jenjang 7 (Ahli Muda)",
        "Jenjang 8 (Ahli Madya)",
        "Jenjang 9 (Ahli Utama)"
      ],
      description: "Jenjang SKK sesuai Permen PUPR"
    },
    {
      key: "batch",
      label: "Gelombang / Angkatan",
      sipjakiLabel: "angkatan",
      dataType: "String",
      description: "Angkatan dan tahun pelaksanaan"
    },
    {
      key: "startDate",
      label: "Tanggal Mulai",
      sipjakiLabel: "tanggal_mulai",
      dataType: "Date (YYYY-MM-DD)",
      description: "Tanggal pembukaan pelatihan"
    },
    {
      key: "endDate",
      label: "Tanggal Selesai",
      sipjakiLabel: "tanggal_selesai",
      dataType: "Date (YYYY-MM-DD)",
      description: "Tanggal penutupan pelatihan"
    },
    {
      key: "location",
      label: "Lokasi Pelaksanaan",
      sipjakiLabel: "lokasi_kegiatan",
      dataType: "String",
      description: "Tempat penyelenggaraan pelatihan"
    },
    {
      key: "quota",
      label: "Target Kuota Peserta",
      sipjakiLabel: "kuota_peserta",
      dataType: "Integer",
      description: "Kapasitas kuota peserta"
    },
    {
      key: "registered",
      label: "Peserta Terdaftar",
      sipjakiLabel: "peserta_terdaftar",
      dataType: "Integer",
      description: "Jumlah peserta yang hadir mengikuti"
    },
    {
      key: "passed",
      label: "Peserta Lulus / Kompeten",
      sipjakiLabel: "peserta_lulus",
      dataType: "Integer",
      description: "Jumlah peserta yang dinyatakan kompeten"
    },
    {
      key: "status",
      label: "Status Kegiatan",
      sipjakiLabel: "status_pelatihan",
      dataType: "Enum",
      allowedValues: ["Rencana", "Berjalan", "Selesai"],
      description: "Status tahapan kegiatan saat ini"
    },
    {
      key: "organizer",
      label: "Penyelenggara / Mitra Asosiasi",
      sipjakiLabel: "mitra_penyelenggara",
      dataType: "String",
      description: "LSP / Balai Jasa Konstruksi / Asosiasi mitra"
    }
  ],
  importColumns: [
    { key: "title", label: "Nama Kegiatan Pelatihan", required: true, example: "Bimtek SMKK Petugas K3" },
    { key: "category", label: "Kategori Bidang", required: true, example: "K3 Konstruksi" },
    { key: "skkLevel", label: "Jenjang SKK", required: true, example: "Jenjang 5 (Teknisi/Analis)" },
    { key: "batch", label: "Gelombang", required: false, example: "Angkatan I / 2026" },
    { key: "startDate", label: "Tanggal Mulai", required: true, example: "2026-04-10" },
    { key: "endDate", label: "Tanggal Selesai", required: true, example: "2026-04-14" },
    { key: "location", label: "Lokasi", required: true, example: "Auditorium DPU Kab. Bogor" },
    { key: "quota", label: "Kuota Peserta", required: true, example: "40" },
    { key: "registered", label: "Peserta Terdaftar", required: false, example: "40" },
    { key: "passed", label: "Peserta Lulus", required: false, example: "38" },
    { key: "status", label: "Status", required: false, example: "Selesai" },
    { key: "organizer", label: "Penyelenggara / Mitra", required: false, example: "DPU Kab. Bogor & Balai Jakon Wilayah III" }
  ],
  sampleRows: [
    {
      title: "Bimtek SMKK (Sistem Manajemen Keselamatan Konstruksi) Petugas K3",
      category: "K3 Konstruksi",
      skkLevel: "Jenjang 5 (Teknisi/Analis)",
      batch: "Angkatan I / 2026",
      startDate: "2026-04-10",
      endDate: "2026-04-14",
      location: "Auditorium Dinas PU Kab. Bogor",
      quota: 40,
      registered: 40,
      passed: 38,
      status: "Selesai",
      organizer: "Bidang Jasa Konstruksi DPU bekerjasama dengan Balai Jasa Konstruksi Wilayah III"
    }
  ],
  dictionaryItems: [
    {
      field: "nama_kegiatan",
      label: "Nama Kegiatan",
      type: "String",
      description: "Nama resmi pelatihan / sertifikasi"
    },
    {
      field: "jenjang_skk",
      label: "Jenjang SKK",
      type: "Enum",
      description: "Level jenjang sertifikat kompetensi (Jenjang 1 s/d 9)",
      allowedValues: ["Jenjang 1-2 (Operator/Tukang)", "Jenjang 3-4 (Teknisi Muda)", "Jenjang 5 (Teknisi/Analis)", "Jenjang 6 (Teknisi Ahli)", "Jenjang 7 (Ahli Muda)", "Jenjang 8 (Ahli Madya)", "Jenjang 9 (Ahli Utama)"]
    },
    {
      field: "peserta_lulus",
      label: "Peserta Lulus",
      type: "Integer",
      description: "Jumlah peserta yang dinyatakan kompeten dan diterbitkan SKK"
    }
  ]
};

// ==========================================
// 5. TEMPLATE: PELAKSANAAN AUDIT SIMAK
// ==========================================
export const TEMPLATE_PELAKSANAAN: SipjakiTemplate = {
  id: "pelaksanaan-simak",
  moduleName: "Hasil Audit SIMAK Pengawasan Jakon",
  exportFileName: "Hasil_Audit_SIMAK_Kab_Bogor_SIPJAKI",
  sheetName: "DATA AUDIT SIMAK",
  enumValidation: {
    tertibType: ["tertib-usaha", "tertib-penyelenggaraan", "tertib-pemanfaatan"],
    kategoriHasil: ["Tertib", "Kurang Tertib", "Tidak Tertib"],
    statusVerifikasi: ["Draft", "Terverifikasi", "Ditolak"]
  },
  columns: [
    {
      key: "simakCode",
      label: "Kode Instrumen SIMAK",
      sipjakiLabel: "kode_simak",
      dataType: "String",
      description: "Kode formulir SIMAK Permen PUPR 1/2023 (e.g. SIMAK 1a1, SIMAK 2c)"
    },
    {
      key: "namaObjek",
      label: "Nama Objek Pengawasan",
      sipjakiLabel: "objek_pengawasan",
      dataType: "String",
      description: "Nama proyek fisik, BUJK, atau bangunan publik yang diaudit"
    },
    {
      key: "badanUsaha",
      label: "Badan Usaha / Pengelola",
      sipjakiLabel: "nama_badan_usaha",
      dataType: "String",
      description: "Nama perusahaan penyedia atau dinas pengelola"
    },
    {
      key: "lokasi",
      label: "Lokasi Kecamatan",
      sipjakiLabel: "lokasi_inspeksi",
      dataType: "String",
      description: "Kecamatan lokasi pelaksanaan audit"
    },
    {
      key: "tanggalAudit",
      label: "Tanggal Inspeksi Lapangan",
      sipjakiLabel: "tanggal_inspeksi",
      dataType: "Date (YYYY-MM-DD)",
      description: "Waktu pelaksanaan uji petik / audit lapangan"
    },
    {
      key: "pengawas",
      label: "Petugas / Auditor Jakon",
      sipjakiLabel: "nama_auditor",
      dataType: "String",
      description: "Nama tim pengawas pembina jasa konstruksi"
    },
    {
      key: "skorTertib",
      label: "Skor Kepatuhan (0-100)",
      sipjakiLabel: "skor_kepatuhan",
      dataType: "Integer (0-100)",
      description: "Skor indeks kepatuhan hasil isian instrumen SIMAK"
    },
    {
      key: "kategoriHasil",
      label: "Predikat Hasil Audit",
      sipjakiLabel: "kategori_hasil",
      dataType: "Enum",
      allowedValues: ["Tertib", "Kurang Tertib", "Tidak Tertib"],
      description: "Kesimpulan tingkat kepatuhan regulasi"
    },
    {
      key: "statusVerifikasi",
      label: "Status Verifikasi BAP",
      sipjakiLabel: "status_bap",
      dataType: "Enum",
      allowedValues: ["Draft", "Terverifikasi", "Ditolak"],
      description: "Status pengesahan Berita Acara Pemeriksaan"
    },
    {
      key: "dokumenBAP",
      label: "Nomor / Berkas Berita Acara",
      sipjakiLabel: "dokumen_bap",
      dataType: "String",
      description: "Nama file atau nomor registrasi BAP resmi"
    }
  ],
  documentFields: [
    { key: "dokumenBAP", label: "Berita Acara Pemeriksaan (BAP)", accept: ".pdf", maxSizeMb: 5, required: true }
  ],
  importColumns: [
    { key: "simakCode", label: "Kode SIMAK", required: true, example: "SIMAK 1a1" },
    { key: "namaObjek", label: "Objek Pengawasan", required: true, example: "Audit Kelayakan NIB & SBU Konstruksi" },
    { key: "badanUsaha", label: "Badan Usaha / Pelaksana", required: true, example: "PT. Pakuan Graha Konstruksi" },
    { key: "lokasi", label: "Lokasi Kecamatan", required: true, example: "Cibinong" },
    { key: "tanggalAudit", label: "Tanggal Audit", required: true, example: "2026-03-12" },
    { key: "pengawas", label: "Auditor Pengawas", required: false, example: "Ir. Hendra Setiawan, S.T." },
    { key: "skorTertib", label: "Skor Kepatuhan", required: true, example: "92" },
    { key: "kategoriHasil", label: "Hasil Audit", required: true, example: "Tertib" },
    { key: "statusVerifikasi", label: "Status BAP", required: false, example: "Terverifikasi" }
  ],
  sampleRows: [
    {
      simakCode: "SIMAK 1a1",
      namaObjek: "Audit Kelayakan NIB & SBU Konstruksi",
      badanUsaha: "PT. Pakuan Graha Konstruksi",
      lokasi: "Kecamatan Cibinong",
      tanggalAudit: "2026-03-12",
      pengawas: "Ir. Hendra Setiawan, S.T.",
      skorTertib: 92,
      kategoriHasil: "Tertib",
      statusVerifikasi: "Terverifikasi",
      dokumenBAP: "BAP_SIMAK_1a1_PakuanGraha.pdf"
    }
  ],
  dictionaryItems: [
    {
      field: "kode_simak",
      label: "Kode SIMAK",
      type: "String",
      description: "Kode instrumen SIMAK (1a1, 1a2, 1b, 2a, 2b, 2c, 3a, dll.)"
    },
    {
      field: "skor_kepatuhan",
      label: "Skor Kepatuhan",
      type: "Integer (0-100)",
      description: "Persentase kepatuhan indikator SIMAK"
    },
    {
      field: "kategori_hasil",
      label: "Predikat Hasil",
      type: "Enum",
      description: "Hasil penilaian akhir",
      allowedValues: ["Tertib", "Kurang Tertib", "Tidak Tertib"]
    }
  ]
};

// ==========================================
// 5b. PENGAWASAN SIMAK 2 (TERTIB PENYELENGGARAAN - STANDAR SIPJAKI)
// ==========================================
export const TEMPLATE_PELAKSANAAN_SIMAK2: SipjakiTemplate = {
  id: "pelaksanaan-simak2",
  moduleName: "Pengawasan Tertib Penyelenggaraan SIMAK 2 (Standar SIPJAKI)",
  exportFileName: "Pengawasan_SIMAK2_Tertib_Penyelenggaraan_Kab_Bogor_SIPJAKI",
  sheetName: "SIMAK 2 PENYELENGGARAAN",
  enumValidation: {
    statusKepatuhan: ["Patuh", "Tidak Patuh"],
    statusVerifikasi: ["Draft", "Terverifikasi", "Ditolak"]
  },
  columns: [
    {
      key: "namaProyek",
      label: "Nama Proyek",
      sipjakiLabel: "nama_proyek",
      dataType: "String",
      description: "Nama paket pekerjaan konstruksi yang diawasi"
    },
    {
      key: "nilaiProyek",
      label: "Nilai Proyek",
      sipjakiLabel: "nilai_proyek",
      dataType: "Number",
      description: "Nilai kontrak pekerjaan konstruksi dalam Rupiah"
    },
    {
      key: "nomorPerjanjian",
      label: "Nomor Perjanjian",
      sipjakiLabel: "nomor_perjanjian",
      dataType: "String",
      description: "Nomor SPK / Surat Perjanjian Kontrak"
    },
    {
      key: "waktuPelaksanaan",
      label: "Waktu Pelaksanaan",
      sipjakiLabel: "waktu_pelaksanaan",
      dataType: "String",
      description: "Jangka waktu pelaksanaan kontrak pekerjaan"
    },
    {
      key: "penyediaJasa",
      label: "Penyedia Jasa",
      sipjakiLabel: "penyedia_jasa",
      dataType: "String",
      description: "Nama kontraktor / penyedia jasa pelaksana proyek"
    },
    {
      key: "namaPemilikPekerjaan",
      label: "Nama Pemilik Pekerjaan",
      sipjakiLabel: "nama_pemilik_pekerjaan",
      dataType: "String",
      description: "Pengguna Jasa / PPK / Dinas Penyelenggara"
    },
    {
      key: "waktuPengawasan",
      label: "Waktu Pengawasan",
      sipjakiLabel: "waktu_pengawasan",
      dataType: "Date (YYYY-MM-DD)",
      description: "Tanggal inspeksi pengawasan lapangan oleh Tim Pembina Jakon"
    },
    {
      key: "propinsi",
      label: "Propinsi",
      sipjakiLabel: "propinsi",
      dataType: "String",
      description: "Provinsi lokasi pengawasan (Default: Jawa Barat)"
    },
    {
      key: "kabKota",
      label: "Kab/Kota",
      sipjakiLabel: "kab_kota",
      dataType: "String",
      description: "Kabupaten/Kota (Default: Kabupaten Bogor)"
    },
    {
      key: "statusKepatuhan",
      label: "Status Kepatuhan",
      sipjakiLabel: "status_kepatuhan",
      dataType: "Enum",
      allowedValues: ["Patuh", "Tidak Patuh"],
      description: "Hasil evaluasi kepatuhan SIMAK 2 (Patuh / Tidak Patuh)"
    },
    {
      key: "dokumen",
      label: "Dokumen",
      sipjakiLabel: "dokumen",
      dataType: "String",
      description: "Nama file dokumen hasil pengawasan PDF"
    },
    {
      key: "statusVerifikasi",
      label: "Status",
      sipjakiLabel: "status",
      dataType: "Enum",
      allowedValues: ["Draft", "Terverifikasi", "Ditolak"],
      description: "Status validasi dokumen hasil pengawasan"
    }
  ],
  documentFields: [
    { key: "dokumen", label: "Dokumen Pengawasan SIMAK 2", accept: ".pdf", maxSizeMb: 10, required: true }
  ],
  importColumns: [
    { key: "namaProyek", label: "Nama Proyek", required: true, example: "Peningkatan Jalan Poros Bojonggede - Kemang" },
    { key: "nilaiProyek", label: "Nilai Proyek", required: true, example: "14850000000" },
    { key: "nomorPerjanjian", label: "Nomor Perjanjian", required: true, example: "602.1/045/SPK-KTR/DPUPR/2026" },
    { key: "waktuPelaksanaan", label: "Waktu Pelaksanaan", required: true, example: "180 Hari Kalender" },
    { key: "penyediaJasa", label: "Penyedia Jasa", required: true, example: "PT. Samudra Beton Persada" },
    { key: "namaPemilikPekerjaan", label: "Nama Pemilik Pekerjaan", required: true, example: "Dinas PUPR Kab. Bogor / PPK Bidang Jalan" },
    { key: "waktuPengawasan", label: "Waktu Pengawasan", required: true, example: "2026-03-26" },
    { key: "propinsi", label: "Propinsi", required: false, example: "Jawa Barat" },
    { key: "kabKota", label: "Kab/Kota", required: false, example: "Kabupaten Bogor" },
    { key: "statusKepatuhan", label: "Status Kepatuhan", required: true, example: "Patuh" },
    { key: "dokumen", label: "Dokumen", required: false, example: "Dokumen_SIMAK2_JalanBomang.pdf" },
    { key: "statusVerifikasi", label: "Status", required: false, example: "Terverifikasi" }
  ],
  sampleRows: [
    {
      namaProyek: "Peningkatan Jalan Poros Bojonggede - Kemang (Jl. Bomang)",
      nilaiProyek: 14850000000,
      nomorPerjanjian: "602.1/045/SPK-KTR/DPUPR/2026",
      waktuPelaksanaan: "180 Hari Kalender",
      penyediaJasa: "PT. Samudra Beton Persada",
      namaPemilikPekerjaan: "Dinas PUPR Kab. Bogor / PPK Bidang Jalan",
      waktuPengawasan: "2026-03-26",
      propinsi: "Jawa Barat",
      kabKota: "Kabupaten Bogor",
      statusKepatuhan: "Patuh",
      dokumen: "Dokumen_SIMAK2_JalanBomang.pdf",
      statusVerifikasi: "Terverifikasi"
    }
  ],
  dictionaryItems: [
    {
      field: "nama_proyek",
      label: "Nama Proyek",
      type: "String",
      description: "Nama paket pekerjaan konstruksi yang diawasi (Standar SIPJAKI SIMAK 2)"
    },
    {
      field: "nilai_proyek",
      label: "Nilai Proyek",
      type: "Number",
      description: "Nilai kontrak pekerjaan konstruksi dalam Rupiah"
    },
    {
      field: "nomor_perjanjian",
      label: "Nomor Perjanjian",
      type: "String",
      description: "Nomor SPK / Surat Perjanjian Kontrak"
    },
    {
      field: "waktu_pelaksanaan",
      label: "Waktu Pelaksanaan",
      type: "String",
      description: "Durasi hari kalender pelaksanaan pekerjaan"
    },
    {
      field: "penyedia_jasa",
      label: "Penyedia Jasa",
      type: "String",
      description: "Nama kontraktor / penyedia jasa"
    },
    {
      field: "nama_pemilik_pekerjaan",
      label: "Nama Pemilik Pekerjaan",
      type: "String",
      description: "PPK / Instansi Pengguna Jasa"
    },
    {
      field: "waktu_pengawasan",
      label: "Waktu Pengawasan",
      type: "Date",
      description: "Tanggal kegiatan pengawasan lapangan"
    },
    {
      field: "status_kepatuhan",
      label: "Status Kepatuhan",
      type: "Enum",
      description: "Evaluasi kepatuhan teknis pengawasan (Patuh / Tidak Patuh)",
      allowedValues: ["Patuh", "Tidak Patuh"]
    }
  ]
};

// ==========================================
// 5c. PENGAWASAN SIMAK 3 (TERTIB PEMANFAATAN - STANDAR SIPJAKI)
// ==========================================
export const TEMPLATE_PELAKSANAAN_SIMAK3: SipjakiTemplate = {
  id: "pelaksanaan-simak3",
  moduleName: "Pengawasan Tertib Pemanfaatan SIMAK 3 (Standar SIPJAKI)",
  exportFileName: "Pengawasan_SIMAK3_Tertib_Pemanfaatan_Kab_Bogor_SIPJAKI",
  sheetName: "SIMAK 3 PEMANFAATAN",
  enumValidation: {
    statusKepatuhan: ["Patuh", "Tidak Patuh"],
    statusVerifikasi: ["Draft", "Terverifikasi", "Ditolak"]
  },
  columns: [
    {
      key: "namaBangunan",
      label: "Nama Bangunan",
      sipjakiLabel: "nama_bangunan",
      dataType: "String",
      description: "Nama gedung atau infrastruktur terbangun yang diawasi"
    },
    {
      key: "lokasi",
      label: "Lokasi",
      sipjakiLabel: "lokasi",
      dataType: "String",
      description: "Alamat fisik atau titik lokasi bangunan/infrastruktur"
    },
    {
      key: "namaPemilik",
      label: "Nama Pemilik",
      sipjakiLabel: "nama_pemilik",
      dataType: "String",
      description: "Entitas pemilik aset gedung atau infrastruktur"
    },
    {
      key: "namaPengelola",
      label: "Nama Pengelola",
      sipjakiLabel: "nama_pengelola",
      dataType: "String",
      description: "Unit / badan / operator pengelola pemeliharaan dan perawatan"
    },
    {
      key: "waktuPengawasan",
      label: "Waktu Pengawasan",
      sipjakiLabel: "waktu_pengawasan",
      dataType: "Date (YYYY-MM-DD)",
      description: "Tanggal inspeksi kelaikan dan pemeliharaan lapangan"
    },
    {
      key: "propinsi",
      label: "Propinsi",
      sipjakiLabel: "propinsi",
      dataType: "String",
      description: "Provinsi lokasi pengawasan (Default: Jawa Barat)"
    },
    {
      key: "kabKota",
      label: "Kab/Kota",
      sipjakiLabel: "kab_kota",
      dataType: "String",
      description: "Kabupaten/Kota (Default: Kabupaten Bogor)"
    },
    {
      key: "statusKepatuhan",
      label: "Status Kepatuhan",
      sipjakiLabel: "status_kepatuhan",
      dataType: "Enum",
      allowedValues: ["Patuh", "Tidak Patuh"],
      description: "Hasil evaluasi kepatuhan SIMAK 3 (Patuh / Tidak Patuh)"
    },
    {
      key: "dokumen",
      label: "Dokumen",
      sipjakiLabel: "dokumen",
      dataType: "String",
      description: "Nama berkas dokumen BAP pengawasan PDF"
    },
    {
      key: "statusVerifikasi",
      label: "Status",
      sipjakiLabel: "status",
      dataType: "Enum",
      allowedValues: ["Draft", "Terverifikasi", "Ditolak"],
      description: "Status validasi dokumen hasil pengawasan"
    }
  ],
  documentFields: [
    { key: "dokumen", label: "Dokumen Pengawasan SIMAK 3", accept: ".pdf", maxSizeMb: 10, required: true }
  ],
  importColumns: [
    { key: "namaBangunan", label: "Nama Bangunan", required: true, example: "Gedung RSUD Leuwiliang" },
    { key: "lokasi", label: "Lokasi", required: true, example: "Jl. Raya Cibeber No. 1, Leuwiliang" },
    { key: "namaPemilik", label: "Nama Pemilik", required: true, example: "Pemerintah Kabupaten Bogor / BPKAD" },
    { key: "namaPengelola", label: "Nama Pengelola", required: true, example: "Dinas Kesehatan / Manajemen RSUD" },
    { key: "waktuPengawasan", label: "Waktu Pengawasan", required: true, example: "2026-03-28" },
    { key: "propinsi", label: "Propinsi", required: false, example: "Jawa Barat" },
    { key: "kabKota", label: "Kab/Kota", required: false, example: "Kabupaten Bogor" },
    { key: "statusKepatuhan", label: "Status Kepatuhan", required: true, example: "Patuh" },
    { key: "dokumen", label: "Dokumen", required: false, example: "BAP_SIMAK3_RSUD_Leuwiliang.pdf" },
    { key: "statusVerifikasi", label: "Status", required: false, example: "Terverifikasi" }
  ],
  sampleRows: [
    {
      namaBangunan: "Gedung Rawat Inap Terpadu 5 Lantai RSUD Leuwiliang",
      lokasi: "Jl. Raya Cibeber No. 1, Leuwiliang",
      namaPemilik: "Pemerintah Kabupaten Bogor / BPKAD",
      namaPengelola: "Dinas Kesehatan / Manajemen RSUD",
      waktuPengawasan: "2026-03-28",
      propinsi: "Jawa Barat",
      kabKota: "Kabupaten Bogor",
      statusKepatuhan: "Patuh",
      dokumen: "BAP_SIMAK3_RSUD_Leuwiliang.pdf",
      statusVerifikasi: "Terverifikasi"
    },
    {
      namaBangunan: "Stadion Utama Pakansari Cibinong",
      lokasi: "Jl. Kolonel Edy Yoso Martadipura, Pakansari, Cibinong",
      namaPemilik: "Pemerintah Kabupaten Bogor / BPKAD",
      namaPengelola: "Dispora Kab. Bogor",
      waktuPengawasan: "2026-03-24",
      propinsi: "Jawa Barat",
      kabKota: "Kabupaten Bogor",
      statusKepatuhan: "Patuh",
      dokumen: "BAP_SIMAK3_StadionPakansari.pdf",
      statusVerifikasi: "Terverifikasi"
    }
  ],
  dictionaryItems: [
    {
      field: "nama_bangunan",
      label: "Nama Bangunan",
      type: "String",
      description: "Nama gedung atau infrastruktur terbangun yang diawasi (Standar SIPJAKI SIMAK 3)"
    },
    {
      field: "lokasi",
      label: "Lokasi",
      type: "String",
      description: "Alamat fisik atau wilayah letak objek bangunan"
    },
    {
      field: "nama_pemilik",
      label: "Nama Pemilik",
      type: "String",
      description: "Pemilik aset gedung / infrastruktur"
    },
    {
      field: "nama_pengelola",
      label: "Nama Pengelola",
      type: "String",
      description: "Unit / pengelola pemeliharaan gedung"
    },
    {
      field: "waktu_pengawasan",
      label: "Waktu Pengawasan",
      type: "Date",
      description: "Tanggal kegiatan pengawasan lapangan SIMAK 3"
    },
    {
      field: "status_kepatuhan",
      label: "Status Kepatuhan",
      type: "Enum",
      description: "Evaluasi kepatuhan pemanfaatan dan kelaikan fungsi (Patuh / Tidak Patuh)",
      allowedValues: ["Patuh", "Tidak Patuh"]
    }
  ]
};

// ==========================================
// 6. TEMPLATE: REKOMENDASI & TINDAK LANJUT
// ==========================================
export const TEMPLATE_REKOMENDASI: SipjakiTemplate = {
  id: "rekomendasi",
  moduleName: "Rekomendasi Pembinaan & Tindak Lanjut",
  exportFileName: "Data_Rekomendasi_Pengawasan_SIPJAKI",
  sheetName: "DATA REKOMENDASI",
  enumValidation: {
    tingkatUrgensi: ["Ringan", "Sedang", "Tinggi", "Kritis"],
    statusTindakLanjut: ["Menunggu Respons", "Dalam Proses", "Selesai Diverifikasi", "Melewati Batas Waktu"]
  },
  columns: [
    {
      key: "nomorSurat",
      label: "Nomor Surat Rekomendasi",
      sipjakiLabel: "nomor_surat_rekomendasi",
      dataType: "String",
      description: "Nomor surat dinas instruksi tindak lanjut pembinaan"
    },
    {
      key: "badanUsahaAtauObjek",
      label: "Badan Usaha / Objek Proyek",
      sipjakiLabel: "entitas_terperiksa",
      dataType: "String",
      description: "Pihak yang menerima surat rekomendasi perbaikan"
    },
    {
      key: "temuanUtama",
      label: "Uraian Temuan Ketidaktertiban",
      sipjakiLabel: "uraian_temuan",
      dataType: "Text",
      description: "Fakta ketidaksesuaian yang ditemukan saat audit lapangan"
    },
    {
      key: "butirRekomendasi",
      label: "Instruksi Perbaikan Teknis",
      sipjakiLabel: "butir_instruksi_perbaikan",
      dataType: "Text",
      description: "Langkah konkrit yang wajib dipenuhi oleh penyedia/pemilik"
    },
    {
      key: "tingkatUrgensi",
      label: "Tingkat Urgensi",
      sipjakiLabel: "tingkat_urgensi",
      dataType: "Enum",
      allowedValues: ["Ringan", "Sedang", "Tinggi", "Kritis"],
      description: "Tingkat risiko keselamatan atau kontraktual"
    },
    {
      key: "batasWaktu",
      label: "Batas Waktu Pemenuhan (Deadline)",
      sipjakiLabel: "batas_waktu_tindak_lanjut",
      dataType: "Date (YYYY-MM-DD)",
      description: "Tenggat waktu penyampaian bukti tindak lanjut perbaikan"
    },
    {
      key: "statusTindakLanjut",
      label: "Status Kepatuhan Rekomendasi",
      sipjakiLabel: "status_penyelesaian",
      dataType: "Enum",
      allowedValues: ["Menunggu Respons", "Dalam Proses", "Selesai Diverifikasi", "Melewati Batas Waktu"],
      description: "Status pemenuhan instruksi perbaikan"
    },
    {
      key: "picTindakLanjut",
      label: "PIC / Tim Verifikator Jakon",
      sipjakiLabel: "petugas_verifikator",
      dataType: "String",
      description: "Nama petugas pembina yang memvalidasi bukti tindak lanjut"
    }
  ],
  importColumns: [
    { key: "nomorSurat", label: "Nomor Surat", required: true, example: "600.1.2/142/DPU-JAKON/2026" },
    { key: "badanUsahaAtauObjek", label: "Badan Usaha / Objek", required: true, example: "CV. Baraya Cipta Mandiri" },
    { key: "temuanUtama", label: "Uraian Temuan", required: true, example: "4 orang tukang belum memiliki SKK." },
    { key: "butirRekomendasi", label: "Instruksi Perbaikan", required: true, example: "Ikutkan tenaga kerja dalam sertifikasi SKK." },
    { key: "tingkatUrgensi", label: "Tingkat Urgensi", required: true, example: "Sedang" },
    { key: "batasWaktu", label: "Batas Waktu", required: true, example: "2026-04-18" },
    { key: "statusTindakLanjut", label: "Status", required: false, example: "Dalam Proses" },
    { key: "picTindakLanjut", label: "PIC Verifikator", required: false, example: "Ir. Hendra Setiawan, S.T." }
  ],
  sampleRows: [
    {
      nomorSurat: "600.1.2/142/DPU-JAKON/2026",
      badanUsahaAtauObjek: "CV. Baraya Cipta Mandiri",
      temuanUtama: "4 orang tukang pasang bata dan juru ukur belum memiliki sertifikat SKK aktif.",
      butirRekomendasi: "Wajib mengikutsertakan tenaga kerja dalam program fasilitasi sertifikasi TKK DPU Kab. Bogor TA 2026.",
      tingkatUrgensi: "Sedang",
      batasWaktu: "2026-04-18",
      statusTindakLanjut: "Dalam Proses",
      picTindakLanjut: "Ir. Hendra Setiawan, S.T."
    }
  ],
  dictionaryItems: [
    {
      field: "nomor_surat_rekomendasi",
      label: "Nomor Surat Rekomendasi",
      type: "String",
      description: "Nomor registrasi surat dinas rekomendasi"
    },
    {
      field: "tingkat_urgensi",
      label: "Tingkat Urgensi",
      type: "Enum",
      description: "Skala prioritas penanganan temuan",
      allowedValues: ["Ringan", "Sedang", "Tinggi", "Kritis"]
    },
    {
      field: "status_penyelesaian",
      label: "Status Kepatuhan",
      type: "Enum",
      description: "Status verifikasi tindak lanjut",
      allowedValues: ["Menunggu Respons", "Dalam Proses", "Selesai Diverifikasi", "Melewati Batas Waktu"]
    }
  ]
};

// ==========================================
// 7. TEMPLATE: LAPORAN PELATIHAN / BA
// ==========================================
export const TEMPLATE_LAPORAN_PELATIHAN: SipjakiTemplate = {
  id: "laporan-pelatihan",
  moduleName: "Laporan Pelatihan & Sertifikasi TKK",
  exportFileName: "Laporan_Pelatihan_TKK_SIPJAKI",
  sheetName: "LAPORAN PELATIHAN",
  enumValidation: {
    status: ["Terverifikasi", "Menunggu Verifikasi", "Ditolak"]
  },
  columns: [
    { key: "nomorLaporan", label: "Nomor Berita Acara", sipjakiLabel: "nomor_ba", dataType: "String", description: "Nomor resmi BA hasil uji sertifikasi" },
    { key: "namaKegiatan", label: "Nama Program Sertifikasi", sipjakiLabel: "nama_kegiatan", dataType: "String", description: "Nama program fasilitasi/uji kompetensi" },
    { key: "tanggalSelesai", label: "Tanggal Pelaksanaan", sipjakiLabel: "tanggal_selesai", dataType: "Date (YYYY-MM-DD)", description: "Tanggal berakhirnya pelaksanaan uji" },
    { key: "jumlahLulusan", label: "Jumlah Lulusan", sipjakiLabel: "jumlah_lulusan", dataType: "Integer", description: "Jumlah peserta yang dinyatakan kompeten" },
    { key: "lembagaSertifikasi", label: "Lembaga Sertifikasi / LSP", sipjakiLabel: "lembaga_sertifikasi", dataType: "String", description: "Nama LSP terlisensi BNSP pelaksana uji" },
    { key: "dokumenBa", label: "Berkas Berita Acara (BA)", sipjakiLabel: "dokumen_ba", dataType: "String", description: "Nama file berkas BA kelulusan" },
    { key: "status", label: "Status Verifikasi", sipjakiLabel: "status_verifikasi", dataType: "Enum", allowedValues: ["Terverifikasi", "Menunggu Verifikasi", "Ditolak"], description: "Status pengesahan laporan" }
  ],
  documentFields: [
    { key: "dokumenBa", label: "Berita Acara Kelulusan (BA)", accept: ".pdf", maxSizeMb: 5, required: true }
  ],
  importColumns: [
    { key: "nomorLaporan", label: "Nomor Berita Acara", required: true, example: "029/BA-LSP-GATAKI/IX/2026" },
    { key: "namaKegiatan", label: "Nama Program Sertifikasi", required: true, example: "Uji Kompetensi Mandor Perkerasan Jalan Madya" },
    { key: "tanggalSelesai", label: "Tanggal Pelaksanaan", required: true, example: "2026-05-15" },
    { key: "jumlahLulusan", label: "Jumlah Lulusan", required: true, example: "45" },
    { key: "lembagaSertifikasi", label: "Lembaga LSP / Asesor", required: true, example: "LSP Gataki Karya Konstruksi" }
  ],
  sampleRows: [
    { nomorLaporan: "030/BA-LSP-GATAKI/X/2026", namaKegiatan: "Sertifikasi Juru Ukur Gedung Angkatan II", tanggalSelesai: "2026-05-20", jumlahLulusan: 35, lembagaSertifikasi: "LSP Astekindo Jawa Barat" },
    { nomorLaporan: "031/BA-LSP-K3/X/2026", namaKegiatan: "Bimtek & Uji Petugas K3 Konstruksi Batch III", tanggalSelesai: "2026-05-25", jumlahLulusan: 50, lembagaSertifikasi: "LSP Keselamatan Konstruksi Indonesia" }
  ],
  dictionaryItems: [
    { field: "nomor_ba", label: "Nomor Berita Acara", type: "String", description: "Nomor Berita Acara resmi dari LSP", example: "029/BA-LSP/IX/2026" },
    { field: "jumlah_lulusan", label: "Jumlah Lulusan", type: "Integer", description: "Jumlah peserta yang dinyatakan lulus uji kompetensi", example: "45" }
  ]
};

// ==========================================
// 8. TEMPLATE: PERENCANAAN SDM PENGAWAS
// ==========================================
export const TEMPLATE_PERENCANAAN_SDM: SipjakiTemplate = {
  id: "perencanaan-sdm",
  moduleName: "Perencanaan SDM Tim Pengawas Jakon",
  exportFileName: "Perencanaan_SDM_Pengawas_SIPJAKI",
  sheetName: "PERENCANAAN SDM",
  enumValidation: {
    status: ["Terverifikasi", "Menunggu Verifikasi", "Ditolak"]
  },
  columns: [
    { key: "namaTim", label: "Nama Tim Pengawas", sipjakiLabel: "nama_tim", dataType: "String", description: "Nama gugus tugas atau tim pengawas teknis" },
    { key: "wilayah", label: "Wilayah Penugasan", sipjakiLabel: "wilayah_tugas", dataType: "String", description: "Cakupan zona / kecamatan pengawasan" },
    { key: "jumlahSdm", label: "Jumlah SDM (Orang)", sipjakiLabel: "jumlah_personel", dataType: "Integer", description: "Kekuatan personel auditor/pengawas" },
    { key: "tahun", label: "Tahun Anggaran", sipjakiLabel: "tahun_anggaran", dataType: "Integer (YYYY)", description: "Tahun penugasan tim" },
    { key: "dokumen", label: "Dokumen Surat Tugas", sipjakiLabel: "dokumen_surat_tugas", dataType: "String", description: "Nama file dokumen surat tugas tim pengawas" },
    { key: "status", label: "Status Verifikasi", sipjakiLabel: "status_verifikasi", dataType: "Enum", allowedValues: ["Terverifikasi", "Menunggu Verifikasi", "Ditolak"], description: "Status legalitas penugasan tim" }
  ],
  documentFields: [
    { key: "dokumen", label: "Dokumen Surat Tugas (PDF)", accept: ".pdf", maxSizeMb: 5, required: true }
  ],
  importColumns: [
    { key: "namaTim", label: "Nama Tim Pengawas", required: true, example: "Tim Pengawas Wilayah I (Cibinong - Citeureup)" },
    { key: "wilayah", label: "Wilayah Penugasan", required: true, example: "Wilayah I - Cibinong & Citeureup" },
    { key: "jumlahSdm", label: "Jumlah SDM", required: true, example: "8" },
    { key: "tahun", label: "Tahun Anggaran", required: true, example: "2026" }
  ],
  sampleRows: [
    { namaTim: "Tim Pengawas Wilayah Barat (Leuwiliang dsk)", wilayah: "Bogor Barat", jumlahSdm: 6, tahun: "2026" },
    { namaTim: "Tim Pengawas Wilayah Timur (Cileungsi - Jonggol)", wilayah: "Bogor Timur", jumlahSdm: 7, tahun: "2026" }
  ],
  dictionaryItems: [
    { field: "nama_tim", label: "Nama Tim Pengawas", type: "String", description: "Nama resmi tim pengawas jakon", example: "Tim Pengawas Wilayah I" },
    { field: "jumlah_personel", label: "Jumlah Personel", type: "Integer", description: "Total anggota tim dalam SK", example: "8" }
  ]
};

// ==========================================
// 9. TEMPLATE: PERENCANAAN ANGGARAN
// ==========================================
export const TEMPLATE_PERENCANAAN_ANGGARAN: SipjakiTemplate = {
  id: "perencanaan-anggaran",
  moduleName: "Perencanaan Anggaran Pengawasan Jakon",
  exportFileName: "Perencanaan_Anggaran_Pengawasan_SIPJAKI",
  sheetName: "PERENCANAAN ANGGARAN",
  enumValidation: {
    sumberDana: ["APBD Kab. Bogor", "DAK Fisik", "Bantuan Keuangan Provinsi"],
    status: ["Disetujui", "Revisi", "Usulan"]
  },
  columns: [
    { key: "program", label: "Nama Program / Sub-Kegiatan", sipjakiLabel: "nama_subkegiatan", dataType: "String", description: "Uraian kegiatan pengawasan jakon" },
    { key: "paguAnggaran", label: "Pagu Anggaran (Rp)", sipjakiLabel: "pagu_anggaran", dataType: "BigInt / Numerik", transform: (v) => formatRupiah(v), description: "Alokasi pagu anggaran tahun berjalan" },
    { key: "realisasi", label: "Realisasi (Rp)", sipjakiLabel: "realisasi_anggaran", dataType: "BigInt / Numerik", transform: (v) => formatRupiah(v), description: "Penyerapan anggaran saat ini" },
    { key: "sumberDana", label: "Sumber Dana", sipjakiLabel: "sumber_dana", dataType: "Enum", allowedValues: ["APBD Kab. Bogor", "DAK Fisik", "Bantuan Keuangan Provinsi"], description: "Asal sumber pembiayaan" },
    { key: "tahun", label: "Tahun Anggaran", sipjakiLabel: "tahun_anggaran", dataType: "Integer (YYYY)", description: "Tahun penetapan RKA" },
    { key: "dokumenRka", label: "Dokumen RKA", sipjakiLabel: "dokumen_rka", dataType: "String", description: "Nama file berkas RKA / DPA" },
    { key: "status", label: "Status Usulan", sipjakiLabel: "status_usulan", dataType: "Enum", allowedValues: ["Disetujui", "Revisi", "Usulan"], description: "Status persetujuan penganggaran" }
  ],
  documentFields: [
    { key: "dokumenRka", label: "Dokumen RKA Anggaran (PDF)", accept: ".pdf", maxSizeMb: 5, required: true }
  ],
  importColumns: [
    { key: "program", label: "Nama Program / Kegiatan", required: true, example: "Pengawasan Tertib Usaha Jasa Konstruksi APBD 2026" },
    { key: "paguAnggaran", label: "Pagu Anggaran (Rp)", required: true, example: "150000000" },
    { key: "realisasi", label: "Realisasi Anggaran (Rp)", required: false, example: "0" },
    { key: "sumberDana", label: "Sumber Dana", required: true, example: "APBD Kab. Bogor" },
    { key: "tahun", label: "Tahun Anggaran", required: true, example: "2026" }
  ],
  sampleRows: [
    { program: "Audit Kelaikan Bangunan Gedung Publik Wilayah Cibinong", paguAnggaran: 125000000, realisasi: 45000000, sumberDana: "APBD Kab. Bogor", tahun: "2026" },
    { program: "Pengawasan Penerapan SMKK Paket Strategis Daerah", paguAnggaran: 180000000, realisasi: 0, sumberDana: "APBD Kab. Bogor", tahun: "2026" }
  ],
  dictionaryItems: [
    { field: "pagu_anggaran", label: "Pagu Anggaran", type: "BigInt", description: "Nominal pagu anggaran dalam rupiah", example: "150000000" },
    { field: "sumber_dana", label: "Sumber Dana", type: "Enum", description: "Sumber pendanaan kegiatan", example: "APBD Kab. Bogor" }
  ]
};

// ==========================================
// 10. TEMPLATE: PERENCANAAN TIMELINE
// ==========================================
export const TEMPLATE_PERENCANAAN_TIMELINE: SipjakiTemplate = {
  id: "perencanaan-timeline",
  moduleName: "Perencanaan Jadwal & Timeline Pengawasan",
  exportFileName: "Perencanaan_Timeline_Pengawasan_SIPJAKI",
  sheetName: "TIMELINE PENGAWASAN",
  enumValidation: {
    status: ["Terjadwal", "Berjalan", "Selesai"]
  },
  columns: [
    { key: "kegiatan", label: "Nama Kegiatan Pengawasan", sipjakiLabel: "nama_kegiatan", dataType: "String", description: "Rencana jadwal audit/pengawasan" },
    { key: "periode", label: "Periode Pelaksanaan", sipjakiLabel: "periode_waktu", dataType: "String", description: "Triwulan / rentang waktu" },
    { key: "bulanMulai", label: "Bulan Mulai", sipjakiLabel: "bulan_mulai", dataType: "String", description: "Bulan awal penugasan" },
    { key: "bulanSelesai", label: "Bulan Selesai", sipjakiLabel: "bulan_selesai", dataType: "String", description: "Bulan akhir penugasan" },
    { key: "targetBujk", label: "Target Objek (BUJK/Proyek)", sipjakiLabel: "target_objek", dataType: "Integer", description: "Sasaran jumlah entitas yang diawasi" },
    { key: "dokumenJadwal", label: "Dokumen KAK / Jadwal", sipjakiLabel: "dokumen_kak", dataType: "String", description: "Nama file berkas KAK jadwal" },
    { key: "status", label: "Status Pelaksanaan", sipjakiLabel: "status_timeline", dataType: "Enum", allowedValues: ["Terjadwal", "Berjalan", "Selesai"], description: "Status progres jadwal kegiatan" }
  ],
  documentFields: [
    { key: "dokumenJadwal", label: "Kerangka Jadwal / KAK (PDF)", accept: ".pdf", maxSizeMb: 5, required: true }
  ],
  importColumns: [
    { key: "kegiatan", label: "Nama Kegiatan Pengawasan", required: true, example: "Inspeksi Lapangan Tertib Usaha BUJK Menengah" },
    { key: "periode", label: "Periode", required: true, example: "Triwulan I (Jan - Mar 2026)" },
    { key: "bulanMulai", label: "Bulan Mulai", required: true, example: "Januari 2026" },
    { key: "bulanSelesai", label: "Bulan Selesai", required: true, example: "Maret 2026" },
    { key: "targetBujk", label: "Target Jumlah Objek", required: true, example: "25" }
  ],
  sampleRows: [
    { kegiatan: "Audit SIMAK Tertib Penyelenggaraan Proyek Jembatan", periode: "Triwulan II (Apr - Jun 2026)", bulanMulai: "April 2026", bulanSelesai: "Juni 2026", targetBujk: 15 },
    { kegiatan: "Inspeksi Tertib Pemanfaatan Gedung Stadion & RSUD", periode: "Triwulan III (Jul - Sep 2026)", bulanMulai: "Juli 2026", bulanSelesai: "September 2026", targetBujk: 10 }
  ],
  dictionaryItems: [
    { field: "target_objek", label: "Target Objek", type: "Integer", description: "Jumlah BUJK atau proyek sasaran", example: "25" }
  ]
};

// ==========================================
// 11. TEMPLATE: PERENCANAAN PELATIHAN
// ==========================================
export const TEMPLATE_PERENCANAAN_PELATIHAN: SipjakiTemplate = {
  id: "perencanaan-pelatihan",
  moduleName: "Perencanaan Program Pelatihan & SKK TKK",
  exportFileName: "Perencanaan_Pelatihan_TKK_SIPJAKI",
  sheetName: "PERENCANAAN PELATIHAN",
  enumValidation: {
    status: ["Terverifikasi", "Menunggu Verifikasi", "Ditolak"]
  },
  columns: [
    { key: "namaPaket", label: "Nama Program / Paket Pelatihan", sipjakiLabel: "nama_program", dataType: "String", description: "Judul kegiatan bimtek/uji sertifikasi" },
    { key: "tahun", label: "Tahun Anggaran", sipjakiLabel: "tahun_anggaran", dataType: "Integer (YYYY)", description: "Tahun penetapan program" },
    { key: "targetPeserta", label: "Target Peserta (Orang)", sipjakiLabel: "target_peserta", dataType: "Integer", description: "Kapasitas kuota peserta pelatihan" },
    { key: "anggaran", label: "Alokasi Anggaran (Rp)", sipjakiLabel: "alokasi_anggaran", dataType: "BigInt / Numerik", transform: (v) => formatRupiah(v), description: "Biaya pelaksanaan kegiatan" },
    { key: "jadwal", label: "Jadwal Pelaksanaan", sipjakiLabel: "jadwal_pelaksanaan", dataType: "String", description: "Rentang waktu perkiraan pelaksanaan" },
    { key: "dokumenKak", label: "Dokumen KAK", sipjakiLabel: "dokumen_kak", dataType: "String", description: "Nama file berkas KAK pelatihan" },
    { key: "status", label: "Status Verifikasi", sipjakiLabel: "status_verifikasi", dataType: "Enum", allowedValues: ["Terverifikasi", "Menunggu Verifikasi", "Ditolak"], description: "Status pengesahan rencana kerja" }
  ],
  documentFields: [
    { key: "dokumenKak", label: "Kerangka Acuan Kerja (KAK) PDF", accept: ".pdf", maxSizeMb: 5, required: true }
  ],
  importColumns: [
    { key: "namaPaket", label: "Nama Paket Pelatihan", required: true, example: "Pelatihan & Fasilitasi Uji Sertifikasi Mandor Terampil" },
    { key: "tahun", label: "Tahun Anggaran", required: true, example: "2026" },
    { key: "targetPeserta", label: "Target Peserta", required: true, example: "150" },
    { key: "anggaran", label: "Alokasi Anggaran (Rp)", required: true, example: "250000000" },
    { key: "jadwal", label: "Jadwal Pelaksanaan", required: true, example: "Mei - Agustus 2026" }
  ],
  sampleRows: [
    { namaPaket: "Pelatihan Pengawas Mutu Konstruksi Jalan & Jembatan", tahun: "2026", targetPeserta: 80, anggaran: 140000000, jadwal: "Juli - Agustus 2026" },
    { namaPaket: "Bimtek Digital Construction & Pengenalan BIM Tingkat Dasar", tahun: "2026", targetPeserta: 60, anggaran: 95000000, jadwal: "Agustus - September 2026" }
  ],
  dictionaryItems: [
    { field: "target_peserta", label: "Target Peserta", type: "Integer", description: "Kuota peserta target program", example: "150" },
    { field: "alokasi_anggaran", label: "Alokasi Anggaran", type: "BigInt", description: "Anggaran kegiatan dalam rupiah", example: "250000000" }
  ]
};

// ==========================================
// 12. TEMPLATE: REGULASI & KEBIJAKAN JAKON
// ==========================================
export const TEMPLATE_REGULASI: SipjakiTemplate = {
  id: "regulasi",
  moduleName: "Katalog Regulasi & Kebijakan Jasa Konstruksi",
  exportFileName: "Katalog_Regulasi_SIPJAKI_Kab_Bogor",
  sheetName: "REGULASI JAKON",
  enumValidation: {
    status: ["Berlaku", "Diubah", "Dicabut"]
  },
  columns: [
    { key: "category", label: "Kategori Regulasi", sipjakiLabel: "kategori_regulasi", dataType: "String", description: "Tingkatan/jenis peraturan perundangan" },
    { key: "number", label: "Nomor Regulasi", sipjakiLabel: "nomor_peraturan", dataType: "String", description: "Nomor registrasi peraturan" },
    { key: "year", label: "Tahun Penetapan", sipjakiLabel: "tahun_penetapan", dataType: "Integer (YYYY)", description: "Tahun peraturan diundangkan" },
    { key: "title", label: "Judul Peraturan", sipjakiLabel: "tentang_peraturan", dataType: "String", description: "Perihal isi peraturan jakon" },
    { key: "summary", label: "Ringkasan Kebijakan", sipjakiLabel: "ringkasan_materi", dataType: "String", description: "Intisari muatan aturan" },
    { key: "status", label: "Status Hukum", sipjakiLabel: "status_keberlakuan", dataType: "Enum", allowedValues: ["Berlaku", "Diubah", "Dicabut"], description: "Keabsahan hukum regulasi saat ini" },
    { key: "downloadUrl", label: "Berkas PDF Regulasi", sipjakiLabel: "berkas_regulasi", dataType: "String", description: "Nama atau tautan berkas dokumen resmi" }
  ],
  documentFields: [
    { key: "downloadUrl", label: "Salinan Berkas PDF Peraturan", accept: ".pdf", maxSizeMb: 10, required: true }
  ],
  importColumns: [
    { key: "category", label: "Kategori Regulasi", required: true, example: "Peraturan Menteri PUPR" },
    { key: "number", label: "Nomor Peraturan", required: true, example: "Nomor 1 Tahun 2023" },
    { key: "year", label: "Tahun Penetapan", required: true, example: "2023" },
    { key: "title", label: "Judul Peraturan", required: true, example: "Pedoman Pengawasan Penyelenggaraan Jasa Konstruksi" },
    { key: "summary", label: "Ringkasan Muatan", required: true, example: "Panduan teknis pengawasan tertib usaha, tertib penyelenggaraan, dan tertib pemanfaatan jakon di daerah." },
    { key: "status", label: "Status Keberlakuan", required: false, example: "Berlaku" }
  ],
  sampleRows: [
    { category: "Peraturan Daerah Kab. Bogor", number: "Nomor 4 Tahun 2024", year: 2024, title: "Penyelenggaraan Jasa Konstruksi di Kabupaten Bogor", summary: "Pengaturan pembinaan, sertifikasi TKK lokal, pengawasan kepatuhan BUJK, serta SMKK di Kabupaten Bogor.", status: "Berlaku" }
  ],
  dictionaryItems: [
    { field: "nomor_peraturan", label: "Nomor Peraturan", type: "String", description: "Nomor dan tahun peraturan", example: "Nomor 1 Tahun 2023" },
    { field: "status_keberlakuan", label: "Status Hukum", type: "Enum", description: "Status apakah masih berlaku", example: "Berlaku" }
  ]
};

// ==========================================
// REGISTRY TEMPLATE
// ==========================================
export const ALL_SIPJAKI_TEMPLATES: Record<string, SipjakiTemplate> = {
  "paket-pekerjaan": TEMPLATE_PAKET_PEKERJAAN,
  kecelakaan: TEMPLATE_KECELAKAAN,
  bujk: TEMPLATE_BUJK,
  pelatihan: TEMPLATE_PELATIHAN,
  "pelaksanaan-simak": TEMPLATE_PELAKSANAAN,
  "pelaksanaan-simak2": TEMPLATE_PELAKSANAAN_SIMAK2,
  "pelaksanaan-simak3": TEMPLATE_PELAKSANAAN_SIMAK3,
  rekomendasi: TEMPLATE_REKOMENDASI,
  "laporan-pelatihan": TEMPLATE_LAPORAN_PELATIHAN,
  "perencanaan-sdm": TEMPLATE_PERENCANAAN_SDM,
  "perencanaan-anggaran": TEMPLATE_PERENCANAAN_ANGGARAN,
  "perencanaan-timeline": TEMPLATE_PERENCANAAN_TIMELINE,
  "perencanaan-pelatihan": TEMPLATE_PERENCANAAN_PELATIHAN,
  regulasi: TEMPLATE_REGULASI
};

export function getSipjakiTemplate(id: string): SipjakiTemplate | undefined {
  return ALL_SIPJAKI_TEMPLATES[id];
}
