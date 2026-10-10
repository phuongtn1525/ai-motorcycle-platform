import React from "react";
import { useSearchParams } from "react-router-dom";
import { AlertTriangle, BarChart3, ExternalLink, Loader2, Plus, Ruler, Search, Wallet, X, Zap } from "lucide-react";
import { cn } from "@/lib/utils";
import { fetchAll } from "@/lib/supabase";
import { formatNumber, formatPriceTrieu, fullName, normalizeRow, segmentLabel } from "@/lib/motoData";

// One row of v_models_analysis after normalizeRow (numbers already coerced).
type Bike = Record<string, any>;

const MAX_BIKES = 3;

const TIER_LABEL: Record<string, string> = {
  entry: "Nhập môn",
  mid: "Phổ thông",
  premium: "Hiệu năng",
  flagship: "Hạng nặng",
};
const VALUE_LABEL: Record<string, string> = {
  underpriced: "Hời so với thông số",
  fair: "Giá hợp lý",
  overpriced: "Giá thương hiệu",
};

function formatPrice(vnd: number | null): string {
  if (vnd === null || vnd === undefined) return "Liên hệ";
  if (vnd >= 1e9) return `${formatNumber(vnd / 1e9, 2)} tỷ`;
  return `${formatPriceTrieu(vnd)} triệu`;
}

interface Row {
  label: string;
  value: (b: Bike) => number | string | null;
  format?: (v: any, b: Bike) => string;
  best?: "max" | "min";        // highlight the best numeric value in the row
}

const num = (unit: string, digits = 0) => (v: number | null) =>
  v === null || v === undefined ? "—" : `${formatNumber(v, digits)} ${unit}`.trim();

const SECTIONS: { title: string; icon: React.ReactNode; rows: Row[] }[] = [
  {
    title: "Giá & định vị",
    icon: <Wallet size={20} />,
    rows: [
      { label: "Giá niêm yết", value: (b) => b.price_vnd, format: (v) => formatPrice(v), best: "min" },
      { label: "Phân khúc", value: (b) => segmentLabel(b.segment) },
      { label: "Tầng giá–hiệu năng", value: (b) => (b.price_tier ? TIER_LABEL[b.price_tier] ?? b.price_tier : null) },
      {
        label: "Định giá theo thông số",
        value: (b) => b.price_value_flag,
        format: (v, b) =>
          v
            ? `${VALUE_LABEL[v] ?? v}${b.price_residual_pct !== null ? ` (${b.price_residual_pct > 0 ? "+" : ""}${formatNumber(b.price_residual_pct, 0)}%)` : ""}`
            : "—",
      },
      { label: "Trạng thái", value: (b) => (b.model_status === "discontinued" ? "Ngừng sản xuất" : b.model_status ? "Đang bán" : null) },
    ],
  },
  {
    title: "Động cơ",
    icon: <Zap size={20} />,
    rows: [
      { label: "Dung tích", value: (b) => b.displacement_cc, format: num("cc"), best: "max" },
      { label: "Số xi-lanh", value: (b) => b.cylinders, format: num("") },
      { label: "Công suất", value: (b) => b.horsepower_hp, format: num("HP"), best: "max" },
      { label: "Mô-men xoắn", value: (b) => b.torque_nm, format: num("Nm", 1), best: "max" },
    ],
  },
  {
    title: "Kích thước & khối lượng",
    icon: <Ruler size={20} />,
    rows: [
      { label: "Khối lượng", value: (b) => b.weight_kg, format: num("kg"), best: "min" },
      { label: "Chiều cao yên", value: (b) => b.seat_height_mm, format: num("mm"), best: "min" },
      { label: "Bình xăng", value: (b) => b.tank_liter, format: num("lít", 1), best: "max" },
    ],
  },
  {
    title: "Chỉ số",
    icon: <BarChart3 size={20} />,
    rows: [
      { label: "Công suất / khối lượng", value: (b) => b.power_to_weight, format: num("HP/kg", 2), best: "max" },
      {
        label: "Giá trên mỗi cc",
        value: (b) => b.price_per_cc,
        format: (v) => (v === null || v === undefined ? "—" : `${formatNumber(v / 1e6, 3)} tr/cc`),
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
        className="w-full border-2 border-dashed border-surface-border rounded-xl p-6 flex flex-col items-center justify-center min-h-[140px] hover:bg-surface transition-all group"
      >
        <div className="w-12 h-12 rounded-full bg-surface flex items-center justify-center text-accent mb-3 group-hover:scale-110 transition-transform shadow-sm">
          <Plus size={24} />
        </div>
        <span className="text-sm font-bold text-on-surface-variant">Thêm xe</span>
      </button>
    );
  }
  return (
    <div className="w-full border border-surface-border rounded-xl p-3 bg-white shadow-lg text-left">
      <div className="flex items-center gap-2 border border-surface-border rounded-lg px-3 py-2 focus-within:border-accent">
        <Search size={14} className="text-on-surface-variant" />
        <input
          autoFocus
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Tìm hãng hoặc mẫu xe…"
          className="w-full text-sm outline-none bg-transparent"
        />
        <button onClick={() => setOpen(false)} className="text-on-surface-variant hover:text-primary" aria-label="Đóng">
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
              className="w-full flex justify-between gap-3 px-3 py-2 rounded-lg hover:bg-surface text-sm"
            >
              <span className="truncate">{fullName(b.brand_label, b.model_name)}</span>
              <span className="font-mono text-xs text-on-surface-variant flex-shrink-0">{formatPrice(b.price_vnd)}</span>
            </button>
          </li>
        ))}
        {matches.length === 0 && <li className="px-3 py-2 text-sm text-on-surface-variant">Không tìm thấy xe phù hợp.</li>}
      </ul>
    </div>
  );
}

export default function ComparisonView() {
  const [bikes, setBikes] = React.useState<Bike[]>([]);
  const [status, setStatus] = React.useState<"loading" | "ready" | "error">("loading");
  const [error, setError] = React.useState<string | null>(null);
  const [params, setParams] = useSearchParams();

  React.useEffect(() => {
    let cancelled = false;
    fetchAll("v_models_analysis")
      .then((rows: Bike[]) => {
        if (cancelled) return;
        setBikes(rows.map(normalizeRow).sort((a, b) => `${a.brand_label} ${a.model_name}`.localeCompare(`${b.brand_label} ${b.model_name}`, "vi")));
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
  const gridStyle = { gridTemplateColumns: `minmax(140px, 1fr) repeat(${Math.max(cols, 1)}, minmax(180px, 1.2fr))` };

  const bestIndex = (row: Row): Set<number> => {
    if (!row.best || selected.length < 2) return new Set();
    const vals = selected.map((b) => row.value(b));
    const nums = vals.filter((v): v is number => typeof v === "number");
    if (nums.length < 2) return new Set();
    const target = row.best === "max" ? Math.max(...nums) : Math.min(...nums);
    return new Set(vals.flatMap((v, i) => (v === target ? [i] : [])));
  };

  return (
    <div className="pt-28 pb-20 px-6 md:px-16 max-w-[1440px] mx-auto min-h-screen flex flex-col">
      <div className="mb-10">
        <h1 className="text-5xl font-bold tracking-tight text-primary mb-4">So Sánh Xe</h1>
        <p className="text-lg text-on-surface-variant max-w-2xl">
          Đặt tối đa {MAX_BIKES} mẫu xe cạnh nhau: giá niêm yết, định vị thị trường và thông số kỹ thuật từ dữ liệu chính hãng.
        </p>
      </div>

      {status === "loading" && (
        <div className="flex items-center gap-3 text-on-surface-variant py-20 justify-center">
          <Loader2 className="animate-spin" size={20} /> Đang tải dữ liệu xe…
        </div>
      )}
      {status === "error" && (
        <div className="flex items-center gap-3 text-danger-zone border border-danger-zone/30 bg-danger-zone/5 rounded-xl p-5">
          <AlertTriangle size={20} /> Không tải được dữ liệu: {error}
        </div>
      )}

      {status === "ready" && (
        <div className="overflow-x-auto">
          <div className="min-w-[720px]">
            {/* Bike headers */}
            <div className="grid gap-4 mb-8 sticky top-16 z-20 bg-white/95 backdrop-blur-md py-4 border-b border-surface-border" style={gridStyle}>
              <div />
              {selected.map((b) => (
                <div key={b.model_key} className="bg-white border border-surface-border rounded-xl p-5 relative text-center shadow-lg">
                  <button
                    onClick={() => setSelected(selectedKeys.filter((k) => k !== b.model_key))}
                    className="absolute top-3 right-3 text-on-surface-variant hover:text-danger-zone transition-colors"
                    aria-label={`Bỏ ${b.model_name}`}
                  >
                    <X size={16} />
                  </button>
                  <span className="text-[10px] font-bold font-mono text-on-surface-variant tracking-[0.2em] uppercase block mb-1">
                    {b.brand_label}
                  </span>
                  <h3 className="text-lg font-bold text-primary leading-tight">{b.model_name}</h3>
                  <p className="text-accent font-bold mt-2">{formatPrice(b.price_vnd)}</p>
                  {(b.price_vnd_url || b.source_url_crawl) && (
                    <a
                      href={b.price_vnd_url || b.source_url_crawl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] font-mono text-on-surface-variant hover:text-accent mt-1"
                    >
                      Nguồn giá <ExternalLink size={11} />
                    </a>
                  )}
                </div>
              ))}
              {selected.length < MAX_BIKES && (
                <BikePicker bikes={bikes} exclude={selectedKeys} onPick={(k) => setSelected([...selectedKeys, k])} />
              )}
            </div>

            {selected.length === 0 ? (
              <p className="text-center text-on-surface-variant py-16">
                Chọn “Thêm xe” để bắt đầu so sánh trong {bikes.length} mẫu xe phân khối lớn đang được theo dõi.
              </p>
            ) : (
              <div className="space-y-12">
                {SECTIONS.map((section) => (
                  <div key={section.title}>
                    <div className="flex items-center gap-3 mb-4 pb-3 border-b border-surface-border">
                      <div className="text-accent">{section.icon}</div>
                      <h2 className="text-2xl font-bold text-primary">{section.title}</h2>
                    </div>
                    <div className="border border-surface-border rounded-xl overflow-hidden shadow-sm">
                      {section.rows.map((row, rIdx) => {
                        const best = bestIndex(row);
                        return (
                          <div
                            key={row.label}
                            className={cn("grid gap-4 hover:bg-surface transition-colors", rIdx % 2 === 1 ? "bg-surface/50" : "bg-white")}
                            style={gridStyle}
                          >
                            <div className="p-4 font-mono text-[10px] font-bold text-on-surface-variant uppercase tracking-widest flex items-center">
                              {row.label}
                            </div>
                            {selected.map((b, i) => {
                              const v = row.value(b);
                              const text = row.format ? row.format(v, b) : v ?? "—";
                              return (
                                <div
                                  key={b.model_key}
                                  className={cn(
                                    "p-4 text-center text-sm border-l border-surface-border",
                                    best.has(i) ? "font-bold text-success-track" : "font-medium text-primary"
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
                <p className="text-[11px] text-on-surface-variant">
                  Giá niêm yết đã gồm VAT, chưa gồm phí lăn bánh và khuyến mãi. “—” = chưa có dữ liệu chính thức. Giá trị
                  nổi bật màu xanh là tốt nhất trong hàng (thấp nhất với giá, khối lượng, chiều cao yên; cao nhất với thông số hiệu năng).
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
