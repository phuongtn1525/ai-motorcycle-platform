// Nhãn hiển thị + tiện ích format cho dữ liệu Elarus.
// Nguồn dữ liệu: view v_models_analysis (xe sạch, phân khối lớn ≥200cc).

/** brand thô trong DB -> tên hiển thị đẹp */
export const BRAND_LABELS = {
  aprilia: 'Aprilia',
  benda: 'Benda',
  bmw: 'BMW',
  brixton: 'Brixton',
  cfmoto: 'CFMoto',
  ducati: 'Ducati',
  harley_davidson: 'Harley-Davidson',
  honda: 'Honda',
  kawasaki: 'Kawasaki',
  moto_guzzi: 'Moto Guzzi',
  qj_motor: 'QJ Motor',
  royal_enfield: 'Royal Enfield',
  triumph: 'Triumph',
  voge: 'Voge',
  yamaha: 'Yamaha',
};

export const brandLabel = (b) => BRAND_LABELS[b] ?? b ?? '—';

/** "Brixton" + "Brixton Cromwell 1200X" -> "Brixton Cromwell 1200X" (some crawled model names
 *  already start with the brand; prefixing it again would print it twice) */
export function fullName(brandLbl, model) {
  if (!model) return brandLbl ?? '—';
  return model.toLowerCase().startsWith(String(brandLbl).toLowerCase()) ? model : `${brandLbl} ${model}`;
}

/** 6 phân khúc của v_models_analysis */
export const SEGMENTS = [
  { value: 'sport', label: 'Sport', color: '#0EA5E9' },
  { value: 'naked', label: 'Naked', color: '#8B5CF6' },
  { value: 'adventure', label: 'Adventure', color: '#10B981' },
  { value: 'cruiser', label: 'Cruiser', color: '#F59E0B' },
  { value: 'touring', label: 'Touring', color: '#EF4444' },
  { value: 'retro', label: 'Retro — cổ điển', color: '#64748B' },
];

const SEG_MAP = Object.fromEntries(SEGMENTS.map((s) => [s.value, s]));
export const segmentLabel = (s) => SEG_MAP[s]?.label ?? s ?? '—';
export const segmentColor = (s) => SEG_MAP[s]?.color ?? '#94A3B8';

/** price_band lấy đúng chuỗi DB đang lưu — đừng tự chế lại chuỗi khác */
export const PRICE_BANDS = [
  { value: '<200tr', label: 'Dưới 200tr' },
  { value: '200-400tr', label: '200 – 400tr' },
  { value: '400-700tr', label: '400 – 700tr' },
  { value: '700tr-1.2ty', label: '700tr – 1,2 tỷ' },
  { value: '>1.2ty', label: 'Trên 1,2 tỷ' },
];

/** category thô -> nhãn tiếng Việt (category chi tiết hơn segment) */
const CATEGORY_LABELS = {
  naked: 'Naked',
  adventure: 'Adventure',
  cruiser: 'Cruiser',
  sport: 'Sport',
  touring: 'Touring',
  scrambler: 'Scrambler',
  classic: 'Classic',
  retro: 'Retro',
  sport_touring: 'Sport touring',
};
export const categoryLabel = (c) => CATEGORY_LABELS[c] ?? c ?? '—';

// ---------------------------------------------------------------- format số

/** 1234.5 -> "1.234,5" (kiểu VN: chấm ngăn nghìn, phẩy thập phân) */
export function formatNumber(value, maxDigits = 1) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) return '—';
  return new Intl.NumberFormat('vi-VN', { maximumFractionDigits: maxDigits }).format(Number(value));
}

/** giá VND -> số triệu đồng đã format, vd 599900000 -> "599,9" */
export function formatPriceTrieu(priceVnd, maxDigits = 1) {
  if (priceVnd === null || priceVnd === undefined) return null;
  return formatNumber(Number(priceVnd) / 1e6, maxDigits);
}

/** ép các cột số về Number — PostgREST trả numeric dưới dạng chuỗi */
const NUMERIC_FIELDS = [
  'displacement_cc',
  'cylinders',
  'horsepower_hp',
  'torque_nm',
  'weight_kg',
  'seat_height_mm',
  'tank_liter',
  'price_vnd',
  'power_to_weight',
  'price_per_cc',
  'price_residual_pct',
];

export function normalizeRow(row) {
  const out = { ...row };
  for (const f of NUMERIC_FIELDS) {
    const v = out[f];
    out[f] = v === null || v === undefined || v === '' ? null : Number(v);
  }
  out.brand_label = brandLabel(out.brand);
  out.segment_label = segmentLabel(out.segment);
  out.price_trieu = out.price_vnd === null ? null : out.price_vnd / 1e6;
  return out;
}

/** trung vị, bỏ qua null */
export function median(values) {
  const xs = values.filter((v) => v !== null && v !== undefined && !Number.isNaN(v)).sort((a, b) => a - b);
  if (xs.length === 0) return null;
  const mid = Math.floor(xs.length / 2);
  return xs.length % 2 ? xs[mid] : (xs[mid - 1] + xs[mid]) / 2;
}
