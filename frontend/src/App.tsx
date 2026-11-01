import React from "react";
import { BrowserRouter as Router, Routes, Route, Link, useLocation } from "react-router-dom";
import { Loader2 } from "lucide-react";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import HomeView from "@/pages/HomeView";
import { usePageTitle } from "./lib/usePageTitle";
import { LanguageProvider, tr } from "./lib/i18n";

// the data pages pull in recharts and are split into their own chunks
const CatalogView = React.lazy(() => import("@/pages/CatalogView"));
const BikeDetailView = React.lazy(() => import("@/pages/BikeDetailView"));
const ComparisonView = React.lazy(() => import("@/pages/ComparisonView"));
const ConsultantView = React.lazy(() => import("@/pages/ConsultantView"));
const MarketView = React.lazy(() => import("@/pages/MarketView"));
const PrivacyView = React.lazy(() => import("@/pages/legal/PrivacyView"));
const TermsView = React.lazy(() => import("@/pages/legal/TermsView"));
const CreditsView = React.lazy(() => import("@/pages/legal/CreditsView"));

function PageLoading() {
  return (
    <div className="pt-24 pb-16 flex items-center justify-center gap-3 text-on-surface-variant">
      <Loader2 size={20} className="animate-spin" />
    </div>
  );
}

/** a new page starts at the top (the router keeps the old scroll position otherwise) */
function ScrollToTop() {
  const { pathname } = useLocation();
  React.useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

export default function App() {
  return (
    <LanguageProvider>
    <Router>
      <ScrollToTop />
      <div className="flex flex-col min-h-screen">
        {/* first stop for keyboard users: jump over the header straight to the page */}
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[60] focus:bg-primary focus:text-white focus:px-4 focus:py-2 focus:rounded text-sm font-medium"
        >
          {tr("Skip to content", "Bỏ qua đến nội dung")}
        </a>
        <Header />
        <main id="main" tabIndex={-1} className="flex-grow focus:outline-none">
          <React.Suspense fallback={<PageLoading />}>
            <Routes>
              <Route path="/" element={<HomeView />} />
              <Route path="/catalog" element={<CatalogView />} />
              <Route path="/bike/:modelKey" element={<BikeDetailView />} />
              <Route path="/compare" element={<ComparisonView />} />
              <Route path="/consultant" element={<ConsultantView />} />
              <Route path="/market" element={<MarketView />} />
              <Route path="/privacy" element={<PrivacyView />} />
              <Route path="/terms" element={<TermsView />} />
              <Route path="/credits" element={<CreditsView />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </React.Suspense>
        </main>
        <Footer />
      </div>
    </Router>
    </LanguageProvider>
  );
}

function NotFound() {
  usePageTitle(tr("Page not found", "Không tìm thấy trang"));
  return (
    <div className="pt-24 pb-16 px-4 text-center flex flex-col items-center gap-4">
      <p className="label num">{tr("Error 404", "Lỗi 404")}</p>
      <h1 className="font-serif text-4xl font-semibold text-primary">{tr("Page not found", "Không tìm thấy trang")}</h1>
      <Link to="/" className="text-sm text-accent hover:underline underline-offset-4">{tr("Back to the home page", "Về trang chủ")}</Link>
    </div>
  );
}
