import React from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Search, Menu, X } from "lucide-react";
import { cn } from "@/lib/utils";

const navItems = [
  { name: "Danh mục", path: "/catalog" },
  { name: "So sánh", path: "/compare" },
  { name: "AI tư vấn", path: "/consultant" },
  { name: "Thị trường", path: "/market" },
];

export default function Header() {
  const location = useLocation();
  const navigate = useNavigate();
  const [isScrolled, setIsScrolled] = React.useState(false);
  const [menuOpen, setMenuOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");

  React.useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 10);
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // close the mobile menu after navigating
  React.useEffect(() => setMenuOpen(false), [location.pathname, location.search]);

  const submitSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = query.trim();
    navigate(q ? `/catalog?q=${encodeURIComponent(q)}` : "/catalog");
    setQuery("");
  };

  return (
    <header
      className={cn(
        "fixed top-0 w-full z-50 px-6 md:px-16 h-16 flex items-center justify-between transition-all duration-300 border-b",
        isScrolled || menuOpen
          ? "bg-white/90 backdrop-blur-md border-surface-border shadow-sm py-2"
          : "bg-transparent border-transparent py-4"
      )}
    >
      <div className="flex items-center gap-10">
        <Link to="/" className="text-2xl font-bold tracking-tighter text-primary">
          Elarus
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
        <form
          onSubmit={submitSearch}
          role="search"
          className="hidden lg:flex items-center bg-surface px-4 py-2 rounded border border-surface-border w-64 group focus-within:border-accent transition-colors"
        >
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm mẫu xe hoặc hãng…"
            aria-label="Tìm mẫu xe"
            className="bg-transparent border-none focus:ring-0 text-sm w-full outline-none"
          />
          <button type="submit" aria-label="Tìm" className="text-on-surface-variant group-focus-within:text-accent transition-colors">
            <Search size={18} />
          </button>
        </form>

        <button
          className="md:hidden p-2 text-primary"
          aria-label={menuOpen ? "Đóng menu" : "Mở menu"}
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((o) => !o)}
        >
          {menuOpen ? <X size={24} /> : <Menu size={24} />}
        </button>
      </div>

      {menuOpen && (
        <nav className="md:hidden absolute top-16 left-0 w-full bg-white border-b border-surface-border shadow-md flex flex-col px-6 py-4 gap-1">
          <form onSubmit={submitSearch} role="search" className="flex items-center bg-surface px-4 py-2 rounded border border-surface-border mb-3">
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Tìm mẫu xe hoặc hãng…"
              aria-label="Tìm mẫu xe"
              className="bg-transparent border-none text-sm w-full outline-none"
            />
            <button type="submit" aria-label="Tìm" className="text-on-surface-variant">
              <Search size={18} />
            </button>
          </form>
          {navItems.map((item) => (
            <Link
              key={item.path}
              to={item.path}
              className={cn(
                "py-3 text-sm font-semibold border-b border-surface-border last:border-b-0",
                location.pathname === item.path ? "text-accent" : "text-primary"
              )}
            >
              {item.name}
            </Link>
          ))}
        </nav>
      )}
    </header>
  );
}
