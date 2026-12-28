import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { siteConfig } from "@/lib/site-config";
import { Rich, Inline } from "./richtext";
import { uiStringsFor } from "@/lib/ui-strings";
import type { NativeRouteProps } from "./registry";
import type { PageSection, PageTable } from "@/lib/content";

// The four policy documents (privacy, terms, cookies, refund) share one
// reading layout: a single measured column of prose under the page's h1,
// the policy's own section order, the page's FAQ folded in and the approved
// closing links. A policy reads like the document it is — narrow column,
// no tool chrome beyond the site's header and footer.
export default function LegalDoc({ route, content, config }: NativeRouteProps) {
  const s = uiStringsFor(config.language);
  const faq = content.faq ?? [];
  return (
    <>
      <SiteHeader config={siteConfig} />
      <main id="main">
        <article className="wm-legal">
          <h1>{content.h1}</h1>
          {content.heroText ? <Rich text={content.heroText} className="wm-legal-lede" /> : null}
          {content.sections.map((sec) => (
            <LegalSection key={sec.id} sec={sec} />
          ))}
          {faq.length > 0 ? (
            <section className="wm-legal-faq" aria-labelledby="legal-faq-title">
              <h2 id="legal-faq-title">{s.faqTitle}</h2>
              <div className="wm-faq-list">
                {faq.map((f) => (
                  <details key={f.question} className="wm-faq-item">
                    <summary>{f.question}</summary>
                    <p className="wm-faq-a"><Inline text={f.answer} /></p>
                  </details>
                ))}
              </div>
            </section>
          ) : null}
          {content.ctas.length > 0 ? (
            <div className="wm-closing wm-closing-solo">
              <div className="wm-closing-actions">
                {content.ctas.map((c) => (
                  <a key={c.href} className={c.primary ? "wm-btn wm-primary" : "wm-cta-plain"} href={c.href}>
                    {c.label}
                  </a>
                ))}
              </div>
            </div>
          ) : null}
        </article>
      </main>
      <SiteFooter config={siteConfig} />
    </>
  );
}

function LegalSection({ sec }: { sec: PageSection }) {
  return (
    <section id={sec.id} className="wm-legal-sec">
      <h2>{sec.title}</h2>
      <Rich text={sec.body} className="wm-legal-body" />
      {sec.table ? <DataTable table={sec.table} /> : null}
      {sec.items && sec.items.length > 0 ? (
        <ul className="wm-legal-items">
          {sec.items.map((it) => (
            <li key={it.title}>
              <h3>{it.title}</h3>
              <Rich text={it.body} />
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}

function DataTable({ table }: { table: PageTable }) {
  return (
    <div className="ss-scroll">
      <table className="wm-table">
        {table.caption ? <caption>{table.caption}</caption> : null}
        <thead>
          <tr>
            {table.columns.map((col) => (
              <th key={col} scope="col">{col}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {table.rows.map((row, index) => (
            <tr key={index}>
              {row.cells.map((cell, i) => (
                <td key={i}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
