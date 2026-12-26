import { Fragment } from "react";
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

type RemoverSample = {
  beforeLabel?: string;
  before?: string;
  afterLabel?: string;
  after?: string;
};

const ZWSP = "\u200b";

// The site's signature: the invisible characters rendered visibly, in the
// accent colour, exactly where they sit in the real text.
function SampleText({ text }: { text: string }) {
  const parts = text.split(ZWSP);
  return (
    <>
      {parts.map((part, i) => (
        <Fragment key={i}>
          {i > 0 ? (
            <mark className="wm-inv-mark" title="U+200B — zero-width space, invisible in the real text">
              U+200B
            </mark>
          ) : null}
          {part}
        </Fragment>
      ))}
    </>
  );
}

function StripTable({ table }: { table?: RemoverTable }) {
  if (!table?.rows?.length) return null;
  return (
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
  );
}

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
  if (sec.id === "worked-example") {
    const extra = sec as unknown as { table?: RemoverTable; sample?: RemoverSample; note?: string };
    return (
      <section className="wm-sec" id="how-removal-works">
        <h2>{sec.title}</h2>
        <Rich text={sec.body} className="wm-sec-body" />
        <figure className="wm-sample">
          <figcaption>{extra.sample?.beforeLabel}</figcaption>
          <pre className="wm-sample-pre">
            <SampleText text={extra.sample?.before ?? ""} />
          </pre>
        </figure>
        <StripTable table={extra.table} />
        <figure className="wm-sample">
          <figcaption>{extra.sample?.afterLabel}</figcaption>
          <pre className="wm-sample-pre">{extra.sample?.after}</pre>
        </figure>
        {extra.note ? <Rich text={extra.note} className="wm-sec-body" /> : null}
        <ol className="wm-steps">
          {(sec.steps ?? []).map((st) => (
            <li key={st.title}>
              <h3>{st.title}</h3>
              <Rich text={st.body} />
            </li>
          ))}
        </ol>
      </section>
    );
  }
  if (sec.id === "strip-record") {
    const extra = sec as unknown as { table?: RemoverTable };
    return (
      <section className="wm-sec">
        <h2>{sec.title}</h2>
        <Rich text={sec.body} className="wm-sec-body" />
        <StripTable table={extra.table} />
        {extra.table?.lastCheckedAt ? (
          <p className="wm-table-note">
            Artifact record checked <time dateTime={extra.table.lastCheckedAt}>{extra.table.lastCheckedAt}</time>.
          </p>
        ) : null}
      </section>
    );
  }
  if (sec.id === "still-flagged") {
    return (
      <section className="wm-sec" id="limitations">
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
      <section className="wm-sec" id="faq">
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
      <section className="wm-sec" id="closing">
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
