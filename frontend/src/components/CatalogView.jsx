import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AlertTriangle, Loader2 } from 'lucide-react';
import { fetchAll } from '@/lib/supabase';
import { brandLabel, normalizeRow } from '@/lib/motoData';
import FilterBar from './FilterBar';
import DataTable from './DataTable';
import InsightPanel from './InsightPanel';

const EMPTY_FILTERS = { segments: [], bands: [], brand: 'all', search: '' };

export default function CatalogView() {
  const [rows, setRows] = useState([]);
  const [status, setStatus] = useState('loading'); // loading | ready | error
  const [error, setError] = useState(null);

  // ?q= comes from the header search box
  const [searchParams] = useSearchParams();
  const q = searchParams.get('q') ?? '';
  const [filters, setFilters] = useState({ ...EMPTY_FILTERS, search: q });
  useEffect(() => setFilters((f) => ({ ...f, search: q })), [q]);
  const [sort, setSort] = useState({ key: 'price_vnd', dir: 'asc' });

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        // v_models_analysis = tập chính: xe sạch (is_recommendable & !needs_review) + ≥200cc
        const data = await fetchAll('v_models_analysis');
        if (cancelled) return;
        setRows(data.map(normalizeRow));
        setStatus('ready');
      } catch (e) {
        if (cancelled) return;
        setError(e.message);
        setStatus('error');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const brands = useMemo(() => {
    const counts = new Map();
    for (const r of rows) counts.set(r.brand, (counts.get(r.brand) ?? 0) + 1);
    return [...counts.entries()]
      .map(([value, count]) => ({ value, count }))
      .sort((a, b) => brandLabel(a.value).localeCompare(brandLabel(b.value), 'vi'));
  }, [rows]);

  const filtered = useMemo(() => {
    const q = filters.search.trim().toLowerCase();
    return rows.filter((r) => {
      if (filters.segments.length && !filters.segments.includes(r.segment)) return false;
      if (filters.bands.length && !filters.bands.includes(r.price_band)) return false;
      if (filters.brand !== 'all' && r.brand !== filters.brand) return false;
      if (q && !`${r.model_name} ${r.brand_label}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [rows, filters]);

  const sorted = useMemo(() => {
    const { key, dir } = sort;
    const sign = dir === 'asc' ? 1 : -1;
    return [...filtered].sort((a, b) => {
      const x = a[key];
      const y = b[key];
      // null luôn xuống cuối, bất kể chiều sắp xếp — xe "Liên hệ" không nên chiếm đầu bảng
      if (x === null && y === null) return 0;
      if (x === null) return 1;
      if (y === null) return -1;
      if (typeof x === 'number' && typeof y === 'number') return (x - y) * sign;
      return String(x).localeCompare(String(y), 'vi') * sign;
    });
  }, [filtered, sort]);

  if (status === 'loading') {
    return (
      <div className="pt-32 pb-20 flex flex-col items-center gap-3 text-slate-500">
        <Loader2 size={28} className="animate-spin text-accent" />
        <p className="text-sm">Đang tải dữ liệu từ Supabase…</p>
      </div>
    );
  }

  if (status === 'error') {
    return (
      <div className="pt-32 pb-20 px-6 max-w-2xl mx-auto">
        <div className="border border-red-200 bg-red-50 rounded-xl p-6 flex gap-4">
          <AlertTriangle className="text-red-500 shrink-0" />
          <div>
            <h2 className="font-bold text-red-800">Không tải được dữ liệu</h2>
            <p className="text-sm text-red-700 mt-1 font-mono break-words">{error}</p>
            <p className="text-sm text-red-700 mt-3">
              Kiểm tra <code className="font-mono">frontend/.env.local</code> có
              <code className="font-mono"> VITE_SUPABASE_URL</code> và
              <code className="font-mono"> VITE_SUPABASE_PUBLISHABLE_KEY</code>, rồi khởi động lại dev server.
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="pt-24 pb-20 px-6 md:px-16 max-w-[1600px] mx-auto flex flex-col gap-6">
      <header>
        <h1 className="text-3xl font-bold tracking-tight text-primary">Dữ liệu thị trường mô tô phân khối lớn</h1>
        <p className="text-slate-600 mt-2 max-w-3xl">
          Tra cứu {rows.length} mẫu xe phân khối lớn (≥200cc) đang phân phối chính hãng tại Việt Nam — thông số, giá niêm
          yết và định vị phân khúc. Giá là giá niêm yết đã VAT, chưa gồm phí lăn bánh.
        </p>
      </header>

      <FilterBar
        brands={brands}
        filters={filters}
        onChange={setFilters}
        onReset={() => setFilters(EMPTY_FILTERS)}
        shown={sorted.length}
        total={rows.length}
      />

      <DataTable rows={sorted} sort={sort} onSortChange={setSort} />

      <section className="mt-4">
        <h2 className="text-xl font-bold text-primary mb-1">Góc nhìn thị trường</h2>
        <p className="text-sm text-slate-500 mb-4">Biểu đồ tính trên {sorted.length} xe đang hiển thị, cập nhật theo bộ lọc.</p>
        <InsightPanel rows={sorted} />
      </section>
    </div>
  );
}
