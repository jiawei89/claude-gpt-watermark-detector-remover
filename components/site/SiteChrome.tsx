"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { normalizeRoutePath, type SiteConfig } from "@/lib/site-config";
import { uiStringsFor } from "@/lib/ui-strings";
import { SiteEvents } from "@/components/SiteEvents";

// The site's own chrome. The brand mark is the config's logo file (the
// three-bar watermark signature), the nav renders config.nav with
// aria-current from usePathname, every word comes from ui-strings by key.
// The phone menu is a <details> element, so it works before hydration.
// This launch is free-first: no account area at all — free use needs no
// account; sign-in and checkout return with the paid plan.

export function SiteHeader({ config, currentPath }: { config: SiteConfig; currentPath?: string }) {
  const s = uiStringsFor(config.language);
  const pathname = usePathname();
  const current = normalizeRoutePath(currentPath ?? pathname ?? "/");
  return (
    <header className="wm-header">
      <a className="wm-skip" href="#main">{s.skipToContent}</a>
      <div className="wm-shell wm-header-row">
        <Link className="wm-brand" href="/" aria-label={`${config.brandName} — home`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={config.brandLogo ?? "/brand/logo.svg"} width={30} height={30} alt="" className="brand-logo wm-brand-mark" />
          <span className="wm-brand-name">{config.brandShort ?? config.brandName}</span>
        </Link>
        <nav className="wm-nav" aria-label="Main">
          {config.nav.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              aria-current={normalizeRoutePath(item.href) === current ? "page" : undefined}
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="wm-header-end">
          <Link className="wm-btn wm-primary wm-header-cta" href="/remover/">{s.headerCta}</Link>
          <details className="wm-menu-wrap">
            <summary className="wm-menu-btn">
              <svg viewBox="0 0 20 20" width={18} height={18} aria-hidden="true" focusable="false">
                <path d="M2.5 5h15M2.5 10h15M2.5 15h15" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
              </svg>
              <span>{s.menuLabel}</span>
            </summary>
            <div className="wm-menu-sheet">
              {config.nav.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={normalizeRoutePath(item.href) === current ? "page" : undefined}
                >
                  {item.label}
                </Link>
              ))}
            </div>
          </details>
        </div>
      </div>
    </header>
  );
}

export function SiteFooter({ config }: { config: SiteConfig }) {
  const s = uiStringsFor(config.language);
  const groups = config.footerGroups ?? [];
  return (
    <footer className="wm-footer">
      <div className="wm-shell wm-footer-row">
        <div className="wm-footer-brand">
          <div className="wm-brand wm-brand-footer">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={config.brandLogo ?? "/brand/logo.svg"} width={26} height={26} alt="" className="brand-logo wm-brand-mark" />
            <span className="wm-brand-name">{config.brandName}</span>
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
      {config.footerNote ? (
        <div className="wm-shell wm-footer-note">{config.footerNote}</div>
      ) : null}
      <SiteEvents />
    </footer>
  );
}
