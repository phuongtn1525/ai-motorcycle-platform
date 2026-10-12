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

/** 7 phân khúc của v_models_analysis (segment); kiểu dáng chi tiết nằm ở category */
export const SEGMENTS = [
  { value: 'sport', label: 'Sport', color: '#3B6E8F' },
  { value: 'naked', label: 'Naked', color: '#6E5A8C' },
  { value: 'adventure', label: 'Adventure', color: '#4E7A4A' },
  { value: 'sport_touring', label: 'Sport touring', color: '#2E6E6A' },
  { value: 'touring', label: 'Touring', color: '#A63A1F' },
  { value: 'cruiser', label: 'Cruiser', color: '#B07A2A' },
  { value: 'retro', label: 'Retro — cổ điển', color: '#7D776B' },
];

const SEG_MAP = Object.fromEntries(SEGMENTS.map((s) => [s.value, s]));
export const segmentLabel = (s) => SEG_MAP[s]?.label ?? s ?? '—';
export const segmentColor = (s) => SEG_MAP[s]?.color ?? '#A39E92';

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
  sport: 'Sport',
  naked: 'Naked',
  supermoto: 'Supermoto',
  adventure: 'Adventure',
  dual_sport: 'Dual sport',
  sport_touring: 'Sport touring',
  touring: 'Touring',
  bagger: 'Bagger',
  cruiser: 'Cruiser',
  bobber: 'Bobber',
  power_cruiser: 'Power cruiser',
  classic: 'Classic',
  retro: 'Neo-retro',
  scrambler: 'Scrambler',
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
  'model_year',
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

// ------------------------------------------------ shared labels (one wording on every page)

/** K-Means price tiers (notebook 02); labels are ordered by ascending median price */
export const TIERS = [
  { value: 'entry', label: 'Nhập môn', note: 'xe đầu tiên lên PKL' },
  { value: 'mid', label: 'Phổ thông', note: 'xương sống thị trường' },
  { value: 'premium', label: 'Hiệu năng', note: 'bán công suất' },
  { value: 'flagship', label: 'Hạng nặng', note: 'bán dung tích & khối lượng' },
];
const TIER_MAP = Object.fromEntries(TIERS.map((t) => [t.value, t]));
export const tierLabel = (t) => (t ? TIER_MAP[t]?.label ?? t : null);

/** spec-based valuation flag (notebook 03, ±20% threshold). `bg` for bars, `text` for values. */
export const VALUE_FLAGS = [
  { value: 'underpriced', label: 'Giá thấp so với thông số', text: 'text-success-track', bg: 'bg-success-track' },
  { value: 'fair', label: 'Giá sát mức thông số', text: 'text-on-surface-variant', bg: 'bg-surface-dim' },
  { value: 'overpriced', label: 'Giá cao so với thông số', text: 'text-warn', bg: 'bg-warn' },
];
const FLAG_MAP = Object.fromEntries(VALUE_FLAGS.map((f) => [f.value, f]));
export const valueFlag = (f) => (f ? FLAG_MAP[f] ?? null : null);

/** "+12%" / "−8%" for price_residual_pct */
export const formatPct = (v, digits = 0) =>
  v === null || v === undefined ? '—' : `${v > 0 ? '+' : ''}${formatNumber(v, digits)}%`;

/**
 * Listed price for display. `short` uses "tr" (tables, dense lists); the long form says "triệu".
 * null -> "Liên hệ" only when the distributor answered "on request"; otherwise "—".
 */
export function formatPrice(vnd, { short = false, digits = 1, status = 'on_request' } = {}) {
  if (vnd === null || vnd === undefined) return status === 'on_request' ? 'Liên hệ' : '—';
  if (vnd >= 1e9) return `${formatNumber(vnd / 1e9, 2)} tỷ`;
  return `${formatPriceTrieu(vnd, digits)} ${short ? 'tr' : 'triệu'}`;
}

/** ISO date/timestamp -> "11/06/2026" */
export const formatDate = (iso) =>
  iso ? new Date(iso).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '—';

/** the price note shown under every price table */
export const PRICE_NOTE = 'Giá niêm yết đã gồm VAT, chưa gồm phí lăn bánh và khuyến mãi.';
