import React from "react";
import { Link } from "react-router-dom";
import { AlertTriangle, Layers, Loader2, Scale, TrendingUp, Wallet } from "lucide-react";
import { cn } from "@/lib/utils";
import { fetchAll, supabase } from "@/lib/supabase";
import { formatNumber, formatPriceTrieu, fullName, median, normalizeRow, SEGMENTS } from "@/lib/motoData";

type Bike = Record<string, any>;
interface PriceChange {
  model_key: string;
  observed_at: string;
  price_vnd: number;
  prev_price_vnd: number;
  delta_vnd: number;
}

const TIERS = [
  { value: "entry", label: "Nhập môn", note: "xe đầu tiên lên PKL" },
  { value: "mid", label: "Phổ thông", note: "xương sống thị trường" },
  { value: "premium", label: "Hiệu năng", note: "bán công suất" },
  { value: "flagship", label: "Hạng nặng", note: "bán dung tích & khối lượng" },
];
const FLAGS = [
  { value: "underpriced", label: "Hời so với thông số", className: "bg-emerald-500" },
  { value: "fair", label: "Giá hợp lý", className: "bg-slate-400" },
  { value: "overpriced", label: "Giá thương hiệu", className: "bg-amber-500" },
];

const price = (vnd: number | null, digits = 0) =>
  vnd === null || vnd === undefined ? "—" : vnd >= 1e9 ? `${formatNumber(vnd / 1e9, 2)} tỷ` : `${formatPriceTrieu(vnd, digits)} tr`;

function Section({ icon, title, subtitle, children }: { icon: React.ReactNode; title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <section className="space-y-4">
      <div className="flex items-start gap-3 pb-3 border-b border-surface-border">
        <div className="text-accent mt-1">{icon}</div>
        <div>
          <h2 className="text-2xl font-bold text-primary">{title}</h2>
          {subtitle && <p className="text-sm text-on-surface-variant mt-1">{subtitle}</p>}
        </div>
      </div>
      {children}
    </section>
  );
}

export default function MarketView() {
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
          fetchAll("v_models_market"),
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
  const flagRows = FLAGS.map((f) => ({ ...f, n: flagged.filter((b) => b.price_value_flag === f.value).length }));
  const extremes = (flag: string, dir: 1 | -1) =>
    flagged
      .filter((b) => b.price_value_flag === flag)
      .sort((a, b) => dir * (b.price_residual_pct - a.price_residual_pct))
      .slice(0, 5);

  return (
    <div className="pt-28 pb-20 px-6 md:px-16 max-w-[1440px] mx-auto min-h-screen flex flex-col gap-14">
      <div>
        <h1 className="text-5xl font-bold tracking-tight text-primary mb-4">Thị Trường</h1>
        <p className="text-lg text-on-surface-variant max-w-3xl">
          Bức tranh giá xe phân khối lớn (≥200cc) phân phối chính hãng tại Việt Nam, tính trực tiếp từ dữ liệu giá niêm yết và
          lịch sử giá đang theo dõi.
        </p>
      </div>

      {status === "loading" && (
        <div className="flex items-center gap-3 text-on-surface-variant py-20 justify-center">
          <Loader2 className="animate-spin" size={20} /> Đang tải dữ liệu thị trường…
        </div>
      )}
      {status === "error" && (
        <div className="flex items-center gap-3 text-danger-zone border border-danger-zone/30 bg-danger-zone/5 rounded-xl p-5">
          <AlertTriangle size={20} /> Không tải được dữ liệu: {error}
        </div>
      )}

      {status === "ready" && (
        <>
          {/* KPIs */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: "Mẫu xe theo dõi", value: formatNumber(bikes.length, 0), note: `${new Set(bikes.map((b) => b.brand)).size} hãng` },
              { label: "Có giá niêm yết", value: formatNumber(priced.length, 0), note: `${bikes.length - priced.length} mẫu "Liên hệ"` },
              { label: "Giá trung vị", value: price(median(priced.map((b) => b.price_vnd))), note: "trên các mẫu có giá" },
              {
                label: "Lịch sử giá",
                value: span ? `${span.snapshots} mốc` : "—",
                note: span ? `${span.from} → ${span.to}` : "",
              },
            ].map((k) => (
              <div key={k.label} className="bg-white border border-surface-border rounded-2xl p-5 shadow-sm">
                <div className="text-[10px] font-mono font-bold tracking-widest uppercase text-on-surface-variant">{k.label}</div>
                <div className="text-3xl font-bold text-primary mt-2">{k.value}</div>
                <div className="text-xs text-on-surface-variant mt-1">{k.note}</div>
              </div>
            ))}
          </div>

          {/* Segments */}
          <Section icon={<Wallet size={20} />} title="Giá theo phân khúc" subtitle="Thanh = khoảng giá thấp nhất → cao nhất, chấm = trung vị. Sắp theo trung vị giảm dần.">
            <div className="border border-surface-border rounded-xl overflow-hidden">
              {segRows.map((r, i) => (
                <div key={r.value} className={cn("grid grid-cols-12 items-center gap-4 px-5 py-4", i % 2 ? "bg-surface/50" : "bg-white")}>
                  <div className="col-span-12 md:col-span-2 font-bold text-primary">
                    {r.label} <span className="text-xs font-normal text-on-surface-variant">({r.n})</span>
                  </div>
                  <div className="col-span-12 md:col-span-6 relative h-3">
                    <div className="absolute inset-y-1 left-0 right-0 bg-surface rounded-full" />
                    <div
                      className="absolute inset-y-0 rounded-full opacity-40"
                      style={{ left: `${((r.min ?? 0) / maxSegPrice) * 100}%`, right: `${100 - ((r.max ?? 0) / maxSegPrice) * 100}%`, background: r.color }}
                    />
                    <div
                      className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3 h-3 rounded-full border-2 border-white shadow"
                      style={{ left: `${((r.med ?? 0) / maxSegPrice) * 100}%`, background: r.color }}
                    />
                  </div>
                  <div className="col-span-12 md:col-span-4 grid grid-cols-3 text-sm font-mono text-right">
                    <span className="text-on-surface-variant">{price(r.min)}</span>
                    <span className="font-bold text-primary">{price(r.med)}</span>
                    <span className="text-on-surface-variant">{price(r.max)}</span>
                  </div>
                </div>
              ))}
              <div className="grid grid-cols-12 gap-4 px-5 py-2 bg-surface text-[10px] font-mono uppercase tracking-widest text-on-surface-variant">
                <div className="col-span-8 hidden md:block" />
                <div className="col-span-12 md:col-span-4 grid grid-cols-3 text-right">
                  <span>Thấp nhất</span>
                  <span>Trung vị</span>
                  <span>Cao nhất</span>
                </div>
              </div>
            </div>
          </Section>

          {/* Tiers */}
          <Section
            icon={<Layers size={20} />}
            title="4 tầng giá–hiệu năng"
            subtitle="Phân cụm K-Means trên giá, dung tích, công suất, mô-men và khối lượng. Tầng Hạng nặng đắt hơn Hiệu năng nhưng công suất thấp hơn — tiền mua khối lượng và dung tích, không mua mã lực."
          >
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
              {tierRows.map((t) => (
                <div key={t.value} className="bg-white border border-surface-border rounded-2xl p-5 shadow-sm">
                  <div className="flex items-baseline justify-between">
                    <div className="text-lg font-bold text-primary">{t.label}</div>
                    <div className="text-xs font-mono text-on-surface-variant">{t.n} mẫu</div>
                  </div>
                  <div className="text-xs text-on-surface-variant mb-3">{t.note}</div>
                  <dl className="grid grid-cols-2 gap-y-1 text-sm">
                    <dt className="text-on-surface-variant">Giá trung vị</dt>
                    <dd className="text-right font-bold">{price(t.price)}</dd>
                    <dt className="text-on-surface-variant">Dung tích</dt>
                    <dd className="text-right font-mono">{t.cc === null ? "—" : `${formatNumber(t.cc, 0)} cc`}</dd>
                    <dt className="text-on-surface-variant">Công suất</dt>
                    <dd className="text-right font-mono">{t.hp === null ? "—" : `${formatNumber(t.hp, 0)} HP`}</dd>
                    <dt className="text-on-surface-variant">Khối lượng</dt>
                    <dd className="text-right font-mono">{t.kg === null ? "—" : `${formatNumber(t.kg, 0)} kg`}</dd>
                  </dl>
                </div>
              ))}
            </div>
          </Section>

          {/* Valuation */}
          <Section
            icon={<Scale size={20} />}
            title="Định giá theo thông số"
            subtitle="Mô hình Random Forest dự báo giá chỉ từ thông số kỹ thuật. Lệch quá ±20% so với dự báo: “hời” hoặc “giá thương hiệu” (trả thêm cho thương hiệu, thiết kế, độ hiếm — không có nghĩa là xe dở)."
          >
            <div className="flex h-4 rounded-full overflow-hidden border border-surface-border">
              {flagRows.map((f) => (
                <div key={f.value} className={f.className} style={{ width: `${(f.n / Math.max(flagged.length, 1)) * 100}%` }} title={`${f.label}: ${f.n}`} />
              ))}
            </div>
            <div className="flex flex-wrap gap-6 text-sm">
              {flagRows.map((f) => (
                <span key={f.value} className="flex items-center gap-2">
                  <span className={cn("w-3 h-3 rounded-sm", f.className)} /> {f.label}: <b>{f.n}</b>
                </span>
              ))}
            </div>
            <div className="grid md:grid-cols-2 gap-4">
              {[
                { title: "Hời nhất so với thông số", rows: extremes("underpriced", -1) },
                { title: "Giá thương hiệu cao nhất", rows: extremes("overpriced", 1) },
              ].map((col) => (
                <div key={col.title} className="bg-white border border-surface-border rounded-2xl p-5 shadow-sm">
                  <div className="font-bold text-primary mb-3">{col.title}</div>
                  <ul className="space-y-2 text-sm">
                    {col.rows.map((b) => (
                      <li key={b.model_key} className="flex justify-between gap-3">
                        <span className="truncate">{fullName(b.brand_label, b.model_name)}</span>
                        <span className="font-mono flex-shrink-0">
                          {price(b.price_vnd)}{" "}
                          <span className={b.price_residual_pct > 0 ? "text-amber-600" : "text-emerald-600"}>
                            ({b.price_residual_pct > 0 ? "+" : ""}
                            {formatNumber(b.price_residual_pct, 0)}%)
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
            icon={<TrendingUp size={20} />}
            title="Biến động giá"
            subtitle={
              span
                ? `${changes.length} lần đổi giá trên ${bikes.length} mẫu xe trong ${span.snapshots} mốc quan sát — giá niêm yết rất ổn định.`
                : undefined
            }
          >
            {changes.length === 0 ? (
              <p className="text-on-surface-variant">Không có mẫu xe nào đổi giá trong kỳ quan sát.</p>
            ) : (
              <div className="border border-surface-border rounded-xl overflow-hidden">
                {changes.map((c, i) => {
                  const b = byKey.get(c.model_key);
                  const pct = (c.delta_vnd / c.prev_price_vnd) * 100;
                  return (
                    <div key={`${c.model_key}-${c.observed_at}`} className={cn("grid grid-cols-12 gap-4 px-5 py-3 text-sm items-center", i % 2 ? "bg-surface/50" : "bg-white")}>
                      <div className="col-span-3 md:col-span-2 font-mono text-on-surface-variant">{String(c.observed_at).slice(0, 10)}</div>
                      <div className="col-span-9 md:col-span-5 truncate">{b ? fullName(b.brand_label, b.model_name) : c.model_key}</div>
                      <div className="col-span-8 md:col-span-3 font-mono text-right">
                        {price(c.prev_price_vnd, 1)} → <b>{price(c.price_vnd, 1)}</b>
                      </div>
                      <div className={cn("col-span-4 md:col-span-2 font-mono text-right font-bold", c.delta_vnd > 0 ? "text-danger-zone" : "text-success-track")}>
                        {c.delta_vnd > 0 ? "+" : ""}
                        {formatNumber(pct, 1)}%
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Section>

          <p className="text-xs text-on-surface-variant">
            Giá niêm yết đã gồm VAT, chưa gồm phí lăn bánh và khuyến mãi. Xem từng mẫu xe ở{" "}
            <Link to="/catalog" className="text-accent hover:underline">
              Khám phá
            </Link>{" "}
            hoặc hỏi{" "}
            <Link to="/consultant" className="text-accent hover:underline">
              AI Consultant
            </Link>
            .
          </p>
        </>
      )}
    </div>
  );
}
