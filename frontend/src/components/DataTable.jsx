import { ArrowDown, ArrowUp, ChevronsUpDown } from 'lucide-react';
import { formatNumber, formatPriceTrieu, segmentColor, segmentLabel } from '@/lib/motoData';

/** align: 'l' | 'r'. numeric=true thì sort theo số, false thì sort theo chuỗi. */
const COLUMNS = [
  { key: 'brand_label', label: 'Hãng', numeric: false, align: 'l' },
  { key: 'model_name', label: 'Tên xe', numeric: false, align: 'l' },
  { key: 'segment', label: 'Phân khúc', numeric: false, align: 'l' },
  { key: 'displacement_cc', label: 'Dung tích', unit: 'cc', numeric: true, align: 'r' },
  { key: 'horsepower_hp', label: 'Công suất', unit: 'HP', numeric: true, align: 'r' },
  { key: 'torque_nm', label: 'Mô-men', unit: 'Nm', numeric: true, align: 'r' },
  { key: 'weight_kg', label: 'Khối lượng', unit: 'kg', numeric: true, align: 'r' },
  { key: 'price_vnd', label: 'Giá', unit: 'triệu đồng', numeric: true, align: 'r' },
];

function SortIcon({ state }) {
  if (state === 'asc') return <ArrowUp size={13} className="shrink-0" />;
  if (state === 'desc') return <ArrowDown size={13} className="shrink-0" />;
  return <ChevronsUpDown size={13} className="shrink-0 opacity-30 group-hover:opacity-70" />;
}

function PriceCell({ row }) {
  // on_request KHÔNG phải thiếu dữ liệu — là câu trả lời chính thức của hãng.
  if (row.price_status === 'on_request') {
    return (
      <span className="inline-block px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-xs font-semibold whitespace-nowrap">
        Liên hệ
      </span>
    );
  }
  if (row.price_vnd === null) return <span className="text-slate-300">—</span>;
  return (
    <span className="font-semibold tabular-nums">
      {formatPriceTrieu(row.price_vnd)}
      <span className="text-slate-400 font-normal ml-1 text-xs">tr</span>
    </span>
  );
}

export default function DataTable({ rows, sort, onSortChange }) {
  const handleSort = (col) => {
    if (sort.key === col.key) {
      onSortChange({ key: col.key, dir: sort.dir === 'asc' ? 'desc' : 'asc' });
    } else {
      // cột số mặc định tăng dần, cột chữ cũng tăng dần (A→Z)
      onSortChange({ key: col.key, dir: 'asc' });
    }
  };

  return (
    <div className="border border-surface-border rounded-xl bg-white overflow-hidden">
      {/* mobile: cho cuộn ngang thay vì bóp chữ */}
      <div className="overflow-x-auto">
        <table className="w-full min-w-[900px] text-sm border-collapse">
          <thead>
            <tr className="bg-surface border-b border-surface-border">
              {COLUMNS.map((col) => {
                const state = sort.key === col.key ? sort.dir : null;
                return (
                  <th
                    key={col.key}
                    scope="col"
                    onClick={() => handleSort(col)}
                    className={
                      'group px-4 py-3 font-bold text-xs uppercase tracking-wider cursor-pointer select-none whitespace-nowrap transition-colors ' +
                      (state ? 'text-accent' : 'text-slate-500 hover:text-primary') +
                      (col.align === 'r' ? ' text-right' : ' text-left')
                    }
                  >
                    <span className={'inline-flex items-center gap-1.5 ' + (col.align === 'r' ? 'flex-row-reverse' : '')}>
                      <SortIcon state={state} />
                      <span>
                        {col.label}
                        {col.unit && <span className="ml-1 normal-case font-medium text-slate-400">({col.unit})</span>}
                      </span>
                    </span>
                  </th>
                );
              })}
            </tr>
          </thead>

          <tbody>
            {rows.map((row) => (
              <tr key={row.model_key} className="border-b border-slate-100 last:border-0 hover:bg-sky-50/70 transition-colors">
                <td className="px-4 py-3 whitespace-nowrap text-slate-600">{row.brand_label}</td>
                <td className="px-4 py-3 font-semibold text-primary">{row.model_name}</td>
                <td className="px-4 py-3 whitespace-nowrap">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: segmentColor(row.segment) }} />
                    <span className="text-slate-600">{segmentLabel(row.segment)}</span>
                  </span>
                </td>
                <td className="px-4 py-3 text-right tabular-nums text-slate-700">{formatNumber(row.displacement_cc, 0)}</td>
                <td className="px-4 py-3 text-right tabular-nums text-slate-700">{formatNumber(row.horsepower_hp)}</td>
                <td className="px-4 py-3 text-right tabular-nums text-slate-700">{formatNumber(row.torque_nm)}</td>
                <td className="px-4 py-3 text-right tabular-nums text-slate-700">{formatNumber(row.weight_kg)}</td>
                <td className="px-4 py-3 text-right">
                  <PriceCell row={row} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {rows.length === 0 && (
        <div className="py-16 text-center">
          <p className="font-semibold text-slate-700">Không có xe nào khớp bộ lọc</p>
          <p className="text-sm text-slate-500 mt-1">Thử bỏ bớt điều kiện lọc.</p>
        </div>
      )}
    </div>
  );
}

export { COLUMNS };
