import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { siteConfig } from "@/lib/site-config";
import { Rich, Inline } from "./richtext";
import { uiStringsFor } from "@/lib/ui-strings";
import type { NativeRouteProps } from "./registry";
import type { PageSection } from "@/lib/content";

// Watermark Algorithm Updates guide: a content page in the detector family —
// same header, footer, hero head and section components, no tool of its own.
// Every section splits prose and its aside items, like the detector's split
// sections, so no screen is a single bare text column.

function GuideSection({ sec }: { sec: PageSection }) {
  return (
    <section className="wm-sec" id={sec.id}>
      <div className="wm-sec-split">
        <div>
          <h2>{sec.title}</h2>
          <Rich text={sec.body} className="wm-sec-body" />
        </div>
        <ul className="wm-aside-list">
          {(sec.items ?? []).map((it) => (
            <li key={it.title}>
              <h3>{it.title}</h3>
              <Rich text={it.body} />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export default function WatermarkUpdatesPage({ content }: NativeRouteProps) {
  const s = uiStringsFor(siteConfig.language);
  const closing = content.sections.find((sec) => sec.id === "start");
  const sections = content.sections.filter((sec) => sec.id !== "start");
  return (
    <>
      <SiteHeader config={siteConfig} />
      <main id="main">
        <div className="wm-tool-hero">
          <div className="wm-hero-head">
            <h1>{content.h1}</h1>
          </div>
          <div className="wm-hero-intro">
            <Rich text={content.heroText} />
            <div className="wm-intro-ctas">
              {content.ctas.map((c) => (
                <a key={c.href} className={c.primary ? "wm-btn wm-primary" : "wm-cta-plain"} href={c.href}>
                  {c.label}
                </a>
              ))}
            </div>
          </div>
        </div>
        {sections.map((sec) => (
          <GuideSection key={sec.id} sec={sec} />
        ))}
        <section className="wm-sec" aria-labelledby="wm-updates-faq-title">
          <h2 id="wm-updates-faq-title">{s.faqTitle}</h2>
          <div className="wm-faq-list">
            {(content.faq ?? []).map((f) => (
              <details key={f.question} className="wm-faq-item">
                <summary>{f.question}</summary>
                <p className="wm-faq-a">
                  <Inline text={f.answer} />
                </p>
              </details>
            ))}
          </div>
        </section>
        {closing ? (
          <section className="wm-sec" id={closing.id}>
            <div className="wm-closing">
              <h2>{closing.title}</h2>
              <Rich text={closing.body} className="wm-sec-body" />
              <ul className="wm-aside-list">
                {(closing.items ?? []).map((it) => (
                  <li key={it.title}>
                    <h3>{it.title}</h3>
                    <Rich text={it.body} />
                  </li>
                ))}
              </ul>
              <div className="wm-closing-actions">
                {content.ctas.map((c) => (
                  <a key={c.href} className={c.primary ? "wm-btn wm-primary" : "wm-cta-plain"} href={c.href}>
                    {c.label}
                  </a>
                ))}
              </div>
            </div>
          </section>
        ) : null}
      </main>
      <SiteFooter config={siteConfig} />
    </>
  );
}
