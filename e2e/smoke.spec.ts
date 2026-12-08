import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

async function expectNoA11yViolations(page: Page) {
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
}

// Fresh browser context per test: empty localStorage, so the UI starts in Azerbaijani with no progress.

test('sandbox runs a simulation', async ({ page }) => {
  await page.goto('/sandbox');
  await page.getByRole('button', { name: '▶ Simulyasiyanı başlat' }).click();
  await expect(page.getByRole('button', { name: '✎ Kodu redaktə et' })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Söhbət' })).toContainText('Compiler');
});

test('wrong answer → feedback card → replay opens the sandbox at that step', async ({ page }) => {
  await page.goto('/practice?q=po-var-hoist');
  await page.getByRole('radio', { name: 'ReferenceError' }).check();
  await page.getByRole('button', { name: 'Yoxla' }).click();
  await expect(page.getByText('✗ Səhvdir')).toBeVisible();
  await page.getByRole('link', { name: '▶ Simulyatorda bu addımdan bax' }).click();
  await expect(page).toHaveURL(/\/sandbox\?.*step=\d+/);
  await expect(page.getByRole('button', { name: '✎ Kodu redaktə et' })).toBeVisible();
});

test('right answer is graded correct', async ({ page }) => {
  await page.goto('/practice?q=po-var-hoist');
  await page.getByRole('radio', { name: 'undefined' }).check();
  await page.getByRole('button', { name: 'Yoxla' }).click();
  await expect(page.getByText('✓ Düzdür!')).toBeVisible();
});

test('practice without ?q stays on the picked question after answering', async ({ page }) => {
  await page.goto('/practice');
  await expect(page).toHaveURL(/\?q=/);
  const url = page.url();
  await page.getByRole('button', { name: /İpucu \(1\/2\)/ }).click();
  await page.getByRole('button', { name: /İpucu \(2\/2\)/ }).click();
  await page.getByRole('button', { name: 'Cavabı göstər' }).click();
  await expect(page.getByText('Cavab göstərildi').first()).toBeVisible();
  expect(page.url()).toBe(url);
});

// One question of each type, answered through the hint ladder: 2 hints, then reveal (grades the engine's solution).
for (const id of ['po-var-hoist', 'bm-global-basics', 'lt-basic-source-target', 'so-write-then-read', 'se-tdz-in-function', 'wc-make-counter', 'cc-lexical-not-dynamic']) {
  test(`${id}: hints then reveal`, async ({ page }) => {
    await page.goto(`/practice?q=${id}`);
    await page.getByRole('button', { name: /İpucu \(1\/2\)/ }).click();
    await page.getByRole('button', { name: /İpucu \(2\/2\)/ }).click();
    await expect(page.getByRole('list', { name: '💡 İpucu' }).getByRole('listitem')).toHaveCount(2);
    await page.getByRole('button', { name: 'Cavabı göstər' }).click();
    await expect(page.getByText('Cavab göstərildi').first()).toBeVisible();
  });
}

test('language switch updates the UI and the code editor label', async ({ page }) => {
  await page.goto('/practice?q=po-var-hoist');
  await expect(page.getByRole('textbox', { name: 'JavaScript kodu' })).toBeVisible();
  await page.getByRole('group', { name: 'Dil' }).getByRole('button', { name: 'EN' }).click();
  await expect(page.getByRole('button', { name: 'Check' })).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'JavaScript code' })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
});

for (const path of ['/', '/practice?q=po-var-hoist', '/review', '/bank', '/sandbox', '/settings']) {
  test(`axe: ${path}`, async ({ page }) => {
    await page.goto(path);
    await page.getByRole('heading', { level: 1 }).or(page.getByRole('button', { name: '▶ Simulyasiyanı başlat' })).first().waitFor();
    await expectNoA11yViolations(page);
  });
}

for (const scheme of ['light', 'dark'] as const) {
  test(`axe after interaction (${scheme}): feedback card and a sandbox run`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await page.goto('/practice?q=po-var-hoist');
    await page.getByRole('radio', { name: 'ReferenceError' }).check();
    await page.getByRole('button', { name: 'Yoxla' }).click();
    await expect(page.getByText('✗ Səhvdir')).toBeVisible();
    await expectNoA11yViolations(page);
    await page.getByRole('link', { name: '▶ Simulyatorda bu addımdan bax' }).click();
    await expect(page.getByRole('button', { name: '✎ Kodu redaktə et' })).toBeVisible();
    await expectNoA11yViolations(page);
  });
}
