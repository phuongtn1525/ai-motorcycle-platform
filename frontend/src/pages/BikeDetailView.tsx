import React from "react";
import { Link, useParams } from "react-router-dom";
import { AlertTriangle, ExternalLink, Loader2 } from "lucide-react";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { fetchCached, supabase } from "@/lib/supabase";
import {
  EQUIPMENT,
  formatDate,
  formatNumber,
  formatPct,
  formatPrice,
  fullName,
  formatMillions,
  normalizeRow,
  onRequestLabel,
  priceNote,
  priceSourceLabel,
  segmentLabel,
  styleOf,
  TIERS,
  tierLabel,
  VALUATION_MAE_M,
  valueFlag,
  weightTypeLabel,
} from "@/lib/motoData";
import { usePageTitle } from "@/lib/usePageTitle";
import BikeImage, { sourceHost } from "@/components/BikeImage";
import { tr } from "@/lib/i18n";

type Bike = Record<string, any>;

/** "Bagger (Touring)" when the style is narrower than the segment, else just the segment */
function styleLabel(bike: Bike): string {
  const seg = segmentLabel(bike.segment);
  const style = styleOf(bike);
  return style ? `${style} (${seg})` : seg;
}
interface PricePoint {
  observed_at: string;
  price_vnd: number | null;
  price_status: string | null;
}

const unit = (u: string, digits = 0) => (v: number | null) => (v === null || v === undefined ? "—" : `${formatNumber(v, digits)} ${u}`.trim());

// a function so the labels follow the site language
const SPECS = (): { label: string; key: string; format: (v: any, bike: Bike) => string }[] => [
  { label: tr("Displacement", "Dung tích"), key: "displacement_cc", format: unit("cc") },
  { label: tr("Cylinders", "Số xi-lanh"), key: "cylinders", format: unit("") },
  { label: tr("Power", "Công suất"), key: "horsepower_hp", format: unit("HP", 1) },
  { label: tr("Torque", "Mô-men xoắn"), key: "torque_nm", format: unit("Nm", 1) },
  {
    label: tr("Weight", "Khối lượng"),
    key: "weight_kg",
    // the brands measure weight differently (with or without fuel), so say how when they do
    format: (v, bike) => {
      const t = weightTypeLabel(bike.weight_type);
      return `${unit("kg")(v)}${t && v !== null ? ` (${t})` : ""}`;
    },
  },
  { label: tr("Seat height", "Chiều cao yên"), key: "seat_height_mm", format: unit("mm") },
  { label: tr("Fuel tank", "Bình xăng"), key: "tank_liter", format: unit(tr("litres", "lít"), 1) },
  { label: tr("Power-to-weight", "Công suất / khối lượng"), key: "power_to_weight", format: unit("HP/kg", 3) },
  {
    label: tr("Price per cc", "Giá trên mỗi cc"),
    key: "price_per_cc",
    format: (v) => (v === null ? "—" : `${formatNumber(v / 1e6, 3)} ${tr("Mil/cc", "tr/cc")}`),
  },
];

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-2.5 border-b border-surface-border last:border-b-0">
      <dt className="text-sm text-on-surface-variant">{label}</dt>
      <dd className="text-sm num text-primary text-right">{children}</dd>
    </div>
  );
}

/** Standard equipment from the register: listed and optional items, then what the register does
 *  not mention, which is never presented as missing from the bike. */
function Equipment({ bike }: { bike: Bike }) {
  if (bike.equipment_source !== "register") {
    return <p className="text-sm text-on-surface-variant">{tr("The equipment register does not describe this model yet.", "Sổ trang bị chưa mô tả mẫu xe này.")}</p>;
  }
  const listed = EQUIPMENT.filter((e) => bike[e.key] === "yes");
  const optional = EQUIPMENT.filter((e) => bike[e.key] === "no");
  const unstated = EQUIPMENT.filter((e) => bike[e.key] !== "yes" && bike[e.key] !== "no");
  const lines: string[] = bike.equipment_list ? String(bike.equipment_list).split(" | ") : [];

  return (
    <div className="space-y-4">
      <dl className="grid grid-cols-1 md:grid-cols-2 gap-x-10">
        <div>
          <dt className="label mb-1">{tr("Standard", "Tiêu chuẩn")}</dt>
          <dd className="text-sm text-primary">
            {listed.length > 0 ? listed.map((e) => e.label).join(", ") : tr("None of the tracked items is listed.", "Không mục nào trong danh sách theo dõi được ghi.")}
          </dd>
        </div>
        {optional.length > 0 && (
          <div className="mt-4 md:mt-0">
            <dt className="label mb-1">{tr("Optional or not fitted", "Tùy chọn hoặc không có")}</dt>
            <dd className="text-sm text-primary">{optional.map((e) => e.label).join(", ")}</dd>
          </div>
        )}
      </dl>
      {unstated.length > 0 && (
        <p className="text-xs text-on-surface-variant">
          {tr("Not mentioned in the register", "Sổ trang bị không nhắc tới")}: {unstated.map((e) => e.label).join(", ")}.{" "}
          {tr("The bike may still have them.", "Xe vẫn có thể có các trang bị này.")}
        </p>
      )}
      {lines.length > 0 && (
        <details className="text-sm">
          <summary className="cursor-pointer text-accent hover:underline underline-offset-4 w-fit">
            {tr(`Full list as written in the register (${lines.length} lines, in Vietnamese)`, `Danh sách đầy đủ trong sổ trang bị (${lines.length} dòng)`)}
          </summary>
          <ul className="mt-3 max-w-3xl border-y border-surface-border">
            {lines.map((l, i) => (
              <li key={i} className="py-2 border-t border-surface-border first:border-t-0 text-primary">
                {l}
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}

function PriceHistory({ points }: { points: PricePoint[] }) {
  const priced = points.filter((p) => p.price_vnd !== null);
  if (points.length === 0) return <p className="text-sm text-on-surface-variant">{tr("No price history for this model yet.", "Chưa có lịch sử giá cho mẫu này.")}</p>;
  if (priced.length === 0) {
    return (
      <p className="text-sm text-on-surface-variant">
        {tr(
          `${points.length} observation${points.length === 1 ? "" : "s"} from ${formatDate(points[0].observed_at)} to ${formatDate(points[points.length - 1].observed_at)}; the distributor has not published a price (${onRequestLabel()}).`,
          `${points.length} lần ghi nhận từ ${formatDate(points[0].observed_at)} đến ${formatDate(points[points.length - 1].observed_at)}; nhà phân phối chưa công bố giá (${onRequestLabel()}).`
        )}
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
        {tr(
          `${priced.length} price observation${priced.length === 1 ? "" : "s"}, ${formatDate(priced[0].observed_at)} → ${formatDate(priced[priced.length - 1].observed_at)}.`,
          `${priced.length} lần ghi nhận giá, ${formatDate(priced[0].observed_at)} → ${formatDate(priced[priced.length - 1].observed_at)}.`
        )}{" "}
        {changes.length === 0
          ? tr("The listed price did not change over the period.", "Giá niêm yết không đổi trong cả kỳ.")
          : tr(`The price changed ${changes.length} time${changes.length > 1 ? "s" : ""}.`, `Giá thay đổi ${changes.length} lần.`)}
      </p>
      <div>
        <div className="label mb-1">{tr("VND million", "triệu đồng")}</div>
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
                formatter={(v: number) => [formatMillions(v, 1), tr("Listed price", "Giá niêm yết")]}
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
              <th className="py-2 px-3 text-xs font-medium text-on-surface-variant">{tr("Date", "Ngày")}</th>
              <th className="py-2 px-3 text-xs font-medium text-on-surface-variant text-right">{tr("Old price", "Giá cũ")}</th>
              <th className="py-2 px-3 text-xs font-medium text-on-surface-variant text-right">{tr("New price", "Giá mới")}</th>
              <th className="py-2 px-3 text-xs font-medium text-on-surface-variant text-right">{tr("Change", "Thay đổi")}</th>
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
  usePageTitle(name ?? (status === "ready" ? tr("Bike not found", "Không tìm thấy xe") : null));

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
        <Loader2 size={20} className="animate-spin" /> {tr("Loading bike details…", "Đang tải thông tin xe…")}
      </div>
    );
  }
  if (status === "error") {
    return (
      <div className="pt-16 px-4 max-w-2xl mx-auto">
        <div className="flex items-center gap-3 text-danger-zone border border-danger-zone/30 bg-danger-zone/5 rounded-md p-5">
          <AlertTriangle size={20} /> {tr("Could not load the data:", "Không tải được dữ liệu:")} {error}
        </div>
      </div>
    );
  }
  if (!bike) {
    return (
      <div className="pt-24 pb-16 px-4 text-center flex flex-col items-center gap-4">
        <h1 className="font-serif text-3xl font-semibold text-primary">{tr("Bike not found", "Không tìm thấy mẫu xe")}</h1>
        <p className="text-on-surface-variant max-w-md">
          {tr(
            "This model is not in the tracked big-bike (≥200cc) catalogue.",
            "Mẫu xe này không có trong danh mục xe phân khối lớn (≥200cc) đang theo dõi."
          )}
        </p>
        <Link to="/catalog" className="text-sm text-accent hover:underline underline-offset-4">{tr("Back to the catalogue", "Về danh mục xe")}</Link>
      </div>
    );
  }

  const flag = valueFlag(bike.price_value_flag);
  const tier = TIERS.find((t) => t.value === bike.price_tier);
  const successor = bike.superseded_by ? byKey.get(bike.superseded_by) : null;
  // older models this one replaces (their superseded_by points here)
  const predecessors = all.filter((b) => b.superseded_by === bike.model_key);
  const priceUrl = bike.price_vnd_url || bike.source_url_crawl;

  return (
    <div className="pt-8 px-4 md:px-8 max-w-[1280px] mx-auto w-full">
      <nav className="text-sm text-on-surface-variant mb-6" aria-label="Breadcrumb">
        <Link to="/catalog" className="hover:text-primary">{tr("Catalogue", "Danh mục")}</Link>
        <span className="mx-2">/</span>
        <Link to={`/catalog?brand=${bike.brand}`} className="hover:text-primary">{bike.brand_label}</Link>
      </nav>

      {/* The plate: image on the left, name, price and the spec sheet on the right, the way a
          printed catalogue shows one model. On small screens the name comes first, then the
          image, then the sheet (DOM order); on large screens the image spans both rows. */}
      <header className="grid grid-cols-1 lg:grid-cols-12 lg:grid-rows-[auto_1fr] gap-x-10 gap-y-6 pb-10 border-b border-surface-border">
        <div className="lg:col-span-5 lg:col-start-8 lg:row-start-1">
          <h1 className="font-serif text-3xl md:text-4xl font-semibold text-primary">{name}</h1>
          <p className="text-on-surface-variant mt-2">
            {[
              bike.model_year && tr(`Model year ${bike.model_year}`, `Đời ${bike.model_year}`),
              styleLabel(bike),
              tier && tr(`${tier.label} tier`, `tầng ${tier.label}`),
              bike.displacement_cc && `${formatNumber(bike.displacement_cc, 0)} cc`,
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
          {(bike.model_status === "discontinued" || bike.is_superseded) && (
            <p className="text-sm text-warn mt-3">
              {bike.model_status === "discontinued"
                ? tr("Discontinued", "Đã ngừng sản xuất")
                : tr("Older version, still listed by the distributor", "Đời cũ, nhà phân phối vẫn còn bán")}
              {successor ? (
                <>
                  {" "}— {tr("replaced by", "mẫu thay thế")}:{" "}
                  <Link to={`/bike/${successor.model_key}`} className="text-accent hover:underline underline-offset-4">
                    {fullName(successor.brand_label, successor.model_name)}
                    {successor.model_year ? ` ${successor.model_year}` : ""}
                  </Link>
                </>
              ) : (
                tr("; no successor in the catalogue yet.", "; chưa có mẫu thay thế trong danh mục.")
              )}
            </p>
          )}
          {predecessors.length > 0 && (
            <p className="text-sm text-on-surface-variant mt-3">
              {tr("Replaces", "Thay thế cho")}:{" "}
              {predecessors.map((p, i) => (
                <React.Fragment key={p.model_key}>
                  {i > 0 && ", "}
                  <Link to={`/bike/${p.model_key}`} className="text-accent hover:underline underline-offset-4">
                    {fullName(p.brand_label, p.model_name)}
                    {p.model_year ? ` ${p.model_year}` : ""}
                  </Link>
                </React.Fragment>
              ))}
            </p>
          )}
        </div>
        {/* Official product image (replaces the 3D viewer of the original brief) */}
        <figure className="lg:col-span-7 lg:col-start-1 lg:row-start-1 lg:row-span-2">
          <BikeImage key={bike.model_key} bike={bike} size="hero" />
          {bike.image_url && bike.image_source_url && (
            <figcaption className="text-xs text-on-surface-variant mt-2">
              {tr("Image", "Ảnh")}:{" "}
              <a href={bike.image_source_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 hover:text-accent">
                {sourceHost(bike.image_source_url)} <ExternalLink size={11} />
              </a>
            </figcaption>
          )}
        </figure>

        {/* Price and the spec sheet */}
        <div className="lg:col-span-5 lg:col-start-8 lg:row-start-2 flex flex-col gap-5">
          <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 border-b border-surface-border pb-4">
            <div>
              <div className="label">{tr("Listed price", "Giá niêm yết")}</div>
              <div className="text-3xl font-semibold num text-primary mt-0.5">{formatPrice(bike.price_vnd, { status: bike.price_status })}</div>
            </div>
            {priceUrl && (
              <a href={priceUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs text-on-surface-variant hover:text-accent">
                {tr("Source", "Nguồn")}: {priceSourceLabel(bike.price_vnd_source)} <ExternalLink size={11} />
              </a>
            )}
          </div>

          <section>
            <h2 className="sr-only">{tr("Specifications", "Thông số")}</h2>
            <dl>
              {SPECS().map((s) => (
                <Fact key={s.key} label={s.label}>{s.format(bike[s.key], bike)}</Fact>
              ))}
            </dl>
            {bike.spec_is_foreign && (
              <p className="text-xs text-on-surface-variant mt-3">
                {tr(
                  "Specifications come from foreign-market documents; the price is the listed price in Vietnam.",
                  "Thông số lấy theo tài liệu thị trường nước ngoài; giá là giá niêm yết tại Việt Nam."
                )}
              </p>
            )}
          </section>

          <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
            <Link to={`/compare?bikes=${bike.model_key}`} className="text-accent hover:underline underline-offset-4">{tr("Compare with other bikes", "So sánh với xe khác")}</Link>
            <Link
              to={`/consultant?q=${encodeURIComponent(tr(`Is the ${name} right for me?`, `${name} có hợp với tôi không?`))}`}
              className="text-accent hover:underline underline-offset-4"
            >
              {tr("Ask the AI consultant about this bike", "Hỏi tư vấn về xe này")}
            </Link>
          </div>
        </div>
      </header>

      {/* what the bike is (specs above, equipment here), then where it sits in the market, then alternatives */}
      <section className="pt-8 pb-10 border-b border-surface-border">
        <h2 className="font-serif text-xl font-semibold text-primary mb-3">{tr("Standard equipment", "Trang bị tiêu chuẩn")}</h2>
        <Equipment bike={bike} />
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 pt-8">
        {/* Market position */}
        <section className="lg:col-span-5">
          <h2 className="font-serif text-xl font-semibold text-primary mb-3">{tr("Market position", "Định vị thị trường")}</h2>
          <dl>
            <Fact label={tr("Price–performance tier", "Tầng giá–hiệu năng")}>{tier ? `${tier.label} (${tier.note})` : "—"}</Fact>
            <Fact label={tr("Price estimated from specs", "Giá ước tính từ thông số")}>{formatPrice(bike.price_predicted_vnd ? Number(bike.price_predicted_vnd) : null, { status: "" })}</Fact>
            <Fact label={tr("Listed price vs estimate", "Giá niêm yết so với ước tính")}>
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
            {tr(
              `Estimated by a Random Forest model from specifications only (mean error ≈ ${formatMillions(VALUATION_MAE_M)} VND), ignoring brand and equipment — use it for relative comparison, not to price a single bike.`,
              `Ước tính bằng mô hình Random Forest chỉ từ thông số (sai số trung bình ≈ ${formatMillions(VALUATION_MAE_M)}), không tính thương hiệu hay trang bị — dùng để so sánh tương đối, không phải để định giá một chiếc xe.`
            )}
          </p>
        </section>

        {/* Price history */}
        <section className="lg:col-span-7">
          <h2 className="font-serif text-xl font-semibold text-primary mb-3">{tr("Price history", "Lịch sử giá")}</h2>
          <PriceHistory points={history} />
        </section>
      </div>

      {similar.length > 0 && (
        <section className="pt-12">
          <h2 className="font-serif text-xl font-semibold text-primary mb-1">{tr("Same segment, closest price", "Cùng phân khúc, giá gần nhất")}</h2>
          <p className="text-sm text-on-surface-variant mb-3">{segmentLabel(bike.segment)}, {tr("on sale", "đang bán")}.</p>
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
                        {tr("Compare", "So sánh")}
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <p className="text-xs text-on-surface-variant mt-8">{priceNote()}</p>
    </div>
  );
}
