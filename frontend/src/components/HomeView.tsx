import React from "react";
import { motion } from "motion/react";
import { Rocket, GitCompareArrows, BarChart3, Database, Sparkles, ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";
import { fetchAll, supabase } from "@/lib/supabase";
import { normalizeRow, fullName, formatPriceTrieu, formatNumber, segmentLabel } from "@/lib/motoData";

type Bike = ReturnType<typeof normalizeRow> & Record<string, any>;
type AiStatus = "checking" | "online" | "offline";

const formatDate = (iso: string) => new Date(iso).toLocaleDateString("vi-VN");

export default function HomeView() {
  const [bikes, setBikes] = React.useState<Bike[]>([]);
  const [lastCrawl, setLastCrawl] = React.useState<string | null>(null);
  const [ai, setAi] = React.useState<AiStatus>("checking");

  React.useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [rows, last] = await Promise.all([
          fetchAll("v_models_market"),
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
  // models the valuation model (notebook 03) prices more than 20% above their actual price
  const underpriced = bikes
    .filter((b) => b.price_value_flag === "underpriced" && b.model_status === "continued" && b.price_residual_pct !== null)
    .sort((a, b) => (a.price_residual_pct as number) - (b.price_residual_pct as number))
    .slice(0, 3);

  const stats = [
    { label: "Mẫu xe ≥200cc", value: bikes.length ? formatNumber(bikes.length, 0) : "—" },
    { label: "Thương hiệu", value: brands ? formatNumber(brands, 0) : "—" },
    { label: "Có giá niêm yết", value: priced.length ? formatNumber(priced.length, 0) : "—" },
    { label: "Cập nhật giá", value: lastCrawl ? formatDate(lastCrawl) : "—" },
  ];

  const aiBadge = {
    checking: { dot: "bg-slate-400", text: "ĐANG KIỂM TRA AI" },
    online: { dot: "bg-emerald-500 animate-pulse", text: "AI TƯ VẤN SẴN SÀNG" },
    offline: { dot: "bg-amber-500", text: "AI TƯ VẤN CHƯA KẾT NỐI" },
  }[ai];

  return (
    <div className="flex flex-col w-full">
      {/* Hero */}
      <section className="relative pt-32 pb-20 px-6 md:px-16 max-w-[1440px] mx-auto min-h-[80vh] flex items-center">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center w-full">
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.6 }}
            className="lg:col-span-6 flex flex-col items-start gap-8"
          >
            <div className="inline-flex items-center px-4 py-1.5 bg-surface-container-high rounded-full text-[10px] font-bold font-mono text-on-surface tracking-widest">
              <span className={`w-2 h-2 rounded-full mr-2 ${aiBadge.dot}`}></span> {aiBadge.text}
            </div>
            <h1 className="text-5xl md:text-6xl font-bold tracking-tight text-primary leading-[1.1]">
              Chọn mô tô phân khối lớn<br />
              <span className="text-accent italic">dựa trên dữ liệu thật.</span>
            </h1>
            <p className="text-lg text-on-surface-variant max-w-xl leading-relaxed">
              Elarus tổng hợp giá niêm yết chính hãng và thông số kỹ thuật của các mẫu xe ≥200cc đang
              bán tại Việt Nam, phân tích thị trường và gợi ý mẫu xe phù hợp với ngân sách, mục đích
              và kinh nghiệm của bạn.
            </p>
            <div className="flex flex-wrap gap-4 pt-4">
              <Link
                to="/consultant"
                className="bg-accent text-white px-8 py-4 rounded text-xs font-bold font-mono tracking-widest uppercase hover:bg-accent/90 transition-all flex items-center gap-2 shadow-lg shadow-accent/20"
              >
                <Rocket size={18} />
                Nhờ AI tư vấn
              </Link>
              <Link
                to="/catalog"
                className="bg-white border border-primary text-primary px-8 py-4 rounded text-xs font-bold font-mono tracking-widest uppercase hover:bg-surface transition-colors"
              >
                Xem danh mục xe
              </Link>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.8, delay: 0.2 }}
            className="lg:col-span-6 relative h-[500px] w-full rounded-2xl overflow-hidden shadow-2xl"
          >
            <img
              src="https://images.unsplash.com/photo-1568772585407-9361f9bf3a87?auto=format&fit=crop&q=80&w=1200"
              alt="Mô tô phân khối lớn"
              className="w-full h-full object-cover"
            />
            <div className="absolute bottom-6 left-6 right-6 p-6 bg-white/90 backdrop-blur-md rounded-xl border border-white/20 shadow-xl grid grid-cols-2 sm:grid-cols-4 gap-4">
              {stats.map((s) => (
                <div key={s.label}>
                  <p className="text-2xl font-bold text-primary">{s.value}</p>
                  <p className="text-[10px] font-bold font-mono text-on-surface-variant tracking-widest uppercase">{s.label}</p>
                </div>
              ))}
            </div>
          </motion.div>
        </div>
      </section>

      {/* Features */}
      <section className="py-24 px-6 md:px-16 bg-surface max-w-[1440px] mx-auto w-full">
        <div className="mb-16">
          <h2 className="text-4xl font-bold text-primary tracking-tight">Công cụ</h2>
          <p className="text-lg text-on-surface-variant mt-2 max-w-2xl">
            Mọi con số trên trang đều lấy từ cơ sở dữ liệu, không nhập tay.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
          <FeatureCard
            className="md:col-span-8"
            icon={<Sparkles size={28} />}
            title="AI tư vấn"
            to="/consultant"
            cta="Bắt đầu tư vấn"
          >
            Mô tả nhu cầu bằng tiếng Việt: ngân sách, mục đích sử dụng, kinh nghiệm, chiều cao. Hệ thống lọc
            {bikes.length ? ` ${bikes.length}` : ""} mẫu xe theo tiêu chí của bạn, rồi giải thích từng lựa chọn. Thông số
            và giá trên thẻ gợi ý luôn lấy từ cơ sở dữ liệu.
          </FeatureCard>

          <FeatureCard
            className="md:col-span-4"
            icon={<GitCompareArrows size={28} />}
            title="So sánh"
            to="/compare"
            cta="So sánh xe"
          >
            Đặt tối đa 3 mẫu xe cạnh nhau; giá trị tốt nhất ở mỗi dòng được tô sáng. Đường dẫn so sánh có thể chia sẻ.
          </FeatureCard>

          <FeatureCard
            className="md:col-span-4"
            icon={<BarChart3 size={28} />}
            title="Thị trường"
            to="/market"
            cta="Xem phân tích"
          >
            Giá theo phân khúc, phân tầng giá (K-Means), định giá theo thông số và lịch sử thay đổi giá niêm yết.
          </FeatureCard>

          <div className="md:col-span-8 bg-primary rounded-2xl border border-primary p-10 flex flex-col justify-between text-white">
            <div>
              <div className="w-14 h-14 bg-white/10 rounded-xl flex items-center justify-center mb-6">
                <Database size={28} />
              </div>
              <h3 className="text-2xl font-bold mb-4">Nguồn dữ liệu</h3>
              <p className="text-white/70 max-w-xl leading-relaxed">
                Giá niêm yết (đã gồm VAT, chưa gồm phí trước bạ và khuyến mãi) được thu thập từ website của các nhà
                phân phối chính hãng tại Việt Nam. Xe có giá "Liên hệ" được giữ nguyên, không ước lượng.
              </p>
            </div>
            <p className="mt-10 text-white/50 text-[10px] font-mono tracking-[0.2em] uppercase">
              {lastCrawl ? `Lần thu thập gần nhất: ${formatDate(lastCrawl)}` : "Đang tải dữ liệu…"}
            </p>
          </div>
        </div>
      </section>

      {/* Data-driven highlight: models priced well below their spec-based valuation */}
      {underpriced.length > 0 && (
        <section className="pb-24 px-6 md:px-16 max-w-[1440px] mx-auto w-full">
          <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
            <div>
              <h2 className="text-3xl font-bold text-primary tracking-tight">Giá tốt so với thông số</h2>
              <p className="text-on-surface-variant mt-2 max-w-2xl">
                Các mẫu đang bán có giá niêm yết thấp nhất so với mức mô hình định giá (Random Forest) dự đoán từ
                thông số kỹ thuật.
              </p>
            </div>
            <Link
              to={`/compare?bikes=${underpriced.map((b) => b.model_key).join(",")}`}
              className="text-accent font-bold font-mono text-xs tracking-widest uppercase flex items-center gap-2 hover:gap-3 transition-all"
            >
              So sánh 3 mẫu này <ArrowRight size={14} />
            </Link>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {underpriced.map((b) => (
              <div key={b.model_key} className="bg-white rounded-2xl border border-surface-border p-6 flex flex-col gap-4">
                <div>
                  <p className="text-[10px] font-bold font-mono text-on-surface-variant tracking-widest uppercase">
                    {segmentLabel(b.segment)}
                  </p>
                  <p className="text-xl font-bold text-primary">{fullName(b.brand_label, b.model_name)}</p>
                </div>
                <div className="flex items-baseline justify-between">
                  <p className="text-2xl font-bold text-primary">
                    {formatPriceTrieu(b.price_vnd, 0)} <span className="text-sm font-medium text-on-surface-variant">triệu</span>
                  </p>
                  <p className="text-sm font-bold text-emerald-600">
                    {formatNumber(b.price_residual_pct, 0)}% so với dự đoán
                  </p>
                </div>
                <p className="text-xs text-on-surface-variant font-mono">
                  {formatNumber(b.displacement_cc, 0)} cc · {formatNumber(b.horsepower_hp, 0)} HP · {formatNumber(b.torque_nm, 0)} Nm
                </p>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

function FeatureCard({
  className,
  icon,
  title,
  to,
  cta,
  children,
}: {
  className: string;
  icon: React.ReactNode;
  title: string;
  to: string;
  cta: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className={`${className} bg-white rounded-2xl border border-surface-border p-10 flex flex-col justify-between hover:border-accent hover:shadow-xl transition-all group`}
    >
      <div>
        <div className="w-14 h-14 bg-accent/10 rounded-xl flex items-center justify-center text-accent mb-6">{icon}</div>
        <h3 className="text-2xl font-bold text-primary mb-4">{title}</h3>
        <p className="text-on-surface-variant leading-relaxed max-w-xl">{children}</p>
      </div>
      <Link
        to={to}
        className="mt-10 text-accent font-bold font-mono text-xs tracking-widest uppercase flex items-center gap-2 group-hover:gap-3 transition-all"
      >
        {cta} <ArrowRight size={14} />
      </Link>
    </div>
  );
}
