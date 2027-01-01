import type { ReactNode } from "react";
import { siteConfig } from "@/lib/site-config";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import Workbench from "./Workbench";
import { Rich, Inline } from "./richtext";
import { uiStringsFor, type UiStrings } from "@/lib/ui-strings";
import { detectArtifacts } from "@/lib/watermark";
import { SAMPLE_TEXT } from "@/lib/sample-text";
import type { NativeRouteProps } from "./registry";
import type { Route, PageSection } from "@/lib/content";

// Home: the comp's first screen — one compact headline over the workbench
// card — then the intro line with its two CTAs, the approved sections in
// content order (tool, how it works, FAQ, closing) and the closing action
// back into the tool. The marks figure is drawn from the real detection of
// the sample the tool loads.

const ctaTarget = (href: string, routePath: string) => (href === routePath ? "#tool" : href);

export default function HomePage({ route, content, config }: NativeRouteProps) {
  const s = uiStringsFor(config.language);
  return (
    <>
      <SiteHeader config={siteConfig} />
      <main id="main">
        <div className="wm-tool-hero">
          <div className="wm-hero-head">
            <h1>{content.h1}</h1>
          </div>
          <Workbench mode="home" strings={s} />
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
            {content.heroJump ? <p><Inline text={content.heroJump} /></p> : null}
          </div>
        </div>
        {content.sections.map((sec) => (
          <HomeSection
            key={sec.id}
            sec={sec}
            s={s}
            route={route}
            faq={content.faq ?? []}
            ctas={content.ctas}
          />
        ))}
      </main>
      <SiteFooter config={siteConfig} />
    </>
  );
}

function HomeSection({
  sec,
  s,
  route,
  faq,
  ctas,
}: {
  sec: PageSection;
  s: UiStrings;
  route: Route;
  faq: Array<{ question: string; answer: string }>;
  ctas: Array<{ label: string; href: string; primary?: boolean }>;
}): ReactNode {
  if (sec.id === "tool") {
    return (
      <section id="tool-guide" className="wm-sec" aria-labelledby={`sec-${sec.id}`}>
        <div className="wm-sec-split">
          <div>
            <h2 id={`sec-${sec.id}`}>{sec.title}</h2>
            <Rich text={sec.body} className="wm-sec-body" />
            <div className="wm-item-grid">
              {(sec.items ?? []).map((it) => (
                <div key={it.title} className="wm-item">
                  <h3>{it.title}</h3>
                  <Rich text={it.body} />
                </div>
              ))}
            </div>
          </div>
          <MarksFigure s={s} />
        </div>
      </section>
    );
  }
  if (sec.id === "how-it-works") {
    return (
      <section id={sec.id} className="wm-sec" aria-labelledby={`sec-${sec.id}`}>
        <h2 id={`sec-${sec.id}`}>{sec.title}</h2>
        <Rich text={sec.body} className="wm-sec-body" />
        <ol className="wm-steps">
          {(sec.steps ?? []).map((st) => (
            <li key={st.title}>
              <h3>{st.title}</h3>
              <Rich text={st.body} />
            </li>
          ))}
        </ol>
        {sec.table ? (
          <div className="wm-table-wrap ss-scroll">
            <table className="wm-table">
              {sec.table.caption ? <caption>{sec.table.caption}</caption> : null}
              <thead>
                <tr>
                  {sec.table.columns.map((col) => (
                    <th key={col} scope="col">{col}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {sec.table.rows.map((row, index) => (
                  <tr key={index}>
                    {row.cells.map((cell, i) => (
                      <td key={i}>{cell}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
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
  if (sec.id === "closing") {
    return (
      <section id={sec.id} className="wm-sec" aria-labelledby={`sec-${sec.id}`}>
        <div className="wm-closing">
          <h2 id={`sec-${sec.id}`}>{sec.title}</h2>
          <Rich text={sec.body} className="wm-sec-body" />
          <div className="wm-closing-actions">
            {/* The closing carries one action, back into this page's tool, so a
                visitor convinced by the page starts from where they are. */}
            {(() => {
              const closingCta = ctas.find((c) => c.primary) ?? ctas[0];
              return closingCta ? (
                <a className="wm-btn wm-primary" href="#tool">
                  {closingCta.label}
                </a>
              ) : null;
            })()}
          </div>
        </div>
      </section>
    );
  }
  return (
    <section id={sec.id} className="wm-sec" aria-labelledby={`sec-${sec.id}`}>
      <h2 id={`sec-${sec.id}`}>{sec.title}</h2>
      <Rich text={sec.body} className="wm-sec-body" />
      {sec.table ? <p className="wm-sec-body">…</p> : null}
    </section>
  );
}

// The signature moment: the sample line drawn as word bars, with every place
// the engine actually found a hidden character rendered as a magenta sliver.
function MarksFigure({ s }: { s: UiStrings }): ReactNode {
  const d = detectArtifacts(SAMPLE_TEXT);
  const inv = new Set<number>();
  for (const f of d.findings) {
    if (f.kind === "invisible") for (const p of f.positions) inv.add(p);
  }
  const tokens: ReactNode[] = [];
  let word: string[] = [];
  let k = 0;
  const chars = Array.from(SAMPLE_TEXT);
  const flush = () => {
    if (word.length) {
      tokens.push(
        <span key={`w${k++}`} className="wm-marks-word">
          {word.join("")}
        </span>,
      );
      word = [];
    }
  };
  for (let i = 0; i < chars.length; i += 1) {
    if (inv.has(i)) {
      flush();
      tokens.push(<span key={`m${k++}`} className="mark-sliver" />);
      continue;
    }
    const ch = chars[i];
    if (ch === " ") {
      flush();
      tokens.push(" ");
    } else if (ch === "\n") {
      flush();
      tokens.push(<span key={`b${k++}`} style={{ display: "block", height: 12 }} />);
    } else {
      word.push(ch);
    }
  }
  flush();
  return (
    <figure className="wm-figure">
      <p className="wm-marks-line" aria-hidden="true">{tokens}</p>
      <figcaption>{s.marksCaption}</figcaption>
    </figure>
  );
}
