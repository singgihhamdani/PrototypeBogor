-- =============================================================================
-- MIGRATION 029: Pemisahan Struktur Master BUJK (bujk) & Rincian KBLI/SBU (bujk_sbu)
-- Menyelaraskan database PostgreSQL dengan struktur OSS-RBA / LPJK Excel
-- ("DATA BADAN USAHA DI KABUPATEN BOGOR.xlsx"):
--   1. public.bujk     : 1 baris per perusahaan (Unique berdasarkan nib)
--   2. public.bujk_sbu : Many-to-One ke public.bujk via bujk_id & nib
--      dengan deduplikasi eksak 5 kolom:
--      (nib, nomor_registrasi, kbli, judul_kbli, kode_subklasifikasi)
-- =============================================================================

-- 1. Tambahkan kolom Master OSS-RBA pada tabel public.bujk
ALTER TABLE public.bujk
  ADD COLUMN IF NOT EXISTS asosiasi TEXT,
  ADD COLUMN IF NOT EXISTS nama_pjbu VARCHAR(255),
  ADD COLUMN IF NOT EXISTS nama_pjtbu VARCHAR(255);

-- 2. Relaksasi constraint NOT NULL agar import Excel 17-kolom (tanpa NPWP/Kecamatan/Bentuk)
--    tetap dapat masuk tanpa harus menimpa/mengisi data dummy
ALTER TABLE public.bujk
  ALTER COLUMN npwp DROP NOT NULL,
  ALTER COLUMN kecamatan DROP NOT NULL,
  ALTER COLUMN bentuk_usaha DROP NOT NULL,
  ALTER COLUMN penanggung_jawab DROP NOT NULL,
  ALTER COLUMN alamat DROP NOT NULL;

ALTER TABLE public.bujk
  ALTER COLUMN jumlah_sbu SET DEFAULT 0;

-- 3. Perbarui CHECK constraint kualifikasi & bentuk_usaha secara aman
DO $$
DECLARE
  r RECORD;
BEGIN
  FOR r IN
    SELECT conname, pg_get_constraintdef(oid) AS condef
    FROM pg_constraint
    WHERE conrelid = 'public.bujk'::regclass
      AND contype = 'c'
  LOOP
    IF r.condef ILIKE '%kualifikasi%' OR r.condef ILIKE '%bentuk_usaha%' THEN
      EXECUTE format('ALTER TABLE public.bujk DROP CONSTRAINT IF EXISTS %I', r.conname);
    END IF;
  END LOOP;
END $$;

ALTER TABLE public.bujk
  ADD CONSTRAINT chk_bujk_kualifikasi
  CHECK (kualifikasi IN ('Besar', 'Menengah', 'Kecil', 'Spesialis', 'B', 'M', 'K'));

ALTER TABLE public.bujk
  ADD CONSTRAINT chk_bujk_bentuk_usaha
  CHECK (bentuk_usaha IS NULL OR bentuk_usaha IN ('PT', 'CV', 'Firma', 'Koperasi', 'Perorangan', '-'));

-- Pastikan NIB tetap memiliki constraint unik (diperlukan sebagai target FK bujk_sbu)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.bujk'::regclass
      AND (conname = 'uk_bujk_nib' OR conname = 'bujk_nib_key')
  ) THEN
    ALTER TABLE public.bujk ADD CONSTRAINT uk_bujk_nib UNIQUE (nib);
  END IF;
END $$;

-- 4. Sinkronkan nama_pjbu dari penanggung_jawab untuk data lama jika nama_pjbu masih kosong
UPDATE public.bujk
SET nama_pjbu = penanggung_jawab
WHERE nama_pjbu IS NULL AND penanggung_jawab IS NOT NULL;

-- 5. Buat tabel rincian KBLI & SBU: public.bujk_sbu
--    Menggunakan NOT NULL DEFAULT '' pada 5 kolom kunci deduplikasi agar NULL tidak memicu duplikat
CREATE TABLE IF NOT EXISTS public.bujk_sbu (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  bujk_id               VARCHAR(50) NOT NULL REFERENCES public.bujk(id) ON DELETE CASCADE,
  nib                   VARCHAR(30) NOT NULL REFERENCES public.bujk(nib) ON UPDATE CASCADE ON DELETE CASCADE,
  kbli                  VARCHAR(20) NOT NULL DEFAULT '',
  judul_kbli            TEXT NOT NULL DEFAULT '',
  nomor_registrasi      VARCHAR(100) NOT NULL DEFAULT '',
  kode_subklasifikasi   VARCHAR(30) NOT NULL DEFAULT '',
  subklasifikasi        TEXT NOT NULL DEFAULT '',
  kualifikasi           VARCHAR(30) NOT NULL DEFAULT 'K'
                        CHECK (kualifikasi IN ('K', 'M', 'B', 'Kecil', 'Menengah', 'Besar', 'Spesialis')),
  sifat                 VARCHAR(30) DEFAULT 'Umum',
  asosiasi              VARCHAR(120),
  nama_pjtbu            VARCHAR(255),
  nama_pjskbu           VARCHAR(255),
  nama_pjskbu_2         VARCHAR(255),
  tanggal_ditetapkan    DATE,
  tanggal_masa_berlaku  DATE,
  created_at            TIMESTAMPTZ DEFAULT NOW(),
  updated_at            TIMESTAMPTZ DEFAULT NOW(),
  CONSTRAINT uk_bujk_sbu_identity UNIQUE (nib, nomor_registrasi, kbli, judul_kbli, kode_subklasifikasi)
);

-- 6. Indeks performa query & filter
CREATE INDEX IF NOT EXISTS idx_bujk_sbu_bujk_id ON public.bujk_sbu(bujk_id);
CREATE INDEX IF NOT EXISTS idx_bujk_sbu_nib ON public.bujk_sbu(nib);
CREATE INDEX IF NOT EXISTS idx_bujk_sbu_masa_berlaku ON public.bujk_sbu(tanggal_masa_berlaku);
CREATE INDEX IF NOT EXISTS idx_bujk_sbu_kbli ON public.bujk_sbu(kbli);
CREATE INDEX IF NOT EXISTS idx_bujk_sbu_subklasifikasi ON public.bujk_sbu(kode_subklasifikasi);

-- 7. Trigger sinkronisasi otomatis ringkasan jumlah_sbu (aktif) pada public.bujk
CREATE OR REPLACE FUNCTION public.sync_bujk_sbu_summary()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  target_bujk_id VARCHAR(50);
  aktif_count INTEGER;
  max_expiry DATE;
BEGIN
  target_bujk_id := COALESCE(NEW.bujk_id, OLD.bujk_id);

  IF target_bujk_id IS NULL THEN
    RETURN COALESCE(NEW, OLD);
  END IF;

  SELECT
    COUNT(*) FILTER (WHERE tanggal_masa_berlaku IS NOT NULL AND tanggal_masa_berlaku >= CURRENT_DATE),
    COALESCE(
      MAX(tanggal_masa_berlaku) FILTER (WHERE tanggal_masa_berlaku >= CURRENT_DATE),
      MAX(tanggal_masa_berlaku)
    )
  INTO aktif_count, max_expiry
  FROM public.bujk_sbu
  WHERE bujk_id = target_bujk_id;

  UPDATE public.bujk
  SET
    jumlah_sbu = COALESCE(aktif_count, 0),
    tanggal_kedaluwarsa_sbu = COALESCE(max_expiry, tanggal_kedaluwarsa_sbu),
    updated_at = NOW()
  WHERE id = target_bujk_id;

  RETURN COALESCE(NEW, OLD);
END;
$$;

DROP TRIGGER IF EXISTS trg_sync_bujk_sbu_summary ON public.bujk_sbu;
CREATE TRIGGER trg_sync_bujk_sbu_summary
  AFTER INSERT OR UPDATE OR DELETE ON public.bujk_sbu
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_bujk_sbu_summary();

-- 8. View statistik real-time SBU Aktif vs Kedaluwarsa per perusahaan
CREATE OR REPLACE VIEW public.v_bujk_sbu_stats AS
SELECT
  b.id AS bujk_id,
  b.nib,
  COUNT(s.id)::INTEGER AS total_sbu,
  COUNT(s.id) FILTER (WHERE s.tanggal_masa_berlaku IS NOT NULL AND s.tanggal_masa_berlaku >= CURRENT_DATE)::INTEGER AS sbu_aktif,
  COUNT(s.id) FILTER (WHERE s.tanggal_masa_berlaku IS NULL OR s.tanggal_masa_berlaku < CURRENT_DATE)::INTEGER AS sbu_kedaluwarsa,
  MIN(s.tanggal_masa_berlaku) FILTER (WHERE s.tanggal_masa_berlaku >= CURRENT_DATE) AS masa_berlaku_terdekat,
  MAX(s.tanggal_masa_berlaku) AS masa_berlaku_terjauh,
  ARRAY_REMOVE(ARRAY_AGG(DISTINCT NULLIF(TRIM(s.asosiasi), '')), NULL) AS asosiasi_list
FROM public.bujk b
LEFT JOIN public.bujk_sbu s ON s.bujk_id = b.id
GROUP BY b.id, b.nib;

-- 9. RLS Policies untuk bujk_sbu (konsisten dengan public.bujk pada migrasi 019)
ALTER TABLE public.bujk_sbu ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "bujk_sbu_demo_open_access" ON public.bujk_sbu;
CREATE POLICY "bujk_sbu_demo_open_access"
  ON public.bujk_sbu
  FOR ALL
  USING (true)
  WITH CHECK (true);

COMMENT ON TABLE public.bujk_sbu IS 'Rincian KBLI & Subklasifikasi SBU milik Badan Usaha Jasa Konstruksi (Many-to-One ke public.bujk).';
