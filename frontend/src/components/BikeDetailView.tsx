import React from "react";
import { Link, useParams } from "react-router-dom";
import { AlertTriangle, ExternalLink, Loader2 } from "lucide-react";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { fetchCached, supabase } from "@/lib/supabase";
import {
  categoryLabel,
  formatDate,
  formatNumber,
  formatPct,
  formatPrice,
  fullName,
  normalizeRow,
  PRICE_NOTE,
  segmentLabel,
  TIERS,
  tierLabel,
  valueFlag,
} from "@/lib/motoData";
import { usePageTitle } from "@/lib/usePageTitle";

type Bike = Record<string, any>;

/** "Bagger (Touring)" when the style is narrower than the segment, else just the segment */
function styleLabel(bike: Bike): string {
  const seg = segmentLabel(bike.segment);
  const style = bike.category ? categoryLabel(bike.category) : null;
  return style && style !== seg ? `${style} (${seg})` : seg;
}
interface PricePoint {
  observed_at: string;
  price_vnd: number | null;
  price_status: string | null;
}

const PRICE_SOURCE_LABEL: Record<string, string> = {
  oem_vn: "website nhà phân phối chính hãng",
  dealer_vn: "website đại lý chính hãng",
};

const unit = (u: string, digits = 0) => (v: number | null) => (v === null || v === undefined ? "—" : `${formatNumber(v, digits)} ${u}`.trim());

const SPECS: { label: string; key: string; format: (v: any) => string }[] = [
  { label: "Dung tích", key: "displacement_cc", format: unit("cc") },
  { label: "Số xi-lanh", key: "cylinders", format: unit("") },
  { label: "Công suất", key: "horsepower_hp", format: unit("HP", 1) },
  { label: "Mô-men xoắn", key: "torque_nm", format: unit("Nm", 1) },
  { label: "Khối lượng", key: "weight_kg", format: unit("kg") },
  { label: "Chiều cao yên", key: "seat_height_mm", format: unit("mm") },
  { label: "Bình xăng", key: "tank_liter", format: unit("lít", 1) },
  { label: "Công suất / khối lượng", key: "power_to_weight", format: unit("HP/kg", 3) },
  { label: "Giá trên mỗi cc", key: "price_per_cc", format: (v) => (v === null ? "—" : `${formatNumber(v / 1e6, 3)} tr/cc`) },
];

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-2.5 border-b border-surface-border last:border-b-0">
      <dt className="text-sm text-on-surface-variant">{label}</dt>
      <dd className="text-sm num text-primary text-right">{children}</dd>
    </div>
  );
}

function PriceHistory({ points }: { points: PricePoint[] }) {
  const priced = points.filter((p) => p.price_vnd !== null);
  if (points.length === 0) return <p className="text-sm text-on-surface-variant">Chưa có lịch sử giá cho mẫu này.</p>;
  if (priced.length === 0) {
    return (
      <p className="text-sm text-on-surface-variant">
        {points.length} lần ghi nhận từ {formatDate(points[0].observed_at)} đến {formatDate(points[points.length - 1].observed_at)}; nhà
        phân phối chưa công bố giá (Liên hệ).
      </p>
    );
  }

  // one row per change, oldest first
  const changes = priced.filter((p, i) => i > 0 && p.price_vnd !== priced[i - 1].price_vnd).map((p) => {
    const prev = priced[priced.indexOf(p) - 1].price_vnd as number;
    return { at: p.observed_at, prev, now: p.price_vnd as number, pct: (((p.price_vnd as number) - prev) / prev) * 100 };
  });
  const data = priced.map((p) => ({ date: formatDate(p.observed_at), price: (p.price_vnd as number) / 1e6 }));
  const values = data.map((d) => d.price);
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const pad = Math.max((hi - lo) * 0.5, hi * 0.05);

  return (
    <div className="space-y-4">
      <p className="text-sm text-on-surface-variant">
        {priced.length} lần ghi nhận giá, {formatDate(priced[0].observed_at)} → {formatDate(priced[priced.length - 1].observed_at)}.{" "}
        {changes.length === 0 ? "Giá niêm yết không đổi trong cả kỳ." : `Giá thay đổi ${changes.length} lần.`}
      </p>
      <div>
        <div className="label mb-1">triệu đồng</div>
        <div className="h-56">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data} margin={{ top: 8, right: 16, bottom: 0, left: 0 }}>
              <CartesianGrid stroke="#E2DED5" vertical={false} />
              <XAxis dataKey="date" tick={{ fontSize: 12, fill: "#6B675E" }} angle={0} minTickGap={40} tickLine={false} axisLine={{ stroke: "#E2DED5" }} />
              <YAxis
                domain={[Math.max(0, lo - pad), hi + pad]}
                tickFormatter={(v) => formatNumber(v, 0)}
                tick={{ fontSize: 12, fill: "#6B675E" }}
                width={56}
                tickLine={false}
                axisLine={false}
              />
              <Tooltip
                formatter={(v: number) => [`${formatNumber(v, 1)} triệu`, "Giá niêm yết"]}
                contentStyle={{ borderRadius: 6, border: "1px solid #E2DED5", fontSize: 13 }}
              />
              <Line type="stepAfter" dataKey="price" stroke="#A63A1F" strokeWidth={2} dot={{ r: 2.5, fill: "#A63A1F" }} isAnimationActive={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
      {changes.length > 0 && (
        <table className="w-full text-sm num border-y border-surface-border">
          <thead className="bg-surface text-left">
            <tr>
              <th className="py-2 px-3 text-xs font-medium text-on-surface-variant">Ngày</th>
              <th className="py-2 px-3 text-xs font-medium text-on-surface-variant text-right">Giá cũ</th>
              <th className="py-2 px-3 text-xs font-medium text-on-surface-variant text-right">Giá mới</th>
              <th className="py-2 px-3 text-xs font-medium text-on-surface-variant text-right">Thay đổi</th>
            </tr>
          </thead>
          <tbody>
            {changes.map((c) => (
              <tr key={c.at} className="border-t border-surface-border">
                <td className="py-2 px-3">{formatDate(c.at)}</td>
                <td className="py-2 px-3 text-right text-on-surface-variant">{formatPrice(c.prev)}</td>
                <td className="py-2 px-3 text-right font-semibold">{formatPrice(c.now)}</td>
                <td className={`py-2 px-3 text-right ${c.pct > 0 ? "text-warn" : "text-success-track"}`}>{formatPct(c.pct, 1)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

export default function BikeDetailView() {
  const { modelKey = "" } = useParams();
  const [all, setAll] = React.useState<Bike[]>([]);
  const [history, setHistory] = React.useState<PricePoint[]>([]);
  const [status, setStatus] = React.useState<"loading" | "ready" | "error">("loading");
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    let cancelled = false;
    setStatus("loading");
    (async () => {
      try {
        const [rows, hist] = await Promise.all([
          fetchCached("v_models_analysis"),
          supabase.from("price_history").select("observed_at, price_vnd, price_status").eq("model_key", modelKey).order("observed_at"),
        ]);
        if (hist.error) throw new Error(hist.error.message);
        if (cancelled) return;
        setAll(rows.map(normalizeRow));
        setHistory((hist.data ?? []).map((p: any) => ({ ...p, price_vnd: p.price_vnd === null ? null : Number(p.price_vnd) })));
        setStatus("ready");
      } catch (e) {
        if (cancelled) return;
        setError(e instanceof Error ? e.message : String(e));
        setStatus("error");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [modelKey]);

  const byKey = React.useMemo(() => new Map(all.map((b) => [b.model_key, b])), [all]);
  const bike = byKey.get(modelKey);
  const name = bike ? fullName(bike.brand_label, bike.model_name) : null;
  usePageTitle(name ?? (status === "ready" ? "Không tìm thấy xe" : null));

  // closest listed prices in the same segment, among models on sale
  const similar = React.useMemo(() => {
    if (!bike) return [];
    return all
      .filter((b) => b.model_key !== bike.model_key && b.segment === bike.segment && b.price_vnd !== null && !b.is_superseded)
      .sort((a, b) =>
        bike.price_vnd === null
          ? (b.displacement_cc ?? 0) - (a.displacement_cc ?? 0)
          : Math.abs(a.price_vnd - bike.price_vnd) - Math.abs(b.price_vnd - bike.price_vnd)
      )
      .slice(0, 5);
  }, [all, bike]);

  if (status === "loading") {
    return (
      <div className="pt-24 pb-16 flex items-center justify-center gap-3 text-on-surface-variant">
        <Loader2 size={20} className="animate-spin" /> Đang tải thông tin xe…
      </div>
    );
  }
  if (status === "error") {
    return (
      <div className="pt-16 px-4 max-w-2xl mx-auto">
        <div className="flex items-center gap-3 text-danger-zone border border-danger-zone/30 bg-danger-zone/5 rounded-md p-5">
          <AlertTriangle size={20} /> Không tải được dữ liệu: {error}
        </div>
      </div>
    );
  }
  if (!bike) {
    return (
      <div className="pt-24 pb-16 px-4 text-center flex flex-col items-center gap-4">
        <h1 className="font-serif text-3xl font-semibold text-primary">Không tìm thấy mẫu xe</h1>
        <p className="text-on-surface-variant max-w-md">
          Mẫu xe này không có trong danh mục xe phân khối lớn (≥200cc) đang theo dõi.
        </p>
        <Link to="/catalog" className="text-sm text-accent hover:underline underline-offset-4">Về danh mục xe</Link>
      </div>
    );
  }

  const flag = valueFlag(bike.price_value_flag);
  const tier = TIERS.find((t) => t.value === bike.price_tier);
  const successor = bike.superseded_by ? byKey.get(bike.superseded_by) : null;
  const priceUrl = bike.price_vnd_url || bike.source_url_crawl;

  return (
    <div className="pt-8 px-4 md:px-8 max-w-[1280px] mx-auto w-full">
      <nav className="text-sm text-on-surface-variant mb-6" aria-label="Breadcrumb">
        <Link to="/catalog" className="hover:text-primary">Danh mục</Link>
        <span className="mx-2">/</span>
        <Link to={`/catalog?brand=${bike.brand}`} className="hover:text-primary">{bike.brand_label}</Link>
      </nav>

      {/* Title + price */}
      <header className="grid grid-cols-1 lg:grid-cols-12 gap-8 pb-8 border-b border-surface-border">
        <div className="lg:col-span-8">
          <h1 className="font-serif text-3xl md:text-4xl font-semibold text-primary">{name}</h1>
          <p className="text-on-surface-variant mt-2">
            {[styleLabel(bike), tier && `tầng ${tier.label}`, bike.displacement_cc && `${formatNumber(bike.displacement_cc, 0)} cc`]
              .filter(Boolean)
              .join(" · ")}
          </p>
          {bike.model_status === "discontinued" && (
            <p className="text-sm text-warn mt-3">
              Đã ngừng sản xuất
              {successor ? (
                <>
                  {" "}— mẫu thay thế:{" "}
                  <Link to={`/bike/${successor.model_key}`} className="text-accent hover:underline underline-offset-4">
                    {fullName(successor.brand_label, successor.model_name)}
                  </Link>
                </>
              ) : (
                "; chưa có mẫu thay thế trong danh mục."
              )}
            </p>
          )}
        </div>
        <div className="lg:col-span-4 lg:text-right">
          <div className="label">Giá niêm yết</div>
          <div className="text-3xl font-semibold num text-primary mt-1">{formatPrice(bike.price_vnd, { status: bike.price_status })}</div>
          {priceUrl && (
            <a href={priceUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs text-on-surface-variant hover:text-accent mt-1">
              Nguồn: {PRICE_SOURCE_LABEL[bike.price_vnd_source] ?? "trang của hãng"} <ExternalLink size={11} />
            </a>
          )}
          <div className="flex flex-wrap lg:justify-end gap-x-5 gap-y-2 mt-4 text-sm">
            <Link to={`/compare?bikes=${bike.model_key}`} className="text-accent hover:underline underline-offset-4">So sánh với xe khác</Link>
            <Link
              to={`/consultant?q=${encodeURIComponent(`${name} có hợp với tôi không?`)}`}
              className="text-accent hover:underline underline-offset-4"
            >
              Hỏi tư vấn về xe này
            </Link>
          </div>
        </div>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 pt-8">
        {/* Specs */}
        <section className="lg:col-span-5">
          <h2 className="font-serif text-xl font-semibold text-primary mb-3">Thông số</h2>
          <dl>
            {SPECS.map((s) => (
              <Fact key={s.key} label={s.label}>{s.format(bike[s.key])}</Fact>
            ))}
          </dl>
          {bike.spec_is_foreign && (
            <p className="text-xs text-on-surface-variant mt-3">Thông số lấy theo tài liệu thị trường nước ngoài; giá là giá niêm yết tại Việt Nam.</p>
          )}
        </section>

        {/* Market position */}
        <section className="lg:col-span-7 space-y-8">
          <div>
            <h2 className="font-serif text-xl font-semibold text-primary mb-3">Định vị thị trường</h2>
            <dl>
              <Fact label="Tầng giá–hiệu năng">{tier ? `${tier.label} (${tier.note})` : "—"}</Fact>
              <Fact label="Giá ước tính từ thông số">{formatPrice(bike.price_predicted_vnd ? Number(bike.price_predicted_vnd) : null, { status: "" })}</Fact>
              <Fact label="Giá niêm yết so với ước tính">
                {flag ? (
                  <span className={flag.text}>
                    {flag.label} ({formatPct(bike.price_residual_pct)})
                  </span>
                ) : (
                  "—"
                )}
              </Fact>
            </dl>
            <p className="text-xs text-on-surface-variant mt-3">
              Ước tính bằng mô hình Random Forest chỉ từ thông số (sai số trung bình ≈ 98 triệu), không tính thương hiệu hay trang bị —
              dùng để so sánh tương đối, không phải để định giá một chiếc xe.
            </p>
          </div>

          <div>
            <h2 className="font-serif text-xl font-semibold text-primary mb-3">Lịch sử giá</h2>
            <PriceHistory points={history} />
          </div>
        </section>
      </div>

      {similar.length > 0 && (
        <section className="pt-12">
          <h2 className="font-serif text-xl font-semibold text-primary mb-1">Cùng phân khúc, giá gần nhất</h2>
          <p className="text-sm text-on-surface-variant mb-3">{segmentLabel(bike.segment)}, đang bán.</p>
          <div className="overflow-x-auto border-y border-surface-border">
            <table className="w-full min-w-[560px] text-sm num">
              <tbody>
                {similar.map((b) => (
                  <tr key={b.model_key} className="border-t border-surface-border first:border-t-0 hover:bg-surface">
                    <td className="py-2.5 px-3">
                      <Link to={`/bike/${b.model_key}`} className="font-medium text-primary hover:text-accent">
                        {fullName(b.brand_label, b.model_name)}
                      </Link>
                    </td>
                    <td className="py-2.5 px-3 text-right text-on-surface-variant">
                      {formatNumber(b.displacement_cc, 0)} cc · {formatNumber(b.horsepower_hp, 0)} HP
                    </td>
                    <td className="py-2.5 px-3 text-right font-semibold">{formatPrice(b.price_vnd, { short: true })}</td>
                    <td className="py-2.5 px-3 text-right">
                      <Link to={`/compare?bikes=${bike.model_key},${b.model_key}`} className="text-accent hover:underline underline-offset-4">
                        So sánh
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <p className="text-xs text-on-surface-variant mt-8">{PRICE_NOTE}</p>
    </div>
  );
}
