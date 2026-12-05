// საიტის რეალური ეკრანების გადაღება (Playwright) ვიდეოსთვის.
// - საიტი იხსნება ლოკალურად (Cloudflare-ის ემულატორი, `wrangler dev`) — production არ იცვლება.
// - ტელეფონის კადრი 432 × 768 CSS px (9:16) → ვიდეოს 1080 × 1920-ს ზუსტად ემთხვევა.
// - შეკვეთის გაგზავნა ჩანაცვლებულია (mock): /api/order არასდროს მიდის სერვერზე, Telegram/ბაზაში არაფერი იწერება.
// - ყოველი კლიკის ზუსტი კოორდინატი ინახება captures/shots.json-ში — ვიდეოში კურსორი იქ მიდის.
//
// გამოყენება: npm run capture          (SITE_URL=http://127.0.0.1:8787 ნაგულისხმევად; თუ არ მუშაობს, თავად ჩართავს wrangler dev-ს)
import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync, readFileSync, copyFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const LAB = join(dirname(fileURLToPath(import.meta.url)), '..');
const SITE_ROOT = join(LAB, '..');
const OUT = join(LAB, 'public', 'captures');
const cfg = JSON.parse(readFileSync(join(LAB, 'video.config.json'), 'utf8'));
const SITE = process.env.SITE_URL || 'http://127.0.0.1:8787';
const CHROME = process.env.CHROME_PATH || '/usr/bin/google-chrome';
const VW = 432, VH = 768, DPR = 3; // 1296 × 2304 px — ვიდეოში 1080 × 1920-ზე ზუმისთვის მარაგით
mkdirSync(OUT, { recursive: true });

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function up() { try { const r = await fetch(SITE + '/'); return r.ok; } catch { return false; } }
let server;
if (!(await up())) {
  console.log('▶ საიტი ლოკალურად იწყება (npm run build && wrangler dev)…');
  const b = spawn('npm', ['run', 'build'], { cwd: SITE_ROOT, stdio: 'inherit' });
  await new Promise((r, j) => b.on('exit', (c) => (c ? j(new Error('build failed')) : r())));
  server = spawn('npx', ['wrangler', 'dev', '--port', '8787', '--ip', '127.0.0.1'], { cwd: SITE_ROOT, stdio: 'ignore' });
  for (let i = 0; i < 60 && !(await up()); i++) await wait(1000);
  if (!(await up())) throw new Error('ლოკალური საიტი ვერ ჩაირთო');
}

const browser = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox'] });
const ctx = await browser.newContext({ viewport: { width: VW, height: VH }, deviceScaleFactor: DPR, isMobile: true, hasTouch: true, locale: 'ka-GE' });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));

// შეკვეთა — მხოლოდ ლოკალური mock. რეალური IBAN/მიმღების სახელი ვიდეოში არ ჩანს.
let orderRequests = 0;
await page.route('**/api/order', async (route) => {
  orderRequests++;
  const body = JSON.parse(route.request().postData() || '{}');
  await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({
    ok: true, ref: 'SCR-DEMO', total: cfg.bundle.price, delivered: true,
    bank: { id: body.bank, name: body.bank === 'bog' ? 'საქართველოს ბანკი' : 'TBC Bank', receiver: 'ScratchMe', iban: 'GE•• •••• •••• •••• •••• ••' },
  }) });
});

const shots = { viewport: { width: VW, height: VH, dpr: DPR }, site: SITE, captured: new Date().toISOString(), shots: {} };
const rect = async (sel) => {
  const b = await page.locator(sel).first().boundingBox();
  if (!b) throw new Error('ელემენტი ვერ მოიძებნა: ' + sel);
  return { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height) };
};
async function shot(name, extra = {}) {
  await wait(450);
  await page.screenshot({ path: join(OUT, `${name}.png`) });
  shots.shots[name] = { file: `captures/${name}.png`, ...extra };
  console.log('📸', name, Object.keys(extra).length ? JSON.stringify(extra) : '');
}
const scrollToEl = async (sel, offset = 80) => {
  await page.evaluate(([s, o]) => { const el = document.querySelector(s); window.scrollTo({ top: el.getBoundingClientRect().top + scrollY - o, behavior: 'instant' }); }, [sel, offset]);
  await wait(500);
};
// ფიქსირებული ელემენტები, რომლებიც ვიდეოში ხელს შეუშლის (შეთავაზებების მრგვალი ღილაკი)
const css = `.fgo-btn{display:none!important} *{scroll-behavior:auto!important} .js-rv .rv{opacity:1!important;translate:none!important}`;

// 1. მთავარი გვერდი (ჰერო — მონეტა უჯრებს ფხეკს)
await page.goto(SITE + '/', { waitUntil: 'networkidle' });
await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); });
await page.addStyleTag({ content: css });
await wait(5500);
await shot('01-home');

// 2. ნაკრებები
await scrollToEl('#bundle-builder', 64);
const sizeSel = `.size[data-size="${cfg.bundle.size}"]`;
await shot('02-bundles', { click: await rect(sizeSel), cards: await Promise.all(cfg.bundles.map((b) => rect(`.size[data-size="${b.size}"]`))) });
// სამივე ნაკრების ბარათი ერთ სურათად (ტელეფონზე ერთმანეთის ქვეშაა)
const hideHdr = await page.addStyleTag({ content: 'header, .hdr, .site-header { visibility: hidden !important }' });
await page.locator('#bundle-builder .sizes').screenshot({ path: join(OUT, '02-bundle-cards.png') });
await hideHdr.evaluate((el) => el.remove());
shots.shots['02-bundle-cards'] = { file: 'captures/02-bundle-cards.png', box: await rect('#bundle-builder .sizes'), cards: await Promise.all(cfg.bundles.map((b) => rect(`.size[data-size="${b.size}"]`))) };
await page.locator(sizeSel).click();
await wait(900);

// 3–5. კატეგორიები და პოსტერების არჩევა
const steps = cfg.picks; // [{category, slug, label}]
for (let i = 0; i < steps.length; i++) {
  const s = steps[i];
  await scrollToEl('#catalog .filters', 70);
  const chip = `#catalog .chip[data-f="${s.category}"]`;
  await page.locator(chip).scrollIntoViewIfNeeded();
  const chipRect = await rect(chip);
  await shot(`0${3 + i}a-${s.category}-before`, { click: chipRect });
  await page.locator(chip).click();
  await wait(500);
  await scrollToEl('#catalog .filters', 70);
  // სხვა კატეგორიების დათვალიერება არჩევის გარეშე (მაგ. წიგნები)
  for (const extra of s.browse ?? []) {
    const ec = `#catalog .chip[data-f="${extra}"]`;
    await page.locator(ec).scrollIntoViewIfNeeded();
    const er = await rect(ec);
    await page.locator(ec).click(); await wait(500);
    await scrollToEl('#catalog .filters', 70);
    await shot(`0${3 + i}r-${extra}-browse`, { click: er });
    await page.locator(chip).scrollIntoViewIfNeeded();
    Object.assign(shots.shots[`0${3 + i}a-${s.category}-before`] ?? {}, {});
  }
  if (s.browse?.length) { await scrollToEl('#catalog .filters', 70); await page.locator(chip).scrollIntoViewIfNeeded(); await shot(`0${3 + i}a2-${s.category}-before`, { click: await rect(chip) }); await page.locator(chip).click(); await wait(500); await scrollToEl('#catalog .filters', 70); }
  const card = `#catalog .pc:has(a[href="/product/${s.slug}"])`;
  const btn = `${card} [data-add]`;
  // პროდუქტი კადრში
  await page.evaluate((sel) => { const el = document.querySelector(sel); const r = el.getBoundingClientRect(); if (r.bottom > innerHeight - 150) window.scrollBy(0, r.bottom - innerHeight + 170); }, card);
  await wait(400);
  await shot(`0${3 + i}b-${s.category}-list`, { click: await rect(btn), card: await rect(card) });
  const last = i === steps.length - 1;
  // ბოლო პოსტერი ნაკრებს ასრულებს და საიტი კალათაზე გადადის — გადასვლას ცოტა ვაყოვნებთ, რომ „3/3“ კადრი გადავიღოთ
  if (last) await page.route('**/cart', async (r) => { if (r.request().resourceType() === 'document') await wait(2500); await r.continue(); });
  await page.locator(btn).click();
  await wait(last ? 300 : 700);
  await page.screenshot({ path: join(OUT, `0${3 + i}c-${s.category}-picked.png`) });
  shots.shots[`0${3 + i}c-${s.category}-picked`] = { file: `captures/0${3 + i}c-${s.category}-picked.png`, tray: await rect('#bb-tray').catch(() => null), slots: await page.$$eval('#bb-slots > *', (els) => els.map((e) => { const b = e.getBoundingClientRect(); return { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height) }; })).catch(() => []) };
  console.log('📸', `0${3 + i}c-${s.category}-picked`);
}

// 6. კალათა (ნაკრები დასრულდა → /cart)
await page.waitForURL('**/cart', { timeout: 8000 });
await page.addStyleTag({ content: css });
await wait(700);
await shot('06a-cart', { total: await page.locator('#tot').textContent(), shipping: await page.locator('#ship').textContent().catch(() => null), sum: await rect('aside .sum, .sum'), prog: await rect('#prog').catch(() => null) });
await scrollToEl('#form', 70);
await shot('06b-form-empty');
const demo = cfg.demoCustomer;
await page.locator('input[name=name]').fill(demo.name);
await page.locator('input[name=phone]').fill(demo.phone);
await page.locator('input[name=city]').fill(demo.city);
await page.locator('input[name=address]').fill(demo.address);
await shot('06c-form-filled', { fields: await Promise.all(['name', 'phone', 'city', 'address'].map((n) => rect(`input[name=${n}]`))) });
await page.locator('#submit').scrollIntoViewIfNeeded();
await page.evaluate(() => window.scrollBy(0, 160));
await wait(300);
await shot('06d-submit', { click: await rect('#submit') });
await page.locator('#submit').click();
await page.waitForSelector('#done:not([hidden])');
await wait(900);
await page.evaluate(() => window.scrollTo(0, 0));
await shot('06e-done');

writeFileSync(join(OUT, 'shots.json'), JSON.stringify(shots, null, 2));

// პროდუქტის ფოტოები (რეალური, საიტის public/img-დან)
const images = JSON.parse(readFileSync(join(SITE_ROOT, 'src/data/images.json'), 'utf8'));
const prodDir = join(LAB, 'public', 'products'); mkdirSync(prodDir, { recursive: true });
const products = {};
for (const slug of [...new Set([...cfg.intro, ...cfg.picks.map((p) => p.slug)])]) {
  const p = JSON.parse(readFileSync(join(SITE_ROOT, 'src/data/products', `${slug}.json`), 'utf8'));
  const files = p.images.map((im) => images[im.url]?.lg).filter(Boolean).slice(0, 2);
  products[slug] = { slug, title: p.title, price: p.price, images: files.map((f, i) => { const name = `${slug}-${i}.webp`; copyFileSync(join(SITE_ROOT, 'public', f), join(prodDir, name)); return `products/${name}`; }) };
}
writeFileSync(join(LAB, 'public', 'products.json'), JSON.stringify(products, null, 2));
// ლოგო და ფონტები
copyFileSync(join(SITE_ROOT, 'public/img/logo-2424add6.webp'), join(LAB, 'public', 'logo.webp'));
mkdirSync(join(LAB, 'public', 'fonts'), { recursive: true });
copyFileSync(join(SITE_ROOT, 'public/fonts/firago-600.woff2'), join(LAB, 'public/fonts/firago-600.woff2'));
for (const w of [400, 600]) {
  const f = join(SITE_ROOT, `node_modules/@fontsource/noto-sans-georgian/files/noto-sans-georgian-georgian-${w}-normal.woff2`);
  if (existsSync(f)) copyFileSync(f, join(LAB, `public/fonts/noto-georgian-${w}.woff2`));
}

console.log(`\n✓ ${Object.keys(shots.shots).length} კადრი · შეკვეთის mock-ზე გაგზავნა: ${orderRequests} (რეალურ სერვერზე: 0) · შეცდომები: ${errors.length ? errors.join('; ') : 'არა'}`);
await browser.close();
server?.kill();
