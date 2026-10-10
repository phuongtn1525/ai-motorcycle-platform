import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
import Header from "./components/Header";
import Footer from "./components/Footer";
import HomeView from "./components/HomeView";
import CatalogView from "./components/CatalogView";
import ComparisonView from "./components/ComparisonView";
import ConsultantView from "./components/ConsultantView";
import LoginView from "./components/LoginView";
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
            <Route path="/login" element={<LoginView />} />
          </Routes>
        </main>
        <Footer />
      </div>
    </Router>
  );
}
