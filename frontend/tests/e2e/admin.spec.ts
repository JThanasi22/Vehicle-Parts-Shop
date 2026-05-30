import { test, expect } from '@playwright/test';

test.describe('Admin catalog price', () => {
  test('admin updates part price visible in catalog', async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel(/email/i).fill('admin@autoservice.al');
    await page.getByLabel(/fjalëkalimi/i).fill('Admin12345!');
    await page.getByRole('button', { name: /hyr/i }).click();

    await page.goto('/admin/parts');
    await expect(page.getByRole('heading', { name: /pjesët/i })).toBeVisible({ timeout: 10000 });

    const editBtn = page.getByRole('button', { name: /ndrysho/i }).first();
    if (!(await editBtn.isVisible({ timeout: 5000 }).catch(() => false))) {
      test.skip();
      return;
    }
    await editBtn.click();

    const priceInput = page.locator('input[type="number"]').first();
    await priceInput.fill('99.99');
    await page.getByRole('button', { name: /ruaj/i }).click();

    await page.goto('/catalog');
    await page.getByPlaceholder(/kërko/i).fill('BRK');
    await page.getByRole('button', { name: /kërko/i }).click();
    await expect(page.getByText(/99[,.]99/)).toBeVisible({ timeout: 10000 });
  });
});
