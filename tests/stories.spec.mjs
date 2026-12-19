import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { dirname, extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

// The way a team sees and tries its own component: a story next to it, built by `npm run build-storybook` in web.
const dist = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'web', 'storybook-static');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.map': 'application/json' };

let server;
let base = '';
test.skip(!existsSync(join(dist, 'index.html')), 'Storybook is not built: npm run build-storybook in web');
test.beforeAll(async () => {
  server = createServer((request, response) => {
    const path = normalize(decodeURIComponent(new URL(request.url, 'http://x').pathname)).replace(/^([/\\])+/, '');
    const file = join(dist, path === '' ? 'index.html' : path);
    if (!file.startsWith(dist) || !existsSync(file) || !statSync(file).isFile()) return void response.writeHead(404).end();
    response.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' });
    createReadStream(file).pipe(response);
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});
test.afterAll(async () => { await new Promise((resolve) => server?.close(resolve)); });

test.describe('team component stories', () => {
  test('VinCard shows the vehicle, with no accessibility problems', async ({ page }) => {
    await page.goto(`${base}/iframe.html?id=vehicles-vincard--full&viewMode=story`);
    await expect(page.getByRole('figure', { name: 'Vehicle 2003 Honda Accord' })).toBeVisible();
    await expect(page.getByText('1HGCM82633A004352')).toBeVisible();
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag22aa']).analyze();
    expect(results.violations.map((v) => `${v.id}: ${v.nodes[0]?.html?.slice(0, 80)}`)).toEqual([]);
  });

  test('VinCard with only a VIN says what it is', async ({ page }) => {
    await page.goto(`${base}/iframe.html?id=vehicles-vincard--only-the-vin&viewMode=story`);
    await expect(page.getByText('Vehicle identification number')).toBeVisible();
  });
});
