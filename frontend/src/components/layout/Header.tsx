import React from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Search, Menu, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { tr, useLang } from "@/lib/i18n";

const navItems = () => [
  { name: tr("Catalogue", "Danh mục"), path: "/catalog", also: "/bike/" },
  { name: tr("Compare", "So sánh"), path: "/compare" },
  { name: tr("Market", "Thị trường"), path: "/market" },
  { name: tr("AI Consultant", "Tư vấn chọn xe"), path: "/consultant" },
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
      className={cn("items-center bg-white px-3 h-9 rounded border border-surface-border focus-within:border-primary field-focus", className)}
    >
      <Search size={15} className="text-on-surface-variant shrink-0" />
      <input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder={tr("Search models or brands", "Tìm mẫu xe hoặc hãng")}
        aria-label={tr("Search models", "Tìm mẫu xe")}
        className="bg-transparent text-sm w-full outline-none px-2"
      />
    </form>
  );
}

/** EN | VN switch; the active language is remembered in localStorage */
function LanguageSwitch() {
  const { lang, setLang } = useLang();
  const options = [
    { value: "en", label: "EN", title: "English (UK)" },
    { value: "vi", label: "VN", title: "Tiếng Việt" },
  ];
  return (
    <div role="group" aria-label={tr("Language", "Ngôn ngữ")} className="flex items-center h-9 rounded border border-surface-border overflow-hidden text-xs shrink-0">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          lang={o.value}
          title={o.title}
          aria-pressed={lang === o.value}
          onClick={() => setLang(o.value)}
          className={cn(
            "px-3 h-full font-medium transition-colors",
            lang === o.value ? "bg-primary text-white" : "bg-white text-on-surface-variant hover:text-primary"
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

const isActive = (item: { path: string; also?: string }, pathname: string) =>
  pathname === item.path || (!!item.also && pathname.startsWith(item.also));

export default function Header() {
  const location = useLocation();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const items = navItems();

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
            {items.map((item) => (
              <Link
                key={item.path}
                to={item.path}
                aria-current={isActive(item, location.pathname) ? "page" : undefined}
                className={cn(
                  "text-sm transition-colors whitespace-nowrap",
                  isActive(item, location.pathname) ? "text-primary font-semibold" : "text-on-surface-variant hover:text-primary"
                )}
              >
                {item.name}
              </Link>
            ))}
          </nav>
        </div>

        <div className="flex items-center gap-3">
          <SearchBox className="hidden lg:flex w-64" onSubmit={submitSearch} query={query} setQuery={setQuery} />
          <LanguageSwitch />
          <button
            className="md:hidden p-2.5 -mr-2.5 text-primary"
            aria-label={menuOpen ? tr("Close menu", "Đóng menu") : tr("Open menu", "Mở menu")}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((o) => !o)}
          >
            {menuOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
      </div>

      {menuOpen && (
        <nav className="md:hidden border-t border-surface-border bg-background px-4 pb-4 pt-3 flex flex-col">
          <SearchBox className="flex mb-2" onSubmit={submitSearch} query={query} setQuery={setQuery} />
          {items.map((item) => (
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
