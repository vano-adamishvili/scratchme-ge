// ადმინი → სტატისტიკა. მხოლოდ ადმინისთვის (GitHub შესვლა, როგორც შეკვეთებში).
import type { APIRoute } from 'astro';
import { getEnv } from '../../lib/env';
import { isAdmin } from '../../lib/orders';
import { stats, excludeIp, excludedList, removeExcluded, currentIpExcluded } from '../../lib/analytics';

export const prerender = false;
const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } });

export const GET: APIRoute = async ({ request, locals, url }) => {
  if (!(await isAdmin(request))) return json({ error: 'auth' }, 401);
  const db = getEnv(locals).DB;
  if (!db) return json({ error: 'nodb' }, 503);
  const days = Math.min(365, Math.max(1, Number(url.searchParams.get('days')) || 30));
  const [s, excluded, here] = await Promise.all([stats(db, days), excludedList(db), currentIpExcluded(db, request)]);
  return json({ ...s, excluded, currentIpExcluded: here });
};

// ჩემი ამჟამინდელი IP-ის გამორიცხვა / გამორიცხვის მოხსნა
export const POST: APIRoute = async ({ request, locals }) => {
  if (!(await isAdmin(request))) return json({ error: 'auth' }, 401);
  const db = getEnv(locals).DB;
  if (!db) return json({ error: 'nodb' }, 503);
  let b: any; try { b = await request.json(); } catch { return json({ error: 'bad' }, 400); }
  if (b?.action === 'exclude-ip') return json({ ok: await excludeIp(db, request, String(b.label || '')) });
  if (b?.action === 'remove' && typeof b.hash === 'string') { await removeExcluded(db, b.hash); return json({ ok: true }); }
  return json({ error: 'bad action' }, 400);
};
