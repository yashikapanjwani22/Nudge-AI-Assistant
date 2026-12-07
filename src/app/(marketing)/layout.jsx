import { SiteFooter, SiteHeader } from '@/components/marketing/site-chrome';

/** Public pages: fully static, prerendered at build time. */
export default function MarketingLayout({ children }) {
  return (
    <div className="flex flex-1 flex-col">
      <SiteHeader />
      <div className="flex-1">{children}</div>
      <SiteFooter />
    </div>
  );
}
