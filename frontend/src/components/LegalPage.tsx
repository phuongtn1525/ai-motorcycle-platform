import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { formatDate } from '@/lib/motoData';
import { tr } from '@/lib/i18n';
import { usePageTitle } from '@/lib/usePageTitle';
import { SITE } from '@/lib/site';

// Shared layout of the privacy, terms and credits pages: a reading page in the price-guide
// style (serif title, hairline rules, one column at a comfortable measure) with a short list
// of its sections, so a reader can jump to the part they came for.

export type LegalSection = { id: string; heading: string; body: ReactNode };

export default function LegalPage({ title, intro, sections }: { title: string; intro: ReactNode; sections: LegalSection[] }) {
  usePageTitle(title);
  return (
    <div className="max-w-[1280px] mx-auto px-4 md:px-8 pt-10 md:pt-14 pb-8">
      <div className="max-w-[68ch]">
        <h1 className="font-serif text-3xl md:text-4xl font-semibold text-primary">{title}</h1>
        <p className="label mt-2 num">
          {tr('Last updated', 'Cập nhật lần cuối')} {formatDate(SITE.legalUpdated)}
        </p>
        <div className="mt-6 text-[15px] leading-relaxed text-primary space-y-4">{intro}</div>

        <nav aria-label={tr('On this page', 'Trên trang này')} className="mt-8 border-y border-surface-border py-4">
          <p className="label mb-2">{tr('On this page', 'Trên trang này')}</p>
          <ol className="grid sm:grid-cols-2 gap-x-6 gap-y-1.5 text-sm">
            {sections.map((s) => (
              <li key={s.id}>
                <a href={`#${s.id}`} className="text-accent hover:underline underline-offset-4">
                  {s.heading}
                </a>
              </li>
            ))}
          </ol>
        </nav>

        {sections.map((s) => (
          <section key={s.id} id={s.id} className="scroll-mt-24 pt-10">
            <h2 className="font-serif text-xl md:text-2xl font-semibold text-primary">{s.heading}</h2>
            <div className="mt-3 text-[15px] leading-relaxed text-primary space-y-3 [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:space-y-1.5 [&_a]:text-accent [&_a]:underline [&_a]:underline-offset-2">
              {s.body}
            </div>
          </section>
        ))}

        <p className="mt-12 pt-6 border-t border-surface-border text-sm text-on-surface-variant">
          {tr('Questions about this page: ', 'Thắc mắc về trang này: ')}
          <a href={`mailto:${SITE.contact}`} className="text-accent underline underline-offset-2">{SITE.contact}</a>
          {' · '}
          <Link to="/privacy" className="hover:text-primary">{tr('Privacy', 'Quyền riêng tư')}</Link>
          {' · '}
          <Link to="/terms" className="hover:text-primary">{tr('Terms of use', 'Điều khoản sử dụng')}</Link>
          {' · '}
          <Link to="/credits" className="hover:text-primary">{tr('Sources and credits', 'Nguồn và ghi công')}</Link>
        </p>
      </div>
    </div>
  );
}
