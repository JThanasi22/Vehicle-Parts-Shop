import { test, expect } from '@playwright/test';

test.describe('Checkout flow', () => {
  test('catalog search, add to cart, checkout structure', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByText(/mirë se vini/i)).toBeVisible();

    await page.goto('/catalog');
    await page.getByPlaceholder(/kërko/i).fill('disq');
    await page.getByRole('button', { name: /kërko/i }).click();

    const firstPart = page.locator('a[href^="/catalog/"]').first();
    await expect(firstPart).toBeVisible({ timeout: 10000 });
    await firstPart.click();

    await page.getByRole('button', { name: /shto në shportë/i }).click();

    await page.goto('/login');
    await page.getByLabel(/email/i).fill('klient@example.com');
    await page.getByLabel(/fjalëkalimi/i).fill('Klient12345!');
    await page.getByRole('button', { name: /hyr/i }).click();

    await page.goto('/cart');
    await expect(page.getByText(/shporta/i)).toBeVisible();
  });
});
