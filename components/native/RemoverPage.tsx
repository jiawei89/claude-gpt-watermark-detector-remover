import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { siteConfig } from "@/lib/site-config";
import Workbench from "./Workbench";
import { Rich, Inline } from "./richtext";
import { uiStringsFor, type UiStrings } from "@/lib/ui-strings";
import type { NativeRouteProps } from "./registry";
import type { PageSection } from "@/lib/content";

// Remover page: the pass-1/pass-2 cleaner with its own record table, then the
// limits, the FAQ and the closing action back into the tool above.

type RemoverTable = {
  columns?: string[];
  rows?: Array<{ cells?: string[] }>;
  caption?: string;
  lastCheckedAt?: string;
};

export default function RemoverPage({ content, config }: NativeRouteProps) {
  const s = uiStringsFor(config.language);
  const faq = content.faq ?? [];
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
                <a key={c.href} className={c.primary ? "wm-btn wm-primary" : "wm-cta-plain"} href={c.href}>
                  {c.label}
                </a>
              ))}
            </div>
          </div>
        </div>
        {content.sections.map((sec) => (
          <RemoverSection key={sec.id} sec={sec} s={s} faq={faq} />
        ))}
      </main>
      <SiteFooter config={siteConfig} />
    </>
  );
}

function RemoverSection({
  sec,
  s,
  faq,
}: {
  sec: PageSection;
  s: UiStrings;
  faq: Array<{ question: string; answer: string }>;
}) {
  if (sec.id === "how-removal-works") {
    const table = (sec as unknown as { table?: RemoverTable }).table;
    return (
      <section className="wm-sec">
        <h2>{sec.title}</h2>
        <Rich text={sec.body} className="wm-sec-body" />
        <ol className="wm-steps">
          {(sec.steps ?? []).map((st) => (
            <li key={st.title}>
              <h3>{st.title}</h3>
              <Rich text={st.body} />
            </li>
          ))}
        </ol>
        {table && table.rows ? (
          <>
            <div className="wm-table-wrap ss-scroll">
              <table className="wm-table">
                {table.caption ? <caption>{table.caption}</caption> : null}
                <thead>
                  <tr>
                    {(table.columns ?? []).map((c) => (
                      <th key={c} scope="col">{c}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {table.rows.map((r, i) => (
                    <tr key={i}>
                      {(r.cells ?? []).map((cell, j) => (
                        <td key={j}>{cell}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {table.lastCheckedAt ? (
              <p className="wm-table-note">
                Artifact record checked <time dateTime={table.lastCheckedAt}>{table.lastCheckedAt}</time>.
              </p>
            ) : null}
          </>
        ) : null}
      </section>
    );
  }
  if (sec.id === "limitations") {
    return (
      <section className="wm-sec">
        <h2>{sec.title}</h2>
        <Rich text={sec.body} className="wm-sec-body" />
        <div className="wm-item-grid">
          {(sec.items ?? []).map((it) => (
            <div key={it.title} className="wm-item">
              <h3>{it.title}</h3>
              <Rich text={it.body} />
            </div>
          ))}
        </div>
      </section>
    );
  }
  if (sec.id === "faq") {
    return (
      <section className="wm-sec">
        <h2>{sec.title}</h2>
        <Rich text={sec.body} className="wm-sec-body" />
        <div className="wm-faq-list">
          {faq.map((f) => (
            <details key={f.question} className="wm-faq-item">
              <summary>{f.question}</summary>
              <p className="wm-faq-a"><Inline text={f.answer} /></p>
            </details>
          ))}
        </div>
      </section>
    );
  }
  if (sec.id === "closing") {
    return (
      <section className="wm-sec">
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
            <a className="wm-btn wm-primary" href="#tool">{s.removeCta}</a>
          </div>
        </div>
      </section>
    );
  }
  return (
    <section className="wm-sec">
      <h2>{sec.title}</h2>
      <Rich text={sec.body} className="wm-sec-body" />
    </section>
  );
}
