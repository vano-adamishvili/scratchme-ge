// გვერდის ნახვის ჩაწერა (navigator.sendBeacon საიტის ყველა გვერდიდან). პასუხი ყოველთვის 204 — საიტის მუშაობაზე გავლენა არ აქვს.
import type { APIRoute } from 'astro';
import { getEnv } from '../../lib/env';
import { recordHit } from '../../lib/analytics';

export const prerender = false;
const none = () => new Response(null, { status: 204, headers: { 'Cache-Control': 'no-store' } });

export const POST: APIRoute = async ({ request, locals }) => {
  const db = getEnv(locals).DB;
  if (!db) return none();
  // მხოლოდ საკუთარი საიტიდან
  const origin = request.headers.get('origin') || '';
  if (origin && !/^https?:\/\/(www\.)?(scratchme\.ge|[^/]*workers\.dev|127\.0\.0\.1(:\d+)?|localhost(:\d+)?)$/.test(origin)) return none();
  try {
    const text = await request.text();
    if (text.length > 4000) return none();
    await recordHit(db, request, JSON.parse(text || '{}'));
  } catch (e) { console.error('[hit]', e); }
  return none();
};
