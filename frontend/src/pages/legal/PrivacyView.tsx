import { useState } from 'react';
import LegalPage, { type LegalSection } from '@/components/LegalPage';
import { tr } from '@/lib/i18n';
import { SITE } from '@/lib/site';

// What the site keeps in the browser. Keep this list in step with the code: the language
// switch (lib/i18n.ts) and the consultant chat (pages/ConsultantView.tsx).
const STORED = () => [
  {
    key: 'elarus.lang',
    where: 'localStorage',
    what: tr('Your language choice (EN or VN)', 'Ngôn ngữ bạn chọn (EN hoặc VN)'),
    until: tr('Until you clear it', 'Đến khi bạn xoá'),
  },
  {
    key: 'elarus.consultant.messages',
    where: 'sessionStorage',
    what: tr('Your conversation with the AI consultant', 'Cuộc trò chuyện với trợ lý AI'),
    until: tr('Until you close the tab or start a new conversation', 'Đến khi bạn đóng tab hoặc bắt đầu cuộc trò chuyện mới'),
  },
];

/** removes everything the site keeps in this browser */
function ClearBrowserData() {
  const [done, setDone] = useState(false);
  const clear = () => {
    for (const store of [localStorage, sessionStorage]) {
      Object.keys(store)
        .filter((k) => k.startsWith('elarus.'))
        .forEach((k) => store.removeItem(k));
    }
    setDone(true);
  };
  return (
    <div className="flex flex-wrap items-center gap-3 pt-1">
      <button
        type="button"
        onClick={clear}
        className="h-10 px-4 rounded border border-primary text-sm font-medium text-primary hover:bg-primary hover:text-white transition-colors"
      >
        {tr('Delete what this site stored in my browser', 'Xoá dữ liệu trang này lưu trong trình duyệt')}
      </button>
      <span role="status" className="text-sm text-success-track">
        {done ? tr('Done. Nothing from Elarus is left in this browser.', 'Đã xoá. Trình duyệt không còn dữ liệu nào của Elarus.') : ''}
      </span>
    </div>
  );
}

export default function PrivacyView() {
  const sections: LegalSection[] = [
    {
      id: 'collect',
      heading: tr('What we collect', 'Chúng tôi thu thập gì'),
      body: (
        <>
          <p>
            {tr(
              'Very little. The site has no accounts, no sign-in, no newsletter, no advertising and no analytics or tracking tools. It sets no cookies.',
              'Rất ít. Trang không có tài khoản, không đăng nhập, không bản tin, không quảng cáo và không có công cụ phân tích hay theo dõi. Trang không đặt cookie.'
            )}
          </p>
          <p>
            {tr(
              'The only thing you can send us is a question to the AI consultant. Everything else on the site is read-only.',
              'Thứ duy nhất bạn có thể gửi là câu hỏi cho trợ lý AI. Mọi phần khác của trang chỉ để xem.'
            )}
          </p>
        </>
      ),
    },
    {
      id: 'consultant',
      heading: tr('The AI consultant and Google Gemini', 'Trợ lý AI và Google Gemini'),
      body: (
        <>
          <p>
            {tr(
              "When you send a question, its text goes to our server and from there to Google's Gemini API, which writes the answer. Elarus does not save the text: our server only keeps it while the answer is being prepared.",
              'Khi bạn gửi câu hỏi, nội dung được chuyển tới máy chủ của chúng tôi rồi tới Gemini API của Google để soạn câu trả lời. Elarus không lưu nội dung này: máy chủ chỉ giữ nó trong lúc soạn câu trả lời.'
            )}
          </p>
          <p>
            {tr(
              'The site uses the free tier of the Gemini API. Under Google\'s terms for that tier, Google may use what is submitted to improve its products, and people at Google may read it. For that reason, please do not type names, phone numbers, addresses or anything else that identifies you.',
              'Trang dùng gói miễn phí của Gemini API. Theo điều khoản của Google cho gói này, Google có thể dùng nội dung được gửi để cải thiện sản phẩm và nhân viên Google có thể đọc nội dung đó. Vì vậy, vui lòng không nhập tên, số điện thoại, địa chỉ hay bất cứ thông tin nào giúp nhận ra bạn.'
            )}{' '}
            <a href="https://ai.google.dev/gemini-api/terms" target="_blank" rel="noreferrer">
              {tr('Gemini API terms', 'Điều khoản Gemini API')}
            </a>
          </p>
          <p>
            {tr(
              'If you ask what servicing a bike costs, Gemini also runs a Google Search for that bike. The search uses the name of the bike from our catalogue, not the words of your message.',
              'Nếu bạn hỏi chi phí bảo dưỡng một mẫu xe, Gemini sẽ tìm thêm trên Google Search về mẫu xe đó. Lượt tìm kiếm dùng tên xe trong danh mục của chúng tôi, không dùng nội dung tin nhắn của bạn.'
            )}
          </p>
        </>
      ),
    },
    {
      id: 'browser',
      heading: tr('What stays in your browser', 'Dữ liệu lưu trong trình duyệt'),
      body: (
        <>
          <p>
            {tr(
              'Two small items are kept in your own browser so the site works as you left it. They never leave your device and are not cookies. Because they only serve features you use, the site does not show a cookie banner.',
              'Hai mục nhỏ được lưu ngay trong trình duyệt của bạn để trang giữ nguyên lựa chọn của bạn. Chúng không rời khỏi thiết bị và không phải cookie. Vì chỉ phục vụ chức năng bạn đang dùng, trang không hiện thông báo cookie.'
            )}
          </p>
          <div className="overflow-x-auto">
            <table className="w-full text-sm border-y border-surface-border">
              <thead className="bg-surface text-left">
                <tr>
                  <th scope="col" className="px-3 py-2 font-semibold">{tr('Item', 'Mục')}</th>
                  <th scope="col" className="px-3 py-2 font-semibold">{tr('Purpose', 'Mục đích')}</th>
                  <th scope="col" className="px-3 py-2 font-semibold">{tr('Kept', 'Thời hạn')}</th>
                </tr>
              </thead>
              <tbody>
                {STORED().map((s) => (
                  <tr key={s.key} className="border-t border-surface-border align-top">
                    <td className="px-3 py-2">
                      <code className="text-xs break-all">{s.key}</code>
                      <span className="block text-xs text-on-surface-variant">{s.where}</span>
                    </td>
                    <td className="px-3 py-2">{s.what}</td>
                    <td className="px-3 py-2">{s.until}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ClearBrowserData />
        </>
      ),
    },
    {
      id: 'services',
      heading: tr('Services your browser talks to', 'Các dịch vụ trình duyệt kết nối tới'),
      body: (
        <>
          <p>
            {tr(
              'Like any web page, these services receive your IP address and the request itself when your browser contacts them:',
              'Như mọi trang web, các dịch vụ sau nhận địa chỉ IP và nội dung yêu cầu khi trình duyệt của bạn kết nối tới:'
            )}
          </p>
          <ul>
            <li>
              {tr(
                'Supabase, which hosts the database of models and prices; the pages read it directly.',
                'Supabase, nơi lưu cơ sở dữ liệu mẫu xe và giá; các trang đọc trực tiếp từ đây.'
              )}
            </li>
            <li>
              {tr(
                "The brands' and dealers' websites, from which some product photos load on the bike pages. The site asks your browser not to tell them which page you were on.",
                'Website của hãng và đại lý, nơi một số ảnh sản phẩm được tải về trên trang xe. Trang yêu cầu trình duyệt không cho họ biết bạn đang xem trang nào.'
              )}
            </li>
            <li>{tr('Google, only when you use the AI consultant (see above).', 'Google, chỉ khi bạn dùng trợ lý AI (xem phần trên).')}</li>
          </ul>
          <p>
            {tr(
              'Fonts are served by the site itself, so loading a page sends nothing to a font provider.',
              'Phông chữ do chính trang cung cấp, nên việc tải trang không gửi gì tới nhà cung cấp phông chữ.'
            )}
          </p>
        </>
      ),
    },
    {
      id: 'logs',
      heading: tr('Server logs', 'Nhật ký máy chủ'),
      body: (
        <p>
          {tr(
            'The server behind the AI consultant writes a technical log: the time of each request and any error, such as a model being out of quota. It does not write the text of your questions or the answers.',
            'Máy chủ của trợ lý AI ghi nhật ký kỹ thuật: thời điểm mỗi yêu cầu và các lỗi, ví dụ mô hình hết hạn mức. Nhật ký không ghi nội dung câu hỏi hay câu trả lời.'
          )}
        </p>
      ),
    },
    {
      id: 'children',
      heading: tr('Children', 'Trẻ em'),
      body: (
        <p>
          {tr(
            'The site is meant for adults choosing a motorcycle and is not aimed at children. Because it collects no personal data, it holds none about children either; anyone under 16 should not type personal details into the AI consultant.',
            'Trang dành cho người trưởng thành đang chọn mua mô tô, không hướng tới trẻ em. Vì không thu thập dữ liệu cá nhân, trang cũng không giữ dữ liệu nào về trẻ em; người dưới 16 tuổi không nên nhập thông tin cá nhân vào trợ lý AI.'
          )}
        </p>
      ),
    },
    {
      id: 'rights',
      heading: tr('Your choices and deleting data', 'Lựa chọn của bạn và việc xoá dữ liệu'),
      body: (
        <>
          <p>
            {tr(
              'You can delete what the site keeps in your browser at any time with the button above, or through your browser settings. "New conversation" on the consultant page clears the chat. Elarus keeps nothing else about you, so there is nothing further to delete on our side.',
              'Bạn có thể xoá dữ liệu trang lưu trong trình duyệt bất cứ lúc nào bằng nút ở trên hoặc trong cài đặt trình duyệt. Nút "Cuộc trò chuyện mới" ở trang tư vấn sẽ xoá đoạn chat. Elarus không giữ thông tin nào khác về bạn, nên phía chúng tôi không còn gì để xoá.'
            )}
          </p>
          <p>
            {tr('For any question or request about your data, write to ', 'Mọi câu hỏi hay yêu cầu về dữ liệu, vui lòng gửi tới ')}
            <a href={`mailto:${SITE.contact}`}>{SITE.contact}</a>.
          </p>
        </>
      ),
    },
  ];

  return (
    <LegalPage
      title={tr('Privacy', 'Quyền riêng tư')}
      intro={
        <p>
          {tr(
            `${SITE.name} is a non-commercial student project (${SITE.project}). This page says what happens to information when you use it.`,
            `${SITE.name} là đồ án sinh viên phi thương mại (${SITE.project}). Trang này cho biết thông tin của bạn được xử lý thế nào khi bạn sử dụng.`
          )}
        </p>
      }
      sections={sections}
    />
  );
}
