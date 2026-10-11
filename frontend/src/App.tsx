import { BrowserRouter as Router, Routes, Route, Link } from "react-router-dom";
import Header from "./components/Header";
import Footer from "./components/Footer";
import HomeView from "./components/HomeView";
import CatalogView from "./components/CatalogView";
import ComparisonView from "./components/ComparisonView";
import ConsultantView from "./components/ConsultantView";
import MarketView from "./components/MarketView";

export default function App() {
  return (
    <Router>
      <div className="flex flex-col min-h-screen">
        <Header />
        <main className="flex-grow">
          <Routes>
            <Route path="/" element={<HomeView />} />
            <Route path="/catalog" element={<CatalogView />} />
            <Route path="/compare" element={<ComparisonView />} />
            <Route path="/consultant" element={<ConsultantView />} />
            <Route path="/market" element={<MarketView />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </main>
        <Footer />
      </div>
    </Router>
  );
}

function NotFound() {
  return (
    <div className="pt-40 pb-32 px-6 text-center flex flex-col items-center gap-6">
      <p className="text-xs font-bold font-mono tracking-widest text-on-surface-variant">404</p>
      <h1 className="text-4xl font-bold text-primary">Không tìm thấy trang</h1>
      <Link to="/" className="text-accent font-bold font-mono text-xs tracking-widest uppercase">Về trang chủ</Link>
    </div>
  );
}
