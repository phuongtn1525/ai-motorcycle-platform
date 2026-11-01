import React from "react";
import { Link } from "react-router-dom";
import { AlertTriangle, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { fetchAll, fetchCached, supabase } from "@/lib/supabase";
import { formatDate, formatNumber, formatPct, formatPrice, fullName, median, normalizeRow, priceNote, SEGMENTS, TIERS, VALUE_FLAGS } from "@/lib/motoData";
import { tr } from "@/lib/i18n";
import { usePageTitle } from "@/lib/usePageTitle";

type Bike = Record<string, any>;
interface PriceChange {
  model_key: string;
  observed_at: string;
  price_vnd: number;
  prev_price_vnd: number;
  delta_vnd: number;
}

const price = (vnd: number | null, digits = 0) => formatPrice(vnd, { short: true, digits, status: "" });

function BikeLink({ b, fallback }: { b?: Bike; fallback?: string }) {
  if (!b) return <>{fallback}</>;
  return (
    <Link to={`/bike/${b.model_key}`} className="hover:text-accent hover:underline underline-offset-4">
      {fullName(b.brand_label, b.model_name)}
    </Link>
  );
}

function Section({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <section className="space-y-4">
      <div>
        <h2 className="font-serif text-2xl font-semibold text-primary">{title}</h2>
        {subtitle && <p className="text-sm text-on-surface-variant mt-1 max-w-3xl">{subtitle}</p>}
      </div>
      {children}
    </section>
  );
}

export default function MarketView() {
  usePageTitle(tr("Market", "Thị trường"));
  const [bikes, setBikes] = React.useState<Bike[]>([]);
  const [changes, setChanges] = React.useState<PriceChange[]>([]);
  const [span, setSpan] = React.useState<{ from: string; to: string; snapshots: number } | null>(null);
  const [status, setStatus] = React.useState<"loading" | "ready" | "error">("loading");
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [rows, chg, dates] = await Promise.all([
          // market population: on sale + discontinued models that nothing replaces
          fetchCached("v_models_market"),
          // neq also drops rows whose delta is null (the first observation of each model)
          supabase.from("v_price_changes").select("*").neq("delta_vnd", 0).order("observed_at", { ascending: false }),
          fetchAll("price_history", { select: "observed_at", order: "id" }),
        ]);
        if (chg.error) throw new Error(chg.error.message);
        if (cancelled) return;
        const analysis = rows.map(normalizeRow);
        const keys = new Set(analysis.map((b: Bike) => b.model_key));
        setBikes(analysis);
        setChanges(
          (chg.data ?? [])
            .filter((c: any) => keys.has(c.model_key))
            .map((c: any) => ({ ...c, price_vnd: Number(c.price_vnd), prev_price_vnd: Number(c.prev_price_vnd), delta_vnd: Number(c.delta_vnd) }))
        );
        const days = [...new Set(dates.map((d: any) => String(d.observed_at).slice(0, 10)))].sort();
        setSpan(days.length ? { from: days[0], to: days[days.length - 1], snapshots: days.length } : null);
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
  }, []);

  const priced = bikes.filter((b) => b.price_vnd !== null);
  const byKey = new Map(bikes.map((b) => [b.model_key, b]));

  const segRows = SEGMENTS.map((s) => {
    const ps = priced.filter((b) => b.segment === s.value).map((b) => b.price_vnd as number);
    return { ...s, n: ps.length, min: ps.length ? Math.min(...ps) : null, med: median(ps), max: ps.length ? Math.max(...ps) : null };
  })
    .filter((r) => r.n > 0)
    .sort((a, b) => (b.med ?? 0) - (a.med ?? 0));
  const maxSegPrice = Math.max(...segRows.map((r) => r.max ?? 0), 1);

  const tierRows = TIERS.map((t) => {
    const g = bikes.filter((b) => b.price_tier === t.value);
    return {
      ...t,
      n: g.length,
      price: median(g.map((b) => b.price_vnd)),
      hp: median(g.map((b) => b.horsepower_hp)),
      cc: median(g.map((b) => b.displacement_cc)),
      kg: median(g.map((b) => b.weight_kg)),
    };
  });

  const flagged = bikes.filter((b) => b.price_value_flag);
  const flagRows = VALUE_FLAGS.map((f) => ({ ...f, n: flagged.filter((b) => b.price_value_flag === f.value).length }));
  const extremes = (flag: string, dir: 1 | -1) =>
    flagged
      .filter((b) => b.price_value_flag === flag)
      .sort((a, b) => dir * (b.price_residual_pct - a.price_residual_pct))
      .slice(0, 5);

  return (
    <div className="pt-10 px-4 md:px-8 max-w-[1280px] mx-auto w-full flex flex-col gap-14">
      <div>
        <h1 className="font-serif text-3xl md:text-4xl font-semibold text-primary mb-3">{tr("Market", "Thị trường")}</h1>
        <p className="text-on-surface-variant max-w-3xl">
          {tr(
            "The price picture for big bikes (≥200cc) sold through official distributors in Vietnam, computed directly from listed prices and the tracked price history.",
            "Bức tranh giá xe phân khối lớn (≥200cc) phân phối chính hãng tại Việt Nam, tính trực tiếp từ dữ liệu giá niêm yết và lịch sử giá đang theo dõi."
          )}
        </p>
      </div>

      {status === "loading" && (
        <div className="flex items-center gap-3 text-on-surface-variant py-20 justify-center">
          <Loader2 className="animate-spin" size={20} /> {tr("Loading market data…", "Đang tải dữ liệu thị trường…")}
        </div>
      )}
      {status === "error" && (
        <div className="flex items-center gap-3 text-danger-zone border border-danger-zone/30 bg-danger-zone/5 rounded-md p-5">
          <AlertTriangle size={20} /> {tr("Could not load the data:", "Không tải được dữ liệu:")} {error}
        </div>
      )}

      {status === "ready" && (
        <>
          {/* KPIs */}
          <div className="grid grid-cols-2 lg:grid-cols-4 border-y border-surface-border">
            {[
              { label: tr("Models tracked", "Mẫu xe theo dõi"), value: formatNumber(bikes.length, 0), note: `${new Set(bikes.map((b) => b.brand)).size} ${tr("brands", "hãng")}` },
              {
                label: tr("With a listed price", "Có giá niêm yết"),
                value: formatNumber(priced.length, 0),
                note: tr(`${bikes.length - priced.length} "on request"`, `${bikes.length - priced.length} mẫu "Liên hệ"`),
              },
              { label: tr("Median price", "Giá trung vị"), value: price(median(priced.map((b) => b.price_vnd))), note: tr("of models with a price", "trên các mẫu có giá") },
              {
                label: tr("Price history", "Lịch sử giá"),
                value: span ? `${span.snapshots} ${tr("snapshots", "mốc")}` : "—",
                note: span ? `${formatDate(span.from)} → ${formatDate(span.to)}` : "",
              },
            ].map((k) => (
              <div key={k.label} className="py-5 pr-4 lg:pl-5 lg:first:pl-0 lg:border-l lg:first:border-l-0 border-surface-border [&:nth-child(n+3)]:border-t lg:[&:nth-child(n+3)]:border-t-0">
                <div className="label">{k.label}</div>
                <div className="text-2xl font-semibold num text-primary mt-1">{k.value}</div>
                <div className="text-xs text-on-surface-variant mt-1">{k.note}</div>
              </div>
            ))}
          </div>

          {/* Segments */}
          <Section
            title={tr("Prices by segment", "Giá theo phân khúc")}
            subtitle={tr(
              "Bar = lowest to highest price, dot = median. Sorted by median, highest first.",
              "Thanh = khoảng giá thấp nhất → cao nhất, chấm = trung vị. Sắp theo trung vị giảm dần."
            )}
          >
            <div className="border-y border-surface-border">
              {segRows.map((r, i) => (
                <div key={r.value} className={cn("grid grid-cols-12 items-center gap-4 px-3 py-3 border-t border-surface-border first:border-t-0", i % 2 ? "bg-surface/50" : "bg-white")}>
                  <div className="col-span-12 md:col-span-2 font-medium text-primary">
                    {r.label} <span className="text-xs font-normal text-on-surface-variant">({r.n})</span>
                  </div>
                  <div className="col-span-12 md:col-span-6 relative h-3">
                    <div className="absolute inset-y-1 left-0 right-0 bg-surface rounded-full" />
                    <div
                      className="absolute inset-y-0 rounded-sm opacity-35"
                      style={{ left: `${((r.min ?? 0) / maxSegPrice) * 100}%`, right: `${100 - ((r.max ?? 0) / maxSegPrice) * 100}%`, background: r.color }}
                    />
                    <div
                      className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-2.5 h-2.5 rounded-full border-2 border-white"
                      style={{ left: `${((r.med ?? 0) / maxSegPrice) * 100}%`, background: r.color }}
                    />
                  </div>
                  <div className="col-span-12 md:col-span-4 grid grid-cols-3 text-sm num text-right">
                    <span className="text-on-surface-variant">{price(r.min)}</span>
                    <span className="font-semibold text-primary">{price(r.med)}</span>
                    <span className="text-on-surface-variant">{price(r.max)}</span>
                  </div>
                </div>
              ))}
              <div className="grid grid-cols-12 gap-4 px-3 py-2 bg-surface text-xs text-on-surface-variant border-t border-surface-border">
                <div className="col-span-8 hidden md:block" />
                <div className="col-span-12 md:col-span-4 grid grid-cols-3 text-right">
                  <span>{tr("Lowest", "Thấp nhất")}</span>
                  <span>{tr("Median", "Trung vị")}</span>
                  <span>{tr("Highest", "Cao nhất")}</span>
                </div>
              </div>
            </div>
          </Section>

          {/* Tiers */}
          <Section
            title={tr("4 price–performance tiers", "4 tầng giá–hiệu năng")}
            subtitle={tr(
              "K-Means clustering on price, displacement, power, torque and weight. The Heavyweight tier has a higher median price than the Performance tier but less power: the difference lies in displacement and mass.",
              "Phân cụm K-Means trên giá, dung tích, công suất, mô-men và khối lượng. Tầng Hạng nặng có giá trung vị cao hơn tầng Hiệu năng nhưng công suất thấp hơn: khác biệt nằm ở dung tích và khối lượng."
            )}
          >
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
              {tierRows.map((t) => (
                <div key={t.value} className="bg-white border border-surface-border rounded-md p-5">
                  <div className="flex items-baseline justify-between">
                    <div className="font-semibold text-primary">{t.label}</div>
                    <div className="text-xs num text-on-surface-variant">{t.n} {tr("models", "mẫu")}</div>
                  </div>
                  <div className="text-xs text-on-surface-variant mb-3">{t.note}</div>
                  <dl className="grid grid-cols-2 gap-y-1 text-sm num">
                    <dt className="text-on-surface-variant">{tr("Median price", "Giá trung vị")}</dt>
                    <dd className="text-right font-semibold">{price(t.price)}</dd>
                    <dt className="text-on-surface-variant">{tr("Displacement", "Dung tích")}</dt>
                    <dd className="text-right">{t.cc === null ? "—" : `${formatNumber(t.cc, 0)} cc`}</dd>
                    <dt className="text-on-surface-variant">{tr("Power", "Công suất")}</dt>
                    <dd className="text-right">{t.hp === null ? "—" : `${formatNumber(t.hp, 0)} HP`}</dd>
                    <dt className="text-on-surface-variant">{tr("Weight", "Khối lượng")}</dt>
                    <dd className="text-right">{t.kg === null ? "—" : `${formatNumber(t.kg, 0)} kg`}</dd>
                  </dl>
                </div>
              ))}
            </div>
          </Section>

          {/* Valuation */}
          <Section
            title={tr("Spec-based valuation", "Định giá theo thông số")}
            subtitle={tr(
              "A Random Forest model estimates the price from specifications alone. A listed price more than ±20% away from the estimate is flagged as low or high for its specs; a high price usually pays for brand, design, equipment or rarity — it does not mean a bad bike.",
              "Mô hình Random Forest ước tính giá chỉ từ thông số kỹ thuật. Giá niêm yết lệch quá ±20% so với ước tính được đánh dấu thấp hoặc cao so với thông số; giá cao thường là phần trả cho thương hiệu, thiết kế, trang bị hay độ hiếm — không có nghĩa là xe dở."
            )}
          >
            <div className="flex h-3 rounded-sm overflow-hidden">
              {flagRows.map((f) => (
                <div key={f.value} className={f.bg} style={{ width: `${(f.n / Math.max(flagged.length, 1)) * 100}%` }} title={`${f.label}: ${f.n}`} />
              ))}
            </div>
            <div className="flex flex-wrap gap-6 text-sm">
              {flagRows.map((f) => (
                <span key={f.value} className="flex items-center gap-2">
                  <span className={cn("w-3 h-3 rounded-sm", f.bg)} /> {f.label}: <b>{f.n}</b>
                </span>
              ))}
            </div>
            <div className="grid md:grid-cols-2 gap-4">
              {[
                { title: tr("Lowest for their specs", "Thấp nhất so với thông số"), rows: extremes("underpriced", -1) },
                { title: tr("Highest for their specs", "Cao nhất so với thông số"), rows: extremes("overpriced", 1) },
              ].map((col) => (
                <div key={col.title} className="bg-white border border-surface-border rounded-md p-5">
                  <div className="font-semibold text-primary mb-3">{col.title}</div>
                  <ul className="space-y-2 text-sm">
                    {col.rows.map((b) => (
                      <li key={b.model_key} className="flex justify-between gap-3">
                        <span className="truncate"><BikeLink b={b} /></span>
                        <span className="num flex-shrink-0">
                          {price(b.price_vnd)}{" "}
                          <span className={b.price_residual_pct > 0 ? "text-warn" : "text-success-track"}>
                            ({formatPct(b.price_residual_pct)})
                          </span>
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </Section>

          {/* Price changes */}
          <Section
            title={tr("Price changes", "Biến động giá")}
            subtitle={
              span
                ? tr(
                    `${changes.length} price changes across ${bikes.length} models over ${span.snapshots} snapshots — listed prices are very stable.`,
                    `${changes.length} lần đổi giá trên ${bikes.length} mẫu xe trong ${span.snapshots} mốc quan sát — giá niêm yết rất ổn định.`
                  )
                : undefined
            }
          >
            {changes.length === 0 ? (
              <p className="text-on-surface-variant">{tr("No model changed price during the period.", "Không có mẫu xe nào đổi giá trong kỳ quan sát.")}</p>
            ) : (
              <div className="border-y border-surface-border">
                {changes.map((c, i) => {
                  const b = byKey.get(c.model_key);
                  const pct = (c.delta_vnd / c.prev_price_vnd) * 100;
                  return (
                    <div key={`${c.model_key}-${c.observed_at}`} className={cn("grid grid-cols-12 gap-4 px-3 py-3 text-sm items-center num border-t border-surface-border first:border-t-0", i % 2 ? "bg-surface/50" : "bg-white")}>
                      <div className="col-span-4 md:col-span-2 text-on-surface-variant whitespace-nowrap">{formatDate(c.observed_at)}</div>
                      <div className="col-span-8 md:col-span-5 truncate"><BikeLink b={b} fallback={c.model_key} /></div>
                      <div className="col-span-8 md:col-span-3 text-right">
                        {price(c.prev_price_vnd, 1)} → <b>{price(c.price_vnd, 1)}</b>
                      </div>
                      <div className={cn("col-span-4 md:col-span-2 text-right font-semibold", c.delta_vnd > 0 ? "text-warn" : "text-success-track")}>
                        {formatPct(pct, 1)}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Section>

          <p className="text-xs text-on-surface-variant">
            {priceNote()} {tr("See each model in the", "Xem từng mẫu xe ở")}{" "}
            <Link to="/catalog" className="text-accent hover:underline underline-offset-4">
              {tr("Catalogue", "Danh mục")}
            </Link>{" "}
            {tr("or ask the", "hoặc hỏi")}{" "}
            <Link to="/consultant" className="text-accent hover:underline underline-offset-4">
              {tr("AI Consultant", "Tư vấn chọn xe")}
            </Link>
            .
          </p>
        </>
      )}
    </div>
  );
}
