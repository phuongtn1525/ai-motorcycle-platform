import React from "react";
import { Link, useSearchParams } from "react-router-dom";
import { AlertTriangle, ExternalLink, Loader2, Plus, Search, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { fetchCached } from "@/lib/supabase";
import { formatNumber, formatPct, formatPrice as fmtPrice, fullName, keepTogether, normalizeRow, priceNote, segmentLabel, statusMarker, tierLabel, valueFlag } from "@/lib/motoData";
import { tr } from "@/lib/i18n";
import { usePageTitle } from "@/lib/usePageTitle";
import BikeImage from "@/components/BikeImage";

// One row of v_models_analysis after normalizeRow (numbers already coerced).
type Bike = Record<string, any>;

const MAX_BIKES = 3;

const formatPrice = (vnd: number | null) => fmtPrice(vnd);

interface Row {
  label: string;
  value: (b: Bike) => number | string | null;
  format?: (v: any, b: Bike) => string;
  best?: "max" | "min";        // highlight the best numeric value in the row
}

const num = (unit: string, digits = 0) => (v: number | null) =>
  v === null || v === undefined ? "—" : `${formatNumber(v, digits)} ${unit}`.trim();

// a function so the labels follow the site language
const SECTIONS = (): { title: string; rows: Row[] }[] => [
  {
    title: tr("Price & positioning", "Giá & định vị"),
    rows: [
      { label: tr("Listed price", "Giá niêm yết"), value: (b) => b.price_vnd, format: (v) => formatPrice(v), best: "min" },
      { label: tr("Segment", "Phân khúc"), value: (b) => segmentLabel(b.segment) },
      { label: tr("Price–performance tier", "Tầng giá–hiệu năng"), value: (b) => tierLabel(b.price_tier) },
      {
        label: tr("Spec-based valuation", "Định giá theo thông số"),
        value: (b) => b.price_value_flag,
        format: (v, b) =>
          v
            ? `${valueFlag(v)?.label ?? v}${b.price_residual_pct !== null ? ` (${formatPct(b.price_residual_pct)})` : ""}`
            : "—",
      },
      {
        label: tr("Status", "Trạng thái"),
        value: (b) =>
          b.model_status === "discontinued"
            ? tr("Discontinued", "Ngừng sản xuất")
            : b.is_superseded
              ? tr("Older version, still listed", "Đời cũ, vẫn còn bán")
              : b.model_status
                ? tr("On sale", "Đang bán")
                : null,
      },
    ],
  },
  {
    title: tr("Engine", "Động cơ"),
    rows: [
      { label: tr("Displacement", "Dung tích"), value: (b) => b.displacement_cc, format: num("cc"), best: "max" },
      { label: tr("Cylinders", "Số xi-lanh"), value: (b) => b.cylinders, format: num("") },
      { label: tr("Power", "Công suất"), value: (b) => b.horsepower_hp, format: num("HP"), best: "max" },
      { label: tr("Torque", "Mô-men xoắn"), value: (b) => b.torque_nm, format: num("Nm", 1), best: "max" },
    ],
  },
  {
    title: tr("Dimensions & weight", "Kích thước & khối lượng"),
    rows: [
      { label: tr("Weight", "Khối lượng"), value: (b) => b.weight_kg, format: num("kg"), best: "min" },
      { label: tr("Seat height", "Chiều cao yên"), value: (b) => b.seat_height_mm, format: num("mm"), best: "min" },
      { label: tr("Fuel tank", "Bình xăng"), value: (b) => b.tank_liter, format: num(tr("litres", "lít"), 1), best: "max" },
    ],
  },
  {
    title: tr("Ratios", "Chỉ số"),
    rows: [
      { label: tr("Power-to-weight", "Công suất / khối lượng"), value: (b) => b.power_to_weight, format: num("HP/kg", 2), best: "max" },
      {
        label: tr("Price per cc", "Giá trên mỗi cc"),
        value: (b) => b.price_per_cc,
        format: (v) => (v === null || v === undefined ? "—" : `${formatNumber(v / 1e6, 3)} ${tr("Mil/cc", "tr/cc")}`),
        best: "min",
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

  // the selection lives in the URL (?bikes=key1,key2) so a comparison can be shared or linked to
  const byKey = React.useMemo(() => new Map(bikes.map((b) => [b.model_key, b])), [bikes]);
  const selectedKeys = (params.get("bikes") ?? "").split(",").filter(Boolean).slice(0, MAX_BIKES);
  const selected = selectedKeys.map((k) => byKey.get(k)).filter(Boolean) as Bike[];
  const setSelected = (keys: string[]) => setParams(keys.length ? { bikes: keys.join(",") } : {}, { replace: true });

  const cols = selected.length + (selected.length < MAX_BIKES ? 1 : 0);
  // 130 + 3 × 170 + three 16 px gaps = 688 px: three bikes fit the 704 px content box of a 768 px tablet
  const gridStyle = { gridTemplateColumns: `minmax(130px, 1fr) repeat(${Math.max(cols, 1)}, minmax(170px, 1.2fr))` };

  const bestIndex = (row: Row): Set<number> => {
    if (!row.best || selected.length < 2) return new Set();
    const vals = selected.map((b) => row.value(b));
    const nums = vals.filter((v): v is number => typeof v === "number");
    if (nums.length < 2) return new Set();
    const target = row.best === "max" ? Math.max(...nums) : Math.min(...nums);
    return new Set(vals.flatMap((v, i) => (v === target ? [i] : [])));
  };

  return (
    <div className="pt-10 px-4 md:px-8 max-w-[1280px] mx-auto w-full flex flex-col">
      <div className="mb-10">
        <h1 className="font-serif text-3xl md:text-4xl font-semibold text-primary mb-3">{tr("Compare", "So sánh")}</h1>
        <p className="text-on-surface-variant max-w-2xl">
          {tr(
            `Put up to ${MAX_BIKES} models side by side: listed price, market position and specifications from official data.`,
            `Đặt tối đa ${MAX_BIKES} mẫu xe cạnh nhau: giá niêm yết, định vị thị trường và thông số kỹ thuật từ dữ liệu chính hãng.`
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

      {status === "ready" && selected.length >= 2 && (
        <p className="md:hidden text-xs text-on-surface-variant mb-2">
          {tr("Scroll sideways to see every bike; the row labels stay in place.", "Kéo ngang để xem đủ các xe; cột nhãn đứng yên.")}
        </p>
      )}
      {status === "ready" && (
        <div className="overflow-x-auto">
          {/* the grid's own minimum width (see gridStyle); keeps the empty state at a readable width too */}
          <div className="min-w-[688px]">
            {/* Bike headers (not sticky: inside the overflow-x box a sticky header only shifts down and covers the first heading) */}
            <div className="grid gap-4 mb-8 pb-4 border-b border-surface-border" style={gridStyle}>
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
                    <p className="text-lg font-semibold num mt-1">{formatPrice(b.price_vnd)}</p>
                    {(b.price_vnd_url || b.source_url_crawl) && (
                      <a
                        href={b.price_vnd_url || b.source_url_crawl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-xs text-on-surface-variant hover:text-accent"
                      >
                        {tr("Price source", "Nguồn giá")} <ExternalLink size={11} />
                      </a>
                    )}
                  </div>
                </div>
              ))}
              {selected.length < MAX_BIKES && (
                <BikePicker bikes={bikes} exclude={selectedKeys} onPick={(k) => setSelected([...selectedKeys, k])} />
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
              <div className="space-y-10">
                {SECTIONS().map((section) => (
                  <div key={section.title}>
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
                            {selected.map((b, i) => {
                              const v = row.value(b);
                              const text = row.format ? row.format(v, b) : v ?? "—";
                              return (
                                <div
                                  key={b.model_key}
                                  className={cn(
                                    "px-4 py-3 text-sm num border-l border-surface-border",
                                    best.has(i) ? "font-semibold text-success-track" : "text-primary"
                                  )}
                                >
                                  {text}
                                </div>
                              );
                            })}
                            {selected.length < MAX_BIKES && <div className="border-l border-surface-border" />}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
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
