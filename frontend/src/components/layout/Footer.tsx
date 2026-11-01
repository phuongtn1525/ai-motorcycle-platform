import { Link } from "react-router-dom";
import { tr } from "@/lib/i18n";
import { SITE } from "@/lib/site";

const linkClass = "text-sm text-on-surface-variant hover:text-primary transition-colors";

export default function Footer() {
  return (
    <footer className="mt-24 border-t border-surface-border">
      <div className="max-w-[1280px] mx-auto px-4 md:px-8 py-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-10">
        <div className="flex flex-col gap-3">
          <span className="font-serif text-xl font-semibold text-primary">{SITE.name}</span>
          <p className="text-sm text-on-surface-variant leading-relaxed">
            {tr(
              "Listed prices and specifications of big bikes sold through official distributors in Vietnam. A non-commercial student project, not affiliated with any manufacturer or distributor.",
              "Giá niêm yết và thông số mô tô phân khối lớn chính hãng tại Việt Nam. Đồ án sinh viên phi thương mại, không liên kết với hãng xe hay nhà phân phối nào."
            )}
          </p>
        </div>

        <nav aria-label={tr("Site", "Trang")} className="flex flex-col gap-2.5">
          <h2 className="text-sm font-semibold text-primary mb-1">{tr("Explore", "Khám phá")}</h2>
          <Link to="/catalog" className={linkClass}>{tr("Bike catalogue", "Danh mục xe")}</Link>
          <Link to="/compare" className={linkClass}>{tr("Compare", "So sánh")}</Link>
          <Link to="/market" className={linkClass}>{tr("Market", "Thị trường")}</Link>
          <Link to="/consultant" className={linkClass}>{tr("AI Consultant", "Tư vấn chọn xe")}</Link>
        </nav>

        <div className="flex flex-col gap-2.5">
          <h2 className="text-sm font-semibold text-primary mb-1">{tr("About the data", "Về số liệu")}</h2>
          <p className="text-sm text-on-surface-variant leading-relaxed">
            {tr(
              "Listed prices include VAT and exclude registration fees and promotions. Actual dealer prices may differ; confirm with the distributor before you buy.",
              "Giá niêm yết đã gồm VAT, chưa gồm phí lăn bánh và khuyến mãi. Giá thực tế tại đại lý có thể khác; hãy xác nhận với nhà phân phối trước khi mua."
            )}
          </p>
        </div>

        <nav aria-label={tr("Legal", "Pháp lý")} className="flex flex-col gap-2.5">
          <h2 className="text-sm font-semibold text-primary mb-1">{tr("Legal", "Pháp lý")}</h2>
          <Link to="/privacy" className={linkClass}>{tr("Privacy", "Quyền riêng tư")}</Link>
          <Link to="/terms" className={linkClass}>{tr("Terms of use", "Điều khoản sử dụng")}</Link>
          <Link to="/credits" className={linkClass}>{tr("Sources and credits", "Nguồn và ghi công")}</Link>
          <a href={`mailto:${SITE.contact}`} className={`${linkClass} break-all`}>{SITE.contact}</a>
        </nav>
      </div>
      <div className="border-t border-surface-border">
        <p className="max-w-[1280px] mx-auto px-4 md:px-8 py-5 text-xs text-on-surface-variant">
          {tr(
            `© 2026 ${SITE.name} · ${SITE.project} · Brand and model names are trademarks of their owners.`,
            `© 2026 ${SITE.name} · Đồ án môn học COMP1682 · Tên hãng và mẫu xe là nhãn hiệu của chủ sở hữu.`
          )}
        </p>
      </div>
    </footer>
  );
}
