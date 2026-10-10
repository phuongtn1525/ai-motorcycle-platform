import { createClient } from '@supabase/supabase-js';

// CHỈ dùng publishable key ở frontend. Key này an toàn để lộ trong bundle:
// nó đi qua RLS, và RLS hiện chỉ cho SELECT. Secret key bypass RLS -> không bao giờ đưa vào đây.
const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

if (!url || !key) {
  throw new Error(
    'Thiếu VITE_SUPABASE_URL / VITE_SUPABASE_PUBLISHABLE_KEY.\n' +
      '  -> Tạo file frontend/.env.local theo mẫu .env.example rồi chạy lại npm run dev.'
  );
}
if (key.startsWith('sb_secret_')) {
  throw new Error(
    'VITE_SUPABASE_PUBLISHABLE_KEY đang chứa SECRET key — key này bypass toàn bộ RLS. ' +
      'Đổi sang key sb_publishable_ ngay.'
  );
}

export const supabase = createClient(url, key);

/**
 * Tải hết một view/bảng, có phân trang.
 * PostgREST chặn ~1000 dòng mỗi lần; v_models_analysis hiện 179 dòng nên 1 lần là đủ,
 * nhưng vẫn phân trang để dữ liệu lớn lên sau này không bị cắt âm thầm.
 */
export async function fetchAll(table, { pageSize = 1000, select = '*', order = null } = {}) {
  // Pass a unique `order` column for tables larger than one page: without a stable order,
  // rows can repeat or go missing between pages.
  const rows = [];
  for (let from = 0; ; from += pageSize) {
    let query = supabase.from(table).select(select);
    if (order) query = query.order(order);
    const { data, error } = await query.range(from, from + pageSize - 1);

    if (error) throw new Error(`Lỗi query ${table}: ${error.message}`);
    if (!data || data.length === 0) break;

    rows.push(...data);
    if (data.length < pageSize) break;
  }
  return rows;
}
