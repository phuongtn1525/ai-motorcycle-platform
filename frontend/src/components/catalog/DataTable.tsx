import { Link } from 'react-router-dom';
import { ArrowDown, ArrowUp, ChevronsUpDown } from 'lucide-react';
import { formatNumber, formatPriceTrieu, onRequestLabel, segmentColor, segmentLabel, statusMarker, styleOf } from '@/lib/motoData';
import { tr } from '@/lib/i18n';
import BikeImage from '@/components/BikeImage';
import CompareToggle from '@/components/catalog/CompareToggle';

/** align: 'l' | 'r'. numeric=true sorts as numbers, false as text. A function so labels follow the language. */
const COLUMNS = () => [
  { key: 'brand_label', label: tr('Brand', 'Hãng'), numeric: false, align: 'l' },
  { key: 'model_name', label: tr('Model', 'Tên xe'), numeric: false, align: 'l' },
  { key: 'segment', label: tr('Segment', 'Phân khúc'), numeric: false, align: 'l' },
  { key: 'model_year', label: tr('Year', 'Năm'), numeric: true, align: 'r' },
  { key: 'displacement_cc', label: tr('Displacement', 'Dung tích'), unit: 'cc', numeric: true, align: 'r' },
  { key: 'horsepower_hp', label: tr('Power', 'Công suất'), unit: 'HP', numeric: true, align: 'r' },
  { key: 'torque_nm', label: tr('Torque', 'Mô-men'), unit: 'Nm', numeric: true, align: 'r' },
  { key: 'weight_kg', label: tr('Weight', 'Khối lượng'), unit: 'kg', numeric: true, align: 'r' },
  { key: 'price_vnd', label: tr('Price', 'Giá'), unit: tr('VND Mil', 'triệu đồng'), numeric: true, align: 'r' },
];

function SortIcon({ state }) {
  if (state === 'asc') return <ArrowUp size={13} className="shrink-0" />;
  if (state === 'desc') return <ArrowDown size={13} className="shrink-0" />;
  return <ChevronsUpDown size={13} className="shrink-0 opacity-30 group-hover:opacity-70" />;
}

function PriceCell({ row }) {
  // on_request is NOT missing data — it is the distributor's official answer.
  if (row.price_status === 'on_request') {
    return (
      <span className="text-sm text-on-surface-variant whitespace-nowrap">
        {onRequestLabel()}
      </span>
    );
  }
  if (row.price_vnd === null) return <span className="text-on-surface-variant">—</span>;
  return (
    <span className="font-semibold tabular-nums">
      {formatPriceTrieu(row.price_vnd)}
      <span className="text-on-surface-variant font-normal ml-1 text-xs">{tr('Mil', 'tr')}</span>
    </span>
  );
}

export default function DataTable({ rows, sort, onSortChange, compare = [], compareFull = false, onToggleCompare = (_key: string) => {} }) {
  const handleSort = (col) => {
    if (sort.key === col.key) {
      onSortChange({ key: col.key, dir: sort.dir === 'asc' ? 'desc' : 'asc' });
    } else {
      // a new column sorts ascending (numbers low→high, text A→Z)
      onSortChange({ key: col.key, dir: 'asc' });
    }
  };

  return (
    <div className="border-y border-surface-border bg-white overflow-hidden">
      {/* mobile: scroll sideways instead of squeezing the text. `relative` makes this box the
          containing block of the absolutely positioned sr-only labels in the header, which would
          otherwise escape the scroll box and widen the whole page */}
      <div className="relative overflow-x-auto">
        <table className="w-full min-w-[1060px] text-sm border-collapse num">
          <thead>
            <tr className="bg-surface border-b border-surface-border">
              <th scope="col" className="pl-4 pr-0 py-2.5 w-20">
                <span className="sr-only">{tr('Image', 'Ảnh')}</span>
              </th>
              {COLUMNS().map((col) => {
                const state = sort.key === col.key ? sort.dir : null;
                return (
                  <th
                    key={col.key}
                    scope="col"
                    aria-sort={state === 'asc' ? 'ascending' : state === 'desc' ? 'descending' : 'none'}
                    className={'px-4 py-2.5 font-medium text-xs whitespace-nowrap ' + (col.align === 'r' ? 'text-right' : 'text-left')}
                  >
                    <button
                      type="button"
                      onClick={() => handleSort(col)}
                      className={
                        'group inline-flex items-center gap-1.5 select-none transition-colors rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ' +
                        (state ? 'text-primary ' : 'text-on-surface-variant hover:text-primary ') +
                        (col.align === 'r' ? 'flex-row-reverse' : '')
                      }
                    >
                      <SortIcon state={state} />
                      <span>
                        {col.label}
                        {col.unit && <span className="ml-1 font-normal text-on-surface-variant">({col.unit})</span>}
                      </span>
                    </button>
                  </th>
                );
              })}
              <th scope="col" className="pl-2 pr-4 py-2.5 w-24">
                <span className="sr-only">{tr('Pick for comparison', 'Chọn để so sánh')}</span>
              </th>
            </tr>
          </thead>

          <tbody>
            {rows.map((row) => (
              <tr key={row.model_key} className="border-b border-surface-border last:border-0 hover:bg-surface transition-colors">
                <td className="pl-4 pr-0 py-2">
                  <Link to={`/bike/${row.model_key}`} tabIndex={-1} aria-hidden="true" className="block">
                    <BikeImage bike={row} size="thumb" />
                  </Link>
                </td>
                <td className="px-4 py-3 whitespace-nowrap text-on-surface-variant">{row.brand_label}</td>
                <td className="px-4 py-3">
                  <Link to={`/bike/${row.model_key}`} className="font-medium text-primary hover:text-accent hover:underline underline-offset-4">
                    {row.model_name}
                  </Link>
                  {statusMarker(row) && (
                    <span className="ml-2 text-xs text-on-surface-variant whitespace-nowrap">{statusMarker(row)}</span>
                  )}
                </td>
                <td className="px-4 py-3 whitespace-nowrap">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: segmentColor(row.segment) }} />
                    <span className="text-on-surface-variant">{segmentLabel(row.segment)}</span>
                    {/* the finer body style, when it differs from the segment (e.g. Bobber in Cruiser) */}
                    {styleOf(row) && <span className="text-xs text-on-surface-variant">· {styleOf(row)}</span>}
                  </span>
                </td>
                <td className="px-4 py-3 text-right tabular-nums text-primary">
                  {/* model year is missing for most crawled models: show a dash, never a guess */}
                  {row.model_year ?? <span className="text-on-surface-variant">—</span>}
                </td>
                <td className="px-4 py-3 text-right tabular-nums text-primary">{formatNumber(row.displacement_cc, 0)}</td>
                <td className="px-4 py-3 text-right tabular-nums text-primary">{formatNumber(row.horsepower_hp)}</td>
                <td className="px-4 py-3 text-right tabular-nums text-primary">{formatNumber(row.torque_nm)}</td>
                <td className="px-4 py-3 text-right tabular-nums text-primary">{formatNumber(row.weight_kg)}</td>
                <td className="px-4 py-3 text-right">
                  <PriceCell row={row} />
                </td>
                <td className="pl-2 pr-4 py-3 text-right">
                  <CompareToggle picked={compare.includes(row.model_key)} full={compareFull} onToggle={() => onToggleCompare(row.model_key)} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {rows.length === 0 && (
        <div className="py-16 text-center">
          <p className="font-semibold text-primary">{tr('No bikes match the filters', 'Không có xe nào khớp bộ lọc')}</p>
          <p className="text-sm text-on-surface-variant mt-1">{tr('Try removing some filters.', 'Thử bỏ bớt điều kiện lọc.')}</p>
        </div>
      )}
    </div>
  );
}

export { COLUMNS };
