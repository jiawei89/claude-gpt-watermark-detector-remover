"use client";

// The watermark workbench — the site's one instrument, in three capability
// scopes. mode "home" renders the whole comp loop (detect + on-device clean +
// cloud rewrite on one card, findings lane right); "detect" and "remove"
// render the single scope their page carries. Every word comes from `strings`
// (uiStringsFor); the engine (lib/watermark) runs on this device, so paste
// never leaves the browser except the explicitly paid rewrite.

import { useEffect, useId, useMemo, useRef, useState, type ChangeEvent, type DragEvent, type ReactNode } from "react";
import { cleanText, codePointLabel, detectArtifacts, normalizePunct, rewordPhrases, type Detection, type Finding } from "@/lib/watermark";
import { SAMPLE_TEXT } from "@/lib/sample-text";
import type { UiStrings } from "@/lib/ui-strings";
import { fmt } from "@/lib/fmt";

type Mode = "home" | "detect" | "remove";
type ScopeState = "idle" | "working" | "success" | "error";

const MAX_BYTES = 10 * 1024 * 1024;

export default function Workbench({
  mode = "home",
  prefill,
  strings: s,
}: {
  mode?: Mode;
  prefill?: string;
  strings: UiStrings;
}) {
  const [text, setText] = useState<string>(prefill ?? "");
  const [fileName, setFileName] = useState<string | null>(null);
  const [detection, setDetection] = useState<Detection | null>(null);
  const [analyzed, setAnalyzed] = useState<string>("");
  const [dState, setDState] = useState<ScopeState>("idle");
  const [stageLabel, setStageLabel] = useState<string>("");
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [cleaned, setCleaned] = useState<string | null>(null);
  const [removedCount, setRemovedCount] = useState(0);
  const [recheck, setRecheck] = useState<Detection | null>(null);
  const [cState, setCState] = useState<ScopeState>("idle");
  const [cStage, setCStage] = useState<string>("");
  const [cProgress, setCProgress] = useState(0);
  const [cError, setCError] = useState<string | null>(null);
  const [rewritten, setRewritten] = useState<string | null>(null);
  const [rState, setRState] = useState<ScopeState>("idle");
  const [rProgress, setRProgress] = useState(0);
  const [rewriteError, setRewriteError] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const sourceRef = useRef<HTMLTextAreaElement | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const timersRef = useRef<number[]>([]);
  const intervalRef = useRef<number | null>(null);
  const textId = useId();
  const fileId = useId();

  const clearTimers = () => {
    for (const t of timersRef.current) window.clearTimeout(t);
    timersRef.current = [];
    if (intervalRef.current !== null) {
      window.clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  };
  useEffect(() => clearTimers, []);

  const words = useMemo(() => (text.trim() ? text.trim().split(/\s+/).length : 0), [text]);
  const sourceReady = text.trim().length > 0;

  const resetResults = () => {
    setDetection(null);
    setCleaned(null);
    setRecheck(null);
    setRemovedCount(0);
    setRewritten(null);
    setError(null);
    setCError(null);
    setRewriteError(null);
    setCopied(null);
    setStageLabel("");
    setProgress(0);
    setCStage("");
    setCProgress(0);
    setRProgress(0);
  };
  const toIdle = () => {
    setDState("idle");
    setCState("idle");
    setRState("idle");
  };

  const onChange = (e: ChangeEvent<HTMLTextAreaElement>) => {
    setText(e.target.value);
    resetResults();
    toIdle();
    setFileName(null);
  };

  const schedule = (plan: Array<[number, number, string]>, setP: (n: number) => void, setL: (v: string) => void, done: () => void) => {
    clearTimers();
    for (const [ms, pct, label] of plan) {
      timersRef.current.push(window.setTimeout(() => { setP(pct); setL(label); }, ms));
    }
    const last = plan[plan.length - 1];
    timersRef.current.push(window.setTimeout(done, last[0] + 90));
  };

  const runDetect = () => {
    if (!text.trim()) {
      setError(s.emptyTextError);
      setDState("error");
      sourceRef.current?.focus();
      return;
    }
    setError(null);
    setDState("working");
    setProgress(6);
    setStageLabel(s.stageInvisible);
    schedule(
      [
        [240, 32, s.stageInvisible],
        [500, 60, s.stageMarkup],
        [760, 84, s.stageStylistic],
        [960, 96, s.stageVerdict],
      ],
      setProgress,
      setStageLabel,
      () => {
        const d = detectArtifacts(text);
        setDetection(d);
        setAnalyzed(text);
        setDState("success");
        setProgress(100);
        setStageLabel("");
      },
    );
  };

  const readAnyFile = async (file: File): Promise<string> => {
    if (/\.pdf$/i.test(file.name) || file.type === "application/pdf") {
      try {
        const pdfjs = await import("pdfjs-dist");
        pdfjs.GlobalWorkerOptions.workerSrc = "/vendor/pdf.worker.min.mjs";
        const data = await file.arrayBuffer();
        const doc = await pdfjs.getDocument({ data }).promise;
        const pages: string[] = [];
        for (let i = 1; i <= doc.numPages; i += 1) {
          const page = await doc.getPage(i);
          const tc = await page.getTextContent();
          let line = "";
          for (const item of tc.items as Array<{ str?: string; hasEOL?: boolean }>) {
            if (typeof item.str !== "string") continue;
            line += item.str + (item.hasEOL ? "\n" : " ");
          }
          pages.push(line.replace(/[ \t]+/g, " ").trim());
        }
        const joined = pages.join("\n\n");
        if (!joined.trim()) throw new Error("no-text-layer");
        return joined;
      } catch {
        throw new Error("__pdf__");
      }
    }
    return file.text();
  };

  const onFilePicked = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const supported = /\.(txt|md|markdown|pdf)$/i.test(file.name) || ["text/plain", "text/markdown", "application/pdf"].includes(file.type);
    if (!supported) {
      setCError(s.fileUnsupported);
      setCState("error");
      e.target.value = "";
      return;
    }
    if (file.size > MAX_BYTES) {
      setCError(s.fileTooLarge);
      setCState("error");
      e.target.value = "";
      return;
    }
    setCError(null);
    setCState("working");
    setCProgress(14);
    setCStage(s.stageReadingFile);
    try {
      const t = await readAnyFile(file);
      setText(t);
      setFileName(file.name);
      resetResults();
      toIdle();
      setCState("idle");
      setCProgress(0);
      setCStage("");
    } catch (err) {
      setFileName(null);
      setCState("error");
      setCProgress(0);
      setCStage("");
      setCError(err instanceof Error && err.message === "__pdf__" ? s.pdfLoadError : s.fileReadError);
    }
  };

  const onDrop = (e: DragEvent<HTMLElement>) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (!file || !fileRef.current) return;
    const dt = new DataTransfer();
    dt.items.add(file);
    fileRef.current.files = dt.files;
    fileRef.current.dispatchEvent(new Event("change", { bubbles: true }));
  };

  const loadSample = () => {
    clearTimers();
    setText(SAMPLE_TEXT);
    setFileName(null);
    resetResults();
    if (mode === "remove") {
      // The sample is a demo: load the example and run the clean right away
      // so the visitor sees a real output, not just a filled textarea.
      runClean(true, SAMPLE_TEXT);
    } else {
      toIdle();
    }
  };

  const clearAll = () => {
    clearTimers();
    setText("");
    setFileName(null);
    if (fileRef.current) fileRef.current.value = "";
    resetResults();
    toIdle();
    sourceRef.current?.focus();
  };

  const runClean = (withPunct: boolean, source?: string) => {
    const input = source ?? text;
    if (!input.trim()) {
      setCError(withPunct ? s.emptyTextError : s.emptyFileError);
      setCState("error");
      return;
    }
    const before = detectArtifacts(input);
    setDetection(before);
    setAnalyzed(input);
    setCError(null);
    setCState("working");
    setCProgress(10);
    setCStage(withPunct ? s.stageStripping : s.stageReadingFile);
    schedule(
      withPunct
        ? [
            [340, 44, s.stageStripping],
            [720, 78, s.stageRecheck],
            [960, 92, s.stageVerdict],
          ]
        : [
            [320, 40, s.stageReadingFile],
            [680, 72, s.stageStripping],
            [980, 92, s.stageRecheck],
          ],
      setCProgress,
      setCStage,
      () => {
        const out = withPunct ? rewordPhrases(normalizePunct(cleanText(input))) : cleanText(input);
        const after = detectArtifacts(out);
        setCleaned(out);
        setRemovedCount(Math.max(0, before.mechanical - after.mechanical));
        setRecheck(after);
        setCState("success");
        setCProgress(100);
        setCStage("");
      },
    );
  };

  const runRewrite = async () => {
    if (!text.trim()) {
      setRewriteError(s.rewriteEmpty);
      setRState("error");
      return;
    }
    setRewriteError(null);
    setRState("working");
    setRProgress(12);
    setStageLabel(s.rewriteWorking);
    clearTimers();
    intervalRef.current = window.setInterval(() => {
      setRProgress((p) => (p < 85 ? p + 4 : p));
    }, 700);
    try {
      const res = await fetch("/api/rewrite", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
      });
      if (res.status === 503) {
        setRewriteError(s.rewriteNotConnected);
        setRState("error");
        return;
      }
      if (res.status === 401) {
        setRewriteError(s.rewriteLoginNeeded);
        setRState("error");
        return;
      }
      if (res.status === 402 || res.status === 429) {
        setRewriteError(s.rewriteQuota);
        setRState("error");
        return;
      }
      if (!res.ok) {
        setRewriteError(s.rewriteTryLater);
        setRState("error");
        return;
      }
      const data = (await res.json()) as { text?: string };
      if (!data.text) {
        setRewriteError(s.rewriteTryLater);
        setRState("error");
        return;
      }
      setRewritten(data.text);
      setRState("success");
      setRProgress(100);
      setStageLabel("");
    } catch {
      setRewriteError(s.rewriteTryLater);
      setRState("error");
    } finally {
      clearTimers();
    }
  };

  const copyText = (kind: "clean" | "rewrite") => {
    const value = kind === "rewrite" ? rewritten : cleaned;
    if (!value) return;
    const done = () => {
      setCopied(kind);
      window.setTimeout(() => setCopied(null), 1600);
    };
    // Clipboard writes are refused without user-gesture permission in some
    // browsers (headless runs, WebKit); fall back to the classic copy path so
    // the button still answers.
    const legacyCopy = () => {
      const ta = document.createElement("textarea");
      ta.value = value;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
      done();
    };
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(value).then(done, legacyCopy);
    } else {
      legacyCopy();
    }
  };

  const downloadText = (kind: "clean" | "rewrite") => {
    const value = kind === "rewrite" ? rewritten : cleaned;
    if (!value) return;
    const blob = new Blob([value], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = kind === "rewrite" ? "rewritten.txt" : "cleaned.txt";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const progressBlock = (value: number, label: string) => (
    <div className="wm-progress" role="progressbar" aria-label={s.progressLabel} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(value)}>
      <div className="wm-progress-track">
        <div className="wm-progress-fill" style={{ width: `${value}%` }} />
      </div>
      {label ? <p className="wm-progress-label" aria-live="polite">{label}</p> : null}
    </div>
  );

  const countRow = (
    <div className="wm-count">
      <span>{text.length.toLocaleString("en-US")} {s.chars}</span>
      <span>{words.toLocaleString("en-US")} {s.words}</span>
    </div>
  );

  const dropZone = (plain: boolean) => (
    <div
      className={`wm-drop${dragOver ? " wm-drag" : ""}`}
      onDragOver={(e) => {
        e.preventDefault();
        setDragOver(true);
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={onDrop}
    >
      <input
        ref={fileRef}
        id={fileId}
        type="file"
        className="wm-file-input"
        data-tool-input="source-file"
        accept={plain ? ".txt,.md,.markdown,text/plain,text/markdown" : ".txt,.md,.markdown,.pdf,text/plain,text/markdown,application/pdf"}
        onChange={onFilePicked}
      />
      <label htmlFor={fileId} className="wm-btn wm-secondary wm-choose">{s.fileLabel}</label>
      <span className="wm-drop-note">{fileName ?? (plain ? s.fileHelpPlain : s.fileHelp)}</span>
    </div>
  );

  const quietRow = (
    <div className="wm-sample-row">
      <span className="wm-sample-tag">{s.sampleLabel}</span>
      <button type="button" className="wm-linklike" data-shipsite-sample onClick={loadSample}>{s.trySample}</button>
      <button type="button" className="wm-linklike" onClick={clearAll}>{s.resetLabel}</button>
    </div>
  );

  const findingsList = (d: Detection, source: string) => (
    <ul className="wm-findings">
      {d.findings.map((f: Finding, i: number) => (
        <li key={`${f.title}-${i}`} className={`wm-finding wm-finding-${f.kind}`}>
          <div className="wm-finding-head">
            <h4 className="wm-finding-title">{f.title}</h4>
            <span className={`wm-verdict wm-verdict-${f.confidence}`}>
              {f.confidence === "high" ? s.verdictHigh : f.confidence === "medium" ? s.verdictMedium : s.verdictLow}
            </span>
          </div>
          <p className="wm-finding-meta">
            {f.codePoint ? <span className="wm-cp">{codePointLabel(f.char ?? " ")}</span> : null}
            <span>{f.count} {f.count === 1 ? s.occurrenceWord : s.occurrencesWord}</span>
            {f.positions.length > 0 ? <span>· {lineColAtLabel(source, f.positions[0])}</span> : null}
          </p>
          {f.evidence ? <p className="wm-evidence">{f.evidence}</p> : null}
        </li>
      ))}
    </ul>
  );

  const laneBody = (
    <div className="wm-findings-wrap" data-tool-output ref={revealResult}>
      {dState === "working" ? progressBlock(progress, stageLabel) : null}
      {dState !== "working" && detection ? (
        <>
          <p className="wm-verdictline">
            {detection.findings.length === 0 ? s.noFindings : fmt(s.matchCount, { count: detection.findings.length })}
            {" · "}
            {detection.mechanical} {s.mechanicalWord} · {detection.stylistic} {s.stylisticWord}
          </p>
          {detection.findings.length > 0 ? findingsList(detection, analyzed) : null}
        </>
      ) : null}
      {dState === "idle" && !detection ? <p className="wm-lane-empty">{s.laneEmpty}</p> : null}
      {dState === "error" && error ? <p className="wm-error" role="alert">{error}</p> : null}
    </div>
  );

  const cleanedPanel = (kind: "clean" | "rewrite", out: string, after: Detection | null, removed: number) => {
    const isClean = !!after && after.findings.length === 0;
    const mechLeft = after ? after.mechanical : 0;
    const note = isClean
      ? s.recheckCleanLine
      : mechLeft > 0
        ? s.mechanicalRemainLine
        : s.styleRemainNote;
    return (
      <div className="wm-cleaned" data-tool-output data-cleaned-text={out} ref={revealResult}>
        <div className="wm-cleaned-head">
          <h3>{kind === "rewrite" ? s.rewriteTitle : s.cleanedTitle}</h3>
          <span className={isClean ? "wm-stamp" : "wm-stamp wm-stamp-not"}>{isClean ? s.verdictClean : s.verdictNotClean}</span>
        </div>
        <p className="wm-removed-note">
          {kind === "clean" ? `${fmt(s.removedLine, { count: removed, what: s.artifactsWord })} — ` : ""}
          {note}
        </p>
        <div className="wm-cleaned-text">{out}</div>
        <div className="wm-result-actions">
          <button type="button" className="wm-btn wm-secondary" onClick={() => copyText(kind)}>
            {copied === kind ? s.copied : s.copyCleaned}
          </button>
          <button type="button" className="wm-btn wm-secondary" onClick={() => downloadText(kind)}>
            {s.downloadTxt}
          </button>
        </div>
      </div>
    );
  };

  if (mode === "remove") {
    return (
      <section id="tool" className="wm-toolcard wm-toolcard-single" aria-label={s.instrumentLabel} data-instrument="watermark-remover">
        <div data-capability="wm-remove" data-operation="tool-spec" data-state={cState} data-jtbd={s.jtbdRemove}>
          <label className="wm-field-label" htmlFor={textId}>{s.sourceLabel}</label>
          <textarea
            id={textId}
            ref={sourceRef}
            className="wm-source"
            data-tool-input="source-text"
            value={text}
            onChange={onChange}
            placeholder={s.sourcePlaceholder}
            spellCheck={false}
          />
          {countRow}
          {dropZone(true)}
          <div className="wm-actions">
            <button
              type="button"
              className={`wm-btn wm-primary${sourceReady ? "" : " wm-notready"}`}

              data-jtbd-action="remove"
              onClick={() => runClean(true)}
            >
              {sourceReady ? s.removeButton : s.removeNotReady}
            </button>
          </div>
          {cState === "error" && cError ? (
            <p className="wm-error" role="alert">{cError}</p>
          ) : null}
          {cState === "working" ? progressBlock(cProgress, cStage) : null}
          {dState !== "idle" && detection && detection.findings.length > 0 ? (
            <div className="wm-findings-wrap">
              <p className="wm-verdictline">{fmt(s.matchCount, { count: detection.findings.length })}</p>
              {findingsList(detection, analyzed)}
            </div>
          ) : null}
          {cState === "success" && cleaned !== null ? cleanedPanel("clean", cleaned, recheck, removedCount) : null}
          {quietRow}
        </div>
      </section>
    );
  }

  if (mode === "detect") {
    return (
      <section id="tool" className="wm-toolcard wm-toolcard-single" aria-label={s.instrumentLabel} data-instrument="watermark-detector">
        <div data-capability="wm-detect" data-operation="tool-spec" data-state={dState} data-jtbd={s.jtbdDetect}>
          <label className="wm-field-label" htmlFor={textId}>{s.sourceLabel}</label>
          <textarea
            id={textId}
            ref={sourceRef}
            className="wm-source"
            data-tool-input="source-text"
            value={text}
            onChange={onChange}
            placeholder={s.sourcePlaceholder}
            spellCheck={false}
          />
          {countRow}
          {dropZone(true)}
          <div className="wm-actions">
            <button
              type="button"
              className={`wm-btn wm-primary${sourceReady ? "" : " wm-notready"}`}

              data-jtbd-action="detect"
              onClick={runDetect}
            >
              {sourceReady ? s.detectReady : s.detectNotReady}
            </button>
          </div>
          {dState === "error" && error ? (
            <p className="wm-error" role="alert">{error}</p>
          ) : null}
          {laneBody}
          {quietRow}
        </div>
      </section>
    );
  }

  return (
    <section id="tool" className="wm-toolcard" aria-label={s.instrumentLabel} data-instrument="watermark-workbench">
      <div data-capability="wm-detect" data-operation="tool-spec" data-state={dState} data-jtbd={s.jtbdDetect}>
        <div className="wm-grid">
          <div className="wm-part">
            <label className="wm-field-label" htmlFor={textId}>{s.sourceLabel}</label>
            <textarea
              id={textId}
              ref={sourceRef}
              className="wm-source"
              data-tool-input="source-text"
              value={text}
              onChange={onChange}
              placeholder={s.sourcePlaceholder}
              spellCheck={false}
            />
            {countRow}
            <div className="wm-actions">
              <button
                type="button"
                className={`wm-btn wm-primary${sourceReady ? "" : " wm-notready"}`}

                data-jtbd-action="detect"
                onClick={runDetect}
              >
                {sourceReady ? s.detectReady : s.detectNotReady}
              </button>
            </div>
            <div className="wm-quiet-row">
              <details className="wm-more">
                <summary>{s.moreOptions}</summary>
                {dropZone(false)}
              </details>
            </div>
          </div>
          <div className="wm-part wm-lane" aria-live="polite">
            <p className="wm-lane-head">{s.findingsTitle}</p>
            <p className="wm-lane-hint">{s.findingsHint}</p>
            {laneBody}
            <div data-capability="wm-file-clean" data-operation="tool-spec" data-state={cState} data-jtbd={s.jtbdClean}>
              <div className="wm-actions">
                <button
                  type="button"
                  className={`wm-btn wm-secondary${sourceReady ? "" : " wm-notready"}`}

                  data-jtbd-action="clean"
                  onClick={() => runClean(false)}
                >
                  {sourceReady ? s.cleanButton : s.cleanNotReady}
                </button>
              </div>
              {cState === "error" && cError ? (
                <p className="wm-error" role="alert">{cError}</p>
              ) : null}
              {cState === "working" ? progressBlock(cProgress, cStage) : null}
              {cState === "success" && cleaned !== null ? cleanedPanel("clean", cleaned, recheck, removedCount) : null}
            </div>
            <div
              className="wm-scope-rewrite"
              data-capability="deep-rewrite-recheck"
              data-operation="tool-spec"
              data-state={rState}
              data-jtbd={s.jtbdRewrite}
              aria-controls={textId}
            >
              <button type="button" className="wm-quiet" data-jtbd-action="rewrite" onClick={runRewrite}>
                {s.rewriteButton}
              </button>
              {rState === "working" ? progressBlock(rProgress, s.rewriteWorking) : null}
              {rewriteError ? (
                <p className="wm-error" role="alert" data-tool-blocker="rewrite-unavailable">{rewriteError}</p>
              ) : null}
              {rState === "success" && rewritten !== null ? cleanedPanel("rewrite", rewritten, null, 0) : null}
            </div>
            <p className="wm-paid-line">{s.paidLine}</p>
          </div>
        </div>
      </div>
    </section>
  );
}

// Bring a newly rendered result into view: the standard says the result lands
// where the visitor already looks, so when it renders below the fold (or was
// scrolled past) the tool itself scrolls it in — once, on mount.
function revealResult(el: HTMLDivElement | null) {
  if (!el || typeof window === "undefined") return;
  const r = el.getBoundingClientRect();
  if (r.top < 0 || r.bottom > window.innerHeight) {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "nearest" });
  }
}

function lineColAtLabel(source: string, offset: number): string {
  const upto = source.slice(0, offset);
  const lines = upto.split("\n");
  return `${lines.length}:${lines[lines.length - 1].length + 1}`;
}
