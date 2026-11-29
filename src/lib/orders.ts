// შეკვეთების შენახვა Cloudflare D1-ში (binding: DB). თუ ბაზა არ არის მიერთებული, ყველაფერი ჩუმად გამოტოვდება —
// შეკვეთა მაინც მიდის Telegram-ში. ცხრილი პირველივე გამოყენებისას თავისით იქმნება.
export interface D1Like {
  prepare(q: string): { bind(...v: unknown[]): { run(): Promise<unknown>; all<T = unknown>(): Promise<{ results: T[] }>; first<T = unknown>(): Promise<T | null> } };
  exec(q: string): Promise<unknown>;
}
export interface OrderRow {
  id: number; ref: string; created_at: string; updated_at: string;
  name: string; phone: string; city: string; address: string; notes: string;
  items: string; subtotal: number; shipping: number; total: number;
  bank: string;                 // რომელი ბანკი აირჩია მყიდველმა
  payment: 'unpaid' | 'paid';   // გადახდის სტატუსი
  paid_bank: string;            // რომელ ბანკში ჩაირიცხა (tbc / bog / '')
  delivery: 'new' | 'sent' | 'delivered' | 'cancelled';
  admin_note: string;
}
let ready = false;
async function ensure(db: D1Like) {
  if (ready) return;
  await db.prepare(`CREATE TABLE IF NOT EXISTS orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    ref TEXT UNIQUE NOT NULL,
    created_at TEXT NOT NULL, updated_at TEXT NOT NULL,
    name TEXT, phone TEXT, city TEXT, address TEXT, notes TEXT,
    items TEXT, subtotal REAL, shipping REAL, total REAL,
    bank TEXT, payment TEXT NOT NULL DEFAULT 'unpaid', paid_bank TEXT NOT NULL DEFAULT '',
    delivery TEXT NOT NULL DEFAULT 'new', admin_note TEXT NOT NULL DEFAULT ''
  )`).bind().run();
  ready = true;
}
export async function saveOrder(db: D1Like | undefined, o: Omit<OrderRow, 'id' | 'created_at' | 'updated_at' | 'payment' | 'paid_bank' | 'delivery' | 'admin_note'>) {
  if (!db) return false;
  try {
    await ensure(db);
    const now = new Date().toISOString();
    await db.prepare(`INSERT INTO orders (ref, created_at, updated_at, name, phone, city, address, notes, items, subtotal, shipping, total, bank)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .bind(o.ref, now, now, o.name, o.phone, o.city, o.address, o.notes, o.items, o.subtotal, o.shipping, o.total, o.bank).run();
    return true;
  } catch (e) { console.error('[orders] save failed', o.ref, e); return false; }
}
export async function listOrders(db: D1Like) {
  await ensure(db);
  return (await db.prepare('SELECT * FROM orders ORDER BY id DESC LIMIT 2000').bind().all<OrderRow>()).results;
}
const ALLOWED = { payment: ['unpaid', 'paid'], paid_bank: ['', 'tbc', 'bog'], delivery: ['new', 'sent', 'delivered', 'cancelled'] } as const;
export async function updateOrder(db: D1Like, id: number, patch: Partial<Pick<OrderRow, 'payment' | 'paid_bank' | 'delivery' | 'admin_note'>>) {
  await ensure(db);
  const sets: string[] = [], vals: unknown[] = [];
  for (const k of ['payment', 'paid_bank', 'delivery'] as const) {
    const v = patch[k];
    if (v === undefined) continue;
    if (!(ALLOWED[k] as readonly string[]).includes(v)) throw new Error(`bad ${k}`);
    sets.push(`${k} = ?`); vals.push(v);
  }
  if (patch.admin_note !== undefined) { sets.push('admin_note = ?'); vals.push(String(patch.admin_note).slice(0, 2000)); }
  if (!sets.length) return null;
  sets.push('updated_at = ?'); vals.push(new Date().toISOString());
  await db.prepare(`UPDATE orders SET ${sets.join(', ')} WHERE id = ?`).bind(...vals, id).run();
  return db.prepare('SELECT * FROM orders WHERE id = ?').bind(id).first<OrderRow>();
}

export async function deleteOrder(db: D1Like, id: number) {
  await ensure(db);
  await db.prepare('DELETE FROM orders WHERE id = ?').bind(id).run();
}

/** ადმინის შემოწმება: GitHub ტოკენი, რომელსაც ამ რეპოზიტორიაში ჩაწერის უფლება აქვს (იგივე, რითაც ადმინ პანელში შედიხარ) */
const REPO = 'vano-adamishvili/scratchme-ge';
const cache = new Map<string, number>();
export async function isAdmin(request: Request) {
  const token = (request.headers.get('authorization') || '').replace(/^Bearer\s+/i, '').trim();
  if (!token || token.length > 200) return false;
  const hit = cache.get(token);
  if (hit && hit > Date.now()) return true;
  try {
    const r = await fetch(`https://api.github.com/repos/${REPO}`, { headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'User-Agent': 'scratchme-orders' } });
    if (!r.ok) return false;
    const j = (await r.json()) as { permissions?: { push?: boolean } };
    if (!j.permissions?.push) return false;
    cache.set(token, Date.now() + 10 * 60 * 1000);
    return true;
  } catch { return false; }
}
