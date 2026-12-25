import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { siteConfig } from "@/lib/site-config";
import { Rich } from "./richtext";
import { uiStringsFor, type UiStrings } from "@/lib/ui-strings";
import { fmt } from "@/lib/fmt";
import type { NativeRouteProps } from "./registry";
import type { PageSection, PageTable } from "@/lib/content";

// Pricing: tiers side by side, one comparison table, billing questions at
// the end. This launch sells nothing — no plan carries a buy control; the
// paid plans keep the magenta evidence bar as their mark and the page's
// only actions are the approved links into the free tool.
export default function PricingPage({ route, content, config }: NativeRouteProps) {
  const s = uiStringsFor(config.language);
  return (
    <>
      <SiteHeader config={siteConfig} />
      <main id="main">
        <div className="wm-page-head">
          <h1>{content.h1}</h1>
          <Rich text={content.heroText} className="wm-lede" />
        </div>
        {content.sections.map((sec) => (
          <PricingSection key={sec.id} sec={sec} s={s} faq={content.faq ?? []} />
        ))}
        {content.ctas.length > 0 ? (
          <section className="wm-sec">
            <div className="wm-closing-actions">
              {content.ctas.map((c) => (
                <a key={c.href} className={c.primary ? "wm-btn wm-primary" : "wm-cta-plain"} href={c.href}>
                  {c.label}
                </a>
              ))}
            </div>
          </section>
        ) : null}
      </main>
      <SiteFooter config={siteConfig} />
    </>
  );
}

function PricingSection({
  sec,
  s,
  faq,
}: {
  sec: PageSection;
  s: UiStrings;
  faq: { question: string; answer: string }[];
}) {
  if (sec.id === "plans") {
    return (
      <section id={sec.id} className="wm-sec" aria-labelledby={`sec-${sec.id}`}>
        <h2 id={`sec-${sec.id}`}>{sec.title}</h2>
        <div className="wm-plan-grid">
          {(sec.items ?? []).map((item) => (
            <article key={item.title} className={/free/i.test(item.title) ? "wm-plan-card" : "wm-plan-card paid"}>
              <h3>{item.title}</h3>
              <Rich text={item.body} className="wm-plan-body" />
            </article>
          ))}
        </div>
        <p className="wm-fineprint">{s.pricingBuyNote}</p>
      </section>
    );
  }
  if (sec.id === "comparison") {
    return (
      <section id={sec.id} className="wm-sec" aria-labelledby={`sec-${sec.id}`}>
        <h2 id={`sec-${sec.id}`}>{sec.title}</h2>
        <Rich text={sec.body} className="wm-sec-body" />
        {sec.table ? <DataTable table={sec.table} /> : null}
      </section>
    );
  }
  if (sec.id === "faq") {
    return (
      <section id={sec.id} className="wm-sec" aria-labelledby={`sec-${sec.id}`}>
        <h2 id={`sec-${sec.id}`}>{sec.title}</h2>
        <Rich text={sec.body} className="wm-sec-body" />
        <div className="wm-faq-list">
          {faq.map((f) => (
            <details key={f.question} className="wm-faq-item">
              <summary>{f.question}</summary>
              <p className="wm-faq-a">{f.answer}</p>
            </details>
          ))}
        </div>
      </section>
    );
  }
  return (
    <section id={sec.id} className="wm-sec" aria-labelledby={`sec-${sec.id}`}>
      <h2 id={`sec-${sec.id}`}>{sec.title}</h2>
      <Rich text={sec.body} className="wm-sec-body" />
      {sec.table ? <DataTable table={sec.table} /> : null}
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
  );
}

function DataTable({ table }: { table: PageTable }) {
  return (
    <>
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
      {table.lastCheckedAt ? (
        <p className="wm-table-date">
          <time dateTime={table.lastCheckedAt}>{fmt(uiStringsForEn().tableCheckedDate, { date: table.lastCheckedAt })}</time>
        </p>
      ) : null}
    </>
  );
}

function uiStringsForEn() {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  return uiStringsFor("en");
}
