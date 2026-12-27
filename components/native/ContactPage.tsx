import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { siteConfig } from "@/lib/site-config";
import { Rich } from "./richtext";
import ContactForm from "./ContactForm";
import { uiStringsFor } from "@/lib/ui-strings";
import type { NativeRouteProps } from "./registry";

// Contact: the form sits where the eye lands, under the h1; the two
// sections that help someone write a good message follow it. The status
// line lives inside the form (contract: data-shipsite-status).
export default function ContactPage({ route, content, config }: NativeRouteProps) {
  const s = uiStringsFor(config.language);
  return (
    <>
      <SiteHeader config={siteConfig} />
      <main id="main">
        <div className="wm-page-head">
          <h1>{content.h1}</h1>
          <Rich text={content.heroText} className="wm-lede" />
        </div>
        <div className="wm-shell">
          <ContactForm strings={s} />
        </div>
        {content.sections.map((sec) => (
          <section key={sec.id} id={sec.id} className="wm-sec" aria-labelledby={`sec-${sec.id}`}>
            <h2 id={`sec-${sec.id}`}>{sec.title}</h2>
            <Rich text={sec.body} className="wm-sec-body" />
            {sec.items && sec.items.length > 0 ? (
              <ul className="wm-aside-list">
                {sec.items.map((it) => (
                  <li key={it.title}>
                    <h3>{it.title}</h3>
                    <Rich text={it.body} />
                  </li>
                ))}
              </ul>
            ) : null}
          </section>
        ))}
        {content.ctas.length > 0 ? (
          <div className="wm-closing-actions">
            {content.ctas.map((c) => (
              <a key={c.href} className={c.primary ? "wm-btn wm-primary" : "wm-cta-plain"} href={c.href}>
                {c.label}
              </a>
            ))}
          </div>
        ) : null}
      </main>
      <SiteFooter config={siteConfig} />
    </>
  );
}
