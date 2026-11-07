import React from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, Search } from "lucide-react";
import { fetchCached, supabase } from "@/lib/supabase";
import { normalizeRow, fullName, formatDate, formatNumber, formatPct, formatPrice, median, segmentLabel, SEGMENTS } from "@/lib/motoData";
import { usePageTitle } from "@/lib/usePageTitle";
import { tr } from "@/lib/i18n";

type Bike = ReturnType<typeof normalizeRow> & Record<string, any>;
type AiStatus = "checking" | "online" | "offline";

const price = (vnd: number | null) => formatPrice(vnd, { short: true, digits: 0, status: "" });

const th = "py-2.5 px-2 sm:px-3 text-xs font-medium text-on-surface-variant";
const td = "py-3 px-2 sm:px-3";

function SectionHead({ title, note, link }: { title: string; note?: string; link?: { to: string; label: string } }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2 mb-5">
      <div>
        <h2 className="font-serif text-2xl font-semibold text-primary">{title}</h2>
        {note && <p className="text-sm text-on-surface-variant mt-1 max-w-2xl">{note}</p>}
      </div>
      {link && (
        <Link to={link.to} className="text-sm text-accent hover:underline underline-offset-4 inline-flex items-center gap-1">
          {link.label} <ArrowRight size={14} />
        </Link>
      )}
    </div>
  );
}

export default function HomeView() {
  usePageTitle(null);
  const navigate = useNavigate();
  const [bikes, setBikes] = React.useState<Bike[]>([]);
  const [lastCrawl, setLastCrawl] = React.useState<string | null>(null);
  const [ai, setAi] = React.useState<AiStatus>("checking");
  const [query, setQuery] = React.useState("");

  React.useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [rows, last] = await Promise.all([
          fetchCached("v_models_market"),
          supabase.from("price_history").select("observed_at").order("observed_at", { ascending: false }).limit(1),
        ]);
        if (cancelled) return;
        setBikes(rows.map(normalizeRow));
        setLastCrawl(last.data?.[0]?.observed_at ?? null);
      } catch {
        // the home page still renders without numbers; the data pages show the error in detail
      }
    })();
    fetch("/api/health")
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then(() => !cancelled && setAi("online"))
      .catch(() => !cancelled && setAi("offline"));
    return () => {
      cancelled = true;
    };
  }, []);

  const priced = bikes.filter((b) => b.price_vnd !== null);
  const brands = new Set(bikes.map((b) => b.brand)).size;

  const facts = [
    { label: tr("Models ≥200cc", "Mẫu xe ≥200cc"), value: bikes.length ? formatNumber(bikes.length, 0) : "—" },
    { label: tr("Brands", "Thương hiệu"), value: brands ? formatNumber(brands, 0) : "—" },
    { label: tr("With a listed price", "Có giá niêm yết"), value: priced.length ? formatNumber(priced.length, 0) : "—" },
    { label: tr("Median price", "Giá trung vị"), value: priced.length ? price(median(priced.map((b) => b.price_vnd))) : "—" },
    { label: tr("Prices updated", "Cập nhật giá"), value: lastCrawl ? formatDate(lastCrawl) : "—" },
  ];

  const segRows = SEGMENTS.map((s) => {
    const ps = priced.filter((b) => b.segment === s.value).map((b) => b.price_vnd as number);
    return { ...s, n: ps.length, min: ps.length ? Math.min(...ps) : null, med: median(ps), max: ps.length ? Math.max(...ps) : null };
  })
    .filter((r) => r.n > 0)
    .sort((a, b) => (a.med ?? 0) - (b.med ?? 0));

  // models the valuation model (notebook 03) prices more than 20% above their actual price
  const underpriced = bikes
    .filter((b) => b.price_value_flag === "underpriced" && b.model_status === "continued" && b.price_residual_pct !== null)
    .sort((a, b) => (a.price_residual_pct as number) - (b.price_residual_pct as number))
    .slice(0, 5);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = query.trim();
    navigate(q ? `/catalog?q=${encodeURIComponent(q)}` : "/catalog");
  };

  return (
    <div className="max-w-[1280px] mx-auto px-4 md:px-8 w-full">
      {/* Intro */}
      <section className="pt-14 md:pt-20 pb-14 grid grid-cols-1 lg:grid-cols-12 gap-12 border-b border-surface-border">
        <div className="lg:col-span-7 flex flex-col gap-6">
          <h1 className="font-serif text-4xl md:text-5xl font-semibold leading-[1.1] text-primary">
            {tr("Listed prices of big bikes from official distributors in Vietnam", "Giá niêm yết mô tô phân khối lớn chính hãng tại Việt Nam")}
          </h1>
          <p className="text-lg text-on-surface-variant max-w-xl leading-relaxed">
            {tr(
              "Specifications and prices collected from the distributors' websites; the date of the latest update is shown below. Look up and compare models, or see prices by segment.",
              "Thông số kỹ thuật và giá thu thập từ website các nhà phân phối; ngày cập nhật gần nhất ghi bên dưới. Tra cứu, so sánh từng mẫu hoặc xem giá theo phân khúc."
            )}
          </p>
          <form onSubmit={submit} role="search" className="flex max-w-xl">
            <div className="flex-1 flex items-center gap-2 bg-white border border-surface-border border-r-0 rounded-l px-3 h-12 focus-within:border-primary field-focus">
              <Search size={18} className="text-on-surface-variant shrink-0" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={tr("Model or brand, e.g. Rebel 500, Ducati", "Tên xe hoặc hãng, ví dụ: Rebel 500, Ducati")}
                aria-label={tr("Search models", "Tìm mẫu xe")}
                className="w-full bg-transparent outline-none text-base"
              />
            </div>
            <button type="submit" className="bg-primary text-white px-6 h-12 rounded-r text-sm font-medium hover:bg-primary/85 transition-colors">
              {tr("Search", "Tìm xe")}
            </button>
          </form>
          <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
            <Link to="/catalog" className="text-accent hover:underline underline-offset-4">{tr("Browse the full catalogue", "Xem toàn bộ danh mục")}</Link>
            <Link to="/consultant" className="text-accent hover:underline underline-offset-4">{tr("Not sure which bike? Ask the AI consultant", "Chưa biết chọn xe nào? Nhờ tư vấn")}</Link>
          </div>
        </div>

        <dl className="lg:col-span-5 lg:pl-12 lg:border-l border-surface-border self-start w-full">
          {facts.map((f) => (
            <div key={f.label} className="flex items-baseline justify-between py-3 border-b border-surface-border last:border-b-0">
              <dt className="text-sm text-on-surface-variant">{f.label}</dt>
              <dd className="text-xl font-semibold num text-primary">{f.value}</dd>
            </div>
          ))}
        </dl>
      </section>

      {/* Segment price table */}
      {segRows.length > 0 && (
        <section className="pt-14">
          <SectionHead
            title={tr("Prices by segment", "Giá theo phân khúc")}
            note={tr(
              "Based on models with a listed price. Prices vary far more within a segment than between segments.",
              "Tính trên các mẫu có giá niêm yết. Khoảng giá trong cùng phân khúc rộng hơn nhiều so với chênh lệch giữa các phân khúc."
            )}
            link={{ to: "/market", label: tr("Market analysis", "Phân tích thị trường") }}
          />
          {/* five short columns: fits a phone without sideways scroll (the segment name may wrap) */}
          <div className="border-y border-surface-border">
            <table className="w-full text-sm">
              <thead className="bg-surface text-left">
                <tr>
                  <th className={th}>{tr("Segment", "Phân khúc")}</th>
                  <th className={`${th} text-right`}>{tr("Models", "Số mẫu")}</th>
                  <th className={`${th} text-right`}>{tr("Lowest", "Thấp nhất")}</th>
                  <th className={`${th} text-right`}>{tr("Median", "Trung vị")}</th>
                  <th className={`${th} text-right`}>{tr("Highest", "Cao nhất")}</th>
                </tr>
              </thead>
              <tbody className="num">
                {segRows.map((r) => (
                  <tr key={r.value} className="border-t border-surface-border">
                    <td className={`${td} font-medium`}>{r.label}</td>
                    <td className={`${td} text-right text-on-surface-variant`}>{r.n}</td>
                    <td className={`${td} text-right whitespace-nowrap`}>{price(r.min)}</td>
                    <td className={`${td} text-right font-semibold whitespace-nowrap`}>{price(r.med)}</td>
                    <td className={`${td} text-right whitespace-nowrap`}>{price(r.max)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Data-driven highlight: models priced well below their spec-based valuation */}
      {underpriced.length > 0 && (
        <section className="pt-14">
          <SectionHead
            title={tr("Priced low for their specs", "Giá thấp so với thông số")}
            note={tr(
              "Models on sale whose listed price is furthest below the price a Random Forest valuation model estimates from their specifications.",
              "Các mẫu đang bán có giá niêm yết thấp nhất so với mức mô hình định giá (Random Forest) ước tính từ thông số kỹ thuật."
            )}
            link={{ to: `/compare?bikes=${underpriced.slice(0, 3).map((b) => b.model_key).join(",")}`, label: tr("Compare the top 3", "So sánh 3 mẫu đầu") }}
          />
          <div className="overflow-x-auto border-y border-surface-border">
            <table className="w-full min-w-[640px] text-sm">
              <thead className="bg-surface text-left">
                <tr>
                  <th className={th}>{tr("Model", "Mẫu xe")}</th>
                  <th className={th}>{tr("Segment", "Phân khúc")}</th>
                  <th className={`${th} text-right`}>{tr("Displacement · power", "Dung tích · công suất")}</th>
                  <th className={`${th} text-right`}>{tr("Listed price", "Giá niêm yết")}</th>
                  <th className={`${th} text-right`}>{tr("vs valuation", "So với định giá")}</th>
                </tr>
              </thead>
              <tbody className="num">
                {underpriced.map((b) => (
                  <tr key={b.model_key} className="border-t border-surface-border">
                    <td className={td}>
                      <Link to={`/bike/${b.model_key}`} className="font-medium text-primary hover:text-accent hover:underline underline-offset-4">
                        {fullName(b.brand_label, b.model_name)}
                      </Link>
                    </td>
                    <td className={`${td} text-on-surface-variant`}>{segmentLabel(b.segment)}</td>
                    <td className={`${td} text-right text-on-surface-variant`}>
                      {formatNumber(b.displacement_cc, 0)} cc · {formatNumber(b.horsepower_hp, 0)} HP
                    </td>
                    <td className={`${td} text-right font-semibold`}>{price(b.price_vnd)}</td>
                    <td className={`${td} text-right text-success-track font-medium`}>{formatPct(b.price_residual_pct)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-on-surface-variant mt-3">
            {tr(
              "The model uses specifications only, so it ignores brand, equipment and finish. Use it to rank bikes, not to price a single bike.",
              "Mô hình chỉ dùng thông số, nên không tính thương hiệu, trang bị hay độ hoàn thiện. Dùng để xếp hạng, không phải để định giá một chiếc xe."
            )}
          </p>
        </section>
      )}

      {/* Tools */}
      <section className="pt-14">
        <SectionHead title={tr("Tools", "Công cụ")} />
        <div className="grid grid-cols-1 md:grid-cols-3 border-y border-surface-border md:divide-x divide-surface-border">
          {[
            {
              to: "/compare",
              title: tr("Compare", "So sánh"),
              text: tr(
                "Put up to 3 models side by side: price and its history, specifications and standard equipment. The best value in each row is highlighted, and the comparison link can be shared.",
                "Đặt tối đa 3 mẫu cạnh nhau: giá và lịch sử giá, thông số và trang bị tiêu chuẩn. Giá trị tốt nhất ở mỗi dòng được đánh dấu; đường dẫn so sánh có thể gửi cho người khác."
              ),
            },
            {
              to: "/market",
              title: tr("Market", "Thị trường"),
              text: tr(
                "Prices by segment, 4 price–performance tiers (K-Means), spec-based valuation and every change in listed prices.",
                "Giá theo phân khúc, 4 tầng giá–hiệu năng (K-Means), định giá theo thông số và các lần thay đổi giá niêm yết."
              ),
            },
            {
              to: "/consultant",
              title: tr("AI Consultant", "Tư vấn chọn xe"),
              text: tr(
                "Describe your budget, riding and experience. The system filters the catalogue on those criteria and explains each suggestion; prices and specs come from the database.",
                "Mô tả ngân sách, mục đích và kinh nghiệm. Hệ thống lọc danh mục theo tiêu chí rồi giải thích từng gợi ý; giá và thông số lấy từ cơ sở dữ liệu."
              ),
            },
          ].map((t) => (
            <Link key={t.to} to={t.to} className="group py-6 md:px-6 first:md:pl-0 border-t md:border-t-0 border-surface-border first:border-t-0 flex flex-col gap-2">
              <span className="font-semibold text-primary inline-flex items-center gap-1.5 group-hover:text-accent transition-colors">
                {t.title} <ArrowRight size={15} />
              </span>
              <span className="text-sm text-on-surface-variant leading-relaxed">{t.text}</span>
              {t.to === "/consultant" && (
                <span className="text-xs text-on-surface-variant inline-flex items-center gap-1.5 mt-1">
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      ai === "online" ? "bg-success-track" : ai === "offline" ? "bg-warn" : "bg-surface-dim"
                    }`}
                  />
                  {ai === "online" ? tr("Online", "Đang hoạt động") : ai === "offline" ? tr("Temporarily unavailable", "Tạm thời không kết nối") : tr("Checking", "Đang kiểm tra")}
                </span>
              )}
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
