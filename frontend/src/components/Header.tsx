import React from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Search, Menu, X } from "lucide-react";
import { cn } from "@/lib/utils";

const navItems = [
  { name: "Danh mục", path: "/catalog", also: "/bike/" },
  { name: "So sánh", path: "/compare" },
  { name: "Thị trường", path: "/market" },
  { name: "Tư vấn chọn xe", path: "/consultant" },
];

function SearchBox({ className, onSubmit, query, setQuery }: {
  className?: string;
  onSubmit: (e: React.FormEvent) => void;
  query: string;
  setQuery: (q: string) => void;
}) {
  return (
    <form
      onSubmit={onSubmit}
      role="search"
      className={cn("items-center bg-white px-3 h-9 rounded border border-surface-border focus-within:border-primary", className)}
    >
      <Search size={15} className="text-on-surface-variant shrink-0" />
      <input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Tìm mẫu xe hoặc hãng"
        aria-label="Tìm mẫu xe"
        className="bg-transparent text-sm w-full outline-none px-2"
      />
    </form>
  );
}

const isActive = (item: { path: string; also?: string }, pathname: string) =>
  pathname === item.path || (!!item.also && pathname.startsWith(item.also));

export default function Header() {
  const location = useLocation();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");

  // close the mobile menu after navigating
  React.useEffect(() => setMenuOpen(false), [location.pathname, location.search]);

  const submitSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = query.trim();
    navigate(q ? `/catalog?q=${encodeURIComponent(q)}` : "/catalog");
    setQuery("");
  };

  return (
    <header className="sticky top-0 z-50 bg-background/95 backdrop-blur border-b border-surface-border">
      <div className="max-w-[1280px] mx-auto px-4 md:px-8 h-16 flex items-center justify-between gap-6">
        <div className="flex items-center gap-10">
          <Link to="/" className="font-serif text-2xl font-semibold tracking-tight text-primary">
            Elarus
          </Link>
          <nav className="hidden md:flex gap-7">
            {navItems.map((item) => (
              <Link
                key={item.path}
                to={item.path}
                aria-current={isActive(item, location.pathname) ? "page" : undefined}
                className={cn(
                  "text-sm transition-colors",
                  isActive(item, location.pathname) ? "text-primary font-semibold" : "text-on-surface-variant hover:text-primary"
                )}
              >
                {item.name}
              </Link>
            ))}
          </nav>
        </div>

        <SearchBox className="hidden lg:flex w-64" onSubmit={submitSearch} query={query} setQuery={setQuery} />

        <button
          className="md:hidden p-2 -mr-2 text-primary"
          aria-label={menuOpen ? "Đóng menu" : "Mở menu"}
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((o) => !o)}
        >
          {menuOpen ? <X size={22} /> : <Menu size={22} />}
        </button>
      </div>

      {menuOpen && (
        <nav className="md:hidden border-t border-surface-border bg-background px-4 pb-4 pt-3 flex flex-col">
          <SearchBox className="flex mb-2" onSubmit={submitSearch} query={query} setQuery={setQuery} />
          {navItems.map((item) => (
            <Link
              key={item.path}
              to={item.path}
              className={cn(
                "py-3 text-sm border-b border-surface-border last:border-b-0",
                isActive(item, location.pathname) ? "text-primary font-semibold" : "text-on-surface-variant"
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
