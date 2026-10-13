import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AlertTriangle, Loader2 } from 'lucide-react';
import { fetchCached } from '@/lib/supabase';
import { brandLabel, normalizeRow, priceNote } from '@/lib/motoData';
import { tr } from '@/lib/i18n';
import { usePageTitle } from '@/lib/usePageTitle';
import FilterBar from './FilterBar';
import DataTable from './DataTable';
import InsightPanel from './InsightPanel';

const EMPTY_FILTERS = { segments: [], bands: [], brand: 'all', search: '' };
const DEFAULT_SORT = { key: 'price_vnd', dir: 'asc' };

// Filters and sort live in the URL (?seg=naked,sport&band=..&brand=..&q=..&sort=price_vnd.desc)
// so a filtered catalogue can be shared, bookmarked, and survives the back button.
const list = (v) => (v ? v.split(',').filter(Boolean) : []);

function readParams(params) {
  const [key, dir] = (params.get('sort') ?? '').split('.');
  return {
    filters: {
      segments: list(params.get('seg')),
      bands: list(params.get('band')),
      brand: params.get('brand') || 'all',
      search: params.get('q') ?? '',
    },
    sort: key ? { key, dir: dir === 'desc' ? 'desc' : 'asc' } : DEFAULT_SORT,
  };
}

function writeParams(filters, sort) {
  const out = {};
  if (filters.segments.length) out.seg = filters.segments.join(',');
  if (filters.bands.length) out.band = filters.bands.join(',');
  if (filters.brand !== 'all') out.brand = filters.brand;
  if (filters.search) out.q = filters.search;
  if (sort.key !== DEFAULT_SORT.key || sort.dir !== DEFAULT_SORT.dir) out.sort = `${sort.key}.${sort.dir}`;
  return out;
}

export default function CatalogView() {
  const [rows, setRows] = useState([]);
  const [status, setStatus] = useState('loading'); // loading | ready | error
  const [error, setError] = useState(null);

  usePageTitle(tr('Bike catalogue', 'Danh mục xe'));
  // ?q= also comes from the header search box
  const [searchParams, setSearchParams] = useSearchParams();
  const { filters, sort } = useMemo(() => readParams(searchParams), [searchParams]);
  const setFilters = (f) => setSearchParams(writeParams(f, sort), { replace: true });
  const setSort = (s) => setSearchParams(writeParams(filters, s), { replace: true });

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        // v_models_analysis = the main set: clean models (is_recommendable & !needs_review), ≥200cc
        const data = await fetchCached('v_models_analysis');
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
      // nulls always go last, whatever the direction — "on request" bikes should not top the table
      if (x === null && y === null) return 0;
      if (x === null) return 1;
      if (y === null) return -1;
      if (typeof x === 'number' && typeof y === 'number') return (x - y) * sign;
      return String(x).localeCompare(String(y), 'vi') * sign;
    });
  }, [filtered, sort]);

  if (status === 'loading') {
    return (
      <div className="pt-24 pb-16 flex flex-col items-center gap-3 text-on-surface-variant">
        <Loader2 size={24} className="animate-spin" />
        <p className="text-sm">{tr('Loading data from Supabase…', 'Đang tải dữ liệu từ Supabase…')}</p>
      </div>
    );
  }

  if (status === 'error') {
    return (
      <div className="pt-16 pb-16 px-4 max-w-2xl mx-auto">
        <div className="border border-danger-zone/30 bg-danger-zone/5 rounded-md p-6 flex gap-4">
          <AlertTriangle className="text-danger-zone shrink-0" />
          <div>
            <h2 className="font-semibold text-danger-zone">{tr('Could not load the data', 'Không tải được dữ liệu')}</h2>
            <p className="text-sm text-primary mt-1 font-mono break-words">{error}</p>
            <p className="text-sm text-primary mt-3">
              {tr('Check that', 'Kiểm tra')} <code className="font-mono">frontend/.env.local</code> {tr('has', 'có')}
              <code className="font-mono"> VITE_SUPABASE_URL</code> {tr('and', 'và')}
              <code className="font-mono"> VITE_SUPABASE_PUBLISHABLE_KEY</code>
              {tr(', then restart the dev server.', ', rồi khởi động lại dev server.')}
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="pt-10 px-4 md:px-8 max-w-[1280px] mx-auto w-full flex flex-col gap-6">
      <header>
        <h1 className="font-serif text-3xl md:text-4xl font-semibold text-primary">{tr('Bike catalogue', 'Danh mục xe')}</h1>
        <p className="text-on-surface-variant mt-2 max-w-3xl">
          {tr(
            `Look up ${rows.length} big-bike models (≥200cc) sold through official distributors in Vietnam: specifications, listed prices and segment. Click a model name for its details and price history.`,
            `Tra cứu ${rows.length} mẫu xe phân khối lớn (≥200cc) đang phân phối chính hãng tại Việt Nam — thông số, giá niêm yết và định vị phân khúc. Bấm tên xe để xem chi tiết và lịch sử giá.`
          )}{' '}
          {priceNote()}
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

      <section className="mt-8">
        <h2 className="font-serif text-2xl font-semibold text-primary mb-1">{tr('Charts', 'Biểu đồ')}</h2>
        <p className="text-sm text-on-surface-variant mb-4">
          {tr(
            `Based on the ${sorted.length} bikes shown; the charts follow the filters.`,
            `Biểu đồ tính trên ${sorted.length} xe đang hiển thị, cập nhật theo bộ lọc.`
          )}
        </p>
        <InsightPanel rows={sorted} />
      </section>
    </div>
  );
}
