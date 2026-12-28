import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { siteConfig } from "@/lib/site-config";
import { Rich } from "./richtext";
import { uiStringsFor } from "@/lib/ui-strings";
import type { NativeRouteProps } from "./registry";

// About: who is behind the tool and what it will not claim. The drawing
// puts the method prose beside the limit cards in one row, and the page
// ends on who runs it — with the contact link inside that sentence.
export default function AboutPage({ route, content, config }: NativeRouteProps) {
  uiStringsFor(config.language);
  const [method, limits, who] = content.sections;
  return (
    <>
      <SiteHeader config={siteConfig} />
      <main id="main">
        <div className="wm-page-head">
          <h1>{content.h1}</h1>
          <Rich text={content.heroText} className="wm-lede" />
        </div>
        <div className="wm-shell">
          <div className="wm-split wm-sec">
            <section id={method?.id ?? "how-a-result-is-made"} aria-labelledby="sec-about-0">
              <h2 id="sec-about-0">{method?.title}</h2>
              <Rich text={method?.body ?? ""} className="wm-sec-body" />
            </section>
            <aside>
              <section id={limits?.id ?? "what-it-does-not-do"} aria-labelledby="sec-about-1">
                <h2 id="sec-about-1">{limits?.title}</h2>
                {limits?.body ? <p className="wm-sec-body">{limits.body}</p> : null}
                {limits?.items && limits.items.length > 0 ? (
                  <ul className="wm-item-grid">
                    {limits.items.map((it) => (
                      <li key={it.title} className="wm-item">
                        <h3>{it.title}</h3>
                        <Rich text={it.body} />
                      </li>
                    ))}
                  </ul>
                ) : null}
              </section>
            </aside>
          </div>
          {who ? (
            <section id={who.id} className="wm-sec" aria-labelledby="sec-about-2">
              <h2 id="sec-about-2">{who.title}</h2>
              <Rich text={who.body} className="wm-sec-body" />
            </section>
          ) : null}
        </div>
      </main>
      <SiteFooter config={siteConfig} />
    </>
  );
}
