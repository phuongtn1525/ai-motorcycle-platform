import React from "react";
import { Link, useLocation } from "react-router-dom";
import { Search, GitCompareArrows as CompareArrows, User, Menu, Rocket } from "lucide-react";
import { cn } from "@/lib/utils";

export default function Header() {
  const location = useLocation();
  const [isScrolled, setIsScrolled] = React.useState(false);

  React.useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 10);
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const navItems = [
    { name: "Khám phá", path: "/catalog" },
    { name: "So sánh", path: "/compare" },
    { name: "AI Consultant", path: "/consultant", icon: true },
    { name: "Thị trường", path: "/market" },
  ];

  return (
    <header 
      className={cn(
        "fixed top-0 w-full z-50 px-6 md:px-16 h-16 flex items-center justify-between transition-all duration-300 border-b",
        isScrolled 
          ? "bg-white/80 backdrop-blur-md border-surface-border shadow-sm py-2" 
          : "bg-transparent border-transparent py-4"
      )}
    >
      <div className="flex items-center gap-10">
        <Link to="/" className="text-2xl font-bold tracking-tighter text-primary">
          MotoVN
        </Link>
        <nav className="hidden md:flex gap-8">
          {navItems.map((item) => (
            <Link
              key={item.path}
              to={item.path}
              className={cn(
                "text-sm font-semibold transition-colors relative pb-1",
                location.pathname === item.path 
                  ? "text-accent after:content-[''] after:absolute after:bottom-0 after:left-0 after:w-full after:h-0.5 after:bg-accent" 
                  : "text-on-surface-variant hover:text-accent"
              )}
            >
              {item.name}
            </Link>
          ))}
        </nav>
      </div>

      <div className="flex items-center gap-4">
        <div className="hidden lg:flex items-center bg-surface px-4 py-2 rounded border border-surface-border w-64 group focus-within:border-accent transition-colors">
          <input 
            type="text" 
            placeholder="Tìm kiếm dòng xe..." 
            className="bg-transparent border-none focus:ring-0 text-sm w-full outline-none"
          />
          <Search size={18} className="text-on-surface-variant group-focus-within:text-accent transition-colors" />
        </div>
        
        <button className="p-2 text-primary hover:text-accent transition-colors">
          <CompareArrows size={20} />
        </button>
        <Link to="/login" className="p-2 text-primary hover:text-accent transition-colors">
          <User size={20} />
        </Link>
        <button className="hidden md:flex items-center gap-2 bg-primary text-white px-5 py-2 rounded text-xs font-bold tracking-widest uppercase hover:bg-slate-800 transition-colors">
          Đăng nhập
        </button>
        <button className="md:hidden p-2">
          <Menu size={24} />
        </button>
      </div>
    </header>
  );
}
