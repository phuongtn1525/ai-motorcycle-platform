import { Link } from 'react-router-dom';
import { formatNumber, formatPrice, segmentLabel, statusMarker, styleOf } from '@/lib/motoData';
import { tr } from '@/lib/i18n';
import BikeImage from '@/components/BikeImage';

// Card view of the catalogue: one plate per model, image first, then the name, the segment,
// the four headline specifications and the listed price. Cells sit on a hairline grid (no
// boxes, no shadows) so the page still reads as a printed price guide. Sorting comes from the
// page (the same sort state as the table).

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

export default function BikeGrid({ rows }) {
  if (rows.length === 0) {
    return (
      <div className="py-16 text-center border-y border-surface-border">
        <p className="font-semibold text-primary">{tr('No bikes match the filters', 'Không có xe nào khớp bộ lọc')}</p>
        <p className="text-sm text-on-surface-variant mt-1">{tr('Try removing some filters.', 'Thử bỏ bớt điều kiện lọc.')}</p>
      </div>
    );
  }

  return (
    <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-px bg-surface-border border-y border-surface-border">
      {rows.map((row) => {
        const marker = statusMarker(row);
        const style = styleOf(row);
        return (
          <li key={row.model_key} className="bg-background hover:bg-surface transition-colors p-4 flex flex-col gap-3">
            <Link to={`/bike/${row.model_key}`} tabIndex={-1} aria-hidden="true" className="block">
              <BikeImage bike={row} size="card" />
            </Link>
            <div className="flex flex-col gap-0.5 min-w-0">
              <span className="label">{row.brand_label}</span>
              <div className="flex items-baseline justify-between gap-3">
                <Link to={`/bike/${row.model_key}`} className="font-semibold text-primary leading-snug hover:text-accent hover:underline underline-offset-4">
                  {row.model_name}
                  {marker && <span className="ml-2 text-xs font-normal text-on-surface-variant whitespace-nowrap">{marker}</span>}
                </Link>
                <span className="font-semibold num text-primary whitespace-nowrap">{formatPrice(row.price_vnd, { status: row.price_status })}</span>
              </div>
              <span className="text-xs text-on-surface-variant">
                {segmentLabel(row.segment)}
                {style && ` · ${style}`}
              </span>
            </div>
            <p className="mt-auto pt-2 border-t border-surface-border text-xs num text-on-surface-variant">{specLine(row)}</p>
          </li>
        );
      })}
    </ul>
  );
}
