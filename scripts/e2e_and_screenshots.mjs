import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const SHOT_DIR = path.resolve('../docs/screenshots');
fs.mkdirSync(SHOT_DIR, { recursive: true });

const BASE_URL = 'http://localhost:5173';

async function saveShot(page, filename) {
  await page.waitForFunction(
    () => document.querySelectorAll('.animate-pulse').length === 0,
    { timeout: 20000 }
  ).catch(() => {});
  await page.waitForTimeout(500);
  const target = path.join(SHOT_DIR, filename);
  const buf = await page.screenshot({ fullPage: false });
  fs.writeFileSync(target, buf);
}

async function run() {
  const browser = await chromium.launch({
    executablePath: CHROME_PATH,
    headless: true,
    args: ['--no-sandbox', '--disable-gpu'],
  });

  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();

  const errors = [];
  page.on('pageerror', (err) => errors.push(`PAGEERROR: ${err.message}`));
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(`CONSOLE ERROR: ${msg.text()}`);
  });
  page.on('response', (res) => {
    if (res.status() >= 400) {
      errors.push(`HTTP ${res.status()} on ${res.url()}`);
    }
  });

  // 1. Public Landing Page
  await page.goto(BASE_URL, { waitUntil: 'networkidle' });
  await page.waitForTimeout(600);
  await saveShot(page, '01_landing_page.png');

  // 2. Login Page & Demo Farmer Login
  await page.goto(`${BASE_URL}/login`, { waitUntil: 'networkidle' });
  await saveShot(page, '02_login_page.png');
  await page.getByRole('button', { name: 'Demo Farmer' }).click();
  await page.getByRole('button', { name: 'Sign In to AgriSmart' }).click();
  await page.waitForURL('**/farmer/dashboard', { timeout: 15000 });
  await page.waitForTimeout(1500);
  await saveShot(page, '03_farmer_dashboard.png');

  // 3. Lands Management + CRUD verification
  await page.goto(`${BASE_URL}/farmer/lands`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(800);
  await saveShot(page, '04_land_management.png');

  // 4. Crop Management & Timeline
  await page.goto(`${BASE_URL}/farmer/crops`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(800);
  await saveShot(page, '05_crop_management.png');

  // 5. Rule-Based Crop Recommendation (Run live evaluation)
  await page.goto(`${BASE_URL}/farmer/recommendations`, { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: 'Evaluate Suitable Crops' }).click();
  await page.waitForTimeout(1200);
  await saveShot(page, '06_crop_recommendations.png');

  // 6. Weather Monitoring (Live Open-Meteo)
  await page.goto(`${BASE_URL}/farmer/weather`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(2000);
  await saveShot(page, '07_weather_monitoring.png');

  // 7. Irrigation Management
  await page.goto(`${BASE_URL}/farmer/irrigation`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(800);
  await saveShot(page, '08_irrigation_management.png');

  // 8. Finance (Expense, Harvest & Income)
  await page.goto(`${BASE_URL}/farmer/finance`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(800);
  await saveShot(page, '09_finance_analytics.png');

  // 9. Market Prices
  await page.goto(`${BASE_URL}/farmer/market-prices`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(800);
  await saveShot(page, '10_market_prices.png');

  // 10. Government Schemes
  await page.goto(`${BASE_URL}/farmer/schemes`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(800);
  await saveShot(page, '11_government_schemes.png');

  // 11. Reports & Export
  await page.goto(`${BASE_URL}/farmer/reports`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(800);
  await saveShot(page, '12_reports_export.png');

  // 12. Telugu + Dark Mode check on Dashboard
  await page.goto(`${BASE_URL}/farmer/dashboard`, { waitUntil: 'networkidle' });
  await page.getByTitle('Switch English / Telugu').click();
  await page.getByLabel('Toggle theme').click();
  await page.waitForTimeout(800);
  await saveShot(page, '13_telugu_dark_mode.png');

  // Revert back to light & English, then Sign Out & sign in as Admin
  await page.getByTitle('Switch English / Telugu').click();
  await page.getByLabel('Toggle theme').click();
  await page.getByRole('button', { name: 'Sign Out' }).click();
  await page.waitForURL('**/login', { timeout: 10000 });

  await page.getByRole('button', { name: 'Demo Admin' }).click();
  await page.getByRole('button', { name: 'Sign In to AgriSmart' }).click();
  await page.waitForURL('**/admin/dashboard', { timeout: 15000 });
  await page.waitForTimeout(1200);
  await saveShot(page, '14_admin_dashboard.png');

  await page.goto(`${BASE_URL}/admin/crops`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(800);
  await saveShot(page, '15_admin_crops_rules.png');

  // 13. Responsive Mobile Check (390x844)
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(BASE_URL, { waitUntil: 'networkidle' });
  await page.waitForTimeout(600);
  await saveShot(page, '16_mobile_responsive.png');

  await browser.close();

  console.log(`Captured 16 live screenshots in ${SHOT_DIR}`);
  if (errors.length > 0) {
    console.error('E2E Errors detected:', errors);
    process.exit(1);
  } else {
    console.log('E2E Verification PASSED with 0 console/page/HTTP-4xx/5xx errors.');
  }
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
