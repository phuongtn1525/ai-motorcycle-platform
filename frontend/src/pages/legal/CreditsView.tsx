import LegalPage, { type LegalSection } from '@/components/LegalPage';
import { tr } from '@/lib/i18n';
import { SITE } from '@/lib/site';

// The sites the crawler reads (HOST_PAGE_TYPES in the scraper's build_canonical.py).
const DATA_SOURCES = () => [
  { who: 'Honda Vietnam', host: 'honda.com.vn' },
  { who: 'Yamaha Motor Vietnam (Revzone)', host: 'revzoneyamaha-motor.com.vn' },
  { who: 'Kawasaki Motors Vietnam', host: 'kawasaki-motors.vn' },
  { who: 'BMW Motorrad Vietnam', host: 'bmw-motorcycles.vn' },
  { who: 'Triumph Motorcycles Vietnam', host: 'triumph-motorcycles.com.vn' },
  { who: 'Ducati Vietnam', host: 'ducatiasiapacific.com/vietnam' },
  { who: 'Harley-Davidson Vietnam', host: 'harley-davidson.com/vn' },
  { who: 'Royal Enfield Vietnam', host: 'royalenfield.com/vn' },
  { who: tr('Motoplex (Aprilia, Moto Guzzi)', 'Motoplex (Aprilia, Moto Guzzi)'), host: 'motoplexsaigon.com' },
  { who: tr('MForce (Benda, Brixton, CFMoto, QJ Motor, Voge)', 'MForce (Benda, Brixton, CFMoto, QJ Motor, Voge)'), host: 'mforcevn.com' },
];

const FONTS = [
  { name: 'IBM Plex Sans', by: 'IBM', licence: 'SIL Open Font License 1.1' },
  { name: 'Source Serif 4', by: 'Adobe', licence: 'SIL Open Font License 1.1' },
];

const SOFTWARE = [
  ['React, React Router, Vite, Tailwind CSS, Recharts, supabase-js', 'MIT'],
  ['Lucide icons', 'ISC'],
  ['FastAPI', 'MIT'],
  ['Google Gen AI SDK', 'Apache 2.0'],
];

export default function CreditsView() {
  const sections: LegalSection[] = [
    {
      id: 'data',
      heading: tr('Where the data comes from', 'Dữ liệu lấy từ đâu'),
      body: (
        <>
          <p>
            {tr(
              "Prices and specifications are read from the public websites of each brand's official distributor in Vietnam, or of its official dealer where the brand sells through one:",
              'Giá và thông số được đọc từ website công khai của nhà phân phối chính thức tại Việt Nam của từng hãng, hoặc của đại lý chính thức khi hãng bán qua đại lý:'
            )}
          </p>
          <ul>
            {DATA_SOURCES().map((d) => (
              <li key={d.host}>
                {d.who} <span className="text-on-surface-variant">({d.host})</span>
              </li>
            ))}
          </ul>
          <p>
            {tr(
              "Where a Vietnamese page leaves a specification out, it is taken from the same brand's site for another market (for example ducati.com) and marked as such. Every value is stored with the address of the page it came from.",
              'Khi trang Việt Nam thiếu một thông số, giá trị được lấy từ website của chính hãng đó ở thị trường khác (ví dụ ducati.com) và được ghi chú. Mỗi giá trị đều được lưu kèm địa chỉ trang nguồn.'
            )}
          </p>
          <p>
            {tr(
              "Model years and the lists of standard equipment come from a register of model specification sheets compiled by hand for this project. Brands are described in very different detail, so an item the register does not mention is shown as not mentioned, never as missing.",
              'Đời xe và danh sách trang bị tiêu chuẩn lấy từ một sổ tổng hợp bảng thông số các mẫu xe, được biên soạn thủ công cho dự án này. Mức độ chi tiết rất khác nhau giữa các hãng, nên một trang bị mà sổ không nhắc tới được ghi là "không nhắc tới", không bao giờ là "không có".'
            )}
          </p>
        </>
      ),
    },
    {
      id: 'images',
      heading: tr('Product photos', 'Ảnh sản phẩm'),
      body: (
        <>
          <p>
            {tr(
              "Each bike page shows one photo to identify the model, with its source named under it. Most photos load directly from the brand's or dealer's own page.",
              'Mỗi trang xe hiển thị một ảnh để nhận diện mẫu xe, ghi rõ nguồn ngay bên dưới. Phần lớn ảnh được tải trực tiếp từ trang của hãng hoặc đại lý.'
            )}
          </p>
          <p>
            {tr(
              'The official pages of older models are often taken down. For those, a copy of a photo is kept on this site, chosen by hand from a dealer or, for a few models, from another public source (for example Cycle World or moto-data.net). The source is still named under the photo.',
              'Trang chính thức của các mẫu cũ thường bị gỡ. Với những mẫu này, trang lưu một bản sao ảnh được chọn thủ công từ đại lý, hoặc với một số ít mẫu, từ nguồn công khai khác (ví dụ Cycle World hay moto-data.net). Nguồn vẫn được ghi bên dưới ảnh.'
            )}
          </p>
          <p>
            {tr(
              'All photos remain the property of their owners. They are used only to show which motorcycle a page describes, in a non-commercial educational project.',
              'Mọi ảnh vẫn thuộc quyền sở hữu của chủ sở hữu. Ảnh chỉ được dùng để cho biết trang đang nói về mẫu xe nào, trong một dự án học tập phi thương mại.'
            )}
          </p>
        </>
      ),
    },
    {
      id: 'takedown',
      heading: tr('Asking for removal or a correction', 'Yêu cầu gỡ bỏ hoặc sửa'),
      body: (
        <>
          <p>
            {tr(
              'If you own a photo or text shown here and want it removed or credited differently, or if a price or specification is wrong, write to ',
              'Nếu bạn là chủ sở hữu ảnh hay nội dung trên trang và muốn gỡ bỏ hoặc ghi công khác đi, hoặc nếu một giá hay thông số bị sai, vui lòng gửi tới '
            )}
            <a href={`mailto:${SITE.contact}`}>{SITE.contact}</a>
            {tr(
              ' with the address of the page. A photo that its owner asks to remove is taken down and replaced by a plain placeholder.',
              ' kèm địa chỉ trang. Ảnh được chủ sở hữu yêu cầu gỡ sẽ được gỡ và thay bằng khung trống.'
            )}
          </p>
        </>
      ),
    },
    {
      id: 'fonts',
      heading: tr('Fonts', 'Phông chữ'),
      body: (
        <>
          <ul>
            {FONTS.map((f) => (
              <li key={f.name}>
                {f.name}, {tr('by', 'của')} {f.by}: {f.licence}
              </li>
            ))}
          </ul>
          <p>
            {tr(
              'Both are free to use, including commercially, and are served from this site rather than from a font service.',
              'Cả hai đều được dùng miễn phí, kể cả cho mục đích thương mại, và được phục vụ từ chính trang này thay vì từ dịch vụ phông chữ.'
            )}
          </p>
        </>
      ),
    },
    {
      id: 'software',
      heading: tr('Software', 'Phần mềm'),
      body: (
        <ul>
          {SOFTWARE.map(([name, licence]) => (
            <li key={name}>
              {name}: {licence}
            </li>
          ))}
        </ul>
      ),
    },
    {
      id: 'about',
      heading: tr('About this project', 'Về dự án'),
      body: (
        <p>
          {tr(
            `${SITE.name} is a capstone project for the course COMP1682. It is not a company and has no commercial activity. Contact: `,
            `${SITE.name} là đồ án môn học COMP1682. Đây không phải doanh nghiệp và không có hoạt động thương mại. Liên hệ: `
          )}
          <a href={`mailto:${SITE.contact}`}>{SITE.contact}</a>.
        </p>
      ),
    },
  ];

  return (
    <LegalPage
      title={tr('Sources and credits', 'Nguồn và ghi công')}
      intro={
        <p>
          {tr(
            'Where the figures and photos on this site come from, who owns them, and how to ask for a correction or a removal.',
            'Số liệu và hình ảnh trên trang đến từ đâu, thuộc về ai, và cách yêu cầu sửa hoặc gỡ bỏ.'
          )}
        </p>
      }
      sections={sections}
    />
  );
}
