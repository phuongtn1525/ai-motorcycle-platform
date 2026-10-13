import { Search, X } from 'lucide-react';
import { PRICE_BANDS, SEGMENTS, brandLabel } from '@/lib/motoData';
import { tr } from '@/lib/i18n';

function Chip({ active, onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={
        'px-3 py-1.5 rounded text-sm border transition-colors ' +
        (active
          ? 'bg-primary text-white border-primary'
          : 'bg-white text-primary border-surface-border hover:border-primary')
      }
    >
      {children}
    </button>
  );
}

function Group({ label, children }) {
  return (
    <div className="flex flex-col gap-2">
      <span className="label">{label}</span>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );
}

export default function FilterBar({
  brands,
  filters,
  onChange,
  onReset,
  shown,
  total,
}) {
  const toggle = (key, value) => {
    const cur = filters[key];
    onChange({ ...filters, [key]: cur.includes(value) ? cur.filter((v) => v !== value) : [...cur, value] });
  };

  const hasFilter =
    filters.segments.length > 0 ||
    filters.bands.length > 0 ||
    filters.brand !== 'all' ||
    filters.search.trim() !== '';

  return (
    <div className="border-y border-surface-border py-5 flex flex-col gap-5">
      <Group label={tr('Segment', 'Phân khúc')}>
        {SEGMENTS.map((s) => (
          <Chip key={s.value} active={filters.segments.includes(s.value)} onClick={() => toggle('segments', s.value)}>
            {s.label}
          </Chip>
        ))}
      </Group>

      <Group label={tr('Price range', 'Khoảng giá')}>
        {PRICE_BANDS.map((b) => (
          <Chip key={b.value} active={filters.bands.includes(b.value)} onClick={() => toggle('bands', b.value)}>
            {b.label}
          </Chip>
        ))}
      </Group>

      <div className="flex flex-col md:flex-row md:items-end gap-4">
        <div className="flex flex-col gap-2">
          <span className="label">{tr('Brand', 'Hãng')}</span>
          <select
            value={filters.brand}
            onChange={(e) => onChange({ ...filters, brand: e.target.value })}
            className="h-10 px-3 pr-8 rounded border border-surface-border bg-white text-sm text-primary outline-none focus:border-primary min-w-52"
          >
            <option value="all">{tr('All brands', 'Tất cả hãng')} ({brands.length})</option>
            {brands.map((b) => (
              <option key={b.value} value={b.value}>
                {brandLabel(b.value)} ({b.count})
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-2 flex-1">
          <span className="label">{tr('Search by model name', 'Tìm theo tên xe')}</span>
          <div className="flex items-center h-10 px-3 rounded border border-surface-border bg-white focus-within:border-primary">
            <Search size={16} className="text-on-surface-variant shrink-0" />
            <input
              type="text"
              value={filters.search}
              onChange={(e) => onChange({ ...filters, search: e.target.value })}
              placeholder={tr('e.g. Ninja, Monster, Rebel…', 'vd: Ninja, Monster, Rebel…')}
              className="flex-1 px-2 bg-transparent text-sm outline-none"
            />
            {filters.search && (
              <button type="button" onClick={() => onChange({ ...filters, search: '' })} aria-label={tr('Clear search', 'Xoá tìm kiếm')} className="text-on-surface-variant hover:text-primary">
                <X size={16} />
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between border-t border-surface-border pt-4">
        <p className="text-sm text-on-surface-variant">
          {tr('Showing', 'Hiển thị')} <span className="font-semibold text-primary num">{shown}</span>
          <span className="text-on-surface-variant">/{total}</span> {tr('bikes', 'xe')}
        </p>
        {hasFilter && (
          <button type="button" onClick={onReset} className="text-sm text-accent hover:underline underline-offset-4">
            {tr('Clear filters', 'Xoá bộ lọc')}
          </button>
        )}
      </div>
    </div>
  );
}
