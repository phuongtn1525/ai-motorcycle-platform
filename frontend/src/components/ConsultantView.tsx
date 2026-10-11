import React from "react";
import { Link } from "react-router-dom";
import { Send, Bot, User, Sparkles, MessageSquare, Search, Check, AlertTriangle, ExternalLink, GitCompareArrows } from "lucide-react";
import { cn } from "@/lib/utils";
import { motion, AnimatePresence } from "motion/react";
import { formatNumber, formatPriceTrieu } from "@/lib/motoData";

// ---- API types (mirror backend/models/schemas.py) ----
interface BikeCard {
  model_key: string;
  brand_label: string;
  model_name: string;
  segment: string | null;
  price_vnd: number | null;
  displacement_cc: number | null;
  horsepower_hp: number | null;
  torque_nm: number | null;
  weight_kg: number | null;
  seat_height_mm: number | null;
  price_tier: string | null;
  price_value_flag: string | null;
  model_status: string | null;
  source_url: string | null;
}

interface Recommendation {
  bike: BikeCard;
  match_score: number;
  headline: string;
  reasons: string[];
  caveats: string[];
}

interface Message {
  role: "user" | "assistant";
  content: string;
  recommendations?: Recommendation[];
  isError?: boolean;
}

const GREETING: Message = {
  role: "assistant",
  content:
    "Chào bạn. Tôi là trợ lý AI của Elarus, tư vấn xe phân khối lớn chính hãng tại Việt Nam dựa trên dữ liệu giá và thông số thật. Bạn cho tôi biết ngân sách, mục đích sử dụng và kinh nghiệm lái nhé.",
};

const TIER_LABEL: Record<string, string> = {
  entry: "Nhập môn",
  mid: "Phổ thông",
  premium: "Hiệu năng",
  flagship: "Hạng nặng",
};

const VALUE_BADGE: Record<string, { label: string; className: string }> = {
  underpriced: { label: "Hời so với thông số", className: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  fair: { label: "Giá hợp lý", className: "bg-slate-50 text-slate-600 border-slate-200" },
  overpriced: { label: "Giá thương hiệu", className: "bg-amber-50 text-amber-700 border-amber-200" },
};

function formatPrice(vnd: number | null): string {
  if (vnd === null) return "Liên hệ";
  if (vnd >= 1e9) return `${formatNumber(vnd / 1e9, 2)} tỷ`;
  return `${formatPriceTrieu(vnd)} triệu`;
}

function RecommendationCard({ rec, rank }: { rec: Recommendation; rank: number }) {
  const b = rec.bike;
  const specs = [
    b.displacement_cc && `${formatNumber(b.displacement_cc, 0)} cc`,
    b.horsepower_hp && `${formatNumber(b.horsepower_hp, 0)} HP`,
    b.torque_nm && `${formatNumber(b.torque_nm, 0)} Nm`,
    b.weight_kg && `${formatNumber(b.weight_kg, 0)} kg`,
    b.seat_height_mm && `yên ${formatNumber(b.seat_height_mm, 0)} mm`,
  ].filter(Boolean) as string[];
  const value = b.price_value_flag ? VALUE_BADGE[b.price_value_flag] : null;

  return (
    <div className="bg-white border border-surface-border rounded-2xl p-5 shadow-sm text-left space-y-3">
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="text-[10px] font-mono font-bold tracking-widest text-on-surface-variant uppercase">
            #{rank} · {b.brand_label}
            {b.segment ? ` · ${b.segment}` : ""}
          </div>
          <div className="text-lg font-bold text-primary leading-tight">{b.model_name}</div>
          <div className="text-sm text-on-surface-variant">{rec.headline}</div>
        </div>
        <div className="text-right flex-shrink-0">
          <div className="text-lg font-bold text-primary">{formatPrice(b.price_vnd)}</div>
          <div className="text-[11px] font-mono text-accent font-bold">Phù hợp {rec.match_score}%</div>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {specs.map((s) => (
          <span key={s} className="text-[11px] font-mono px-2 py-0.5 rounded-md bg-surface border border-surface-border">
            {s}
          </span>
        ))}
        {b.price_tier && (
          <span className="text-[11px] px-2 py-0.5 rounded-md bg-accent/10 text-accent border border-accent/20">
            Tầng {TIER_LABEL[b.price_tier] ?? b.price_tier}
          </span>
        )}
        {value && <span className={cn("text-[11px] px-2 py-0.5 rounded-md border", value.className)}>{value.label}</span>}
        {b.model_status === "discontinued" && (
          <span className="text-[11px] px-2 py-0.5 rounded-md border bg-rose-50 text-rose-700 border-rose-200">
            Đã ngừng sản xuất
          </span>
        )}
      </div>

      <ul className="space-y-1.5 text-sm text-primary">
        {rec.reasons.map((r, i) => (
          <li key={i} className="flex gap-2">
            <Check size={16} className="text-emerald-600 flex-shrink-0 mt-0.5" />
            <span>{r}</span>
          </li>
        ))}
        {rec.caveats.map((c, i) => (
          <li key={`c${i}`} className="flex gap-2 text-on-surface-variant">
            <AlertTriangle size={16} className="text-amber-500 flex-shrink-0 mt-0.5" />
            <span>{c}</span>
          </li>
        ))}
      </ul>

      {b.source_url && (
        <a
          href={b.source_url}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 text-[11px] font-mono text-on-surface-variant hover:text-accent"
        >
          Nguồn giá <ExternalLink size={12} />
        </a>
      )}
    </div>
  );
}

export default function ConsultantView() {
  const [messages, setMessages] = React.useState<Message[]>([GREETING]);
  const [input, setInput] = React.useState("");
  const [isTyping, setIsTyping] = React.useState(false);
  const bottomRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, isTyping]);

  const handleSend = async (text?: string) => {
    const userMsg = (text ?? input).trim();
    if (!userMsg || isTyping) return;

    setInput("");
    const next = [...messages, { role: "user" as const, content: userMsg }];
    setMessages(next);
    setIsTyping(true);

    // the greeting and error bubbles are UI only — they are not part of the conversation
    const history = next
      .filter((m) => m !== GREETING && !m.isError)
      .slice(-20)
      .map((m) => ({ role: m.role, content: m.content }));

    try {
      const res = await fetch("/api/recommend", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: history }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(typeof data.detail === "string" ? data.detail : `HTTP ${res.status}`);

      const content = [data.reply, data.follow_up_question].filter(Boolean).join("\n\n");
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: content || "Xin lỗi, tôi chưa tìm được câu trả lời phù hợp.", recommendations: data.recommendations },
      ]);
    } catch (error) {
      console.error("Consultant API error:", error);
      const detail = error instanceof Error ? error.message : "";
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          isError: true,
          content: `Xin lỗi, hiện tại tôi không thể kết nối được với hệ thống AI. ${detail}`.trim(),
        },
      ]);
    } finally {
      setIsTyping(false);
    }
  };

  const suggestions = [
    { text: "Xe đi phố cho người mới, dưới 200 triệu, mình cao 1m65", icon: <Search size={14} /> },
    { text: "Xe mạnh nhất tầm 1 tỷ", icon: <Sparkles size={14} /> },
    { text: "So sánh Kawasaki Z900 và Yamaha MT-09", icon: <MessageSquare size={14} /> },
  ];

  return (
    <div className="pt-28 pb-12 px-6 md:px-16 max-w-[1440px] mx-auto min-h-[90vh] flex flex-col gap-8 w-full">
      <div className="flex flex-col gap-2 border-b border-surface-border pb-8">
        <h1 className="text-4xl font-bold tracking-tight text-primary flex items-center gap-4">
          <div className="w-12 h-12 bg-accent/20 rounded-2xl flex items-center justify-center text-accent shadow-lg shadow-accent/10">
            <Bot size={32} />
          </div>
          AI Consultant
        </h1>
        <p className="text-lg text-on-surface-variant max-w-2xl">
          Powered by Gemini 2.5 Flash. Gợi ý dựa trên giá niêm yết và thông số thật của xe phân khối lớn chính hãng.
        </p>
      </div>

      <div className="flex-grow flex flex-col bg-white border border-surface-border rounded-2xl shadow-2xl overflow-hidden relative min-h-[600px]">
        {/* Messages */}
        <div className="flex-grow p-8 overflow-y-auto space-y-8 bg-surface-bright/30">
          <AnimatePresence>
            {messages.map((msg, idx) => (
              <motion.div
                key={idx}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className={cn("flex gap-5 max-w-4xl", msg.role === "user" ? "ml-auto flex-row-reverse text-right" : "self-start")}
              >
                <div
                  className={cn(
                    "w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 shadow-sm",
                    msg.role === "assistant" ? "bg-accent/10 text-accent" : "bg-primary text-white"
                  )}
                >
                  {msg.role === "assistant" ? <Bot size={20} /> : <User size={20} />}
                </div>

                <div className="space-y-4 max-w-[85%]">
                  <div
                    className={cn(
                      "p-5 rounded-2xl shadow-sm text-sm leading-relaxed whitespace-pre-wrap",
                      msg.role === "assistant"
                        ? "bg-white border border-surface-border text-primary rounded-tl-none"
                        : "bg-primary text-white rounded-tr-none",
                      msg.isError && "border-rose-200 text-rose-700"
                    )}
                  >
                    {msg.content}
                  </div>

                  {msg.recommendations && msg.recommendations.length > 0 && (
                    <div className="grid gap-4">
                      {msg.recommendations.map((rec, i) => (
                        <RecommendationCard key={rec.bike.model_key} rec={rec} rank={i + 1} />
                      ))}
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <p className="text-[11px] text-on-surface-variant">
                          Giá niêm yết đã gồm VAT, chưa gồm phí lăn bánh và khuyến mãi.
                        </p>
                        {msg.recommendations.length >= 2 && (
                          <Link
                            to={`/compare?bikes=${msg.recommendations.slice(0, 3).map((r) => r.bike.model_key).join(",")}`}
                            className="inline-flex items-center gap-1.5 text-xs font-bold text-accent hover:underline"
                          >
                            <GitCompareArrows size={14} /> So sánh {Math.min(msg.recommendations.length, 3)} xe đầu
                          </Link>
                        )}
                      </div>
                    </div>
                  )}

                  {idx === 0 && (
                    <div className="flex flex-wrap gap-2 pt-2">
                      {suggestions.map((s, i) => (
                        <button
                          key={i}
                          onClick={() => handleSend(s.text)}
                          disabled={isTyping}
                          className="bg-white border border-surface-border px-4 py-2 rounded-full text-[10px] font-bold font-mono tracking-widest text-on-surface-variant hover:border-accent hover:text-accent transition-all flex items-center gap-2 shadow-sm disabled:opacity-50"
                        >
                          {s.icon}
                          {s.text}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
          {isTyping && (
            <div className="flex gap-4 items-center">
              <div className="w-10 h-10 rounded-xl bg-accent/10 text-accent flex items-center justify-center">
                <Bot size={20} />
              </div>
              <div className="bg-white border border-surface-border p-4 rounded-2xl rounded-tl-none shadow-sm flex gap-1">
                <div className="w-1.5 h-1.5 bg-accent rounded-full animate-bounce"></div>
                <div className="w-1.5 h-1.5 bg-accent rounded-full animate-bounce [animation-delay:0.2s]"></div>
                <div className="w-1.5 h-1.5 bg-accent rounded-full animate-bounce [animation-delay:0.4s]"></div>
              </div>
              <span className="text-xs text-on-surface-variant">Đang phân tích dữ liệu xe…</span>
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        {/* Input */}
        <div className="p-6 bg-white border-t border-surface-border">
          <div className="max-w-4xl mx-auto flex items-end gap-3 bg-surface border border-surface-border rounded-2xl p-2 focus-within:border-accent transition-all shadow-sm">
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && (e.preventDefault(), handleSend())}
              placeholder="Ví dụ: ngân sách 300 triệu, đi phố và thỉnh thoảng đi phượt, mới chơi PKL..."
              className="w-full bg-transparent border-none focus:ring-0 resize-none text-sm py-4 px-4 min-h-[50px] outline-none"
              rows={1}
              maxLength={2000}
            />
            <button
              onClick={() => handleSend()}
              disabled={isTyping || !input.trim()}
              className="bg-accent text-white p-4 rounded-xl hover:bg-accent/90 transition-all flex-shrink-0 disabled:opacity-50"
            >
              <Send size={20} />
            </button>
          </div>
          <p className="text-center mt-3 text-[10px] font-mono font-bold text-on-surface-variant tracking-[0.2em] uppercase opacity-50">
            Gemini may provide inaccurate info. Verify technical specs.
          </p>
        </div>
      </div>
    </div>
  );
}
