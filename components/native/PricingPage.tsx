import type { ReactNode } from "react";
import { siteConfig } from "@/lib/site-config";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { Rich, Inline } from "./richtext";
import { uiStringsFor, type UiStrings } from "@/lib/ui-strings";
import { fmt } from "@/lib/fmt";
import type { NativeRouteProps } from "./registry";
import type { Route, PageSection, PageTable } from "@/lib/content";
import PricingLadder from "./PricingLadder";

// Pricing: the credit ladder, one comparison table, billing questions at the
// end. This launch sells nothing — no plan carries a buy control, and the
// checkout CTAs in the content stay unrendered while public sales are
// paused; the paid plans keep the magenta evidence bar as their mark.

export default function PricingPage({ route, content, config }: NativeRouteProps) {
  const s = uiStringsFor(config.language);
  const freeCtas = content.ctas.filter(
    (c) => (c as { action?: string }).action !== "checkout",
  );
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
        {freeCtas.length > 0 ? (
          <section className="wm-sec">
            <div className="wm-closing wm-closing-solo">
              <div className="wm-closing-actions">
                {freeCtas.map((c) => (
                  <a
                    key={`${c.label}-${c.href}`}
                    className={c.primary ? "wm-btn wm-primary" : "wm-cta-plain"}
                    href={c.href === (route as unknown as string) ? "#main" : c.href}
                  >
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

function PricingSection({
  sec,
  s,
  faq,
}: {
  sec: PageSection;
  s: UiStrings;
  faq: { question: string; answer: string }[];
}): ReactNode {
  if (sec.id === "plans") {
    return (
      <section id={sec.id} className="wm-sec" aria-labelledby={`sec-${sec.id}`}>
        <h2 id={`sec-${sec.id}`}>{sec.title}</h2>
        <Rich text={sec.body} className="wm-sec-body" />
        <PricingLadder items={sec.items ?? []} strings={s} />
        <p className="wm-fineprint">{s.pricingBuyNote}</p>
      </section>
    );
  }
  if (sec.id === "comparison") {
    return (
      <section id={sec.id} className="wm-sec" aria-labelledby={`sec-${sec.id}`}>
        <h2 id={`sec-${sec.id}`}>{sec.title}</h2>
        <Rich text={sec.body} className="wm-sec-body" />
        {sec.table ? <DataTable table={sec.table} s={s} /> : null}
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
              <p className="wm-faq-a">
                <Inline text={f.answer} />
              </p>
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
      {sec.table ? <DataTable table={sec.table} s={s} /> : null}
      {(sec.items ?? []).length > 0 ? (
        <ul className="wm-aside-list">
          {(sec.items ?? []).map((it) => (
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

function DataTable({ table, s }: { table: PageTable; s: UiStrings }): ReactNode {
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
          <time dateTime={table.lastCheckedAt}>
            {fmt(s.tableCheckedDate, { date: table.lastCheckedAt })}
          </time>
        </p>
      ) : null}
    </>
  );
}
