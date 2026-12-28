import type { ReactNode } from "react";
import { siteConfig } from "@/lib/site-config";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { Rich, Inline } from "./richtext";
import { uiStringsFor, type UiStrings } from "@/lib/ui-strings";
import type { NativeRouteProps } from "./registry";
import type { PageSection, PageTable } from "@/lib/content";

// Watermark Algorithm Updates guide: a content page in the detector family —
// same header, footer and section components, no tool of its own. The status
// table leads as data; the artifact families sit beside the abstract
// reveal-strip figure; the page ends with the action into the detector.

export default function WatermarkUpdatesPage({ content, config }: NativeRouteProps) {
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
          <GuideSection key={sec.id} sec={sec} s={s} />
        ))}
        <section className="wm-sec" aria-labelledby="updates-faq-title">
          <h2 id="updates-faq-title">{s.faqTitle}</h2>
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
            <div className="wm-closing-actions">
              {content.ctas.map((c) => (
                <a
                  key={`${c.label}-${c.href}`}
                  className={c.primary ? "wm-btn wm-primary" : "wm-cta-plain"}
                  href={c.href}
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

function GuideSection({ sec, s }: { sec: PageSection; s: UiStrings }): ReactNode {
  if (sec.id === "checker-status") {
    return (
      <section id={sec.id} className="wm-sec" aria-labelledby={`sec-${sec.id}`}>
        <h2 id={`sec-${sec.id}`}>{sec.title}</h2>
        <Rich text={sec.body} className="wm-sec-body" />
        {sec.table ? <StatusTable table={sec.table} s={s} /> : null}
      </section>
    );
  }
  if (sec.id === "artifact-families") {
    return (
      <section id={sec.id} className="wm-sec" aria-labelledby={`sec-${sec.id}`}>
        <div className="wm-sec-split wm-split-82">
          <div>
            <h2 id={`sec-${sec.id}`}>{sec.title}</h2>
            <Rich text={sec.body} className="wm-sec-body" />
            <ul className="wm-aside-list">
              {(sec.items ?? []).map((it) => (
                <li key={it.title}>
                  <h3>{it.title}</h3>
                  <Rich text={it.body} />
                </li>
              ))}
            </ul>
          </div>
          <RevealStrip s={s} />
        </div>
      </section>
    );
  }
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

function StatusTable({ table, s }: { table: PageTable; s: UiStrings }): ReactNode {
  return (
    <>
      <div className="wm-table-wrap ss-scroll">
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
                  <td key={i}>
                    {i === 0 && row.sourceUrl ? (
                      <a href={row.sourceUrl} rel="noopener noreferrer">{cell}</a>
                    ) : (
                      cell
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {table.lastCheckedAt ? (
        <p className="wm-table-note">
          {s.recordChecked} <time dateTime={table.lastCheckedAt}>{table.lastCheckedAt}</time>.
        </p>
      ) : null}
    </>
  );
}

// The abstract reveal strip: neutral word bars, and the magenta slivers
// marking where invisible characters sit in a line. Drawn in code — it shows
// the reveal idea, not a result.
function RevealStrip({ s }: { s: UiStrings }): ReactNode {
  const bars: Array<{ w: number; mark: boolean }> = [
    { w: 64, mark: false },
    { w: 44, mark: true },
    { w: 78, mark: false },
    { w: 58, mark: false },
    { w: 88, mark: false },
    { w: 40, mark: true },
    { w: 70, mark: false },
    { w: 52, mark: false },
    { w: 82, mark: true },
    { w: 60, mark: false },
    { w: 46, mark: false },
    { w: 74, mark: false },
  ];
  return (
    <figure className="wm-figure wm-figure-strip">
      <p className="wm-strip" aria-hidden="true">
        {bars.map((b, i) => (
          <span key={i} className="wm-strip-slot">
            {b.mark ? <span className="mark-sliver" /> : null}
            <span className="wm-strip-bar" style={{ width: b.w }} />
          </span>
        ))}
      </p>
      <figcaption>{s.revealCaption}</figcaption>
    </figure>
  );
}
