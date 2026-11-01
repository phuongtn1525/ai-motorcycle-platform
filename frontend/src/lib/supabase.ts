import { createClient } from '@supabase/supabase-js';

// ONLY the publishable key belongs in the frontend. It is safe in the bundle: it goes through
// RLS, and RLS only allows SELECT. The secret key bypasses RLS -> never put it here.
const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

if (!url || !key) {
  throw new Error(
    'Missing VITE_SUPABASE_URL / VITE_SUPABASE_PUBLISHABLE_KEY.\n' +
      '  -> Create frontend/.env.local from .env.example, then run npm run dev again.'
  );
}
if (key.startsWith('sb_secret_')) {
  throw new Error(
    'VITE_SUPABASE_PUBLISHABLE_KEY holds a SECRET key, which bypasses all RLS. ' +
      'Replace it with an sb_publishable_ key now.'
  );
}

// The site has no sign-in: keep supabase-js from storing a session in the browser.
export const supabase = createClient(url, key, {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
});

/**
 * Load a whole view/table, paginated.
 * PostgREST caps ~1000 rows per request; v_models_analysis has 180 rows so one page is enough,
 * but paginating keeps a larger dataset from being cut off silently later.
 */
export async function fetchAll(table, { pageSize = 1000, select = '*', order = null } = {}) {
  // Pass a unique `order` column for tables larger than one page: without a stable order,
  // rows can repeat or go missing between pages.
  const rows = [];
  for (let from = 0; ; from += pageSize) {
    let query = supabase.from(table).select(select);
    if (order) query = query.order(order);
    const { data, error } = await query.range(from, from + pageSize - 1);

    if (error) throw new Error(`Query failed on ${table}: ${error.message}`);
    if (!data || data.length === 0) break;

    rows.push(...data);
    if (data.length < pageSize) break;
  }
  return rows;
}

// Session cache for the catalogue views: every page reads the same ~180 rows, so they are
// fetched once and shared between pages instead of re-downloaded on each navigation.
const CACHE_TTL_MS = 10 * 60 * 1000;
const cache = new Map();

/** fetchAll with a 10-minute in-memory cache; a failed request is not cached. */
export function fetchCached(table, opts = {}) {
  const key = `${table}|${JSON.stringify(opts)}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_TTL_MS) return hit.promise;
  const promise = fetchAll(table, opts).catch((e) => {
    cache.delete(key);
    throw e;
  });
  cache.set(key, { at: Date.now(), promise });
  return promise;
}
