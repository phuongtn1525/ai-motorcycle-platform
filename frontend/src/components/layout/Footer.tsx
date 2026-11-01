import { Link } from "react-router-dom";
import { tr } from "@/lib/i18n";

const linkClass = "text-sm text-on-surface-variant hover:text-primary transition-colors";

export default function Footer() {
  return (
    <footer className="mt-24 border-t border-surface-border">
      <div className="max-w-[1280px] mx-auto px-4 md:px-8 py-12 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-10">
        <div className="flex flex-col gap-3">
          <span className="font-serif text-xl font-semibold text-primary">Elarus</span>
          <p className="text-sm text-on-surface-variant leading-relaxed">
            {tr(
              "Listed prices and specifications of big bikes sold through official distributors in Vietnam.",
              "Giá niêm yết và thông số mô tô phân khối lớn chính hãng tại Việt Nam."
            )}
          </p>
        </div>

        <div className="flex flex-col gap-2.5">
          <h4 className="text-sm font-semibold text-primary mb-1">{tr("Browse", "Tra cứu")}</h4>
          <Link to="/catalog" className={linkClass}>{tr("Bike catalogue", "Danh mục xe")}</Link>
          <Link to="/compare" className={linkClass}>{tr("Compare", "So sánh")}</Link>
        </div>

        <div className="flex flex-col gap-2.5">
          <h4 className="text-sm font-semibold text-primary mb-1">{tr("Analysis", "Phân tích")}</h4>
          <Link to="/market" className={linkClass}>{tr("Market", "Thị trường")}</Link>
          <Link to="/consultant" className={linkClass}>{tr("AI Consultant", "Tư vấn chọn xe")}</Link>
        </div>

        <div className="flex flex-col gap-2.5">
          <h4 className="text-sm font-semibold text-primary mb-1">{tr("About the data", "Về số liệu")}</h4>
          <p className="text-sm text-on-surface-variant leading-relaxed">
            {tr(
              "Listed prices include VAT and exclude registration fees and promotions. Actual dealer prices may differ.",
              "Giá niêm yết đã gồm VAT, chưa gồm phí lăn bánh và khuyến mãi. Giá thực tế tại đại lý có thể khác."
            )}
          </p>
        </div>
      </div>
      <div className="border-t border-surface-border">
        <p className="max-w-[1280px] mx-auto px-4 md:px-8 py-5 text-xs text-on-surface-variant">
          {tr("Elarus · COMP1682 capstone project · 2026", "Elarus · Đồ án COMP1682 · 2026")}
        </p>
      </div>
    </footer>
  );
}
