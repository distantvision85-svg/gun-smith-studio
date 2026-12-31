import fs from 'fs';
import path from 'path';
import { chromium } from 'playwright-core';

const URL = process.env.GSS_TEST_URL || 'http://127.0.0.1:8765/';
const OUT = path.resolve('test-artifacts');
fs.mkdirSync(OUT, { recursive: true });

const pageErrors = [];
const consoleErrors = [];
const localHttpErrors = [];

const browser = await chromium.launch({
  headless: true,
  args: [
    '--no-sandbox',
    '--enable-webgl',
    '--use-gl=angle',
    '--use-angle=swiftshader',
    '--enable-unsafe-swiftshader',
    '--ignore-gpu-blocklist'
  ]
});

try {
  const context = await browser.newContext({ viewport: { width: 1280, height: 840 } });
  const page = await context.newPage();

  page.on('pageerror', (err) => pageErrors.push(String(err)));
  page.on('console', (msg) => {
    if (msg.type() === 'error' && !/manifold\.js|501 \(Unsupported|Failed to load resource/i.test(msg.text())) consoleErrors.push(msg.text());
  });
  page.on('response', (res) => {
    const u = res.url();
    if (u.startsWith(URL) && res.status() >= 400 && !u.endsWith('favicon.ico') && !u.includes('vendor/manifold.js') && !u.includes('/api/')) {
      localHttpErrors.push(`${res.status()} ${u}`);
    }
  });

  const bootStudio = async () => {
    await page.goto(URL, { waitUntil: 'domcontentloaded', timeout: 45000 });
    const studioBtn = page.locator('button[data-preset-mode="stock_studio"]');
    await studioBtn.waitFor({ state: 'visible', timeout: 8000 }).catch(() => {});
    if (await studioBtn.isVisible().catch(() => false)) {
      await studioBtn.click();
    }
    await page.waitForSelector('#webgl-host-main canvas', { state: 'visible', timeout: 60000 });
  };
  try {
    await bootStudio();
  } catch (firstErr) {
    console.warn('First WebGL boot attempt timed out, retrying once after reload...', firstErr.message);
    await bootStudio().catch((err) => {
      if (pageErrors.length) console.error('PAGE ERRORS:', pageErrors);
      if (consoleErrors.length) console.error('CONSOLE ERRORS:', consoleErrors);
      if (localHttpErrors.length) console.error('HTTP ERRORS:', localHttpErrors);
      throw err;
    });
  }
  const waitFrames = (n = 3) => page.evaluate((c) => new Promise((r) => { let i = 0; const f = () => (++i >= c ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); }), n);
  await waitFrames(5);

  const captureAndCheck = async (name) => {
    const file = path.join(OUT, name);
    const buf = await page.screenshot({ path: file, animations: 'disabled', timeout: 60000 });
    if (buf.length < 15000) {
      throw new Error(`Screenshot ${name} looks blank (${buf.length} bytes)`);
    }
    console.log(`PASS screenshot: ${name} (${(buf.length / 1024).toFixed(1)} KB)`);
  };

  // 1. Steyr M95M desktop
  await page.evaluate(() => document.querySelector('button[data-rifle="m95m"]')?.click());
  await waitFrames(4);
  await captureAndCheck('m95m_desktop.png');

  // 2. Cycle key stock presets to catch curve/loft crashes
  for (const preset of ['monte_carlo', 'mannlicher', 'mdt_hnt26', 'cadex_dual_strike', 'fclass_benchrest', 'bavarian_hogback', 'mdt_xrs', 'classic_sporter']) {
    const hasOpt = await page.locator(`#preset-select option[value="${preset}"]`).count();
    if (hasOpt > 0) {
      await page.evaluate((v) => { const s = document.getElementById('preset-select'); if (s) { s.value = v; s.dispatchEvent(new Event('change', { bubbles: true })); } }, preset);
      await waitFrames(2);
    }
  }

  // 2B. Exercise Photo Silhouette Blend slider at 50%
  await page.evaluate(() => {
    const sl = document.getElementById('sl-photoBlend');
    if (sl) { sl.value = '50'; sl.dispatchEvent(new Event('input', { bubbles: true })); sl.dispatchEvent(new Event('change', { bubbles: true })); }
  });
  await waitFrames(2);

  // 3. Sako VL63 desktop
  await page.evaluate(() => document.querySelector('button[data-rifle="vl63"]')?.click());
  await waitFrames(4);
  await captureAndCheck('vl63_desktop.png');

  // 3B. Remington 700 SA desktop
  await page.evaluate(() => { if (typeof window.__selectRifle === 'function') window.__selectRifle('rem700sa'); });
  await waitFrames(4);
  await captureAndCheck('rem700sa_desktop.png');

  // 3C. Multi-action regression sweep
  for (const actId of ['marlin336', 'ruger1022', 'rem870', 'aa_s510', 'm1_garand', 'colt_saa', 'sharps1874']) {
    await page.evaluate((id) => { if (typeof window.__selectRifle === 'function') window.__selectRifle(id); }, actId);
    await waitFrames(2);
  }
  // 4. Mobile viewport check (390x844)
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => document.querySelector('button[data-rifle="m95m"]')?.click());
  await waitFrames(4);
  // Verify sticky top visualizer + unified sidebar feature dropdown on mobile
  const mobileAudit = await page.evaluate(() => {
    const sel = document.getElementById('sidebar-feature-select');
    const main = document.querySelector('main.studio-main');
    if (sel) {
      const dimOpt = Array.from(sel.options).find(o => /parametric/i.test(o.textContent));
      if (dimOpt) { sel.value = dimOpt.value; sel.dispatchEvent(new Event('change', { bubbles: true })); }
    }
    const r = main ? main.getBoundingClientRect() : null;
    return {
      dropdownOptions: sel ? sel.options.length : 0,
      mainHeight: r ? Math.round(r.height) : 0,
      caliber: document.getElementById('badge-caliber')?.textContent?.trim() || '',
      preset: document.getElementById('sec-preset-badge')?.textContent?.trim() || ''
    };
  });
  console.log('MOBILE UX & MODEL SCRAPE:', JSON.stringify(mobileAudit));
  if (mobileAudit.dropdownOptions < 6 || mobileAudit.mainHeight > 440) {
    throw new Error('Mobile sticky visualizer or dropdown failed: ' + JSON.stringify(mobileAudit));
  }
  await waitFrames(2);
  await captureAndCheck('m95m_mobile.png');

  if (pageErrors.length || consoleErrors.length || localHttpErrors.length) {
    console.error('Page errors:', pageErrors);
    console.error('Console errors:', consoleErrors);
    console.error('Local HTTP errors:', localHttpErrors);
    process.exit(1);
  }
  console.log('ALL WEBGL REGRESSION CHECKS PASSED (0 errors, 4 non-blank renders).');
} finally {
  await browser.close();
}
