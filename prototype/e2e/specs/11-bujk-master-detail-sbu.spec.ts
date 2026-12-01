import { test, expect } from '../fixtures/auth.fixture';
import * as XLSX from 'xlsx';
import * as fs from 'fs';
import * as path from 'path';

/**
 * Suite 11: Pemisahan Master BUJK (NIB) & Detail KBLI/SBU, Import Deduplikasi, dan Halaman Detail
 */
test.describe('Suite 11: Master BUJK vs Detail KBLI/SBU & Deduplikasi Excel OSS-RBA', () => {
  const tempDir = path.resolve(__dirname, '../fixtures/files/excel');
  const testExcelPath = path.join(tempDir, 'temp_bujk_oss_master_detail.xlsx');

  test.beforeAll(() => {
    if (!fs.existsSync(tempDir)) {
      fs.mkdirSync(tempDir, { recursive: true });
    }

    const headers = [
      'nama_bu',
      'nib',
      'kbli',
      'judul_kbli',
      'lokasi_usaha',
      'nomor_registrasi',
      'tanggal_ditetapkan',
      'tanggal_masa_berlaku',
      'asosiasi',
      'nama_pjbu',
      'nama_pjtbu',
      'nama_pjskbu',
      'nama_pjskbu_2',
      'kualifikasi',
      'kode_subklasifikasi',
      'subklasifikasi',
      'sifat',
    ];

    const rows = [
      // 1. Perusahaan A - SBU 1 (Aktif: 45742 -> 2025-03-26 s.d. 46837 -> 2028-03-25)
      [
        'PT CIPTA BINTAR TESTING',
        '9120009998881',
        41016,
        'Konstruksi Gedung Pendidikan',
        'KP. TEST BOGOR NO. 1',
        'F.1.01.BG.K.01.2025.9990001',
        45742,
        46837,
        'GAPENSI',
        'BUDI SANTOSO',
        'IR. HENDRO',
        'AHMAD FAUZI',
        '',
        'K',
        'BG006',
        'Konstruksi Gedung Pendidikan',
        'Umum',
      ],
      // 2. Duplikat eksak 5 kolom (harus disaring saat import)
      [
        'PT CIPTA BINTAR TESTING',
        '9120009998881',
        41016,
        'Konstruksi Gedung Pendidikan',
        'KP. TEST BOGOR NO. 1',
        'F.1.01.BG.K.01.2025.9990001',
        45742,
        46837,
        'GAPENSI',
        'BUDI SANTOSO',
        'IR. HENDRO',
        'AHMAD FAUZI',
        '',
        'K',
        'BG006',
        'Konstruksi Gedung Pendidikan',
        'Umum',
      ],
      // 3. Perusahaan A - SBU 2 (Aktif, Kualifikasi M, beda asosiasi & memiliki nama_pjskbu_2)
      [
        'PT CIPTA BINTAR TESTING',
        '9120009998881',
        71102,
        'Aktivitas Keinsinyuran Dan Konsultasi Teknis Ybdi',
        'KP. TEST BOGOR NO. 1',
        'F.3.01.RK.M.02.2025.9990002',
        45777,
        46872,
        'INKINDO',
        'BUDI SANTOSO',
        'IR. HENDRO',
        'YOGI ALEXTYO',
        'RINA SARI',
        'M',
        'RK003',
        'Jasa Rekayasa Pekerjaan Teknik Sipil Transportasi',
        'Umum',
      ],
      // 4. Perusahaan A - SBU 3 (Kedaluwarsa: 43831 -> 2020-01-01 s.d. 44926 -> 2022-12-31)
      [
        'PT CIPTA BINTAR TESTING',
        '9120009998881',
        42101,
        'Konstruksi Bangunan Sipil Jalan',
        'KP. TEST BOGOR NO. 1',
        'F.1.01.BS.K.01.2020.0001234',
        43831,
        44926,
        'GAPENSI',
        'BUDI SANTOSO',
        'IR. HENDRO',
        'SAMSUL HADI',
        '',
        'K',
        'BS001',
        'Konstruksi Bangunan Sipil Jalan',
        'Umum',
      ],
      // 5. Perusahaan B - Kualifikasi Spesialis
      [
        'PT SPESIALIS JAYA BOGOR',
        '9120009998882',
        43211,
        'Instalasi Listrik',
        'JL. PAJAJARAN NO. 88',
        'F.2.01.IN.S.01.2025.8880001',
        45742,
        46837,
        'INKINDO',
        'ANI WIJAYA',
        'IR. DODI',
        'DEDI KURNIAWAN',
        '',
        'Spesialis',
        'IN001',
        'Pekerjaan Instalasi Listrik',
        'Spesialis',
      ],
    ];

    const ws = XLSX.utils.aoa_to_sheet([headers, ...rows]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Sheet1');
    XLSX.writeFile(wb, testExcelPath);
  });

  test.afterAll(() => {
    if (fs.existsSync(testExcelPath)) {
      fs.unlinkSync(testExcelPath);
    }
  });

  test('11.1. Import Excel OSS-RBA 17 kolom, deduplikasi 5 kunci, SBU AKTIF dinamis, & Detail KBLI/SBU', async ({ superAdminPage }) => {
    // Stateful mock REST Supabase in-memory agar E2E terisolasi penuh dari DB live
    const bujkStore = new Map<string, any>();
    const sbuStore = new Map<string, any>();

    await superAdminPage.route('**/rest/v1/**', async (route) => {
      const req = route.request();
      const url = new URL(req.url());
      const table = url.pathname.split('/').pop() || '';
      const method = req.method();
      const accept = req.headers()['accept'] || '';
      const wantsObject = accept.includes('application/vnd.pgrst.object+json');

      if (table === 'bujk') {
        if (method === 'GET') {
          let list = Array.from(bujkStore.values());
          const idParam = url.searchParams.get('id');
          if (idParam?.startsWith('eq.')) {
            const targetId = idParam.slice(3);
            list = list.filter((r) => r.id === targetId);
          }
          if (wantsObject) {
            if (list.length === 0) {
              await route.fulfill({ status: 406, contentType: 'application/json', body: JSON.stringify({ code: 'PGRST116', message: 'Not found' }) });
            } else {
              await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(list[0]) });
            }
          } else {
            await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(list) });
          }
          return;
        }

        if (method === 'POST') {
          const body = JSON.parse(req.postData() || '[]');
          const arr = Array.isArray(body) ? body : [body];
          const saved = arr.map((item) => {
            const nib = String(item.nib || '').trim();
            const rec = { ...item, id: item.id || `BUJK-${nib}`, nib };
            bujkStore.set(nib, rec);
            return rec;
          });
          await route.fulfill({ status: 201, contentType: 'application/json', body: JSON.stringify(wantsObject ? saved[0] : saved) });
          return;
        }
      }

      if (table === 'bujk_sbu') {
        if (method === 'GET') {
          let list = Array.from(sbuStore.values());
          const orParam = url.searchParams.get('or');
          const idParam = url.searchParams.get('bujk_id');
          const nibParam = url.searchParams.get('nib');
          if (orParam) {
            const bMatch = orParam.match(/bujk_id\.eq\.([^,)]+)/);
            const nMatch = orParam.match(/nib\.eq\.([^,)]+)/);
            list = list.filter((s) => (bMatch && s.bujk_id === bMatch[1]) || (nMatch && s.nib === nMatch[1]));
          } else if (idParam?.startsWith('eq.')) {
            list = list.filter((s) => s.bujk_id === idParam.slice(3));
          } else if (nibParam?.startsWith('eq.')) {
            list = list.filter((s) => s.nib === nibParam.slice(3));
          }
          await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(list) });
          return;
        }

        if (method === 'POST') {
          const body = JSON.parse(req.postData() || '[]');
          const arr = Array.isArray(body) ? body : [body];
          const inserted: any[] = [];
          for (const item of arr) {
            const key = [item.nib, item.nomor_registrasi, item.kbli, item.judul_kbli, item.kode_subklasifikasi].join('||');
            if (!sbuStore.has(key)) {
              const rec = { ...item, id: item.id || `sbu-${sbuStore.size + 1}` };
              sbuStore.set(key, rec);
              inserted.push(rec);
            }
          }
          await route.fulfill({ status: 201, contentType: 'application/json', body: JSON.stringify(inserted) });
          return;
        }
      }

      if (table === 'paket_pekerjaan' && method === 'GET') {
        await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify([]) });
        return;
      }

      await route.continue();
    });

    await superAdminPage.goto('/bujk');
    await expect(superAdminPage.locator('h1')).toContainText('Master Data BUJK Kabupaten Bogor');

    // 1. Buka Modal Import Excel & Unggah file OSS-RBA 17 kolom
    await superAdminPage.getByRole('button', { name: /Import Excel/i }).click();
    const modal = superAdminPage.locator('[role="dialog"], .responsive-modal-container').first();
    await expect(modal).toBeVisible();

    const fileInput = modal.locator('input[type="file"]');
    await fileInput.setInputFiles(testExcelPath);

    // 2. Verifikasi ringkasan pemisahan & deduplikasi 5 kolom serta konversi serial date
    const dedupBanner = modal.getByTestId('bujk-oss-dedup-summary');
    await expect(dedupBanner).toBeVisible();
    await expect(dedupBanner).toContainText('2 Perusahaan Unik (NIB)');
    await expect(dedupBanner).toContainText('4 Rincian KBLI & SBU Unik');
    await expect(dedupBanner).toContainText('1 Baris Duplikat Identik Disaring');
    await expect(modal.locator('text=2025-03-26').first()).toBeVisible();

    // 3. Commit import
    const saveBtn = modal.getByRole('button', { name: /Simpan 2 BUJK & 4 Data SBU/i });
    await expect(saveBtn).toBeEnabled();
    await saveBtn.click();
    await expect(modal).not.toBeVisible({ timeout: 10000 });

    // Verifikasi banner feedback
    const feedbackBanner = superAdminPage.getByTestId('bujk-import-feedback');
    await expect(feedbackBanner).toBeVisible();
    await expect(feedbackBanner).toContainText('2 perusahaan unik (NIB)');
    await expect(feedbackBanner).toContainText('4 rincian KBLI/SBU unik');

    // 4. Verifikasi pada tabel utama: PT CIPTA BINTAR TESTING hanya 1 baris & SBU AKTIF = 2 SBU (1 kedaluwarsa tidak dihitung)
    const searchInput = superAdminPage.locator('input[placeholder*="Cari berdasarkan nama"]').first();
    await searchInput.fill('PT CIPTA BINTAR TESTING');

    const rows = superAdminPage.locator('table tbody tr');
    await expect(rows).toHaveCount(1);
    const companyRow = rows.first();
    await expect(companyRow).toContainText('9120009998881');
    await expect(companyRow).toContainText('Menengah'); // tertinggi antara K dan M
    await expect(companyRow).toContainText('2 SBU');
    await expect(companyRow).toContainText('dari 3 total SBU');

    // Cek filter kualifikasi Spesialis juga bekerja untuk perusahaan ke-2
    await searchInput.fill('');
    await superAdminPage.getByRole('button', { name: 'Spesialis', exact: true }).click();
    await expect(rows).toHaveCount(1);
    await expect(rows.first()).toContainText('PT SPESIALIS JAYA BOGOR');
    await superAdminPage.getByRole('button', { name: 'Semua', exact: true }).click();

    // 5. Buka halaman Detail > untuk PT CIPTA BINTAR TESTING
    await searchInput.fill('PT CIPTA BINTAR TESTING');
    await expect(rows).toHaveCount(1);
    await companyRow.locator('a:has-text("Detail")').click();
    await superAdminPage.waitForURL('**/bujk/**', { timeout: 10000 });

    // Verifikasi Bagian Atas (Header / Profil Perusahaan muncul 1x)
    const masterSection = superAdminPage.getByTestId('bujk-master-profile-section');
    await expect(masterSection).toBeVisible();
    await expect(masterSection).toContainText('PT CIPTA BINTAR TESTING');
    await expect(masterSection).toContainText('9120009998881');
    await expect(masterSection).toContainText('KP. TEST BOGOR NO. 1');
    await expect(masterSection).toContainText('BUDI SANTOSO');
    await expect(masterSection).toContainText('IR. HENDRO');
    await expect(masterSection).toContainText('GAPENSI');
    await expect(masterSection).toContainText('INKINDO');

    // Verifikasi Bagian Bawah (Daftar KBLI & SBU Dimiliki = 3 baris unik, tanpa mengulang profil perusahaan)
    const sbuSection = superAdminPage.getByTestId('bujk-sbu-section');
    await expect(sbuSection).toBeVisible();
    await expect(sbuSection).toContainText('3 Rincian');
    await expect(sbuSection).toContainText('2 Aktif');
    await expect(sbuSection).toContainText('1 Kedaluwarsa');

    const sbuRows = sbuSection.locator('tbody tr');
    await expect(sbuRows).toHaveCount(3);
    await expect(sbuSection).toContainText('41016');
    await expect(sbuSection).toContainText('BG006');
    await expect(sbuSection).toContainText('F.1.01.BG.K.01.2025.9990001');
    await expect(sbuSection).toContainText('71102');
    await expect(sbuSection).toContainText('RK003');
    await expect(sbuSection).toContainText('RINA SARI'); // nama_pjskbu_2 tampil
    await expect(sbuSection).toContainText('42101');
    await expect(sbuSection).toContainText('BS001');

    // Pastikan kolom master tidak diulang di dalam tabel rincian SBU
    const sbuTableText = await sbuSection.locator('table').innerText();
    expect(sbuTableText).not.toContain('KP. TEST BOGOR NO. 1');
    expect(sbuTableText).not.toContain('BUDI SANTOSO');
    expect(sbuTableText).not.toContain('IR. HENDRO');

    // Uji filter Kedaluwarsa di tabel rincian SBU
    await sbuSection.getByRole('button', { name: 'Kedaluwarsa', exact: true }).click();
    await expect(sbuRows).toHaveCount(1);
    await expect(sbuRows.first()).toContainText('42101');
    await expect(sbuRows.first()).toContainText('Kedaluwarsa');
  });
});
