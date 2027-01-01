import type { ReactNode } from "react";
import { siteConfig } from "@/lib/site-config";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import Workbench from "./Workbench";
import { Rich, Inline } from "./richtext";
import { uiStringsFor, type UiStrings } from "@/lib/ui-strings";
import type { NativeRouteProps } from "./registry";
import type { Route, PageSection } from "@/lib/content";

// Remover page: the cleaning tool first, then how removal works beside the
// export facts, the free/paid boundary, the FAQ and the action back into the
// tool. Sections render in content order.

const ctaTarget = (href: string, routePath: string) => (href === routePath ? "#tool" : href);

export default function RemoverPage({ route, content, config }: NativeRouteProps) {
  const s = uiStringsFor(config.language);
  return (
    <>
      <SiteHeader config={siteConfig} />
      <main id="main">
        <div className="wm-tool-hero">
          <div className="wm-hero-head">
            <h1>{content.h1}</h1>
          </div>
          <Workbench mode="remove" strings={s} />
          <div className="wm-hero-intro">
            <Rich text={content.heroText} />
            <div className="wm-intro-ctas">
              {content.ctas.map((c) => (
                <a
                  key={`${c.label}-${c.href}`}
                  className={c.primary ? "wm-btn wm-primary" : "wm-cta-plain"}
                  href={ctaTarget(c.href, route as unknown as string)}
                >
                  {c.label}
                </a>
              ))}
            </div>
          </div>
        </div>
        {content.sections.map((sec, i) => {
          const next = content.sections[i + 1];
          if (sec.id === "how-removal-works" && next?.id === "clean-text-export") {
            return <WorksSplit key={sec.id} works={sec} exp={next} />;
          }
          if (sec.id === "clean-text-export") return null;
          return <RemoverSection key={sec.id} sec={sec} />;
        })}
        <section className="wm-sec" aria-labelledby="remover-faq-title">
          <h2 id="remover-faq-title">{s.faqTitle}</h2>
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
          <div className="wm-closing wm-closing-solo">
            <p className="cap-crosslink">
              Working with video instead? <a href="/add-captions-video-free-no-watermark/">Add captions to a video — free, no watermark.</a>
            </p>
            <div className="wm-closing-actions">
              {content.ctas.map((c) => (
                <a
                  key={`${c.label}-${c.href}`}
                  className={c.primary ? "wm-btn wm-primary" : "wm-cta-plain"}
                  href={ctaTarget(c.href, route as unknown as string)}
                >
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

function WorksSplit({
  works,
  exp,
}: {
  works: PageSection;
  exp: PageSection;
}): ReactNode {
  return (
    <section className="wm-sec" aria-labelledby={`sec-${works.id}`}>
      <div className="wm-sec-split wm-split-73">
        <div id={works.id}>
          <h2 id={`sec-${works.id}`}>{works.title}</h2>
          <Rich text={works.body} className="wm-sec-body" />
          <ol className="wm-steps">
            {(works.steps ?? []).map((st) => (
              <li key={st.title}>
                <h3>{st.title}</h3>
                <Rich text={st.body} />
              </li>
            ))}
          </ol>
        </div>
        <div id={exp.id}>
          <h2 id={`sec-${exp.id}`}>{exp.title}</h2>
          <Rich text={exp.body} className="wm-sec-body" />
        </div>
      </div>
    </section>
  );
}

function RemoverSection({ sec }: { sec: PageSection }): ReactNode {
  return (
    <section id={sec.id} className="wm-sec" aria-labelledby={`sec-${sec.id}`}>
      <h2 id={`sec-${sec.id}`}>{sec.title}</h2>
      <Rich text={sec.body} className="wm-sec-body" />
      {(sec.items ?? []).length > 0 ? (
        <div className="wm-item-grid">
          {(sec.items ?? []).map((it) => (
            <div key={it.title} className="wm-item">
              <h3>{it.title}</h3>
              <Rich text={it.body} />
            </div>
          ))}
        </div>
      ) : null}
    </section>
  );
}
