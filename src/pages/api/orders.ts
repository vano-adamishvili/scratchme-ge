// ადმინი → შეკვეთები: სია და სტატუსების შეცვლა. მხოლოდ ადმინისთვის (GitHub შესვლა, რეპოზიტორიაში ჩაწერის უფლებით).
import type { APIRoute } from 'astro';
import { getEnv } from '../../lib/env';
import { isAdmin, listOrders, updateOrder, deleteOrder } from '../../lib/orders';

export const prerender = false;
const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } });

export const GET: APIRoute = async ({ request, locals }) => {
  if (!(await isAdmin(request))) return json({ error: 'auth' }, 401);
  const db = getEnv(locals).DB;
  if (!db) return json({ error: 'nodb' }, 503);
  return json({ orders: await listOrders(db) });
};

export const PATCH: APIRoute = async ({ request, locals }) => {
  if (!(await isAdmin(request))) return json({ error: 'auth' }, 401);
  const db = getEnv(locals).DB;
  if (!db) return json({ error: 'nodb' }, 503);
  let b: any; try { b = await request.json(); } catch { return json({ error: 'bad' }, 400); }
  const id = Number(b?.id);
  if (!Number.isInteger(id) || id < 1) return json({ error: 'bad id' }, 400);
  try {
    const row = await updateOrder(db, id, { payment: b.payment, paid_bank: b.paid_bank, delivery: b.delivery, admin_note: b.admin_note });
    return row ? json({ order: row }) : json({ error: 'not found' }, 404);
  } catch (e) { return json({ error: String((e as Error).message) }, 400); }
};

// სამუდამო წაშლა (ადმინის გვერდზე ჯერ დადასტურებას ითხოვს)
export const DELETE: APIRoute = async ({ request, locals }) => {
  if (!(await isAdmin(request))) return json({ error: 'auth' }, 401);
  const db = getEnv(locals).DB;
  if (!db) return json({ error: 'nodb' }, 503);
  let b: any; try { b = await request.json(); } catch { return json({ error: 'bad' }, 400); }
  const id = Number(b?.id);
  if (!Number.isInteger(id) || id < 1) return json({ error: 'bad id' }, 400);
  await deleteOrder(db, id);
  return json({ ok: true });
};
