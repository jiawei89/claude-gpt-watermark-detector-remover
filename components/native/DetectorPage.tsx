import type { ReactNode } from "react";
import { siteConfig } from "@/lib/site-config";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import Workbench from "./Workbench";
import { Rich, Inline } from "./richtext";
import { uiStringsFor, type UiStrings } from "@/lib/ui-strings";
import type { NativeRouteProps } from "./registry";
import type { Route, PageSection, PageTable } from "@/lib/content";

// Detector page: the scan tool first, then what it finds beside the
// three-step check, the limits, the FAQ and the action back into the tool.
// Sections render in content order; the finds/check pair shares one row.

const ctaTarget = (href: string, routePath: string) => (href === routePath ? "#tool" : href);

export default function DetectorPage({ route, content, config }: NativeRouteProps) {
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
          if (sec.id === "what-it-finds" && next?.id === "how-to-check") {
            return <FindsSplit key={sec.id} finds={sec} how={next} s={s} />;
          }
          if (sec.id === "how-to-check") return null;
          return <DetectorSection key={sec.id} sec={sec} s={s} />;
        })}
        <section className="wm-sec" aria-labelledby="detector-faq-title">
          <h2 id="detector-faq-title">{s.faqTitle}</h2>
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

function FindsSplit({
  finds,
  how,
  s,
}: {
  finds: PageSection;
  how: PageSection;
  s: UiStrings;
}): ReactNode {
  return (
    <section className="wm-sec" aria-labelledby={`sec-${finds.id}`}>
      <div className="wm-sec-split wm-split-73">
        <div id={finds.id}>
          <h2 id={`sec-${finds.id}`}>{finds.title}</h2>
          <Rich text={finds.body} className="wm-sec-body" />
          <ul className="wm-aside-list">
            {(finds.items ?? []).map((it) => (
              <li key={it.title}>
                <h3>{it.title}</h3>
                <Rich text={it.body} />
              </li>
            ))}
          </ul>
          {finds.table ? <DataTable table={finds.table} s={s} /> : null}
        </div>
        <div id={how.id}>
          <h2 id={`sec-${how.id}`}>{how.title}</h2>
          {how.body ? <Rich text={how.body} className="wm-sec-body" /> : null}
          <ol className="wm-steps">
            {(how.steps ?? []).map((st) => (
              <li key={st.title}>
                <h3>{st.title}</h3>
                <Rich text={st.body} />
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}

function DetectorSection({ sec, s }: { sec: PageSection; s: UiStrings }): ReactNode {
  return (
    <section id={sec.id} className="wm-sec" aria-labelledby={`sec-${sec.id}`}>
      <h2 id={`sec-${sec.id}`}>{sec.title}</h2>
      <Rich text={sec.body} className="wm-sec-body" />
      {sec.table ? <DataTable table={sec.table} s={s} /> : null}
      {(sec.steps ?? []).length > 0 ? (
        <ol className="wm-steps">
          {(sec.steps ?? []).map((st) => (
            <li key={st.title}>
              <h3>{st.title}</h3>
              <Rich text={st.body} />
            </li>
          ))}
        </ol>
      ) : null}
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

function DataTable({ table, s }: { table: PageTable; s: UiStrings }): ReactNode {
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
