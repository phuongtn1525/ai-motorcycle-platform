import { Search, X } from 'lucide-react';
import { PRICE_BANDS, SEGMENTS, brandLabel } from '@/lib/motoData';

function Chip({ active, onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={
        'px-3 py-1.5 rounded-full text-sm font-medium border transition-colors ' +
        (active
          ? 'bg-accent text-white border-accent'
          : 'bg-white text-slate-700 border-slate-300 hover:border-accent hover:text-accent')
      }
    >
      {children}
    </button>
  );
}

function Group({ label, children }) {
  return (
    <div className="flex flex-col gap-2">
      <span className="text-xs font-bold uppercase tracking-wider text-slate-500">{label}</span>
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
    <div className="bg-surface border border-surface-border rounded-xl p-5 flex flex-col gap-5">
      <Group label="Phân khúc">
        {SEGMENTS.map((s) => (
          <Chip key={s.value} active={filters.segments.includes(s.value)} onClick={() => toggle('segments', s.value)}>
            {s.label}
          </Chip>
        ))}
      </Group>

      <Group label="Khoảng giá">
        {PRICE_BANDS.map((b) => (
          <Chip key={b.value} active={filters.bands.includes(b.value)} onClick={() => toggle('bands', b.value)}>
            {b.label}
          </Chip>
        ))}
      </Group>

      <div className="flex flex-col md:flex-row md:items-end gap-4">
        <div className="flex flex-col gap-2">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Hãng</span>
          <select
            value={filters.brand}
            onChange={(e) => onChange({ ...filters, brand: e.target.value })}
            className="h-10 px-3 pr-8 rounded-lg border border-slate-300 bg-white text-sm text-slate-800 outline-none focus:border-accent min-w-52"
          >
            <option value="all">Tất cả hãng ({brands.length})</option>
            {brands.map((b) => (
              <option key={b.value} value={b.value}>
                {brandLabel(b.value)} ({b.count})
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-2 flex-1">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Tìm theo tên xe</span>
          <div className="flex items-center h-10 px-3 rounded-lg border border-slate-300 bg-white focus-within:border-accent">
            <Search size={16} className="text-slate-400 shrink-0" />
            <input
              type="text"
              value={filters.search}
              onChange={(e) => onChange({ ...filters, search: e.target.value })}
              placeholder="vd: Ninja, Monster, Rebel…"
              className="flex-1 px-2 bg-transparent text-sm outline-none"
            />
            {filters.search && (
              <button type="button" onClick={() => onChange({ ...filters, search: '' })} className="text-slate-400 hover:text-slate-700">
                <X size={16} />
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between border-t border-surface-border pt-4">
        <p className="text-sm text-slate-600">
          Hiển thị <span className="font-bold text-primary">{shown}</span>
          <span className="text-slate-400">/{total}</span> xe
        </p>
        {hasFilter && (
          <button type="button" onClick={onReset} className="text-sm font-semibold text-accent hover:underline">
            Xoá bộ lọc
          </button>
        )}
      </div>
    </div>
  );
}
