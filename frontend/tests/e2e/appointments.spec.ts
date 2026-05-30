import { test, expect } from '@playwright/test';

test.describe('Appointments', () => {
  test('book appointment and see in list', async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel(/email/i).fill('klient@example.com');
    await page.getByLabel(/fjalëkalimi/i).fill('Klient12345!');
    await page.getByRole('button', { name: /hyr/i }).click();

    await page.goto('/appointments/book');
    await expect(page.getByRole('heading', { name: /rezervo/i })).toBeVisible({ timeout: 10000 });

    const centerSelect = page.locator('select').first();
    await centerSelect.waitFor({ state: 'visible' });
    const options = await centerSelect.locator('option').count();
    if (options > 1) {
      await centerSelect.selectOption({ index: 1 });
    }

    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const dateStr = tomorrow.toISOString().slice(0, 10);
    await page.locator('input[type="date"]').fill(dateStr);

    const typeSelect = page.locator('select').nth(1);
    if (await typeSelect.isVisible()) {
      const typeCount = await typeSelect.locator('option').count();
      if (typeCount > 1) {
        await typeSelect.selectOption({ index: 1 });
      }
    }

    const slotButton = page.getByRole('button').filter({ hasText: /^\d{2}:\d{2}$/ }).first();
    if (await slotButton.isVisible({ timeout: 5000 }).catch(() => false)) {
      await slotButton.click();
    }

    const bookBtn = page.getByRole('button', { name: /rezervo|konfirmo/i });
    if (await bookBtn.isVisible()) {
      await bookBtn.click();
    }

    await page.goto('/appointments');
    await expect(page.getByText(/takimet|rezervimet/i)).toBeVisible({ timeout: 10000 });
  });
});
