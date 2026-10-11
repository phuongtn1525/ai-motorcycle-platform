import { Link } from "react-router-dom";

export default function Footer() {
  return (
    <footer className="w-full py-20 px-6 md:px-16 bg-surface-container-highest border-t border-surface-border">
      <div className="max-w-[1440px] mx-auto grid grid-cols-1 md:grid-cols-4 gap-12">
        <div className="flex flex-col gap-4">
          <span className="text-2xl font-bold tracking-tighter text-primary">Elarus</span>
          <p className="text-sm text-on-surface-variant leading-relaxed">
            Phân tích thị trường và tư vấn mô tô phân khối lớn tại Việt Nam.
          </p>
        </div>

        <div className="flex flex-col gap-4">
          <h4 className="text-xs font-bold font-mono text-primary uppercase tracking-widest">Khám phá</h4>
          <Link to="/catalog" className="text-sm text-on-surface-variant hover:text-accent transition-colors">Danh mục</Link>
          <Link to="/compare" className="text-sm text-on-surface-variant hover:text-accent transition-colors">So sánh xe</Link>
        </div>

        <div className="flex flex-col gap-4">
          <h4 className="text-xs font-bold font-mono text-primary uppercase tracking-widest">Công cụ</h4>
          <Link to="/consultant" className="text-sm text-on-surface-variant hover:text-accent transition-colors">AI tư vấn</Link>
          <Link to="/market" className="text-sm text-on-surface-variant hover:text-accent transition-colors">Thị trường</Link>
        </div>

        <div className="flex flex-col gap-4">
          <h4 className="text-xs font-bold font-mono text-primary uppercase tracking-widest">Dữ liệu</h4>
          <p className="text-sm text-on-surface-variant leading-relaxed">
            Giá niêm yết chính hãng, đã gồm VAT, chưa gồm phí trước bạ và khuyến mãi. Giá thực tế tại đại lý có thể khác.
          </p>
          <p className="text-xs font-mono text-on-surface-variant uppercase tracking-wider">Đồ án COMP1682 · 2026</p>
        </div>
      </div>
    </footer>
  );
}
