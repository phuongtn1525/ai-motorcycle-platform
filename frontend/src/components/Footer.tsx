import { Link } from "react-router-dom";

export default function Footer() {
  return (
    <footer className="w-full py-20 px-6 md:px-16 bg-surface-container-highest border-t border-surface-border">
      <div className="max-w-[1440px] mx-auto grid grid-cols-1 md:grid-cols-4 gap-12">
        <div className="flex flex-col gap-4">
          <span className="text-2xl font-bold tracking-tighter text-primary">MotoVN</span>
          <p className="text-xs font-mono text-on-surface-variant uppercase tracking-wider">
            © 2026 MotoVN AI Platform.<br />Engineering Precision.
          </p>
        </div>
        
        <div className="flex flex-col gap-4">
          <h4 className="text-xs font-bold font-mono text-primary uppercase tracking-widest">Khám phá</h4>
          <Link to="/catalog" className="text-sm text-on-surface-variant hover:text-accent transition-colors">Danh mục</Link>
          <Link to="/compare" className="text-sm text-on-surface-variant hover:text-accent transition-colors">So sánh xe</Link>
        </div>

        <div className="flex flex-col gap-4">
          <h4 className="text-xs font-bold font-mono text-primary uppercase tracking-widest">Công cụ</h4>
          <Link to="/consultant" className="text-sm text-on-surface-variant hover:text-accent transition-colors">AI Consultant</Link>
          <Link to="/market" className="text-sm text-on-surface-variant hover:text-accent transition-colors">Thị trường</Link>
        </div>

        <div className="flex flex-col gap-4">
          <h4 className="text-xs font-bold font-mono text-primary uppercase tracking-widest">Công ty</h4>
          <Link to="/" className="text-sm text-on-surface-variant hover:text-accent transition-colors">Về chúng tôi</Link>
          <Link to="/" className="text-sm text-on-surface-variant hover:text-accent transition-colors">Liên hệ</Link>
        </div>
      </div>
    </footer>
  );
}
