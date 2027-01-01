import type { ReactNode } from "react";
import { siteConfig } from "@/lib/site-config";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { Rich, Inline } from "./richtext";
import { uiStringsFor, type UiStrings } from "@/lib/ui-strings";
import Workbench from "./Workbench";
import type { NativeRouteProps } from "./registry";
import type { PageSection, PageTable } from "@/lib/content";

// Watermark Algorithm Updates: the checker-status page, now carrying the
// detector itself. One short hint after the H1, then the tool (the same
// on-device Workbench the detector page uses, mode "detect"), then the
// sections in reading order: the Q&A, why a local scan finds role tags and
// markup exactly (with the worked example), the current answer with the
// status table, and the sourced-rows policy. Status facts are stated once,
// in "The current answer on Anthropic's checker".

export default function WatermarkUpdatesPage({ content, config }: NativeRouteProps) {
  const s = uiStringsFor(config.language);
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
          </div>
        </div>
        {content.sections.map((sec) => (
          <GuideSection key={sec.id} sec={sec} s={s} />
        ))}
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
  if (sec.id === "checker-questions") {
    return (
      <section id={sec.id} className="wm-sec" aria-labelledby={`sec-${sec.id}`}>
        <h2 id={`sec-${sec.id}`}>{sec.title}</h2>
        <Rich text={sec.body} className="wm-sec-body" />
        <div className="wm-faq-list">
          {(sec.items ?? []).map((it) => (
            <details key={it.title} className="wm-faq-item">
              <summary>{it.title}</summary>
              <p className="wm-faq-a">
                <Inline text={it.body} />
              </p>
            </details>
          ))}
        </div>
      </section>
    );
  }
  if (sec.id === "artifact-families") {
    return (
      <section id={sec.id} className="wm-sec" aria-labelledby={`sec-${sec.id}`}>
        <h2 id={`sec-${sec.id}`}>{sec.title}</h2>
        <Rich text={sec.body} className="wm-sec-body" />
        {sec.table ? <StatusTable table={sec.table} s={s} /> : null}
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
  return (
    <section id={sec.id} className="wm-sec" aria-labelledby={`sec-${sec.id}`}>
      <h2 id={`sec-${sec.id}`}>{sec.title}</h2>
      <Rich text={sec.body} className="wm-sec-body" />
      {sec.table ? <StatusTable table={sec.table} s={s} /> : null}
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
