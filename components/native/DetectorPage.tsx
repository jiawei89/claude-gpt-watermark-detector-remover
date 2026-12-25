import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { siteConfig } from "@/lib/site-config";
import Workbench from "./Workbench";
import { Rich, Inline } from "./richtext";
import { uiStringsFor, type UiStrings } from "@/lib/ui-strings";
import type { NativeRouteProps } from "./registry";
import type { PageSection } from "@/lib/content";

// Detector page: one scope, one column. The check runs on this device, so the
// page keeps everything above the fold and answers "what does it find" below.

export default function DetectorPage({ content, config }: NativeRouteProps) {
  const s = uiStringsFor(config.language);
  // The closing section (its action links back to #tool) is the page's last
  // section, after the FAQ, so a visitor convinced by the page starts there.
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
          <Workbench mode="detect" strings={s} />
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
          <DetectorSection key={sec.id} sec={sec} s={s} />
        ))}
        <section className="wm-sec" aria-labelledby="detector-faq-title">
          <h2 id="detector-faq-title">{s.faqTitle}</h2>
          <div className="wm-faq-list">
            {(content.faq ?? []).map((f) => (
              <details key={f.question} className="wm-faq-item">
                <summary>{f.question}</summary>
                <p className="wm-faq-a"><Inline text={f.answer} /></p>
              </details>
            ))}
          </div>
        </section>
        {closing ? <DetectorSection key={closing.id} sec={closing} s={s} /> : null}
      </main>
      <SiteFooter config={siteConfig} />
    </>
  );
}

function DetectorSection({ sec, s }: { sec: PageSection; s: UiStrings }) {
  if (sec.id === "detection-signals") {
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
  if (sec.id === "limitations") {
    return (
      <section className="wm-sec" id={sec.id}>
        <h2>{sec.title}</h2>
        <Rich text={sec.body} className="wm-sec-body" />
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
  if (sec.id === "start") {
    return (
      <section className="wm-sec" id={sec.id}>
        <div className="wm-closing">
          <h2>{sec.title}</h2>
          <Rich text={sec.body} className="wm-sec-body" />
          <ul className="wm-aside-list">
            {(sec.items ?? []).map((it) => (
              <li key={it.title}>
                <h3>{it.title}</h3>
                <Rich text={it.body} />
              </li>
            ))}
          </ul>
          <div className="wm-closing-actions">
            <a className="wm-btn wm-primary" href="#tool">{s.toolOnThisPage}</a>
          </div>
        </div>
      </section>
    );
  }
  return (
    <section className="wm-sec" id={sec.id}>
      <h2>{sec.title}</h2>
      <Rich text={sec.body} className="wm-sec-body" />
    </section>
  );
}
