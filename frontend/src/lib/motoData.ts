// Display labels + formatting helpers for Elarus data.
// Labels are getters calling tr(), so they always return the active site language (lib/i18n.js).
import { locale, tr } from './i18n';

/** raw brand slug in the DB -> display name */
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
  return keepTogether(model.toLowerCase().startsWith(String(brandLbl).toLowerCase()) ? model : `${brandLbl} ${model}`);
}

/**
 * Model codes read as one unit: "R 18", "S 1000 R", "V4 S". A word of up to two characters is
 * tied with a no-break space to a neighbour of up to four, so a title never breaks as
 * "BMW R / 18 Transcontinental". Display only; search and keys use the raw name.
 */
export function keepTogether(name: string) {
  const words = String(name).split(' ');
  return words.reduce((out, w, i) => {
    if (i === 0) return w;
    const prev = words[i - 1];
    const tie = (prev.length <= 2 && w.length <= 4) || (w.length <= 2 && prev.length <= 4);
    return out + (tie ? ' ' : ' ') + w;
  }, '');
}

/** the 7 segments (column `segment`); the finer body style lives in `category` */
export const SEGMENTS = [
  { value: 'sport', label: 'Sport', color: '#3B6E8F' },
  { value: 'naked', label: 'Naked', color: '#6E5A8C' },
  { value: 'adventure', label: 'Adventure', color: '#4E7A4A' },
  { value: 'sport_touring', label: 'Sport Touring', color: '#2E6E6A' },
  { value: 'touring', label: 'Touring', color: '#A63A1F' },
  { value: 'cruiser', label: 'Cruiser', color: '#B07A2A' },
  { value: 'retro', get label() { return tr('Retro - Classic', 'Retro - Cổ điển'); }, color: '#7D776B' },
];

const SEG_MAP = Object.fromEntries(SEGMENTS.map((s) => [s.value, s]));
export const segmentLabel = (s) => SEG_MAP[s]?.label ?? s ?? '—';
export const segmentColor = (s) => SEG_MAP[s]?.color ?? '#A39E92';

/** `value` is the exact price_band string stored in the DB — do not invent other strings */
export const PRICE_BANDS = [
  { value: '<200tr', get label() { return tr('Under 200 Mil', 'Dưới 200tr'); } },
  { value: '200-400tr', get label() { return tr('200 – 400 Mil', '200 – 400tr'); } },
  { value: '400-700tr', get label() { return tr('400 – 700 Mil', '400 – 700tr'); } },
  { value: '700tr-1.2ty', get label() { return tr('700 Mil – 1.2 Bil', '700tr – 1,2 tỷ'); } },
  { value: '>1.2ty', get label() { return tr('Over 1.2 Bil', 'Trên 1,2 tỷ'); } },
];

/** raw category -> display label (category is finer than segment) */
const CATEGORY_LABELS = {
  sport: 'Sport',
  naked: 'Naked',
  supermoto: 'Supermoto',
  adventure: 'Adventure',
  dual_sport: 'Dual Sport',
  sport_touring: 'Sport Touring',
  touring: 'Touring',
  bagger: 'Bagger',
  cruiser: 'Cruiser',
  bobber: 'Bobber',
  power_cruiser: 'Power Cruiser',
  classic: 'Classic',
  retro: 'Neo-retro',
  scrambler: 'Scrambler',
};
export const categoryLabel = (c) => CATEGORY_LABELS[c] ?? c ?? '—';

/** the body style when it is narrower than the segment ("Bagger" in Touring), else null.
 *  "classic" is already named by the segment label "Retro - Classic", so it is not repeated. */
export function styleOf(row) {
  if (!row.category || row.category === row.segment) return null;
  if (row.category === 'classic' && row.segment === 'retro') return null;
  return categoryLabel(row.category);
}

// ---------------------------------------------------------------- number formatting

/** 1234.5 -> "1,234.5" in English, "1.234,5" in Vietnamese */
export function formatNumber(value, maxDigits = 1) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) return '—';
  return new Intl.NumberFormat(locale(), { maximumFractionDigits: maxDigits }).format(Number(value));
}

/** VND -> formatted millions, e.g. 599900000 -> "599.9" (en) / "599,9" (vi) */
export function formatPriceTrieu(priceVnd, maxDigits = 1) {
  if (priceVnd === null || priceVnd === undefined) return null;
  return formatNumber(Number(priceVnd) / 1e6, maxDigits);
}

/** coerce numeric columns to Number — PostgREST returns numeric as strings */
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

/** median, ignoring nulls */
export function median(values) {
  const xs = values.filter((v) => v !== null && v !== undefined && !Number.isNaN(v)).sort((a, b) => a - b);
  if (xs.length === 0) return null;
  const mid = Math.floor(xs.length / 2);
  return xs.length % 2 ? xs[mid] : (xs[mid - 1] + xs[mid]) / 2;
}

// ------------------------------------------------ shared labels (one wording on every page)

/** K-Means price tiers (notebook 02); labels are ordered by ascending median price */
const tier = (value, en, vi, noteEn, noteVi) => ({
  value,
  get label() { return tr(en, vi); },
  get note() { return tr(noteEn, noteVi); },
});
export const TIERS = [
  tier('entry', 'Entry', 'Nhập môn', 'a first big bike', 'xe đầu tiên lên PKL'),
  tier('mid', 'Mainstream', 'Phổ thông', 'the core of the market', 'xương sống thị trường'),
  tier('premium', 'Performance', 'Hiệu năng', 'sells power', 'bán công suất'),
  tier('flagship', 'Heavyweight', 'Hạng nặng', 'sells displacement & mass', 'bán dung tích & khối lượng'),
];
const TIER_MAP = Object.fromEntries(TIERS.map((t) => [t.value, t]));
export const tierLabel = (t) => (t ? TIER_MAP[t]?.label ?? t : null);

/** mean absolute error of the valuation behind the flags, million VND (notebook 03: mean of the
 *  grouped out-of-fold predictions over five fold splits). Update it when notebook 03 is re-run. */
export const VALUATION_MAE_M = 96;

/** spec-based valuation flag (notebook 03, ±20% threshold). `bg` for bars, `text` for values. */
const flag = (value, en, vi, text, bg) => ({ value, get label() { return tr(en, vi); }, text, bg });
export const VALUE_FLAGS = [
  flag('underpriced', 'Priced low for its specs', 'Giá thấp so với thông số', 'text-success-track', 'bg-success-track'),
  flag('fair', 'Priced in line with its specs', 'Giá sát mức thông số', 'text-on-surface-variant', 'bg-surface-dim'),
  flag('overpriced', 'Priced high for its specs', 'Giá cao so với thông số', 'text-warn', 'bg-warn'),
];
const FLAG_MAP = Object.fromEntries(VALUE_FLAGS.map((f) => [f.value, f]));
export const valueFlag = (f) => (f ? FLAG_MAP[f] ?? null : null);

/** standard equipment from the register (sql/11): each column holds 'yes' (listed as standard),
 *  'no' (optional or not fitted) or 'ns' (not stated: never shown as absent) */
const equip = (key, en, vi) => ({ key, get label() { return tr(en, vi); } });
export const EQUIPMENT = [
  equip('equip_riding_modes', 'Riding modes', 'Chế độ lái'),
  equip('equip_traction_control', 'Traction control', 'Kiểm soát lực kéo'),
  equip('equip_cornering_abs', 'Cornering ABS', 'ABS khi vào cua'),
  equip('equip_quickshifter', 'Quickshifter', 'Sang số nhanh (quickshifter)'),
  equip('equip_cruise_control', 'Cruise control', 'Ga tự động (cruise control)'),
  equip('equip_tft_display', 'TFT display', 'Màn hình TFT'),
  equip('equip_connectivity', 'Smartphone connectivity', 'Kết nối điện thoại'),
  equip('equip_electronic_suspension', 'Electronic suspension', 'Phuộc điện tử'),
  equip('equip_heated_grips', 'Heated grips', 'Tay nắm sưởi'),
  equip('equip_keyless', 'Keyless ignition', 'Khóa thông minh'),
  equip('equip_tpms', 'Tyre pressure monitoring', 'Cảm biến áp suất lốp'),
  equip('equip_luggage_included', 'Luggage included', 'Kèm hành lý (thùng, túi)'),
  equip('equip_brembo', 'Brembo brakes', 'Phanh Brembo'),
  equip('equip_ohlins_suspension', 'Öhlins suspension', 'Phuộc Öhlins'),
];

/** how a register value reads in a list or a comparison cell */
export const equipStatus = (v) =>
  v === 'yes'
    ? tr('Standard', 'Tiêu chuẩn')
    : v === 'no'
      ? tr('Optional or not fitted', 'Tùy chọn hoặc không có')
      : v === 'ns'
        ? tr('Not mentioned', 'Không nhắc tới')
        : tr('Not described', 'Chưa mô tả');

/** how the brand measured the weight; null when it does not say */
export const weightTypeLabel = (t) =>
  ({
    wet: tr('wet', 'ướt'),
    wet_no_fuel: tr('wet, without fuel', 'ướt, không xăng'),
    dry: tr('dry', 'khô'),
    kerb: tr('kerb', 'vận hành'),
  })[t] ?? null;

/** where the price was read: the page type stored in price_vnd_source */
export const priceSourceLabel = (src) =>
  src === 'oem_vn'
    ? tr("official distributor's website", 'website nhà phân phối chính hãng')
    : src === 'dealer_vn'
      ? tr("official dealer's website", 'website đại lý chính hãng')
      : tr("manufacturer's page", 'trang của hãng');

/** "+12%" / "−8%" for price_residual_pct */
export const formatPct = (v, digits = 0) =>
  v === null || v === undefined ? '—' : `${v > 0 ? '+' : ''}${formatNumber(v, digits)}%`;

/** "On request" / "Liên hệ": the distributor's official answer, not missing data */
export const onRequestLabel = () => tr('On request', 'Liên hệ');

/**
 * Listed price for display. English: "VND 599.9 Mil" / "VND 1.34 Bil"; `short` drops "VND" (tables,
 * dense lists). Vietnamese: "599,9 triệu" / "1,34 tỷ"; `short` uses "tr".
 * null -> "On request" only when the distributor answered "on request"; otherwise "—".
 */
export function formatPrice(vnd, { short = false, digits = 1, status = 'on_request' } = {}) {
  if (vnd === null || vnd === undefined) return status === 'on_request' ? onRequestLabel() : '—';
  const vi = tr(false, true);
  if (vnd >= 1e9) {
    const bn = formatNumber(vnd / 1e9, 2);
    return vi ? `${bn} tỷ` : short ? `${bn} Bil` : `VND ${bn} Bil`;
  }
  const m = formatPriceTrieu(vnd, digits);
  return vi ? `${m} ${short ? 'tr' : 'triệu'}` : short ? `${m} Mil` : `VND ${m} Mil`;
}

/** a number of millions with its unit: "1,340 million" / "1.340 triệu" (charts, captions) */
export const formatMillions = (m, digits = 0) => `${formatNumber(m, digits)} ${tr('million', 'triệu')}`;

/** ISO date/timestamp -> "11 Jun 2026" (en) / "11/06/2026" (vi) */
export const formatDate = (iso) =>
  iso
    ? new Date(iso).toLocaleDateString(
        locale(),
        tr({ day: 'numeric', month: 'short', year: 'numeric' }, { day: '2-digit', month: '2-digit', year: 'numeric' })
      )
    : '—';

/** short status marker next to a model name: discontinued, or an older version that the
 *  distributor still lists next to its replacement (is_superseded while still "continued") */
export function statusMarker(row) {
  if (row.model_status === 'discontinued') return tr('discontinued', 'ngừng SX');
  if (row.is_superseded) return tr('older version', 'đời cũ');
  return null;
}

/** the price note shown under every price table */
export const priceNote = () =>
  tr(
    'Listed prices include VAT and exclude registration fees and promotions.',
    'Giá niêm yết đã gồm VAT, chưa gồm phí lăn bánh và khuyến mãi.'
  );
