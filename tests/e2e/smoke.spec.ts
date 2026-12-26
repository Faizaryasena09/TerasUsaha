import { expect, test, type Page } from "@playwright/test";

/**
 * Uji asap end-to-end untuk alur kritis TerasUsaha.
 * Prasyarat: aplikasi berjalan (dev/prod) dengan database demo hasil seed.
 */

const DEMO = {
  pembeli: { email: "pembeli@terasusaha.id", password: "Pembeli#2026" },
  mitra: { email: "mitra@terasusaha.id", password: "Mitra#2026" },
  admin: { email: "admin@terasusaha.id", password: "terasusaha" },
};

async function login(page: Page, account: { email: string; password: string }) {
  await page.goto("/login");
  await page.locator("#login-email").fill(account.email);
  await page.locator("#login-password").fill(account.password);
  await page.locator('button[type="submit"]').click();
  await page.waitForURL((url) => !url.pathname.startsWith("/login"), { timeout: 20_000 });
}

test.describe("halaman publik", () => {
  test("beranda, jelajah, direktori toko, dan detail produk tampil", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveTitle(/TerasUsaha|Temukan Produk Lokal/i);
    await expect(page.locator("body")).toContainText("TerasUsaha");
    await expect(page.locator("body")).not.toContainText("Tumbuh Bersama");

    await page.goto("/explore");
    await expect(page.locator("body")).toContainText("Kopi Susu Gula Aren");

    await page.goto("/stores");
    await expect(page.locator("body")).toContainText("Warung Bu Sari");

    await page.goto("/stores/usr_mitra_sari");
    await expect(page.locator("body")).toContainText("Warung Bu Sari");

    await page.goto("/products/prd_nasi_goreng");
    await expect(page.locator("body")).toContainText("Nasi Goreng Kampung");
    await expect(page.locator("body")).toContainText("Rp 15.000");
  });

  test("halaman yang dilindungi mengalihkan pengunjung ke login", async ({ page }) => {
    for (const path of ["/customer/orders", "/mitra", "/admin", "/checkout"]) {
      await page.goto(path);
      await expect(page).toHaveURL(/\/login\?next=/, { timeout: 15_000 });
    }
  });
});

test.describe("autentikasi & peran", () => {
  test("pelanggan demo dapat masuk dan melihat riwayat pesanan", async ({ page }) => {
    await login(page, DEMO.pembeli);
    await page.goto("/customer/orders");
    await expect(page.locator("body")).toContainText("Warung Bu Sari");
    await expect(page.locator("body")).toContainText("Nasi Goreng Kampung");
  });

  test("mitra demo dapat membuka dasbor mitra", async ({ page }) => {
    await login(page, DEMO.mitra);
    await page.goto("/mitra");
    await expect(page).toHaveURL(/\/mitra$/);
    await expect(page.locator("body")).toContainText("Warung Bu Sari");
  });

  test("admin demo dapat membuka dasbor admin", async ({ page }) => {
    await login(page, DEMO.admin);
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/admin$/);
    await expect(page.locator("body")).toContainText("Ringkasan Admin");
  });

  test("pelanggan tidak dapat membuka halaman mitra maupun admin", async ({ page }) => {
    await login(page, DEMO.pembeli);
    await page.goto("/mitra");
    await expect(page).not.toHaveURL(/\/mitra$/);
    await page.goto("/admin");
    await expect(page).not.toHaveURL(/\/admin$/);
  });
});

test.describe("alur belanja", () => {
  test("tamu menambahkan produk, login saat checkout, lalu membayar dengan saldo", async ({ page }) => {
    await page.goto("/products/prd_nasi_goreng");
    await page.getByRole("button", { name: /Beli Sekarang/ }).click();
    await expect(page).toHaveURL(/\/login\?next=%2Fcheckout/, { timeout: 20_000 });

    // Lanjutkan sebagai pelanggan demo; keranjang tamu terbawa setelah login.
    await page.locator("#login-email").fill(DEMO.pembeli.email);
    await page.locator("#login-password").fill(DEMO.pembeli.password);
    await page.locator('button[type="submit"]').click();
    await page.waitForURL(/\/checkout/, { timeout: 30_000 });

    await expect(page.locator("body")).toContainText("Nasi Goreng Kampung");
    await page.getByRole("button", { name: /Saldo TerasUsaha/ }).click();
    await page.getByRole("button", { name: /Bayar dengan Saldo/ }).click();
    await page.waitForURL(/\/customer\/orders\/[^/]+\?baru=1/, { timeout: 30_000 });
    await expect(page.locator("body")).toContainText("Nasi Goreng Kampung");
  });

  test("pencarian di halaman jelajah menyaring produk", async ({ page }) => {
    await page.goto("/explore");
    await expect(page.locator("body")).toContainText("Bayam Segar 1 Ikat");
    await page.getByPlaceholder("Cari produk, toko, atau kategori").fill("Kopi Susu");
    await expect(page.locator("body")).toContainText("Kopi Susu Gula Aren");
    await expect(page.locator("body")).not.toContainText("Bayam Segar 1 Ikat");
  });
});
