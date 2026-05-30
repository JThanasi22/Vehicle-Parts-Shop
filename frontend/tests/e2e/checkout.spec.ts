import { test, expect } from '@playwright/test';

test.describe('Checkout flow', () => {
  test('catalog to order confirmation via cash on pickup', async ({ page }) => {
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

    const addressSelect = page.locator('select').first();
    await expect(addressSelect).toBeVisible({ timeout: 10000 });
    await addressSelect.selectOption({ index: 0 });

    await expect(page.getByText(/totali/i).first()).toBeVisible({ timeout: 15000 });

    await page.getByRole('button', { name: /vazhdo te pagesa/i }).click();
    await expect(page).toHaveURL(/checkout/, { timeout: 15000 });

    await page.getByRole('button', { name: /krijo porosinë/i }).click();
    await expect(page).toHaveURL(/\/orders\/\d+/, { timeout: 15000 });

    await page.getByRole('button', { name: /para në dorëzim|cash on pickup/i }).click();
    await page.getByRole('button', { name: /konfirmo porosinë/i }).click();

    await expect(page).toHaveURL(/confirmed/, { timeout: 20000 });
    await expect(page.getByText(/ORD-/)).toBeVisible();
  });
});
