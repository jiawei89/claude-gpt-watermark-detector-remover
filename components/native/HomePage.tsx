import type { ReactNode } from "react";
import { siteConfig } from "@/lib/site-config";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import Workbench from "./Workbench";
import { Rich, Inline } from "./richtext";
import { uiStringsFor, type UiStrings } from "@/lib/ui-strings";
import { detectArtifacts } from "@/lib/watermark";
import { SAMPLE_TEXT } from "@/lib/sample-text";
import type { NativeRouteProps } from "./registry";
import type { PageSection } from "@/lib/content";

// Home: the comp's first screen — one compact headline over the workbench
// card — then the intro line with its two CTAs, the approved sections in
// content order, and the FAQ. The marks figure is drawn from the real
// detection of the sample the tool loads.

export default function HomePage({ content, config }: NativeRouteProps) {
  const s = uiStringsFor(config.language);
  // The closing section (its action links back to #tool) is the page's last
  // section, after the FAQ, so a visitor convinced by the page starts there.
  const closing = content.sections.find((sec) => sec.id === "start-clean");
  const sections = content.sections.filter((sec) => sec.id !== "start-clean");
  const updated = siteConfig.routes.find((route) => route.path === "/")?.lastModified;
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
                <a key={c.href} className={c.primary ? "wm-btn wm-primary" : "wm-cta-plain"} href={c.href}>
                  {c.label}
                </a>
              ))}
            </div>
            {updated ? (
              <p className="wm-updated">
                {s.legalUpdated}: <time dateTime={updated}>{updated}</time>
              </p>
            ) : null}
          </div>
        </div>
        {sections.map((sec) => (
          <HomeSection key={sec.id} sec={sec} s={s} />
        ))}
        <section className="wm-sec" aria-labelledby="home-faq-title">
          <h2 id="home-faq-title">{s.faqTitle}</h2>
          <div className="wm-faq-list">
            {(content.faq ?? []).map((f) => (
              <details key={f.question} className="wm-faq-item">
                <summary>{f.question}</summary>
                <p className="wm-faq-a"><Inline text={f.answer} /></p>
              </details>
            ))}
          </div>
        </section>
        {closing ? <HomeSection key={closing.id} sec={closing} s={s} /> : null}
      </main>
      <SiteFooter config={siteConfig} />
    </>
  );
}

function HomeSection({ sec, s }: { sec: PageSection; s: UiStrings }): ReactNode {
  if (sec.id === "what-gets-detected") {
    return (
      <section className="wm-sec" id="what-gets-detected">
        <div className="wm-sec-split">
          <div>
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
          </div>
          <MarksFigure s={s} />
        </div>
      </section>
    );
  }
  if (sec.id === "how-it-works") {
    return (
      <section className="wm-sec" id="how-it-works">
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
      </section>
    );
  }
  if (sec.id === "limitations") {
    return (
      <section className="wm-sec" id="limitations">
        <div className="wm-aside">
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
        </div>
      </section>
    );
  }
  if (sec.id === "start-clean") {
    return (
      <section className="wm-sec" id="start-clean">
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
            <a className="wm-btn wm-primary" href="#tool">{s.toolOnThisPage}</a>
          </div>
        </div>
      </section>
    );
  }
  return (
    <section className="wm-sec" id={sec.id}>
      <h2>{sec.title}</h2>
      <Rich text={sec.body} className="wm-sec-body" />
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
