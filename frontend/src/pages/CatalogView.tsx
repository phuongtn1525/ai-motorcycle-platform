import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AlertTriangle, ArrowRight, LayoutGrid, Loader2, Rows3 } from 'lucide-react';
import { fetchCached } from '@/lib/supabase';
import { brandLabel, fullName, normalizeRow, priceNote } from '@/lib/motoData';
import { tr } from '@/lib/i18n';
import { usePageTitle } from '@/lib/usePageTitle';
import FilterBar from '@/components/catalog/FilterBar';
import DataTable, { COLUMNS } from '@/components/catalog/DataTable';
import BikeGrid from '@/components/catalog/BikeGrid';
import InsightPanel from '@/components/catalog/InsightPanel';

const EMPTY_FILTERS = { segments: [], bands: [], brand: 'all', search: '' };
const DEFAULT_SORT = { key: 'price_vnd', dir: 'asc' };
const DEFAULT_VIEW = 'cards'; // 'cards' (one plate per bike) | 'table' (sortable columns)
const MAX_COMPARE = 3; // as on the comparison page

// Filters, sort, view and the bikes picked for comparison live in the URL
// (?seg=naked,sport&band=..&brand=..&q=..&sort=price_vnd.desc&view=table&cmp=key1,key2)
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
    view: params.get('view') === 'table' ? 'table' : DEFAULT_VIEW,
    compare: list(params.get('cmp')).slice(0, MAX_COMPARE),
  };
}

function writeParams(filters, sort, view, compare) {
  const out: Record<string, string> = {};
  if (filters.segments.length) out.seg = filters.segments.join(',');
  if (filters.bands.length) out.band = filters.bands.join(',');
  if (filters.brand !== 'all') out.brand = filters.brand;
  if (filters.search) out.q = filters.search;
  if (sort.key !== DEFAULT_SORT.key || sort.dir !== DEFAULT_SORT.dir) out.sort = `${sort.key}.${sort.dir}`;
  if (view !== DEFAULT_VIEW) out.view = view;
  if (compare.length) out.cmp = compare.join(',');
  return out;
}

// sort choices offered in the card view (the table sorts by its column headers instead)
const SORT_OPTIONS = () => [
  { value: 'price_vnd.asc', label: tr('Price: low to high', 'Giá: thấp đến cao') },
  { value: 'price_vnd.desc', label: tr('Price: high to low', 'Giá: cao đến thấp') },
  { value: 'horsepower_hp.desc', label: tr('Power: high to low', 'Công suất: cao đến thấp') },
  { value: 'displacement_cc.desc', label: tr('Displacement: large to small', 'Dung tích: lớn đến nhỏ') },
  { value: 'weight_kg.asc', label: tr('Weight: light to heavy', 'Khối lượng: nhẹ đến nặng') },
  { value: 'model_name.asc', label: tr('Name: A to Z', 'Tên: A đến Z') },
];

function SortSelect({ sort, onChange }) {
  const value = `${sort.key}.${sort.dir}`;
  const options = SORT_OPTIONS();
  // a sort chosen in the table view (any column) stays in force here and is named as such
  if (!options.some((o) => o.value === value)) {
    const col = COLUMNS().find((c) => c.key === sort.key);
    options.unshift({
      value,
      label: `${col?.label ?? sort.key} (${sort.dir === 'asc' ? tr('ascending', 'tăng dần') : tr('descending', 'giảm dần')})`,
    });
  }
  return (
    <label className="flex items-center gap-2 text-sm">
      <span className="label">{tr('Sort by', 'Sắp xếp')}</span>
      <select
        value={value}
        onChange={(e) => {
          const [key, dir] = e.target.value.split('.');
          onChange({ key, dir });
        }}
        className="h-9 px-3 pr-8 rounded border border-surface-border bg-white text-sm text-primary focus:border-primary"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}

/** Cards | Table switch, styled like the EN/VN switch in the header */
function ViewSwitch({ view, onChange }) {
  const options = [
    { value: 'cards', label: tr('Cards', 'Thẻ'), Icon: LayoutGrid },
    { value: 'table', label: tr('Table', 'Bảng'), Icon: Rows3 },
  ];
  return (
    <div role="group" aria-label={tr('View', 'Kiểu hiển thị')} className="flex items-center h-9 rounded border border-surface-border overflow-hidden text-sm shrink-0">
      {options.map(({ value, label, Icon }) => (
        <button
          key={value}
          type="button"
          aria-pressed={view === value}
          onClick={() => onChange(value)}
          className={
            'inline-flex items-center gap-1.5 px-3 h-full transition-colors ' +
            (view === value ? 'bg-primary text-white' : 'bg-white text-on-surface-variant hover:text-primary')
          }
        >
          <Icon size={15} aria-hidden="true" />
          {label}
        </button>
      ))}
    </div>
  );
}

export default function CatalogView() {
  const [rows, setRows] = useState([]);
  const [status, setStatus] = useState('loading'); // loading | ready | error
  const [error, setError] = useState(null);

  usePageTitle(tr('Bike catalogue', 'Danh mục xe'));
  // ?q= also comes from the header search box
  const [searchParams, setSearchParams] = useSearchParams();
  const { filters, sort, view, compare } = useMemo(() => readParams(searchParams), [searchParams]);
  const setFilters = (f) => setSearchParams(writeParams(f, sort, view, compare), { replace: true });
  const setSort = (s) => setSearchParams(writeParams(filters, s, view, compare), { replace: true });
  const setView = (v) => setSearchParams(writeParams(filters, sort, v, compare), { replace: true });
  const setCompare = (keys) => setSearchParams(writeParams(filters, sort, view, keys), { replace: true });
  // reads the address bar itself (updated at once by replace), not the params of the last render,
  // so two quick clicks never overwrite each other
  const toggleCompare = (key) => {
    const cur = readParams(new URLSearchParams(window.location.search));
    const keys = cur.compare.includes(key)
      ? cur.compare.filter((k) => k !== key)
      : cur.compare.length < MAX_COMPARE ? [...cur.compare, key] : cur.compare;
    setSearchParams(writeParams(cur.filters, cur.sort, cur.view, keys), { replace: true });
  };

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

      <div className="flex flex-wrap items-center justify-between gap-3">
        {view === 'cards' ? <SortSelect sort={sort} onChange={setSort} /> : <span className="text-sm text-on-surface-variant">{tr('Click a column heading to sort.', 'Bấm tiêu đề cột để sắp xếp.')}</span>}
        <ViewSwitch view={view} onChange={setView} />
      </div>

      {view === 'cards' ? (
        <BikeGrid rows={sorted} compare={compare} compareFull={compare.length >= MAX_COMPARE} onToggleCompare={toggleCompare} />
      ) : (
        <DataTable rows={sorted} sort={sort} onSortChange={setSort} compare={compare} compareFull={compare.length >= MAX_COMPARE} onToggleCompare={toggleCompare} />
      )}

      {/* the bikes picked for comparison, kept in view at the bottom of the screen */}
      {compare.length > 0 && (
        <div className="sticky bottom-0 z-20 -mx-4 md:-mx-8 px-4 md:px-8 py-3 bg-background border-t border-primary flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
          <p className="text-sm text-primary min-w-0">
            <span className="font-semibold">{tr(`${compare.length} of ${MAX_COMPARE} picked:`, `Đã chọn ${compare.length}/${MAX_COMPARE}:`)}</span>{' '}
            {compare
              .map((k) => rows.find((r) => r.model_key === k))
              .filter(Boolean)
              .map((r) => fullName(r.brand_label, r.model_name))
              .join(', ')}
          </p>
          <div className="flex items-center gap-5 text-sm shrink-0">
            <button type="button" onClick={() => setCompare([])} className="text-on-surface-variant hover:text-primary">
              {tr('Clear', 'Bỏ chọn')}
            </button>
            <Link
              to={`/compare?bikes=${compare.join(',')}`}
              className="inline-flex items-center gap-1.5 h-9 px-4 rounded bg-primary text-white font-medium hover:bg-accent transition-colors"
            >
              {compare.length === 1 ? tr('Open in Compare', 'Mở trang so sánh') : tr(`Compare ${compare.length} bikes`, `So sánh ${compare.length} xe`)}
              <ArrowRight size={15} aria-hidden="true" />
            </Link>
          </div>
        </div>
      )}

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
