import { test, expect } from '../fixtures/auth.fixture';

/**
 * Suite 10: Pengujian Fitur Multiple Select & Bulk Delete (SIJAKON)
 * Menguji tabel custom, DataTableView reusable, pengaman batch besar ("HAPUS"),
 * pencatatan audit log di Riwayat Data, serta kontrol akses RBAC (EKSEKUTIF).
 */
test.describe('Suite 10: Multiple Select & Bulk Delete', () => {
  test.beforeEach(async ({ superAdminPage }) => {
    // Pastikan pengujian hapus massal E2E tidak merusak data Supabase asli jika terkoneksi
    await superAdminPage.route('**/rest/v1/**', async (route) => {
      if (route.request().method() === 'DELETE') {
        await route.fulfill({ status: 204, body: '' });
      } else {
        await route.continue();
      }
    });
  });

  test('10.1. Paket Pekerjaan: seleksi baris, indeterminate, batal pilih, hapus massal & audit log', async ({ superAdminPage }) => {
    await superAdminPage.goto('/paket-pekerjaan');

    const rowCheckboxes = superAdminPage.locator('table tbody tr input[type="checkbox"]');
    await expect(rowCheckboxes.first()).toBeVisible({ timeout: 20000 });

    const totalBadgeText = await superAdminPage.locator('text=/Menampilkan \\d+ dari \\d+ paket terpilih/').innerText();
    const matchBefore = totalBadgeText.match(/dari (\d+) paket/);
    const initialTotal = matchBefore ? Number(matchBefore[1]) : 0;
    expect(initialTotal).toBeGreaterThanOrEqual(3);

    const headerCheckbox = superAdminPage.getByLabel('Pilih semua paket di halaman ini');
    await expect(headerCheckbox).toBeVisible();

    await rowCheckboxes.nth(0).check();
    await rowCheckboxes.nth(1).check();

    // Verifikasi BulkActionBar muncul & header checkbox berstatus indeterminate
    const bulkBar = superAdminPage.getByTestId('bulk-action-bar');
    await expect(bulkBar).toBeVisible();
    await expect(bulkBar).toContainText('2 paket pekerjaan terpilih');

    const isIndeterminate = await headerCheckbox.evaluate((el: HTMLInputElement) => el.indeterminate);
    expect(isIndeterminate).toBe(true);

    // Uji tombol Batal Pilih
    await bulkBar.getByRole('button', { name: /Batal Pilih/i }).click();
    await expect(bulkBar).not.toBeVisible();

    // Pilih ulang 2 baris lalu buka dialog konfirmasi hapus massal
    await rowCheckboxes.nth(0).check();
    await rowCheckboxes.nth(1).check();
    await expect(bulkBar).toBeVisible();

    await superAdminPage.getByTestId('bulk-delete-trigger').click();
    const dialog = superAdminPage.getByTestId('bulk-delete-dialog');
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText('Hapus 2 paket pekerjaan Terpilih?');

    // Tangani alert konfirmasi setelah hapus massal berhasil
    const alertPromise = superAdminPage.waitForEvent('dialog').then(async (d) => {
      expect(d.message()).toContain('2 paket pekerjaan terpilih berhasil dihapus');
      await d.accept();
    });

    await superAdminPage.getByTestId('bulk-delete-confirm-button').click();
    await alertPromise;

    await expect(dialog).not.toBeVisible();
    await expect(bulkBar).not.toBeVisible();
    await expect(superAdminPage.locator(`text=/dari ${initialTotal - 2} paket terpilih/`)).toBeVisible();

    // Verifikasi log audit tercatat di /pengaturan/riwayat-data
    await superAdminPage.goto('/pengaturan/riwayat-data');
    await expect(superAdminPage.locator('table')).toContainText('Hapus Data');
    await expect(superAdminPage.locator('table')).toContainText('2 Baris');
  });

  test('10.2. DataTableView Pengawasan SIMAK & Regulasi: seleksi halaman & proteksi ketik HAPUS (>= 5 item)', async ({ superAdminPage }) => {
    // 1. Uji DataTableView di Pelaksanaan Pengawasan SIMAK
    await superAdminPage.goto('/pengawasan/tertib-usaha/pelaksanaan');
    const simakCheckboxes = superAdminPage.locator('table tbody tr input[type="checkbox"]');
    await expect(simakCheckboxes.first()).toBeVisible({ timeout: 20000 });

    const simakTitle = await superAdminPage.locator('h3:has-text("Daftar Pengawasan Lapangan SIMAK 1")').innerText();
    const simakMatch = simakTitle.match(/\((\d+) Kegiatan\)/);
    const initialSimakTotal = simakMatch ? Number(simakMatch[1]) : 0;
    expect(initialSimakTotal).toBeGreaterThanOrEqual(2);

    await simakCheckboxes.nth(0).check();
    await simakCheckboxes.nth(1).check();

    const bulkBar = superAdminPage.getByTestId('bulk-action-bar');
    await expect(bulkBar).toContainText('2 catatan pengawasan terpilih');

    await superAdminPage.getByTestId('bulk-delete-trigger').click();
    const dialog = superAdminPage.getByTestId('bulk-delete-dialog');
    await expect(dialog).toBeVisible();

    const alertPromise = superAdminPage.waitForEvent('dialog').then(async (d) => {
      await d.accept();
    });
    await superAdminPage.getByTestId('bulk-delete-confirm-button').click();
    await alertPromise;

    await expect(dialog).not.toBeVisible();
    await expect(superAdminPage.locator('h3:has-text("Daftar Pengawasan Lapangan SIMAK 1")')).toContainText(`(${initialSimakTotal - 2} Kegiatan)`);

    // 2. Uji proteksi batch besar (>= 5 item) di Tab CMS Regulasi
    await superAdminPage.goto('/regulasi');
    const cmsTabBtn = superAdminPage.getByRole('button', { name: /Kelola Master Regulasi/i });
    await expect(cmsTabBtn).toBeVisible();
    await cmsTabBtn.click();

    const headerCheckbox = superAdminPage.getByLabel('Pilih semua di halaman ini');
    await expect(headerCheckbox).toBeVisible({ timeout: 10000 });
    await headerCheckbox.check();

    const regRowsBefore = await superAdminPage.locator('table tbody tr').count();
    expect(regRowsBefore).toBeGreaterThanOrEqual(5);

    await superAdminPage.getByTestId('bulk-delete-trigger').click();
    const regDialog = superAdminPage.getByTestId('bulk-delete-dialog');
    await expect(regDialog).toBeVisible();

    const confirmInput = superAdminPage.getByTestId('bulk-delete-confirm-input');
    const confirmBtn = superAdminPage.getByTestId('bulk-delete-confirm-button');
    await expect(confirmInput).toBeVisible();
    await expect(confirmBtn).toBeDisabled();

    await confirmInput.fill('HAPUS');
    await expect(confirmBtn).toBeEnabled();
    await confirmBtn.click();

    await expect(regDialog).not.toBeVisible();
    await expect(bulkBar).not.toBeVisible();
  });

  test('10.3. Pelatihan TKK & Kecelakaan K3: multiple select & bulk delete', async ({ superAdminPage }) => {
    // 1. Database TKK Tersertifikasi (/pelatihan)
    await superAdminPage.goto('/pelatihan');
    const tkkTab = superAdminPage.getByRole('button', { name: /Database TKK Tersertifikasi/i });
    await expect(tkkTab).toBeVisible({ timeout: 15000 });
    await tkkTab.click();

    const tkkCheckboxes = superAdminPage.locator('table tbody tr input[type="checkbox"]');
    await expect(tkkCheckboxes.first()).toBeVisible({ timeout: 15000 });
    const initialTkkCount = await superAdminPage.locator('table tbody tr').count();
    expect(initialTkkCount).toBeGreaterThanOrEqual(2);

    await tkkCheckboxes.nth(0).check();
    await tkkCheckboxes.nth(1).check();
    await expect(superAdminPage.getByTestId('bulk-action-bar')).toContainText('2 peserta TKK terpilih');

    await superAdminPage.getByTestId('bulk-delete-trigger').click();
    await expect(superAdminPage.getByTestId('bulk-delete-dialog')).toBeVisible();
    await superAdminPage.getByTestId('bulk-delete-confirm-button').click();
    await expect(superAdminPage.getByTestId('bulk-delete-dialog')).not.toBeVisible();
    await expect(superAdminPage.locator('table tbody tr')).toHaveCount(initialTkkCount - 2);

    // 2. Pelaporan Kecelakaan K3 (/kecelakaan)
    await superAdminPage.goto('/kecelakaan');
    const k3Checkboxes = superAdminPage.locator('table tbody tr input[type="checkbox"]');
    await expect(k3Checkboxes.first()).toBeVisible({ timeout: 20000 });
    const initialK3Count = await superAdminPage.locator('table tbody tr').count();
    expect(initialK3Count).toBeGreaterThanOrEqual(2);

    await k3Checkboxes.nth(0).check();
    await k3Checkboxes.nth(1).check();
    await expect(superAdminPage.getByTestId('bulk-action-bar')).toContainText('2 catatan K3 terpilih');

    await superAdminPage.getByTestId('bulk-delete-trigger').click();
    await expect(superAdminPage.getByTestId('bulk-delete-dialog')).toBeVisible();
    const k3Alert = superAdminPage.waitForEvent('dialog').then(async (d) => {
      await d.accept();
    });
    await superAdminPage.getByTestId('bulk-delete-confirm-button').click();
    await k3Alert;
    await expect(superAdminPage.getByTestId('bulk-delete-dialog')).not.toBeVisible();
    await expect(superAdminPage.locator('table tbody tr')).toHaveCount(initialK3Count - 2);
  });

  test('10.4. RBAC Guard: Role EKSEKUTIF tidak melihat kontrol multiple-select & bulk delete', async ({ eksekutifPage }) => {
    await eksekutifPage.goto('/paket-pekerjaan');
    await expect(eksekutifPage.locator('table tbody tr').first()).toBeVisible({ timeout: 15000 });
    await expect(eksekutifPage.locator('table input[type="checkbox"]')).toHaveCount(0);

    await eksekutifPage.goto('/pengawasan/tertib-usaha/pelaksanaan');
    await expect(eksekutifPage.locator('table tbody tr').first()).toBeVisible({ timeout: 15000 });
    await expect(eksekutifPage.locator('table input[type="checkbox"]')).toHaveCount(0);
  });

  test('10.5. Sub-modul Pelatihan & CMS Berita: kontrol multiple-select aktif & dapat memilih baris', async ({ superAdminPage }) => {
    const routes = [
      '/pelatihan/perencanaan',
      '/pelatihan/laporan',
      '/pelatihan/rekapitulasi',
      '/berita',
      '/sipjaki/pelatihan'
    ];

    for (const route of routes) {
      await superAdminPage.goto(route);
      const rowCheckbox = superAdminPage.locator('table tbody tr input[type="checkbox"]').first();
      await expect(rowCheckbox).toBeVisible({ timeout: 15000 });
      await rowCheckbox.check();
      await expect(rowCheckbox).toBeChecked();
      if (route !== '/sipjaki/pelatihan') {
        await expect(superAdminPage.getByTestId('bulk-action-bar')).toBeVisible();
      } else {
        await expect(superAdminPage.getByRole('button', { name: /Hapus \(1\)/i })).toBeVisible();
      }
    }
  });

  test('10.6. Master Data BUJK (/bujk): multiple select, cascade warning, bulk delete & proteksi HAPUS', async ({ superAdminPage }) => {
    // Uji seleksi, indeterminate, batal pilih, hapus <5 item, proteksi HAPUS, dan audit log sebagai Super Admin
    await superAdminPage.goto('/bujk');
    const rowCheckboxes = superAdminPage.locator('table tbody tr input[type="checkbox"]');
    await expect(rowCheckboxes.first()).toBeVisible({ timeout: 20000 });

    const totalText = await superAdminPage.locator('text=/Menampilkan \\d+–\\d+ dari \\d+ perusahaan/').innerText();
    const matchTotal = totalText.match(/dari (\d+) perusahaan/);
    const initialCount = matchTotal ? Number(matchTotal[1]) : 0;
    expect(initialCount).toBeGreaterThanOrEqual(5);

    const headerCheckbox = superAdminPage.getByLabel('Pilih semua BUJK di halaman ini');
    await expect(headerCheckbox).toBeVisible();

    await rowCheckboxes.nth(0).check();
    await rowCheckboxes.nth(1).check();

    const bulkBar = superAdminPage.getByTestId('bulk-action-bar');
    await expect(bulkBar).toBeVisible();
    await expect(bulkBar).toContainText('2 BUJK terpilih');

    const isIndeterminate = await headerCheckbox.evaluate((el: HTMLInputElement) => el.indeterminate);
    expect(isIndeterminate).toBe(true);

    // Uji tombol Batal Pilih
    await bulkBar.getByRole('button', { name: /Batal Pilih/i }).click();
    await expect(bulkBar).not.toBeVisible();

    // Pilih ulang 2 BUJK dan hapus massal
    await rowCheckboxes.nth(0).check();
    await rowCheckboxes.nth(1).check();
    await superAdminPage.getByTestId('bulk-delete-trigger').click();

    const dialog = superAdminPage.getByTestId('bulk-delete-dialog');
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText('Hapus 2 BUJK Terpilih?');
    await expect(dialog).toContainText('KBLI & SBU terkait (cascade delete)');

    const alertPromise = superAdminPage.waitForEvent('dialog').then(async (d) => {
      expect(d.message()).toContain('2 data BUJK terpilih berhasil dihapus');
      await d.accept();
    });
    await superAdminPage.getByTestId('bulk-delete-confirm-button').click();
    await alertPromise;

    await expect(dialog).not.toBeVisible();
    await expect(bulkBar).not.toBeVisible();
    await expect(superAdminPage.locator(`text=/dari ${initialCount - 2} perusahaan/`)).toBeVisible();

    // Verifikasi log audit tercatat di /pengaturan/riwayat-data
    await superAdminPage.goto('/pengaturan/riwayat-data');
    await expect(superAdminPage.locator('table')).toContainText('Master Data BUJK');
    await expect(superAdminPage.locator('table')).toContainText('2 Baris');

    // Uji proteksi ketik HAPUS (>= 5 BUJK sekaligus)
    await superAdminPage.goto('/bujk');
    await expect(superAdminPage.locator('table tbody tr input[type="checkbox"]').first()).toBeVisible({ timeout: 15000 });
    const bujkHeaderCheckbox = superAdminPage.getByLabel('Pilih semua BUJK di halaman ini');
    await expect(bujkHeaderCheckbox).toBeEnabled({ timeout: 15000 });
    await bujkHeaderCheckbox.check();
    await superAdminPage.getByTestId('bulk-delete-trigger').click();

    const largeDialog = superAdminPage.getByTestId('bulk-delete-dialog');
    await expect(largeDialog).toBeVisible();
    const confirmInput = superAdminPage.getByTestId('bulk-delete-confirm-input');
    const confirmBtn = superAdminPage.getByTestId('bulk-delete-confirm-button');
    await expect(confirmInput).toBeVisible();
    await expect(confirmBtn).toBeDisabled();

    await confirmInput.fill('HAPUS');
    await expect(confirmBtn).toBeEnabled();
    await largeDialog.getByRole('button', { name: 'Batal' }).click();
    await expect(largeDialog).not.toBeVisible();
  });

  test('10.7. RBAC BUJK (/bujk): Admin Binkon dapat memilih baris', async ({ binkonAdminPage }) => {
    await binkonAdminPage.goto('/bujk');
    await expect(binkonAdminPage.locator('table tbody tr input[type="checkbox"]').first()).toBeVisible({ timeout: 15000 });
  });

  test('10.8. RBAC BUJK (/bujk): Admin Pengawas (read-only BUJK) tidak melihat checkbox hapus massal', async ({ pengawasPage }) => {
    await pengawasPage.goto('/bujk');
    await expect(pengawasPage.locator('table tbody tr').first()).toBeVisible({ timeout: 15000 });
    await expect(pengawasPage.locator('table input[type="checkbox"]')).toHaveCount(0);
  });

  test('10.9. RBAC BUJK (/bujk): Role EKSEKUTIF tidak melihat checkbox hapus massal', async ({ eksekutifPage }) => {
    await eksekutifPage.goto('/bujk');
    await expect(eksekutifPage.locator('table tbody tr').first()).toBeVisible({ timeout: 15000 });
    await expect(eksekutifPage.locator('table input[type="checkbox"]')).toHaveCount(0);
  });
});
