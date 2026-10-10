import { EyeOff, User, Apple, Chrome } from "lucide-react";
import { Link } from "react-router-dom";

export default function LoginView() {
  return (
    <div className="flex min-h-[calc(100vh-64px)] w-full pt-16">
      {/* Left Form */}
      <div className="flex-1 flex flex-col justify-center px-6 md:px-32 py-12">
        <div className="w-full max-w-md mx-auto">
          <div className="mb-12">
            <h1 className="text-5xl font-bold tracking-tight text-primary mb-3">Đăng nhập</h1>
            <p className="text-lg text-on-surface-variant font-medium">Chào mừng trở lại khoang lái số của bạn.</p>
          </div>

          <form className="space-y-8">
            <div className="space-y-3">
              <label className="text-[10px] font-bold font-mono text-on-surface-variant uppercase tracking-[0.2em]">Email</label>
              <input 
                type="email" 
                placeholder="name@example.com"
                className="w-full bg-transparent border-0 border-b-2 border-surface-border focus:border-accent focus:ring-0 px-0 py-4 text-sm font-medium transition-colors"
                autoComplete="email"
              />
            </div>

            <div className="space-y-3">
              <div className="flex justify-between items-center">
                <label className="text-[10px] font-bold font-mono text-on-surface-variant uppercase tracking-[0.2em]">Mật khẩu</label>
                <button type="button" className="text-[10px] font-bold font-mono text-accent uppercase tracking-widest hover:underline transition-all">Quên mật khẩu?</button>
              </div>
              <div className="relative">
                <input 
                  type="password" 
                  placeholder="••••••••"
                  className="w-full bg-transparent border-0 border-b-2 border-surface-border focus:border-accent focus:ring-0 px-0 py-4 text-sm font-medium transition-colors"
                  autoComplete="current-password"
                />
                <button type="button" className="absolute right-0 top-1/2 -translate-y-1/2 text-on-surface-variant hover:text-accent transition-colors">
                  <EyeOff size={18} />
                </button>
              </div>
            </div>

            <button className="w-full bg-primary text-white py-5 rounded-lg text-xs font-bold font-mono tracking-widest uppercase hover:bg-slate-800 transition-all shadow-xl mt-4">
              Đăng nhập
            </button>
          </form>

          <div className="mt-12 mb-8 flex items-center">
            <div className="flex-grow border-t border-surface-border"></div>
            <span className="px-5 text-[10px] font-bold font-mono text-on-surface-variant uppercase tracking-widest">Hoặc kết nối với</span>
            <div className="flex-grow border-t border-surface-border"></div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <button className="flex items-center justify-center gap-3 border border-surface-border py-4 rounded-lg hover:bg-surface transition-all text-[10px] font-bold font-mono uppercase tracking-widest">
              G
              Google
            </button>
            <button className="flex items-center justify-center gap-3 border border-surface-border py-4 rounded-lg hover:bg-surface transition-all text-[10px] font-bold font-mono uppercase tracking-widest">
              A
              Apple
            </button>
          </div>

          <p className="text-center mt-12 text-sm text-on-surface-variant">
            Chưa có tài khoản? <Link to="/login" className="text-accent font-bold hover:underline">Đăng ký ngay</Link>
          </p>
        </div>
      </div>

      {/* Right Image */}
      <div 
        className="hidden lg:block lg:flex-1 relative overflow-hidden bg-cover bg-center" 
        style={{ backgroundImage: "url('https://images.unsplash.com/photo-1591637333184-19aa84b3e01f?auto=format&fit=crop&q=80&w=1200')" }}
      >
        <div className="absolute inset-0 bg-gradient-to-r from-background/40 to-transparent"></div>
        <div className="absolute bottom-20 left-20 text-white space-y-4">
          <h2 className="text-6xl font-bold leading-tight">Đỉnh Cao<br />Cơ Khí.</h2>
          <p className="text-xl text-white/80 max-w-md">Trải nghiệm nền tảng dữ liệu phân khối lớn chính xác nhất Việt Nam.</p>
        </div>
      </div>
    </div>
  );
}
