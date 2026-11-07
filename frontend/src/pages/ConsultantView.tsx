import React from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowUp, Check, AlertTriangle, ExternalLink } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatNumber, formatPrice, fullName, priceNote, segmentLabel, tierLabel, valueFlag } from "@/lib/motoData";
import { getLang, tr } from "@/lib/i18n";
import { usePageTitle } from "@/lib/usePageTitle";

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

// UI only, never sent to the API; the getter keeps it in the active language
const GREETING: Message = {
  role: "assistant",
  get content() {
    return tr(
      "Tell me your budget, how you will ride (city, touring, long distance…), your riding experience and your height. I will filter the official catalogue on those criteria and explain each suggestion.",
      "Cho tôi biết ngân sách, mục đích sử dụng (đi phố, đi tour, đường trường…), kinh nghiệm lái và chiều cao của bạn. Tôi sẽ lọc danh mục xe chính hãng theo các tiêu chí đó và giải thích từng gợi ý."
    );
  },
};

const suggestions = () =>
  tr(
    ["A city bike for a beginner, under 200 million, I am 1.65 m tall", "The most powerful bike for about 1 billion", "Compare the Kawasaki Z900 and the Yamaha MT-09"],
    ["Xe đi phố cho người mới, dưới 200 triệu, mình cao 1m65", "Xe mạnh nhất tầm 1 tỷ", "So sánh Kawasaki Z900 và Yamaha MT-09"]
  );

// The conversation survives navigation (e.g. to /compare and back) for the browser tab's
// lifetime. Storage can be unavailable (private mode, blocked site data), so failures are ignored.
const STORAGE_KEY = "elarus.consultant.messages";

function loadMessages(): Message[] {
  try {
    const saved = JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? "[]");
    return Array.isArray(saved) && saved.length ? [GREETING, ...saved] : [GREETING];
  } catch {
    return [GREETING];
  }
}

function saveMessages(messages: Message[]) {
  try {
    const rest = messages.filter((m) => m !== GREETING);
    if (rest.length) sessionStorage.setItem(STORAGE_KEY, JSON.stringify(rest));
    else sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    // not persisted; the chat still works for this page view
  }
}

function RecommendationRow({ rec, rank }: { rec: Recommendation; rank: number }) {
  const b = rec.bike;
  const specs = [
    b.displacement_cc && `${formatNumber(b.displacement_cc, 0)} cc`,
    b.horsepower_hp && `${formatNumber(b.horsepower_hp, 0)} HP`,
    b.torque_nm && `${formatNumber(b.torque_nm, 0)} Nm`,
    b.weight_kg && `${formatNumber(b.weight_kg, 0)} kg`,
    b.seat_height_mm && `${tr("seat", "yên")} ${formatNumber(b.seat_height_mm, 0)} mm`,
  ].filter(Boolean) as string[];
  const meta = [
    b.segment && segmentLabel(b.segment),
    b.price_tier && tr(`${tierLabel(b.price_tier)} tier`, `tầng ${tierLabel(b.price_tier)}`),
    b.model_status === "discontinued" && tr("discontinued", "đã ngừng sản xuất"),
  ].filter(Boolean) as string[];
  const value = valueFlag(b.price_value_flag);

  return (
    <div className="py-5 border-t border-surface-border first:border-t-0 space-y-3">
      <div className="flex items-start justify-between gap-4">
        <div className="flex gap-3">
          <span className="num text-sm text-on-surface-variant pt-0.5">{rank}.</span>
          <div>
            <Link to={`/bike/${b.model_key}`} className="font-semibold text-primary leading-snug hover:text-accent hover:underline underline-offset-4">
              {fullName(b.brand_label, b.model_name)}
            </Link>
            <div className="text-sm text-on-surface-variant">{rec.headline}</div>
            {meta.length > 0 && <div className="text-xs text-on-surface-variant mt-1">{meta.join(" · ")}</div>}
          </div>
        </div>
        <div className="text-right flex-shrink-0">
          <div className="font-semibold num text-primary">{formatPrice(b.price_vnd)}</div>
          <div className="text-xs num text-on-surface-variant">{tr("match", "mức phù hợp")} {rec.match_score}%</div>
        </div>
      </div>

      <div className="pl-6 space-y-3">
        <p className="text-xs num text-on-surface-variant">
          {specs.join(" · ")}
          {value && (
            <>
              {" · "}
              <span className={value.text}>{value.label}</span>
            </>
          )}
        </p>

        <ul className="space-y-1.5 text-sm text-primary">
          {rec.reasons.map((r, i) => (
            <li key={i} className="flex gap-2">
              <Check size={15} className="text-success-track flex-shrink-0 mt-0.5" />
              <span>{r}</span>
            </li>
          ))}
          {rec.caveats.map((c, i) => (
            <li key={`c${i}`} className="flex gap-2 text-on-surface-variant">
              <AlertTriangle size={15} className="text-warn flex-shrink-0 mt-0.5" />
              <span>{c}</span>
            </li>
          ))}
        </ul>

        {b.source_url && (
          <a
            href={b.source_url}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-xs text-on-surface-variant hover:text-accent"
          >
            {tr("Price source", "Nguồn giá")} <ExternalLink size={11} />
          </a>
        )}
      </div>
    </div>
  );
}

export default function ConsultantView() {
  usePageTitle(tr("AI Consultant", "Tư vấn chọn xe"));
  const [messages, setMessages] = React.useState<Message[]>(loadMessages);
  const [input, setInput] = React.useState("");
  const [params, setParams] = useSearchParams();

  React.useEffect(() => {
    saveMessages(messages);
  }, [messages]);

  // ?q= (e.g. "ask about this bike" on a bike page) pre-fills the box; it is not sent
  // automatically, so the user can edit it and no Gemini request is spent by just visiting.
  React.useEffect(() => {
    const q = params.get("q");
    if (q) {
      setInput(q);
      setParams({}, { replace: true });
    }
  }, [params, setParams]);

  const resetChat = () => {
    setMessages([GREETING]);
    setInput("");
  };
  const [isTyping, setIsTyping] = React.useState(false);
  const scrollRef = React.useRef<HTMLDivElement>(null);

  // Scroll inside the conversation box only (never the page). When an answer arrives, the
  // question that prompted it is put at the top so the long answer is read from its start
  // with its context; while sending or waiting, go to the bottom.
  React.useEffect(() => {
    const box = scrollRef.current;
    if (!box || messages.length <= 1) return;
    const last = messages[messages.length - 1];
    const anchor =
      last.role === "assistant" && !isTyping
        ? box.querySelector<HTMLElement>(`[data-msg="${messages.length - 2}"]`)
        : null;
    // box is the offsetParent (relative), so offsetTop is measured from its top edge
    box.scrollTo({ top: anchor ? anchor.offsetTop - 16 : box.scrollHeight, behavior: "smooth" });
  }, [messages, isTyping]);

  const handleSend = async (text?: string) => {
    const userMsg = (text ?? input).trim();
    if (!userMsg || isTyping) return;

    setInput("");
    const next = [...messages, { role: "user" as const, content: userMsg }];
    setMessages(next);
    setIsTyping(true);

    // the greeting and error messages are UI only — they are not part of the conversation
    const history = next
      .filter((m) => m !== GREETING && !m.isError)
      .slice(-20)
      .map((m) => ({ role: m.role, content: m.content }));

    try {
      const res = await fetch("/api/recommend", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        // the answer is written in the site language
        body: JSON.stringify({ messages: history, lang: getLang() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(typeof data.detail === "string" ? data.detail : `HTTP ${res.status}`);

      const content = [data.reply, data.follow_up_question].filter(Boolean).join("\n\n");
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: content || tr("Sorry, I could not find a suitable answer.", "Xin lỗi, tôi chưa tìm được câu trả lời phù hợp."), recommendations: data.recommendations },
      ]);
    } catch (error) {
      console.error("Consultant API error:", error);
      const detail = error instanceof Error ? error.message : "";
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          isError: true,
          content: `${tr("Could not reach the AI consultant service.", "Không kết nối được với dịch vụ tư vấn.")} ${detail}`.trim(),
        },
      ]);
    } finally {
      setIsTyping(false);
    }
  };

  return (
    <div className="pt-10 px-4 md:px-8 max-w-[1280px] mx-auto w-full">
      <div className="mb-8">
        <h1 className="font-serif text-3xl md:text-4xl font-semibold text-primary mb-3">{tr("AI Consultant", "Tư vấn chọn xe")}</h1>
        <p className="text-on-surface-variant max-w-2xl">
          {tr(
            "Suggestions come only from the official big-bike catalogue; the prices and specifications shown are taken directly from the database.",
            "Gợi ý chỉ chọn trong danh mục xe phân khối lớn chính hãng; giá và thông số hiển thị lấy trực tiếp từ cơ sở dữ liệu."
          )}
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
        {/* Conversation */}
        <div className="lg:col-span-8 border border-surface-border rounded-md bg-white flex flex-col h-[75dvh] min-h-[480px] max-h-[860px] lg:h-[calc(100dvh-17rem)]">
          <div ref={scrollRef} className="relative flex-1 min-h-0 overflow-y-auto overscroll-contain px-5 md:px-8 py-6 space-y-8">
            {messages.map((msg, idx) =>
              msg.role === "user" ? (
                <div key={idx} data-msg={idx} className="flex justify-end">
                  <div className="max-w-[85%] bg-surface border border-surface-border rounded-md px-4 py-3 text-sm whitespace-pre-wrap">
                    {msg.content}
                  </div>
                </div>
              ) : (
                <div key={idx} data-msg={idx} className="space-y-3">
                  <div className="label">Elarus</div>
                  <div className={cn("text-sm leading-relaxed whitespace-pre-wrap max-w-3xl", msg.isError ? "text-danger-zone" : "text-primary")}>
                    {msg.content}
                  </div>

                  {msg.recommendations && msg.recommendations.length > 0 && (
                    <div className="border-y border-surface-border">
                      {msg.recommendations.map((rec, i) => (
                        <RecommendationRow key={rec.bike.model_key} rec={rec} rank={i + 1} />
                      ))}
                    </div>
                  )}
                  {msg.recommendations && msg.recommendations.length >= 2 && (
                    <Link
                      to={`/compare?bikes=${msg.recommendations.slice(0, 3).map((r) => r.bike.model_key).join(",")}`}
                      className="inline-block text-sm text-accent hover:underline underline-offset-4"
                    >
                      {tr(
                        `Compare the top ${Math.min(msg.recommendations.length, 3)}`,
                        `So sánh ${Math.min(msg.recommendations.length, 3)} xe đầu`
                      )}
                    </Link>
                  )}

                  {idx === 0 && messages.length === 1 && (
                    <div className="flex flex-col items-start gap-2 pt-2">
                      <span className="label">{tr("Example questions", "Ví dụ câu hỏi")}</span>
                      {suggestions().map((s) => (
                        <button
                          key={s}
                          onClick={() => handleSend(s)}
                          disabled={isTyping}
                          className="text-left text-sm border border-surface-border rounded px-3 py-2 hover:border-primary transition-colors disabled:opacity-50"
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )
            )}
            {isTyping && (
              <p className="text-sm text-on-surface-variant">
                {tr("Filtering the catalogue and writing the answer…", "Đang lọc danh mục và soạn câu trả lời…")}
              </p>
            )}
          </div>

          <div className="border-t border-surface-border p-3 md:p-4">
            {messages.length > 1 && (
              <div className="flex justify-end mb-2">
                <button
                  onClick={resetChat}
                  disabled={isTyping}
                  className="text-xs text-on-surface-variant hover:text-accent disabled:opacity-40"
                >
                  {tr("New conversation", "Cuộc trò chuyện mới")}
                </button>
              </div>
            )}
            <div className="flex items-end gap-2 border border-surface-border rounded-md bg-background focus-within:border-primary field-focus">
              <textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && (e.preventDefault(), handleSend())}
                placeholder={tr(
                  "For example: a budget of 300 million, city riding with the odd tour, new to big bikes",
                  "Ví dụ: ngân sách 300 triệu, đi phố và thỉnh thoảng đi tour, mới chạy xe phân khối lớn"
                )}
                aria-label={tr("Your needs", "Nhu cầu của bạn")}
                className="w-full bg-transparent resize-none text-sm py-3 px-3 min-h-[48px] outline-none"
                rows={2}
                maxLength={2000}
              />
              <button
                onClick={() => handleSend()}
                disabled={isTyping || !input.trim()}
                aria-label={tr("Send", "Gửi")}
                className="m-2 bg-primary text-white w-9 h-9 rounded flex items-center justify-center flex-shrink-0 hover:bg-primary/85 transition-colors disabled:opacity-40"
              >
                <ArrowUp size={18} />
              </button>
            </div>
            {/* what happens to the message, said before it is sent */}
            <p className="mt-2 text-xs text-on-surface-variant leading-relaxed">
              {tr(
                "Your message is sent to Google's Gemini service to write the answer; Elarus does not store it. Please leave out names, phone numbers and other personal details.",
                "Tin nhắn được gửi tới dịch vụ Gemini của Google để soạn câu trả lời; Elarus không lưu lại. Vui lòng không ghi tên, số điện thoại hay thông tin cá nhân khác."
              )}{" "}
              <Link to="/privacy" className="text-accent underline underline-offset-2 hover:no-underline">
                {tr("Privacy", "Quyền riêng tư")}
              </Link>
            </p>
          </div>
        </div>

        {/* How it works */}
        <aside className="lg:col-span-4 text-sm text-on-surface-variant space-y-6">
          <div>
            <h2 className="text-sm font-semibold text-primary mb-3">{tr("How it works", "Cách hoạt động")}</h2>
            <ol className="space-y-3">
              {tr(
                [
                  "A language model (Gemini) reads the question and extracts budget, riding purpose, experience and height.",
                  "The catalogue is filtered and scored on those criteria with fixed rules, without a model.",
                  "The model ranks and explains the filtered bikes; any bike outside the list is dropped, and it may name only the equipment the register lists.",
                ],
                [
                  "Mô hình ngôn ngữ (Gemini) đọc câu hỏi và trích ra ngân sách, mục đích, kinh nghiệm, chiều cao.",
                  "Danh mục xe được lọc và chấm điểm theo các tiêu chí đó bằng quy tắc cố định, không dùng mô hình.",
                  "Mô hình xếp hạng và giải thích trong số xe đã lọc; xe ngoài danh sách bị loại bỏ, và chỉ được nhắc tới trang bị có trong sổ trang bị.",
                ]
              ).map((t: string, i: number) => (
                <li key={i} className="flex gap-3">
                  <span className="num text-primary">{i + 1}.</span>
                  <span className="leading-relaxed">{t}</span>
                </li>
              ))}
            </ol>
          </div>
          <div className="border-t border-surface-border pt-6 space-y-2 leading-relaxed">
            <p>{priceNote()}</p>
            <p>
              {tr(
                "The explanations are written by the model and may be wrong; check the specifications before you decide.",
                "Phần giải thích do mô hình viết và có thể sai; hãy kiểm tra thông số trước khi quyết định."
              )}
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
