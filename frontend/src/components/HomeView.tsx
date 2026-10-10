import { motion } from "motion/react";
import { Rocket, ShieldCheck, Zap, BarChart3 } from "lucide-react";
import { Link } from "react-router-dom";

export default function HomeView() {
  return (
    <div className="flex flex-col w-full">
      {/* Hero Section */}
      <section className="relative pt-32 pb-20 px-6 md:px-16 max-w-[1440px] mx-auto min-h-[80vh] flex items-center">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center w-full">
          <motion.div 
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.6 }}
            className="lg:col-span-6 flex flex-col items-start gap-8"
          >
            <div className="inline-flex items-center px-4 py-1.5 bg-surface-container-high rounded-full text-[10px] font-bold font-mono text-on-surface tracking-widest">
              <span className="w-2 h-2 rounded-full bg-accent mr-2 animate-pulse"></span> AI ENGINE ONLINE
            </div>
            <h1 className="text-5xl md:text-7xl font-bold tracking-tight text-primary leading-[1.1]">
              Engineering Precision.<br />
              <span className="text-accent italic">Intelligent Selection.</span>
            </h1>
            <p className="text-lg text-on-surface-variant max-w-xl leading-relaxed">
              Experience the next generation of motorcycle comparison. Our AI-driven platform analyzes thousands of data points to match you with the perfect machine.
            </p>
            <div className="flex flex-wrap gap-4 pt-4">
              <Link 
                to="/consultant" 
                className="bg-accent text-white px-8 py-4 rounded text-xs font-bold font-mono tracking-widest uppercase hover:bg-accent/90 transition-all flex items-center gap-2 shadow-lg shadow-accent/20"
              >
                <Rocket size={18} />
                Khám phá ngay
              </Link>
              <Link 
                to="/catalog" 
                className="bg-white border border-primary text-primary px-8 py-4 rounded text-xs font-bold font-mono tracking-widest uppercase hover:bg-surface transition-colors"
              >
                Xem Thị trường
              </Link>
            </div>
          </motion.div>

          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.8, delay: 0.2 }}
            className="lg:col-span-6 relative h-[500px] w-full rounded-2xl overflow-hidden shadow-2xl group"
          >
            <img 
              src="https://images.unsplash.com/photo-1568772585407-9361f9bf3a87?auto=format&fit=crop&q=80&w=1200" 
              alt="Ducati V4" 
              className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105" 
            />
            <div className="absolute bottom-6 left-6 right-6 p-6 bg-white/90 backdrop-blur-md rounded-xl border border-white/20 shadow-xl flex justify-between items-center translate-y-2 group-hover:translate-y-0 transition-transform">
              <div>
                <p className="text-[10px] font-bold font-mono text-on-surface-variant mb-1 tracking-widest">FEATURED MODEL</p>
                <p className="text-2xl font-bold text-primary">Ducati Panigale V4 S</p>
              </div>
              <div className="text-right">
                <p className="text-2xl font-bold text-accent">214 HP</p>
                <p className="text-[10px] font-bold font-mono text-on-surface-variant tracking-widest">V4 ENGINE</p>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Features Grid */}
      <section className="py-24 px-6 md:px-16 bg-surface max-w-[1440px] mx-auto w-full">
        <div className="mb-16">
          <h2 className="text-4xl font-bold text-primary tracking-tight">Precision Features</h2>
          <p className="text-lg text-on-surface-variant mt-2 max-w-2xl">Advanced tools designed to dissect specifications and surface optimal choices.</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
          {/* AI Recom */}
          <div className="md:col-span-8 bg-white rounded-2xl border border-surface-border p-10 flex flex-col justify-between hover:border-accent hover:shadow-xl transition-all group relative overflow-hidden">
            <div className="relative z-10">
              <div className="w-14 h-14 bg-accent/10 rounded-xl flex items-center justify-center text-accent mb-6">
                <Zap size={28} />
              </div>
              <h3 className="text-2xl font-bold text-primary mb-4">AI Tư vấn (AI Recommendation)</h3>
              <p className="text-on-surface-variant max-w-md leading-relaxed">
                Our proprietary algorithm matches your riding style and experience against a comprehensive database of technical specifications.
              </p>
            </div>
            <Link 
              to="/consultant" 
              className="mt-12 text-accent font-bold font-mono text-xs tracking-widest uppercase flex items-center gap-2 group-hover:gap-3 transition-all"
            >
              Try AI Engine <span>→</span>
            </Link>
            <div className="absolute -right-20 -bottom-20 w-80 h-80 bg-accent/5 rounded-full blur-3xl group-hover:bg-accent/10 transition-colors"></div>
          </div>

          {/* Compare */}
          <div className="md:col-span-4 bg-white rounded-2xl border border-surface-border p-10 flex flex-col justify-between hover:border-accent hover:shadow-xl transition-all">
            <div>
              <div className="w-14 h-14 bg-primary/5 rounded-xl flex items-center justify-center text-primary mb-6">
                <ShieldCheck size={28} />
              </div>
              <h3 className="text-2xl font-bold text-primary mb-4">Comparison Engine</h3>
              <p className="text-on-surface-variant leading-relaxed">
                Side-by-side technical teardowns. Analyze dimensions and geometry with surgical precision.
              </p>
            </div>
            <div className="mt-8 flex gap-3 h-1.5">
              <div className="flex-1 bg-accent rounded-full"></div>
              <div className="flex-[0.6] bg-surface-container-highest rounded-full"></div>
            </div>
          </div>

          {/* Market */}
          <div className="md:col-span-4 bg-white rounded-2xl border border-surface-border p-10 flex flex-col justify-between hover:border-accent hover:shadow-xl transition-all">
            <div>
              <div className="w-14 h-14 bg-primary/5 rounded-xl flex items-center justify-center text-primary mb-6">
                <BarChart3 size={28} />
              </div>
              <h3 className="text-2xl font-bold text-primary mb-4">Thị trường</h3>
              <p className="text-on-surface-variant leading-relaxed">
                Real-time market insights, pricing trends, and availability metrics.
              </p>
            </div>
          </div>

          {/* High Velocity */}
          <div className="md:col-span-8 bg-primary rounded-2xl border border-primary p-10 flex flex-col justify-between group relative overflow-hidden">
            <div className="relative z-10 text-white">
              <h3 className="text-2xl font-bold mb-4">High-Velocity Data</h3>
              <p className="text-white/70 max-w-md leading-relaxed">
                Access exhaustive spec sheets instantly. No clutter, just the mechanical truth delivered at speed.
              </p>
            </div>
            <div className="absolute top-0 right-0 w-full h-full opacity-30">
              <img src="https://images.unsplash.com/photo-1591637333184-19aa84b3e01f?auto=format&fit=crop&q=80&w=800" alt="Engine" className="w-full h-full object-cover mix-blend-overlay" />
            </div>
            <div className="mt-12 text-white/50 text-[10px] font-mono tracking-[0.2em] relative z-10">
              SYSTEM_LATENCY: 12ms // DATA_POINTS: 4.8M
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
