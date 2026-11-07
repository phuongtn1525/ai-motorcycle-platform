import React from "react";
import { Link, useSearchParams } from "react-router-dom";
import { AlertTriangle, Check, ExternalLink, Loader2, Plus, Search, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { fetchCached, supabase } from "@/lib/supabase";
import {
  EQUIPMENT,
  equipStatus,
  formatDate,
  formatNumber,
  formatPct,
  formatPrice as fmtPrice,
  fullName,
  keepTogether,
  normalizeRow,
  priceNote,
  priceSourceLabel,
  segmentLabel,
  statusMarker,
  styleOf,
  TIERS,
  formatMillions,
  VALUATION_MAE_M,
  valueFlag,
  weightTypeLabel,
} from "@/lib/motoData";
import { tr } from "@/lib/i18n";
import { usePageTitle } from "@/lib/usePageTitle";
import BikeImage, { sourceHost } from "@/components/BikeImage";

// One row of v_models_analysis after normalizeRow (numbers already coerced).
type Bike = Record<string, any>;

const MAX_BIKES = 3;

const formatPrice = (vnd: number | null) => fmtPrice(vnd);

/** what the price history says about one bike, from its observations in price_history */
interface PriceStory {
  first: string | null;
  changes: { at: string; pct: number }[];
}

interface Context {
  cheapest: number | null;
  history: Map<string, PriceStory>;
}

interface Row {
  label: string;
  /** the comparable value: numbers decide the "best" mark, the text decides "differs" */
  value: (b: Bike) => number | string | null;
  /** plain text of the cell; also what "only differences" compares */
  text?: (b: Bike) => string;
  /** richer cell content when plain text is not enough */
  render?: (b: Bike) => React.ReactNode;
  best?: "max" | "min"; // highlight the best numeric value in the row
  /** when false for the chosen bikes, no value is marked best (e.g. weights measured differently) */
  comparable?: (bikes: Bike[]) => boolean;
}

interface Section {
  title: string;
  rows: Row[];
  /** a short line under the section, when the values need a caveat */
  note?: (bikes: Bike[]) => string | null;
}

const dash = "—";
const num = (unit: string, digits = 0) => (v: number | null) =>
  v === null || v === undefined ? dash : `${formatNumber(v, digits)} ${unit}`.trim();

const statusText = (b: Bike) =>
  b.model_status === "discontinued"
    ? tr("Discontinued", "Ngừng sản xuất")
    : b.is_superseded
      ? tr("Older version, still listed", "Đời cũ, vẫn còn bán")
      : tr("On sale", "Đang bán");

const styleText = (b: Bike) => {
  const style = styleOf(b);
  return style ? `${segmentLabel(b.segment)} · ${style}` : segmentLabel(b.segment);
};

function priceStoryText(b: Bike, story: PriceStory | undefined): string {
  if (b.price_vnd === null) return tr("No price published", "Chưa công bố giá");
  if (!story || !story.first) return dash;
  const last = story.changes[story.changes.length - 1];
  if (!last) return tr(`No change since first recorded, ${formatDate(story.first)}`, `Không đổi từ lần ghi đầu, ${formatDate(story.first)}`);
  const times = story.changes.length;
  return tr(
    `${formatPct(last.pct, 1)} on ${formatDate(last.at)}${times > 1 ? ` (${times} changes)` : ""}`,
    `${formatPct(last.pct, 1)} ngày ${formatDate(last.at)}${times > 1 ? ` (${times} lần đổi)` : ""}`
  );
}

function EquipmentCell({ value }: { value: string | null }) {
  if (value === "yes") {
    return (
      <span className="inline-flex items-center gap-1.5 text-primary">
        <Check size={15} className="text-success-track" aria-hidden="true" /> {equipStatus(value)}
      </span>
    );
  }
  return <span className={value === "no" ? "text-primary" : "text-on-surface-variant"}>{equipStatus(value)}</span>;
}

// a function so the labels follow the site language
/** true when every chosen bike with a weight states the same way of measuring it */
const sameWeightBasis = (bikes: Bike[]) =>
  new Set(bikes.filter((b) => b.weight_kg !== null).map((b) => b.weight_type ?? "unspecified")).size <= 1;

const SECTIONS = (ctx: Context): Section[] => [
  {
    title: tr("Overview", "Tổng quan"),
    rows: [
      { label: tr("Model year", "Đời xe"), value: (b) => b.model_year ?? null, text: (b) => (b.model_year ? String(b.model_year) : dash) },
      { label: tr("Segment and style", "Phân khúc và kiểu xe"), value: styleText },
      { label: tr("Status", "Trạng thái"), value: statusText },
    ],
  },
  {
    title: tr("Price", "Giá"),
    rows: [
      { label: tr("Listed price", "Giá niêm yết"), value: (b) => b.price_vnd, text: (b) => formatPrice(b.price_vnd), best: "min" },
      {
        label: tr("Difference from the cheapest", "Chênh với xe rẻ nhất"),
        value: (b) => (b.price_vnd === null || ctx.cheapest === null ? null : b.price_vnd - ctx.cheapest),
        text: (b) => {
          if (b.price_vnd === null || ctx.cheapest === null) return dash;
          const d = b.price_vnd - ctx.cheapest;
          return d === 0 ? tr("Cheapest", "Rẻ nhất") : `+${fmtPrice(d, { short: true })}`;
        },
      },
      {
        label: tr("Price history", "Lịch sử giá"),
        value: (b) => priceStoryText(b, ctx.history.get(b.model_key)),
      },
      {
        label: tr("Estimated from specifications", "Giá ước tính từ thông số"),
        value: (b) => b.price_predicted_vnd ?? null,
        text: (b) => (b.price_predicted_vnd ? fmtPrice(Number(b.price_predicted_vnd), { status: "" }) : dash),
      },
      {
        label: tr("Listed price vs estimate", "Giá niêm yết so với ước tính"),
        value: (b) => b.price_value_flag ?? null,
        text: (b) =>
          b.price_value_flag
            ? `${valueFlag(b.price_value_flag)?.label ?? b.price_value_flag} (${formatPct(b.price_residual_pct)})`
            : dash,
        render: (b) => {
          const f = valueFlag(b.price_value_flag);
          return f ? <span className={f.text}>{f.label} ({formatPct(b.price_residual_pct)})</span> : dash;
        },
      },
      {
        label: tr("Price–performance tier", "Tầng giá–hiệu năng"),
        value: (b) => b.price_tier ?? null,
        text: (b) => {
          const t = TIERS.find((x) => x.value === b.price_tier);
          return t ? `${t.label} (${t.note})` : dash;
        },
      },
      {
        label: tr("Price per HP", "Giá trên mỗi mã lực"),
        value: (b) => (b.price_vnd !== null && b.horsepower_hp ? b.price_vnd / b.horsepower_hp : null),
        text: (b) =>
          b.price_vnd !== null && b.horsepower_hp ? `${formatNumber(b.price_vnd / b.horsepower_hp / 1e6, 2)} ${tr("Mil/HP", "tr/HP")}` : dash,
        best: "min",
      },
      {
        label: tr("Price per cc", "Giá trên mỗi cc"),
        value: (b) => b.price_per_cc,
        text: (b) => (b.price_per_cc === null || b.price_per_cc === undefined ? dash : `${formatNumber(b.price_per_cc / 1e6, 3)} ${tr("Mil/cc", "tr/cc")}`),
        best: "min",
      },
    ],
    note: (bikes) =>
      bikes.some((b) => b.price_value_flag)
        ? tr(
            `The estimate comes from a Random Forest model on five specifications only (mean error ≈ ${formatMillions(VALUATION_MAE_M)} VND). It ignores brand and equipment: use it to compare, not to price a single bike.`,
            `Giá ước tính từ mô hình Random Forest chỉ dựa trên năm thông số (sai số trung bình ≈ ${formatMillions(VALUATION_MAE_M)}). Mô hình không tính thương hiệu hay trang bị: dùng để so sánh, không để định giá một chiếc xe.`
          )
        : null,
  },
  {
    title: tr("Engine and performance", "Động cơ và hiệu năng"),
    rows: [
      { label: tr("Displacement", "Dung tích"), value: (b) => b.displacement_cc, text: (b) => num("cc")(b.displacement_cc), best: "max" },
      { label: tr("Cylinders", "Số xi-lanh"), value: (b) => b.cylinders, text: (b) => num("")(b.cylinders) },
      { label: tr("Power", "Công suất"), value: (b) => b.horsepower_hp, text: (b) => num("HP")(b.horsepower_hp), best: "max" },
      { label: tr("Torque", "Mô-men xoắn"), value: (b) => b.torque_nm, text: (b) => num("Nm", 1)(b.torque_nm), best: "max" },
      { label: tr("Power-to-weight", "Công suất / khối lượng"), value: (b) => b.power_to_weight, text: (b) => num("HP/kg", 2)(b.power_to_weight), best: "max" },
    ],
  },
  {
    title: tr("Weight and ergonomics", "Khối lượng và tư thế"),
    rows: [
      {
        label: tr("Weight", "Khối lượng"),
        value: (b) => b.weight_kg,
        text: (b) => {
          const t = weightTypeLabel(b.weight_type);
          return `${num("kg")(b.weight_kg)}${t && b.weight_kg !== null ? ` (${t})` : ""}`;
        },
        render: (b) => {
          const t = weightTypeLabel(b.weight_type);
          return (
            <>
              {num("kg")(b.weight_kg)}
              {t && b.weight_kg !== null && <span className="ml-1.5 text-xs font-normal text-on-surface-variant">({t})</span>}
            </>
          );
        },
        best: "min",
        comparable: sameWeightBasis,
      },
      { label: tr("Seat height", "Chiều cao yên"), value: (b) => b.seat_height_mm, text: (b) => num("mm")(b.seat_height_mm), best: "min" },
      { label: tr("Fuel tank", "Bình xăng"), value: (b) => b.tank_liter, text: (b) => num(tr("litres", "lít"), 1)(b.tank_liter), best: "max" },
    ],
    note: (bikes) =>
      sameWeightBasis(bikes)
        ? null
        : tr(
            "The brands measure weight in different ways (with or without fuel, or not stated), so no weight is marked best.",
            "Các hãng đo khối lượng theo cách khác nhau (có hoặc không có xăng, hoặc không ghi rõ), nên không đánh dấu khối lượng nào là tốt nhất."
          ),
  },
  {
    title: tr("Standard equipment", "Trang bị tiêu chuẩn"),
    rows: [
      {
        label: tr("Items listed (of 14 tracked)", "Số mục được ghi (trên 14)"),
        value: (b) => (b.equipment_source === "register" ? EQUIPMENT.filter((e) => b[e.key] === "yes").length : null),
        text: (b) => (b.equipment_source === "register" ? String(EQUIPMENT.filter((e) => b[e.key] === "yes").length) : equipStatus(null)),
      },
      ...EQUIPMENT.map(
        (e): Row => ({
          label: e.label,
          value: (b) => (b.equipment_source === "register" ? b[e.key] ?? "ns" : null),
          text: (b) => equipStatus(b.equipment_source === "register" ? b[e.key] ?? "ns" : null),
          render: (b) => <EquipmentCell value={b.equipment_source === "register" ? b[e.key] ?? "ns" : null} />,
        })
      ),
    ],
    note: () =>
      tr(
        "From the equipment register. “Not mentioned” means the register does not say, not that the bike lacks the item; some brands are described in far more detail than others.",
        "Theo sổ trang bị. “Không nhắc tới” nghĩa là sổ không ghi, không có nghĩa là xe thiếu trang bị đó; mức độ chi tiết rất khác nhau giữa các hãng."
      ),
  },
  {
    title: tr("About the data", "Về dữ liệu"),
    rows: [
      {
        label: tr("Price read from", "Giá lấy từ"),
        value: (b) => b.price_vnd_source ?? null,
        text: (b) => (b.price_vnd_source ? priceSourceLabel(b.price_vnd_source) : dash),
        render: (b) => {
          const url = b.price_vnd_url || b.source_url_crawl;
          const label = b.price_vnd_source ? priceSourceLabel(b.price_vnd_source) : dash;
          return url ? (
            <a href={url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-accent hover:underline underline-offset-4">
              {label} <ExternalLink size={11} aria-hidden="true" />
            </a>
          ) : (
            label
          );
        },
      },
      {
        label: tr("Specifications", "Thông số"),
        value: (b) => (b.spec_is_foreign ? "foreign" : "vn"),
        text: (b) =>
          b.spec_is_foreign
            ? tr("Partly from a foreign-market page", "Một phần từ trang thị trường nước ngoài")
            : tr("Vietnamese official page", "Trang chính hãng Việt Nam"),
      },
      { label: tr("Last checked", "Cập nhật lần cuối"), value: (b) => b.scraped_at ?? null, text: (b) => (b.scraped_at ? formatDate(b.scraped_at) : dash) },
      {
        label: tr("Image", "Ảnh"),
        value: (b) => (b.image_source_url ? sourceHost(b.image_source_url) : null),
        text: (b) => (b.image_source_url ? sourceHost(b.image_source_url) : dash),
      },
    ],
  },
];

function BikePicker({ bikes, exclude, onPick }: { bikes: Bike[]; exclude: string[]; onPick: (key: string) => void }) {
  const [open, setOpen] = React.useState(false);
  const [q, setQ] = React.useState("");
  const matches = React.useMemo(() => {
    const s = q.trim().toLowerCase();
    return bikes
      .filter((b) => !exclude.includes(b.model_key))
      .filter((b) => !s || `${b.brand_label} ${b.model_name}`.toLowerCase().includes(s))
      .slice(0, 12);
  }, [bikes, exclude, q]);

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="w-full aspect-[16/10] border border-dashed border-surface-dim rounded-sm p-6 flex items-center justify-center gap-2 text-sm text-on-surface-variant hover:border-primary hover:text-primary transition-colors"
      >
        <Plus size={16} /> {tr("Add a bike", "Thêm xe")}
      </button>
    );
  }
  return (
    <div className="w-full border border-surface-border rounded-md p-3 bg-white text-left">
      <div className="flex items-center gap-2 border border-surface-border rounded px-3 py-2 focus-within:border-primary field-focus">
        <Search size={14} className="text-on-surface-variant" />
        <input
          autoFocus
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={tr("Search brands or models…", "Tìm hãng hoặc mẫu xe…")}
          className="w-full text-sm outline-none bg-transparent"
        />
        <button onClick={() => setOpen(false)} className="text-on-surface-variant hover:text-primary" aria-label={tr("Close", "Đóng")}>
          <X size={14} />
        </button>
      </div>
      <ul className="mt-2 max-h-64 overflow-y-auto">
        {matches.map((b) => (
          <li key={b.model_key}>
            <button
              onClick={() => {
                onPick(b.model_key);
                setOpen(false);
                setQ("");
              }}
              className="w-full flex justify-between gap-3 px-3 py-2 rounded hover:bg-surface text-sm"
            >
              <span className="truncate">
                {fullName(b.brand_label, b.model_name)}
                {statusMarker(b) && <span className="ml-2 text-xs text-on-surface-variant">{statusMarker(b)}</span>}
              </span>
              <span className="num text-xs text-on-surface-variant flex-shrink-0">{formatPrice(b.price_vnd)}</span>
            </button>
          </li>
        ))}
        {matches.length === 0 && <li className="px-3 py-2 text-sm text-on-surface-variant">{tr("No matching bikes.", "Không tìm thấy xe phù hợp.")}</li>}
      </ul>
    </div>
  );
}

export default function ComparisonView() {
  usePageTitle(tr("Compare", "So sánh"));
  const [bikes, setBikes] = React.useState<Bike[]>([]);
  const [status, setStatus] = React.useState<"loading" | "ready" | "error">("loading");
  const [error, setError] = React.useState<string | null>(null);
  const [history, setHistory] = React.useState<Map<string, PriceStory>>(new Map());
  const [params, setParams] = useSearchParams();

  React.useEffect(() => {
    let cancelled = false;
    fetchCached("v_models_analysis")
      .then((rows: Bike[]) => {
        if (cancelled) return;
        setBikes(rows.map(normalizeRow).sort((a, b) => `${a.brand_label} ${a.model_name}`.localeCompare(`${b.brand_label} ${b.model_name}`, tr("en", "vi"))));
        setStatus("ready");
      })
      .catch((e: Error) => {
        if (cancelled) return;
        setError(e.message);
        setStatus("error");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // the selection lives in the URL (?bikes=key1,key2&diff=1) so a comparison can be shared or linked to
  const byKey = React.useMemo(() => new Map(bikes.map((b) => [b.model_key, b])), [bikes]);
  const selectedKeys = (params.get("bikes") ?? "").split(",").filter(Boolean).slice(0, MAX_BIKES);
  const selected = selectedKeys.map((k) => byKey.get(k)).filter(Boolean) as Bike[];
  const onlyDiff = params.get("diff") === "1";
  const writeParams = (keys: string[], diff: boolean) => {
    const next: Record<string, string> = {};
    if (keys.length) next.bikes = keys.join(",");
    if (diff) next.diff = "1";
    setParams(next, { replace: true });
  };
  const setSelected = (keys: string[]) => writeParams(keys, onlyDiff);

  // price history of the chosen bikes: when it started and every change since
  const keysParam = selectedKeys.join(",");
  React.useEffect(() => {
    if (!keysParam) return;
    let cancelled = false;
    supabase
      .from("price_history")
      .select("model_key, observed_at, price_vnd")
      .in("model_key", keysParam.split(","))
      .order("observed_at")
      .then(({ data, error: err }) => {
        if (cancelled || err) return;
        const next = new Map<string, PriceStory>();
        for (const key of keysParam.split(",")) {
          const priced = (data ?? []).filter((p: any) => p.model_key === key && p.price_vnd !== null);
          const changes = priced
            .map((p: any, i: number) => (i > 0 && Number(p.price_vnd) !== Number(priced[i - 1].price_vnd)
              ? { at: p.observed_at, pct: ((Number(p.price_vnd) - Number(priced[i - 1].price_vnd)) / Number(priced[i - 1].price_vnd)) * 100 }
              : null))
            .filter(Boolean) as PriceStory["changes"];
          next.set(key, { first: priced[0]?.observed_at ?? null, changes });
        }
        setHistory(next);
      });
    return () => {
      cancelled = true;
    };
  }, [keysParam]);

  // bikes worth adding next: same segment as the first choice, on sale, closest in price
  const suggestions = React.useMemo(() => {
    const anchor = selected[0];
    if (!anchor || selected.length >= MAX_BIKES) return [];
    return bikes
      .filter((b) => !selectedKeys.includes(b.model_key) && b.segment === anchor.segment && !b.is_superseded && b.model_status !== "discontinued")
      .sort((a, b) =>
        anchor.price_vnd === null || a.price_vnd === null || b.price_vnd === null
          ? Math.abs((a.displacement_cc ?? 0) - (anchor.displacement_cc ?? 0)) - Math.abs((b.displacement_cc ?? 0) - (anchor.displacement_cc ?? 0))
          : Math.abs(a.price_vnd - anchor.price_vnd) - Math.abs(b.price_vnd - anchor.price_vnd)
      )
      .slice(0, 3);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bikes, keysParam]);

  const priced = selected.map((b) => b.price_vnd).filter((v): v is number => v !== null);
  const ctx: Context = { cheapest: priced.length >= 2 ? Math.min(...priced) : null, history };

  const cols = selected.length + (selected.length < MAX_BIKES ? 1 : 0);
  // 150 + 3 × 170 + three 16 px gaps = 708 px; the grid scrolls sideways below that
  const gridStyle = { gridTemplateColumns: `minmax(150px, 1fr) repeat(${Math.max(cols, 1)}, minmax(170px, 1.2fr))` };

  const bestIndex = (row: Row): Set<number> => {
    if (!row.best || selected.length < 2 || (row.comparable && !row.comparable(selected))) return new Set();
    const vals = selected.map((b) => row.value(b));
    const nums = vals.filter((v): v is number => typeof v === "number");
    if (nums.length < 2) return new Set();
    const target = row.best === "max" ? Math.max(...nums) : Math.min(...nums);
    if (nums.every((v) => v === target)) return new Set(); // a tie across every bike is not a winner
    return new Set(vals.flatMap((v, i) => (v === target ? [i] : [])));
  };
  const cellText = (row: Row, b: Bike) => (row.text ? row.text(b) : String(row.value(b) ?? dash));
  const differs = (row: Row) => new Set(selected.map((b) => cellText(row, b))).size > 1;

  const sections = SECTIONS(ctx)
    .map((s) => ({ ...s, rows: onlyDiff && selected.length >= 2 ? s.rows.filter(differs) : s.rows }))
    .filter((s) => s.rows.length > 0);
  const hiddenRows = SECTIONS(ctx).reduce((n, s) => n + s.rows.length, 0) - sections.reduce((n, s) => n + s.rows.length, 0);

  const names = selected.map((b) => fullName(b.brand_label, b.model_name));
  const askAi = tr(`Compare the ${names.join(", ")} for me.`, `So sánh giúp tôi ${names.join(", ")}.`);

  return (
    <div className="pt-10 px-4 md:px-8 max-w-[1280px] mx-auto w-full flex flex-col">
      <div className="mb-10">
        <h1 className="font-serif text-3xl md:text-4xl font-semibold text-primary mb-3">{tr("Compare", "So sánh")}</h1>
        <p className="text-on-surface-variant max-w-2xl">
          {tr(
            `Put up to ${MAX_BIKES} models side by side: price and its history, the spec-based valuation, specifications and standard equipment, each with its source.`,
            `Đặt tối đa ${MAX_BIKES} mẫu xe cạnh nhau: giá và lịch sử giá, định giá theo thông số, thông số kỹ thuật và trang bị tiêu chuẩn, kèm nguồn của từng dữ liệu.`
          )}
        </p>
      </div>

      {status === "loading" && (
        <div className="flex items-center gap-3 text-on-surface-variant py-20 justify-center">
          <Loader2 className="animate-spin" size={20} /> {tr("Loading bike data…", "Đang tải dữ liệu xe…")}
        </div>
      )}
      {status === "error" && (
        <div className="flex items-center gap-3 text-danger-zone border border-danger-zone/30 bg-danger-zone/5 rounded-md p-5">
          <AlertTriangle size={20} /> {tr("Could not load the data:", "Không tải được dữ liệu:")} {error}
        </div>
      )}

      {status === "ready" && selected.length >= 1 && (
        <p className="md:hidden text-xs text-on-surface-variant mb-2">
          {tr("Scroll sideways to see every bike and to add one; the row labels stay in place.", "Kéo ngang để xem đủ các xe và thêm xe; cột nhãn đứng yên.")}
        </p>
      )}
      {status === "ready" && (
        <div className="overflow-x-auto">
          {/* the grid's own minimum width (see gridStyle); keeps the empty state at a readable width too */}
          <div className="min-w-[708px]">
            {/* Bike headers (not sticky: inside the overflow-x box a sticky header only shifts down and covers the first heading) */}
            <div className="grid gap-4 pb-6 border-b border-surface-border" style={gridStyle}>
              <div />
              {/* one plate per bike: the framed image, then the name and price under it, no outer box */}
              {selected.map((b) => (
                <div key={b.model_key} className="relative flex flex-col gap-3">
                  <button
                    onClick={() => setSelected(selectedKeys.filter((k) => k !== b.model_key))}
                    className="absolute top-2 right-2 z-10 rounded-full bg-white/90 border border-surface-border p-1 text-on-surface-variant hover:text-danger-zone hover:border-danger-zone transition-colors"
                    aria-label={`${tr("Remove", "Bỏ")} ${b.model_name}`}
                  >
                    <X size={16} />
                  </button>
                  <Link to={`/bike/${b.model_key}`} className="block" tabIndex={-1} aria-hidden="true">
                    <BikeImage bike={b} size="card" />
                  </Link>
                  <div className="flex flex-col gap-0.5">
                    <span className="label">{b.brand_label}</span>
                    <h3 className="text-base font-semibold text-primary leading-snug">
                      <Link to={`/bike/${b.model_key}`} className="hover:text-accent hover:underline underline-offset-4">
                        {keepTogether(b.model_name)}
                      </Link>
                      {statusMarker(b) && <span className="ml-2 text-xs font-normal text-on-surface-variant whitespace-nowrap">{statusMarker(b)}</span>}
                    </h3>
                    <p className="text-sm text-on-surface-variant">
                      {[b.model_year, styleText(b)].filter(Boolean).join(" · ")}
                    </p>
                    <p className="text-lg font-semibold num mt-1">{formatPrice(b.price_vnd)}</p>
                  </div>
                </div>
              ))}
              {selected.length < MAX_BIKES && (
                <div className="flex flex-col gap-4">
                  <BikePicker bikes={bikes} exclude={selectedKeys} onPick={(k) => setSelected([...selectedKeys, k])} />
                  {suggestions.length > 0 && (
                    <div>
                      <p className="label mb-1.5">
                        {tr(`Same segment, closest price to the ${selected[0].model_name}`, `Cùng phân khúc, giá gần ${selected[0].model_name}`)}
                      </p>
                      <ul className="border-y border-surface-border">
                        {suggestions.map((s) => (
                          <li key={s.model_key} className="border-t border-surface-border first:border-t-0">
                            <button
                              onClick={() => setSelected([...selectedKeys, s.model_key])}
                              className="w-full flex items-baseline justify-between gap-3 py-2 text-left text-sm hover:text-accent"
                            >
                              <span className="inline-flex items-baseline gap-1.5 min-w-0">
                                <Plus size={13} className="flex-shrink-0 self-center" aria-hidden="true" />
                                <span className="truncate">{fullName(s.brand_label, s.model_name)}</span>
                              </span>
                              <span className="num text-xs text-on-surface-variant flex-shrink-0">{fmtPrice(s.price_vnd, { short: true })}</span>
                            </button>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </div>

            {selected.length === 0 ? (
              <p className="text-center text-on-surface-variant py-16">
                {tr(
                  `Choose “Add a bike” to start comparing among the ${bikes.length} big-bike models tracked.`,
                  `Chọn “Thêm xe” để bắt đầu so sánh trong ${bikes.length} mẫu xe phân khối lớn đang được theo dõi.`
                )}
              </p>
            ) : (
              <>
                {/* tools for the table: the differences-only view and the next steps */}
                <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-3 py-4 mb-6 border-b border-surface-border text-sm">
                  <label className={cn("inline-flex items-center gap-2", selected.length < 2 ? "text-on-surface-variant" : "text-primary cursor-pointer")}>
                    <input
                      type="checkbox"
                      className="accent-[var(--color-primary)] w-4 h-4"
                      checked={onlyDiff}
                      disabled={selected.length < 2}
                      onChange={(e) => writeParams(selectedKeys, e.target.checked)}
                    />
                    {tr("Show only the rows that differ", "Chỉ hiện các hàng khác nhau")}
                    {onlyDiff && selected.length >= 2 && hiddenRows > 0 && (
                      <span className="text-on-surface-variant">{tr(`(${hiddenRows} identical rows hidden)`, `(ẩn ${hiddenRows} hàng giống nhau)`)}</span>
                    )}
                  </label>
                  {selected.length >= 2 && (
                    <Link to={`/consultant?q=${encodeURIComponent(askAi)}`} className="text-accent hover:underline underline-offset-4">
                      {tr("Ask the AI consultant about these bikes", "Hỏi tư vấn về các xe này")}
                    </Link>
                  )}
                </div>

                <div className="space-y-10">
                  {sections.map((section) => {
                    const note = section.note?.(selected) ?? null;
                    return (
                      <section key={section.title}>
                        <h2 className="font-serif text-xl font-semibold text-primary mb-3">{section.title}</h2>
                        <div className="border-y border-surface-border">
                          {section.rows.map((row, rIdx) => {
                            const best = bestIndex(row);
                            return (
                              <div
                                key={row.label}
                                className={cn("grid gap-4 border-t border-surface-border first:border-t-0 hover:bg-surface transition-colors", rIdx % 2 === 1 ? "bg-surface" : "bg-white")}
                                style={gridStyle}
                              >
                                {/* sticky so the label stays visible while the bike columns scroll sideways on a phone;
                                    the background is inherited from the row, which is why the zebra colour is solid */}
                                <div className="px-4 py-3 text-sm text-on-surface-variant flex items-center sticky left-0 z-10 bg-inherit">
                                  {row.label}
                                </div>
                                {selected.map((b, i) => (
                                  <div
                                    key={b.model_key}
                                    className={cn(
                                      "px-4 py-3 text-sm num border-l border-surface-border",
                                      best.has(i) ? "font-semibold text-success-track" : "text-primary"
                                    )}
                                  >
                                    {row.render ? row.render(b) : cellText(row, b)}
                                  </div>
                                ))}
                                {selected.length < MAX_BIKES && <div className="border-l border-surface-border" />}
                              </div>
                            );
                          })}
                        </div>
                        {note && <p className="sticky left-0 text-xs text-on-surface-variant mt-2 max-w-[min(48rem,calc(100vw-2rem))]">{note}</p>}
                      </section>
                    );
                  })}
                  {sections.length === 0 && (
                    <p className="text-center text-on-surface-variant py-10">{tr("These bikes do not differ in any row.", "Các xe này giống nhau ở mọi hàng.")}</p>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}
      {/* outside the sideways-scrolling box, so the note is never cut off on a phone */}
      {status === "ready" && selected.length > 0 && (
        <p className="text-xs text-on-surface-variant mt-6">
          {priceNote()}{" "}
          {tr(
            "“—” = no official data yet. Values in green are the best in their row (lowest for price, weight and seat height; highest for performance figures).",
            "“—” = chưa có dữ liệu chính thức. Giá trị màu xanh là tốt nhất trong hàng (thấp nhất với giá, khối lượng, chiều cao yên; cao nhất với thông số hiệu năng)."
          )}
        </p>
      )}
    </div>
  );
}
