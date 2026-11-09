import { Link } from 'react-router-dom';
import LegalPage, { type LegalSection } from '@/components/LegalPage';
import { tr } from '@/lib/i18n';
import { SITE } from '@/lib/site';

export default function TermsView() {
  const sections: LegalSection[] = [
    {
      id: 'project',
      heading: tr('What this site is', 'Trang này là gì'),
      body: (
        <>
          <p>
            {tr(
              `${SITE.name} is a non-commercial student project (${SITE.project}). It is not run by, sponsored by or affiliated with any motorcycle manufacturer, importer or dealer.`,
              `${SITE.name} là đồ án sinh viên phi thương mại (${SITE.project}). Trang không do bất kỳ hãng xe, nhà nhập khẩu hay đại lý nào vận hành, tài trợ hay liên kết.`
            )}
          </p>
          <p>
            {tr(
              'Nothing is sold here. There are no payments, subscriptions or fees, and so nothing to refund. Using the site is free.',
              'Trang không bán gì. Không có thanh toán, thuê bao hay phí nào, vì vậy cũng không có gì để hoàn tiền. Việc sử dụng trang là miễn phí.'
            )}
          </p>
        </>
      ),
    },
    {
      id: 'prices',
      heading: tr('Prices and specifications', 'Giá và thông số'),
      body: (
        <>
          <p>
            {tr(
              "Prices and specifications are collected from the official distributors' and dealers' public websites on the dates shown on each page. A listed price includes VAT and excludes registration fees and promotions; the price you pay at a dealer can differ.",
              'Giá và thông số được thu thập từ website công khai của nhà phân phối và đại lý chính thức vào các ngày ghi trên từng trang. Giá niêm yết đã gồm VAT, chưa gồm phí lăn bánh và khuyến mãi; giá bạn trả tại đại lý có thể khác.'
            )}
          </p>
          <ul>
            <li>
              {tr(
                'The figures can be out of date or contain errors made by the source or in collecting them. They are not an offer to sell.',
                'Số liệu có thể đã cũ hoặc có sai sót từ nguồn hay trong quá trình thu thập. Chúng không phải lời chào bán.'
              )}
            </li>
            <li>
              {tr(
                '"On request" means the distributor publishes no price; the site never estimates one.',
                '"Liên hệ" nghĩa là nhà phân phối không công bố giá; trang không bao giờ tự ước tính giá.'
              )}
            </li>
            <li>
              {tr(
                "Where a Vietnamese page leaves out a specification, the value may come from the manufacturer's site for another market; such values are marked.",
                'Khi trang Việt Nam thiếu một thông số, giá trị có thể lấy từ website của hãng ở thị trường khác; các giá trị đó đều được ghi chú.'
              )}
            </li>
          </ul>
          <p>
            {tr('Always confirm the price and the specification with the distributor before you buy.', 'Hãy luôn xác nhận giá và thông số với nhà phân phối trước khi mua.')}
          </p>
        </>
      ),
    },
    {
      id: 'analysis',
      heading: tr('Tiers, valuations and market figures', 'Phân hạng, định giá và số liệu thị trường'),
      body: (
        <p>
          {tr(
            'The price tiers, the "priced low / high for its specs" labels and the market statistics are produced by statistical models from the listed specifications only. They are meant for comparing bikes with one another. They are not a valuation of any particular motorcycle and not financial advice.',
            'Phân hạng giá, nhãn "giá thấp / cao so với thông số" và các thống kê thị trường được tạo bởi mô hình thống kê, chỉ dựa trên thông số niêm yết. Chúng dùng để so sánh các xe với nhau, không phải định giá cho một chiếc xe cụ thể và không phải lời khuyên tài chính.'
          )}
        </p>
      ),
    },
    {
      id: 'consultant',
      heading: tr('The AI consultant', 'Trợ lý AI'),
      body: (
        <p>
          {tr(
            "The consultant's suggestions are written by a language model. The bikes it suggests and the figures on its cards come from the database, but its explanations can be wrong, and it may mention equipment that the database does not record. Servicing costs come from web pages found by Google Search, not from the database, and may be out of date or wrong. Treat all of this as a starting point, not as professional advice; the decision to buy is yours.",
            'Gợi ý của trợ lý AI do một mô hình ngôn ngữ viết. Các xe được gợi ý và số liệu trên thẻ lấy từ cơ sở dữ liệu, nhưng phần giải thích có thể sai và có thể nhắc tới trang bị không có trong dữ liệu. Chi phí bảo dưỡng lấy từ các trang web do Google Search tìm được, không lấy từ cơ sở dữ liệu, nên có thể đã cũ hoặc sai. Hãy xem tất cả những điều này là điểm khởi đầu, không phải lời khuyên chuyên môn; quyết định mua là của bạn.'
          )}
        </p>
      ),
    },
    {
      id: 'trademarks',
      heading: tr('Trademarks and images', 'Nhãn hiệu và hình ảnh'),
      body: (
        <p>
          {tr(
            'Brand and model names are trademarks of their owners and are used only to identify the motorcycles. Product photos belong to their owners; where each one comes from, and how to ask for its removal, is set out on the ',
            'Tên hãng và tên mẫu xe là nhãn hiệu của chủ sở hữu và chỉ được dùng để nhận diện xe. Ảnh sản phẩm thuộc về chủ sở hữu; nguồn của từng ảnh và cách yêu cầu gỡ ảnh được nêu ở trang '
          )}
          <Link to="/credits">{tr('sources and credits page', 'nguồn và ghi công')}</Link>.
        </p>
      ),
    },
    {
      id: 'use',
      heading: tr('Using the site', 'Sử dụng trang'),
      body: (
        <p>
          {tr(
            'You may browse, compare and quote the figures for personal or study purposes, mentioning the source. Please do not send automated bulk requests to the site or its consultant, and do not present its figures as official prices.',
            'Bạn có thể xem, so sánh và trích dẫn số liệu cho mục đích cá nhân hoặc học tập, có ghi nguồn. Vui lòng không gửi yêu cầu tự động hàng loạt tới trang hay trợ lý AI, và không trình bày số liệu của trang như giá chính thức.'
          )}
        </p>
      ),
    },
    {
      id: 'liability',
      heading: tr('No warranty', 'Không bảo đảm'),
      body: (
        <p>
          {tr(
            'The site is provided as it is, without any guarantee that it is complete, accurate or available. As far as the law allows, the author is not responsible for decisions made on the basis of its content.',
            'Trang được cung cấp nguyên trạng, không bảo đảm về tính đầy đủ, chính xác hay khả năng truy cập. Trong phạm vi pháp luật cho phép, tác giả không chịu trách nhiệm cho các quyết định dựa trên nội dung của trang.'
          )}
        </p>
      ),
    },
    {
      id: 'contact',
      heading: tr('Contact', 'Liên hệ'),
      body: (
        <p>
          {tr('To report a wrong price or specification, or for anything else about these terms, write to ', 'Để báo giá hay thông số sai, hoặc mọi vấn đề khác về điều khoản này, vui lòng gửi tới ')}
          <a href={`mailto:${SITE.contact}`}>{SITE.contact}</a>.
        </p>
      ),
    },
  ];

  return (
    <LegalPage
      title={tr('Terms of use', 'Điều khoản sử dụng')}
      intro={
        <p>
          {tr(
            'These terms explain what the site offers and where its limits are. By using the site you accept them.',
            'Các điều khoản này giải thích trang cung cấp gì và giới hạn của nó ở đâu. Khi sử dụng trang, bạn đồng ý với các điều khoản này.'
          )}
        </p>
      }
      sections={sections}
    />
  );
}
