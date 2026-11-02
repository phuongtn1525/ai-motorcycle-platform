import { Link } from 'react-router-dom';
import { Check, Plus } from 'lucide-react';
import { formatNumber, formatPrice, keepTogether, segmentLabel, statusMarker, styleOf } from '@/lib/motoData';
import { tr } from '@/lib/i18n';
import BikeImage from '@/components/BikeImage';

// Card view of the catalogue: one plate per model, image first, then the name, the segment,
// the four headline specifications and the listed price. Cells sit on a hairline grid (no
// boxes, no shadows) so the page still reads as a printed price guide. Sorting comes from the
// page (the same sort state as the table). Each card can be picked for the comparison page.

function specLine(row) {
  return [
    row.displacement_cc !== null && `${formatNumber(row.displacement_cc, 0)} cc`,
    row.horsepower_hp !== null && `${formatNumber(row.horsepower_hp, 0)} HP`,
    row.torque_nm !== null && `${formatNumber(row.torque_nm, 0)} Nm`,
    row.weight_kg !== null && `${formatNumber(row.weight_kg, 0)} kg`,
  ]
    .filter(Boolean)
    .join(' · ');
}

export default function BikeGrid({ rows, compare = [], compareFull = false, onToggleCompare = (_key: string) => {} }) {
  if (rows.length === 0) {
    return (
      <div className="py-16 text-center border-y border-surface-border">
        <p className="font-semibold text-primary">{tr('No bikes match the filters', 'Không có xe nào khớp bộ lọc')}</p>
        <p className="text-sm text-on-surface-variant mt-1">{tr('Try removing some filters.', 'Thử bỏ bớt điều kiện lọc.')}</p>
      </div>
    );
  }

  // Hairlines come from each cell's right and bottom border. The list is 1px wider than its
  // frame, which clips the right border of the last column, so a part-filled last row ends on
  // the paper colour instead of a grey block.
  return (
    <div className="overflow-hidden border-t border-surface-border">
      <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 -mr-px">
        {rows.map((row) => {
          const marker = statusMarker(row);
          const style = styleOf(row);
          const name = keepTogether(row.model_name);
          return (
            <li key={row.model_key} className="border-r border-b border-surface-border bg-background hover:bg-surface transition-colors p-4 flex flex-col gap-3 min-w-0">
              <Link to={`/bike/${row.model_key}`} tabIndex={-1} aria-hidden="true" className="block">
                <BikeImage bike={row} size="card" />
              </Link>
              <div className="flex flex-col gap-0.5 min-w-0">
                <span className="label">{row.brand_label}</span>
                {/* name and price share one row; the name wraps, the price never leaves the card */}
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-3">
                  <Link
                    to={`/bike/${row.model_key}`}
                    className="font-semibold text-primary leading-snug [overflow-wrap:anywhere] hover:text-accent hover:underline underline-offset-4"
                  >
                    {name}
                  </Link>
                  <span className="font-semibold num text-primary whitespace-nowrap text-right">
                    {formatPrice(row.price_vnd, { status: row.price_status })}
                  </span>
                </div>
                <span className="text-xs text-on-surface-variant">
                  {segmentLabel(row.segment)}
                  {style && ` · ${style}`}
                  {marker && <span className="text-primary"> · {marker}</span>}
                </span>
              </div>
              <div className="mt-auto pt-2 border-t border-surface-border flex items-baseline justify-between gap-3">
                <p className="text-xs num text-on-surface-variant min-w-0">{specLine(row)}</p>
                {(() => {
                  const picked = compare.includes(row.model_key);
                  return (
                    <button
                      type="button"
                      aria-pressed={picked}
                      disabled={!picked && compareFull}
                      onClick={() => onToggleCompare(row.model_key)}
                      title={!picked && compareFull ? tr('Three bikes are already picked', 'Đã chọn đủ 3 xe') : undefined}
                      className={
                        'inline-flex items-center gap-1 text-xs shrink-0 whitespace-nowrap py-1 -my-1 ' +
                        (picked ? 'text-accent font-semibold' : 'text-on-surface-variant hover:text-accent disabled:opacity-40 disabled:hover:text-on-surface-variant')
                      }
                    >
                      {picked ? <Check size={13} aria-hidden="true" /> : <Plus size={13} aria-hidden="true" />}
                      {picked ? tr('Picked', 'Đã chọn') : tr('Compare', 'So sánh')}
                    </button>
                  );
                })()}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
