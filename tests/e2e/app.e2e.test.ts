import { _electron as electron, expect, test, type ElectronApplication, type Page } from '@playwright/test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const serverUrl = process.env.BOOKIFY_E2E_SERVER_URL;
const token = process.env.BOOKIFY_E2E_TOKEN;
const searchQuery = process.env.BOOKIFY_E2E_SEARCH_QUERY;
const expectedTitle = process.env.BOOKIFY_E2E_EXPECTED_TITLE;
const itemId = process.env.BOOKIFY_E2E_ITEM_ID;
const enabled = Boolean(serverUrl && token && searchQuery && expectedTitle);

const repoRoot = path.resolve(__dirname, '..', '..');

async function getProgress(): Promise<any | null> {
  if (!itemId) return null;
  const response = await fetch(`${serverUrl}/api/me/progress/${itemId}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  return response.ok ? response.json() : null;
}

async function deleteProgress(): Promise<void> {
  const progress = await getProgress();
  if (!progress?.id) return;
  await fetch(`${serverUrl}/api/me/progress/${progress.id}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
}

async function updateProgress(currentTime: number, duration: number): Promise<void> {
  await fetch(`${serverUrl}/api/me/progress/${itemId}`, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ currentTime, duration }),
  });
}

test.describe('Bookify Electron app', () => {
  test.skip(
    !enabled,
    'Set BOOKIFY_E2E_SERVER_URL, BOOKIFY_E2E_TOKEN, BOOKIFY_E2E_SEARCH_QUERY and BOOKIFY_E2E_EXPECTED_TITLE'
  );

  let app: ElectronApplication;
  let page: Page;
  let userDataDir: string;
  let itemSafe = false;
  let itemDuration = 0;

  test.beforeAll(async () => {
    userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'bookify-e2e-userdata-'));
    const env = Object.fromEntries(
      Object.entries(process.env).filter(([, value]) => value !== undefined)
    ) as Record<string, string>;
    delete env.ELECTRON_RUN_AS_NODE;
    env.BOOKIFY_E2E_USER_DATA = userDataDir;

    app = await electron.launch({
      args: [repoRoot],
      cwd: repoRoot,
      env,
    });
    page = await app.firstWindow();
    await page.waitForLoadState('domcontentloaded');

    await page.evaluate(
      ({ url, authToken }) => {
        localStorage.setItem(
          'bookify_auth',
          JSON.stringify({ url, token: authToken, userId: '', username: 'e2e' })
        );
      },
      { url: serverUrl!, authToken: token! }
    );
    await page.reload();
    await expect(page.locator('nav').getByRole('button', { name: /Library/ })).toBeVisible({
      timeout: 30_000,
    });

    if (itemId) {
      const existing = await getProgress();
      itemSafe = existing === null;
      if (itemSafe) {
        const response = await fetch(`${serverUrl}/api/items/${itemId}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (response.ok) {
          const item = await response.json();
          itemDuration = item.media?.duration ?? 0;
        }
      }
    }
  });

  test.afterAll(async () => {
    if (app) {
      await app.close();
    }
    if (itemId && itemSafe) {
      await deleteProgress();
    }
    if (userDataDir) {
      try {
        fs.rmSync(userDataDir, { recursive: true, force: true });
      } catch {
        // Chromium can keep a handle briefly while its process exits.
      }
    }
  });

  test('finds a book through the real server search', async () => {
    await page.locator('nav').getByRole('button', { name: /Search/ }).click();
    await page.getByPlaceholder(/Search books, authors, series/).fill(searchQuery!);
    await expect(page.getByText(expectedTitle!, { exact: true }).first()).toBeVisible({
      timeout: 20_000,
    });
  });

  test('loads the next library page while scrolling', async () => {
    await page.locator('nav').getByRole('button', { name: /Library/ }).click();

    const cards = page.locator('main h3');
    await expect(cards.first()).toBeVisible({ timeout: 20_000 });
    const initialCount = await cards.count();

    const scroller = page.locator('main > div').first();
    await scroller.evaluate((element) => {
      element.scrollTop = element.scrollHeight;
    });

    await expect
      .poll(async () => cards.count(), { timeout: 20_000 })
      .toBeGreaterThan(initialCount);
  });

  test('pauses and then resumes from a newer server position', async () => {
    test.skip(!itemId || !itemSafe, 'Requires an unstarted BOOKIFY_E2E_ITEM_ID');

    await page.locator('nav').getByRole('button', { name: /Search/ }).click();
    await page.getByPlaceholder(/Search books, authors, series/).fill(searchQuery!);

    const heading = page.getByRole('heading', { name: expectedTitle!, exact: true }).first();
    await expect(heading).toBeVisible({ timeout: 20_000 });
    const card = heading.locator('..');
    await card.getByRole('button', { name: /^Play$/ }).click();

    await expect(page.getByTitle('Play / Pause')).toBeVisible({ timeout: 30_000 });
    const progressSlider = page.locator('input[type="range"]').first();
    await expect
      .poll(async () => parseFloat(await progressSlider.inputValue()), { timeout: 40_000 })
      .toBeGreaterThan(1);

    await page.getByTitle('Play / Pause').click();

    await expect
      .poll(async () => (await getProgress())?.currentTime ?? 0, { timeout: 20_000 })
      .toBeGreaterThan(1);

    await updateProgress(300, itemDuration || 1000);

    await page.getByTitle('Play / Pause').click();
    await expect
      .poll(async () => parseFloat(await progressSlider.inputValue()), { timeout: 30_000 })
      .toBeGreaterThan(250);
  });
});
