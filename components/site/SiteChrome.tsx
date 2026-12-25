import Link from "next/link";
import { normalizeRoutePath, siteConfig } from "@/lib/site-config";
import { uiStringsFor } from "@/lib/ui-strings";
import { SiteEvents } from "@/components/SiteEvents";
import { AccountArea } from "@/components/AccountArea";

// The site's own chrome. The brand mark is the config's logo file (the
// three-bar watermark signature), the nav renders config.nav with
// aria-current, every word comes from ui-strings by key. Server components —
// only SiteEvents and AccountArea are client islands. The phone menu is a
// <details> element, so it works before hydration. This launch is free-first:
// AccountArea sits at the header's right end (list layout inside the phone
// menu); with no Google client bound yet it renders the pending sign-in
// disabled and readable, and becomes the real control when the platform
// binds the bridge pair.

export function SiteHeader({ currentPath }: { currentPath?: string }) {
  const s = uiStringsFor(siteConfig.language);
  const current = currentPath ? normalizeRoutePath(currentPath) : null;
  return (
    <header className="wm-header">
      <a className="wm-skip" href="#main">{s.skipToContent}</a>
      <div className="wm-shell wm-header-row">
        <Link className="wm-brand" href="/" aria-label={`${siteConfig.brandName} — home`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={siteConfig.brandLogo ?? "/brand/logo.svg"} width={30} height={30} alt="" className="wm-brand-mark" />
          <span className="wm-brand-name">{siteConfig.brandName}</span>
        </Link>
        <nav className="wm-nav" aria-label="Main">
          {siteConfig.nav.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              aria-current={current !== null && normalizeRoutePath(item.href) === current ? "page" : undefined}
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="wm-header-end">
          <Link className="wm-btn wm-primary wm-header-cta" href="/#tool">{s.headerCta}</Link>
          <span className="wm-account-desk">
            <AccountArea />
          </span>
          <details className="wm-menu-wrap">
            <summary className="wm-menu-btn">
              <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true" focusable="false">
                <path d="M2.5 5h15M2.5 10h15M2.5 15h15" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
              </svg>
              <span>{s.menuLabel}</span>
            </summary>
            <div className="wm-menu-sheet">
              {siteConfig.nav.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={current !== null && normalizeRoutePath(item.href) === current ? "page" : undefined}
                >
                  {item.label}
                </Link>
              ))}
              <div className="wm-account-mob">
                <AccountArea layout="list" />
              </div>
            </div>
          </details>
        </div>
      </div>
    </header>
  );
}

export function SiteFooter() {
  const s = uiStringsFor(siteConfig.language);
  const groups = siteConfig.footerGroups ?? [];
  return (
    <footer className="wm-footer">
      <div className="wm-shell wm-footer-row">
        <div className="wm-footer-brand">
          <div className="wm-brand wm-brand-footer">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={siteConfig.brandLogo ?? "/brand/logo.svg"} width={26} height={26} alt="" className="wm-brand-mark" />
            <span className="wm-brand-name">{siteConfig.brandName}</span>
          </div>
          <p className="wm-footer-tag">{s.footerTag}</p>
        </div>
        {groups.map((group) => (
          <nav key={group.title} className="wm-footer-group" aria-label={group.title}>
            <h2 className="wm-footer-head">{group.title}</h2>
            <ul>
              {group.links.map((link) => (
                <li key={link.href}>
                  <Link href={link.href}>{link.label}</Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      {siteConfig.footerNote ? (
        <div className="wm-shell wm-footer-note">{siteConfig.footerNote}</div>
      ) : null}
      <SiteEvents />
    </footer>
  );
}
