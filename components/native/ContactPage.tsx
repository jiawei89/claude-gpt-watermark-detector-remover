import type { ReactNode } from "react";
import { siteConfig } from "@/lib/site-config";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { Rich } from "./richtext";
import ContactForm from "./ContactForm";
import { uiStringsFor } from "@/lib/ui-strings";
import type { NativeRouteProps } from "./registry";
import type { PageSection } from "@/lib/content";

// Contact: the form sits where the eye lands, under the h1, with what to
// write about beside it; what we cannot help with follows below. The status
// line lives inside the form (contract: data-shipsite-status).

export default function ContactPage({ content, config }: NativeRouteProps) {
  const s = uiStringsFor(config.language);
  const [first, ...rest] = content.sections;
  return (
    <>
      <SiteHeader config={siteConfig} />
      <main id="main">
        <div className="wm-page-head">
          <h1>{content.h1}</h1>
          <Rich text={content.heroText} className="wm-lede" />
        </div>
        <div className="wm-shell">
          <div className="wm-sec-split wm-split-73 wm-contact-row">
            <ContactForm strings={s} />
            {first ? <ContactAside sec={first} /> : null}
          </div>
        </div>
        {rest.map((sec) => (
          <section key={sec.id} id={sec.id} className="wm-sec" aria-labelledby={`sec-${sec.id}`}>
            <h2 id={`sec-${sec.id}`}>{sec.title}</h2>
            <Rich text={sec.body} className="wm-sec-body" />
          </section>
        ))}
      </main>
      <SiteFooter config={siteConfig} />
    </>
  );
}

function ContactAside({ sec }: { sec: PageSection }): ReactNode {
  return (
    <section id={sec.id} className="wm-contact-aside" aria-labelledby={`sec-${sec.id}`}>
      <h2 id={`sec-${sec.id}`}>{sec.title}</h2>
      <Rich text={sec.body} />
      <ul className="wm-aside-list">
        {(sec.items ?? []).map((it) => (
          <li key={it.title}>
            <h3>{it.title}</h3>
            <Rich text={it.body} />
          </li>
        ))}
      </ul>
    </section>
  );
}
