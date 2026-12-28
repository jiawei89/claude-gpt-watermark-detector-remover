import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { siteConfig } from "@/lib/site-config";
import { Rich, Inline } from "./richtext";
import { uiStringsFor } from "@/lib/ui-strings";
import type { NativeRouteProps } from "./registry";
import type { PageSection } from "@/lib/content";

// About page: a content page in the detector family — the same header,
// footer, hero head and section components as the watermark-updates guide.
// Its sections are prose only (no aside items), so each renders its body at
// the site's own 72ch measure; the FAQ and closing reuse the shared FAQ and
// closing blocks. No tool, no new look.

function ProseSection({ sec }: { sec: PageSection }) {
  return (
    <section className="wm-sec" id={sec.id}>
      <h2>{sec.title}</h2>
      <Rich text={sec.body} className="wm-sec-body" />
    </section>
  );
}

export default function AboutPage({ content }: NativeRouteProps) {
  const s = uiStringsFor(siteConfig.language);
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
        {(content.sections ?? []).map((sec) => (
          <ProseSection key={sec.id} sec={sec} />
        ))}
        <section className="wm-sec" aria-labelledby="wm-about-faq-title">
          <h2 id="wm-about-faq-title">{s.faqTitle}</h2>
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
        <section className="wm-sec">
          <div className="wm-closing">
            <div className="wm-closing-actions">
              {content.ctas.map((c) => (
                <a key={c.href} className={c.primary ? "wm-btn wm-primary" : "wm-cta-plain"} href={c.href}>
                  {c.label}
                </a>
              ))}
            </div>
          </div>
        </section>
      </main>
      <SiteFooter config={siteConfig} />
    </>
  );
}
