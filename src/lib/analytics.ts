// საკუთარი ანალიტიკა (Cloudflare D1, იგივე ბაზა, რაც შეკვეთებისთვის). გარე სერვისი და cookie არ არის.
// უნიკალური ვიზიტორი = დღის ჰეში (IP + ბრაუზერი + დღიური საიდუმლო მარილი) — რეალური IP არსად ინახება
// და მეორე დღეს იგივე ადამიანის ამოცნობა შეუძლებელია.
import type { D1Like } from './orders';

let ready = false;
async function ensure(db: D1Like) {
  if (ready) return;
  await db.prepare(`CREATE TABLE IF NOT EXISTS hits (
    id INTEGER PRIMARY KEY AUTOINCREMENT, day TEXT NOT NULL, ts TEXT NOT NULL, path TEXT NOT NULL,
    visitor TEXT NOT NULL, source TEXT NOT NULL, ref_host TEXT NOT NULL DEFAULT '',
    utm_source TEXT NOT NULL DEFAULT '', utm_campaign TEXT NOT NULL DEFAULT '', device TEXT NOT NULL DEFAULT '', country TEXT NOT NULL DEFAULT ''
  )`).bind().run();
  await db.prepare('CREATE INDEX IF NOT EXISTS hits_day ON hits(day)').bind().run();
  await db.prepare('CREATE TABLE IF NOT EXISTS analytics_meta (k TEXT PRIMARY KEY, v TEXT NOT NULL)').bind().run();
  await db.prepare('CREATE TABLE IF NOT EXISTS excluded_ips (hash TEXT PRIMARY KEY, label TEXT NOT NULL DEFAULT \'\', created_at TEXT NOT NULL)').bind().run();
  ready = true;
}

/** საიდუმლო მარილი — ერთხელ იქმნება შემთხვევით და ბაზაში ინახება */
let saltCache = '';
async function salt(db: D1Like) {
  if (saltCache) return saltCache;
  const row = await db.prepare("SELECT v FROM analytics_meta WHERE k = 'salt'").bind().first<{ v: string }>();
  if (row?.v) return (saltCache = row.v);
  const v = [...crypto.getRandomValues(new Uint8Array(24))].map((b) => b.toString(16).padStart(2, '0')).join('');
  await db.prepare("INSERT OR IGNORE INTO analytics_meta (k, v) VALUES ('salt', ?)").bind(v).run();
  const again = await db.prepare("SELECT v FROM analytics_meta WHERE k = 'salt'").bind().first<{ v: string }>();
  return (saltCache = again!.v);
}
const sha = async (s: string) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map((b) => b.toString(16).padStart(2, '0')).join('').slice(0, 24);
export const tbilisiDay = (d = new Date()) => d.toLocaleDateString('sv-SE', { timeZone: 'Asia/Tbilisi' });
const ipOf = (req: Request) => req.headers.get('cf-connecting-ip') || req.headers.get('x-forwarded-for')?.split(',')[0].trim() || '';

const BOT = /bot|crawl|spider|slurp|preview|facebookexternalhit|whatsapp|telegram|headless|lighthouse|pingdom|curl|wget|python|axios|node-fetch|monitor|scan/i;

/** საიდან მოვიდა: utm_source → fbclid/gclid → referrer → ბრაუზერი (Instagram/Facebook-ის აპლიკაცია) */
export function classify(ref: string, utm: string, ua: string, flags: { fbclid?: boolean; gclid?: boolean; ttclid?: boolean }) {
  let host = '';
  try { host = ref ? new URL(ref).hostname.replace(/^www\./, '') : ''; } catch { host = ''; }
  if (host === 'scratchme.ge' || host.endsWith('.scratchme.ge') || host.endsWith('workers.dev')) host = '';
  const u = utm.toLowerCase();
  const pick = (s: string) => {
    if (/instagram|^ig$/.test(s)) return 'instagram';
    if (/facebook|^fb$|^meta$/.test(s)) return 'facebook';
    if (/tiktok/.test(s)) return 'tiktok';
    if (/google/.test(s)) return 'google';
    if (/bing|yahoo|yandex|duckduckgo|ecosia/.test(s)) return 'search_other';
    if (/youtube|youtu\.be/.test(s)) return 'youtube';
    if (/chatgpt|openai|perplexity|claude|gemini|copilot/.test(s)) return 'ai';
    return '';
  };
  let source = (u && pick(u)) || '';
  if (!source && /Instagram/i.test(ua)) source = 'instagram';
  if (!source && /FBAN|FBAV|FB_IAB/i.test(ua)) source = 'facebook';
  if (!source && flags.ttclid) source = 'tiktok';
  if (!source && flags.gclid) source = 'google';
  if (!source && host) source = pick(host) || 'other';
  if (!source && flags.fbclid) source = 'facebook';
  if (!source) source = u ? 'other' : 'direct';
  return { source, host };
}

export async function recordHit(db: D1Like, req: Request, body: { p?: string; r?: string; u?: Record<string, string> }) {
  const ua = req.headers.get('user-agent') || '';
  if (!ua || BOT.test(ua)) return 'bot';
  await ensure(db);
  const s = await salt(db);
  const ip = ipOf(req);
  if (ip && (await db.prepare('SELECT 1 AS x FROM excluded_ips WHERE hash = ?').bind(await sha(`ip|${s}|${ip}`)).first())) return 'excluded';
  const day = tbilisiDay();
  const path = String(body.p || '/').split('?')[0].slice(0, 200) || '/';
  if (/^\/(admin|api)(\/|$)/.test(path)) return 'skip';
  const u = body.u || {};
  const { source, host } = classify(String(body.r || ''), String(u.utm_source || ''), ua, { fbclid: !!u.fbclid, gclid: !!u.gclid, ttclid: !!u.ttclid });
  const visitor = await sha(`v|${s}|${day}|${ip}|${ua}`);
  const device = /iPad|Tablet/i.test(ua) ? 'tablet' : /Mobi|Android|iPhone/i.test(ua) ? 'mobile' : 'desktop';
  const country = (req.headers.get('cf-ipcountry') || '').slice(0, 2);
  await db.prepare('INSERT INTO hits (day, ts, path, visitor, source, ref_host, utm_source, utm_campaign, device, country) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
    .bind(day, new Date().toISOString(), path, visitor, source, host.slice(0, 100), String(u.utm_source || '').slice(0, 60), String(u.utm_campaign || '').slice(0, 80), device, country).run();
  return 'ok';
}

/** ადმინისთვის: სტატისტიკა არჩეული დღეების მიხედვით */
export async function stats(db: D1Like, days: number) {
  await ensure(db);
  const to = tbilisiDay();
  const from = tbilisiDay(new Date(Date.now() - (days - 1) * 86400000));
  const q = <T,>(sql: string, ...v: unknown[]) => db.prepare(sql).bind(...v).all<T>().then((r) => r.results);
  const [daily, sources, pages, campaigns, devices, countries, refs, today] = await Promise.all([
    q('SELECT day, COUNT(DISTINCT visitor) AS visitors, COUNT(*) AS views FROM hits WHERE day BETWEEN ? AND ? GROUP BY day ORDER BY day', from, to),
    q('SELECT source, COUNT(DISTINCT day || visitor) AS visitors, COUNT(*) AS views FROM hits WHERE day BETWEEN ? AND ? GROUP BY source ORDER BY visitors DESC', from, to),
    q('SELECT path, COUNT(DISTINCT day || visitor) AS visitors, COUNT(*) AS views FROM hits WHERE day BETWEEN ? AND ? GROUP BY path ORDER BY views DESC LIMIT 15', from, to),
    q("SELECT utm_source, utm_campaign, COUNT(DISTINCT day || visitor) AS visitors FROM hits WHERE day BETWEEN ? AND ? AND (utm_campaign <> '' OR utm_source <> '') GROUP BY utm_source, utm_campaign ORDER BY visitors DESC LIMIT 10", from, to),
    q('SELECT device, COUNT(DISTINCT day || visitor) AS visitors FROM hits WHERE day BETWEEN ? AND ? GROUP BY device ORDER BY visitors DESC', from, to),
    q("SELECT country, COUNT(DISTINCT day || visitor) AS visitors FROM hits WHERE day BETWEEN ? AND ? AND country <> '' GROUP BY country ORDER BY visitors DESC LIMIT 8", from, to),
    q("SELECT ref_host, COUNT(DISTINCT day || visitor) AS visitors FROM hits WHERE day BETWEEN ? AND ? AND ref_host <> '' GROUP BY ref_host ORDER BY visitors DESC LIMIT 10", from, to),
    db.prepare('SELECT COUNT(DISTINCT visitor) AS visitors, COUNT(*) AS views FROM hits WHERE day = ?').bind(to).first<{ visitors: number; views: number }>(),
  ]);
  // შეკვეთები იმავე პერიოდში (გაუქმებულის გარეშე) — თუ შეკვეთების ცხრილი არსებობს
  let orders: { count: number; total: number } = { count: 0, total: 0 };
  try {
    const fromIso = new Date(`${from}T00:00:00+04:00`).toISOString();
    orders = (await db.prepare("SELECT COUNT(*) AS count, COALESCE(SUM(total),0) AS total FROM orders WHERE created_at >= ? AND delivery <> 'cancelled'").bind(fromIso).first<any>()) ?? orders;
  } catch {}
  return { from, to, days, today, daily, sources, pages, campaigns, devices, countries, refs, orders };
}

export async function excludeIp(db: D1Like, req: Request, label: string) {
  await ensure(db);
  const ip = ipOf(req);
  if (!ip) return false;
  await db.prepare('INSERT OR REPLACE INTO excluded_ips (hash, label, created_at) VALUES (?, ?, ?)').bind(await sha(`ip|${await salt(db)}|${ip}`), label.slice(0, 60), new Date().toISOString()).run();
  return true;
}
export async function excludedList(db: D1Like) {
  await ensure(db);
  return (await db.prepare('SELECT hash, label, created_at FROM excluded_ips ORDER BY created_at DESC').bind().all<any>()).results;
}
export async function removeExcluded(db: D1Like, hash: string) {
  await ensure(db);
  await db.prepare('DELETE FROM excluded_ips WHERE hash = ?').bind(hash).run();
}
export async function currentIpExcluded(db: D1Like, req: Request) {
  await ensure(db);
  const ip = ipOf(req);
  return !!ip && !!(await db.prepare('SELECT 1 AS x FROM excluded_ips WHERE hash = ?').bind(await sha(`ip|${await salt(db)}|${ip}`)).first());
}
