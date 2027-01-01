"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent, type ReactNode } from "react";

import { siteConfig } from "@/lib/site-config";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { uiStringsFor } from "@/lib/ui-strings";
import type { NativeRouteProps } from "./registry";
import type { PageSection } from "@/lib/content";
import { Rich, Inline } from "./richtext";

// Add-captions page: the caption studio first (choose a video, paste SRT/VTT
// cues, preview over the frame, render a captioned WebM on-device), then the
// content sections, FAQ and the action back into the tool. Everything runs in
// the browser: no upload, no server, no watermark.

type Cue = { start: number; end: number; text: string };

const CANVAS_W = 640;
const CANVAS_H = 360;
const ACCENT = "#c81d6b";
const INK = "#1b2733";

const SAMPLE_SRT = `1
00:00:00,000 --> 00:00:02,500
This sample clip is captioned in your browser.

2
00:00:02,500 --> 00:00:05,000
Nothing is uploaded and nothing is watermarked.

3
00:00:05,000 --> 00:00:07,500
Choose your own video to try it for real.`;

function toSeconds(value: string): number {
  const m = value.trim().match(/^(?:(\d+):)?(\d{1,2}):(\d{2})(?:[.,](\d{1,3}))?$/);
  if (!m) return NaN;
  const hours = m[1] ? parseInt(m[1], 10) * 3600 : 0;
  return hours + parseInt(m[2], 10) * 60 + parseInt(m[3], 10) + (m[4] ? parseInt(m[4].padEnd(3, "0"), 10) / 1000 : 0);
}

function parseCues(raw: string): { cues: Cue[]; error: string | null } {
  const cues: Cue[] = [];
  let bad = 0;
  const blocks = raw.replace(/\r\n?/g, "\n").split(/\n{2,}/);
  for (const block of blocks) {
    const lines = block
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);
    if (!lines.length) continue;
    const ti = lines.findIndex((l) => l.includes("-->"));
    if (ti === -1) {
      if (!/^(WEBVTT|NOTE)\b/i.test(lines[0])) bad += 1;
      continue;
    }
    const m = lines[ti].match(/([\d:.,]+)\s*-->\s*([\d:.,]+)/);
    const start = m ? toSeconds(m[1]) : NaN;
    const end = m ? toSeconds(m[2]) : NaN;
    const text = lines.filter((_, i) => i !== ti && !(i < ti && /^\d+$/.test(lines[i]))).join("\n");
    if (!m || !isFinite(start) || !isFinite(end) || end <= start || !text) {
      bad += 1;
      continue;
    }
    cues.push({ start, end, text });
  }
  cues.sort((a, b) => a.start - b.start);
  const error = bad
    ? cues.length
      ? `${bad} block${bad === 1 ? "" : "s"} could not be read — check the "start --> end" time codes.`
      : 'No readable cues found. Use SRT or WebVTT: a "00:00:01,000 --> 00:00:03,000" timing line, then the caption text.'
    : null;
  return { cues, error };
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function fmtSrtTime(t: number): string {
  const total = Math.max(0, Math.round(t * 1000));
  const ms = total % 1000;
  const s = Math.floor(total / 1000) % 60;
  const m = Math.floor(total / 60000) % 60;
  const h = Math.floor(total / 3600000);
  return `${pad2(h)}:${pad2(m)}:${pad2(s)},${String(ms).padStart(3, "0")}`;
}

function fmtClock(t: number): string {
  const total = Math.max(0, Math.floor(t));
  const s = total % 60;
  const m = Math.floor(total / 60) % 60;
  const h = Math.floor(total / 3600);
  return h ? `${h}:${pad2(m)}:${pad2(s)}` : `${m}:${pad2(s)}`;
}

function formatSrt(cues: Cue[]): string {
  return cues.map((c, i) => `${i + 1}\n${fmtSrtTime(c.start)} --> ${fmtSrtTime(c.end)}\n${c.text}`).join("\n\n") + "\n";
}

function fmtSize(bytes: number): string {
  return bytes >= 1024 * 1024 ? `${(bytes / (1024 * 1024)).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

function roundRectPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawCover(ctx: CanvasRenderingContext2D, video: HTMLVideoElement): void {
  const ratio = video.videoWidth && video.videoHeight ? video.videoWidth / video.videoHeight : 16 / 9;
  let dw: number;
  let dh: number;
  if (ratio > CANVAS_W / CANVAS_H) {
    dh = CANVAS_H;
    dw = CANVAS_H * ratio;
  } else {
    dw = CANVAS_W;
    dh = CANVAS_W / ratio;
  }
  ctx.drawImage(video, (CANVAS_W - dw) / 2, (CANVAS_H - dh) / 2, dw, dh);
}

function drawSampleBackground(ctx: CanvasRenderingContext2D, t: number): void {
  const g = ctx.createLinearGradient(0, 0, CANVAS_W, CANVAS_H);
  g.addColorStop(0, "#dfe7ee");
  g.addColorStop(1, "#f4f7fa");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  // The site's magenta sliver signature, drifting slowly.
  const x = 44 + (Math.sin(t * 0.55) * 0.5 + 0.5) * (CANVAS_W - 140);
  ctx.fillStyle = ACCENT;
  roundRectPath(ctx, x, 52, 5, 44, 2.5);
  ctx.fill();
  ctx.fillStyle = "rgba(27, 39, 51, 0.55)";
  ctx.font = "600 15px Inter, system-ui, sans-serif";
  ctx.fillText("Sample clip · preview", 44, 42);
}

function drawCaption(ctx: CanvasRenderingContext2D, text: string): void {
  ctx.font = "600 21px Inter, system-ui, sans-serif";
  const maxTextWidth = CANVAS_W - 130;
  const lines: string[] = [];
  for (const rawLine of text.split("\n")) {
    const words = rawLine.split(/\s+/).filter(Boolean);
    let line = "";
    for (const word of words) {
      const test = line ? `${line} ${word}` : word;
      if (ctx.measureText(test).width > maxTextWidth && line) {
        lines.push(line);
        line = word;
      } else {
        line = test;
      }
    }
    lines.push(line);
  }
  if (!lines.length) return;
  const pad = 14;
  const bar = 6;
  const lineHeight = 29;
  const textWidth = Math.max(...lines.map((l) => ctx.measureText(l).width));
  const boxWidth = Math.min(CANVAS_W - 48, textWidth + pad * 2 + bar);
  const boxHeight = lines.length * lineHeight + pad * 1.4;
  const x = (CANVAS_W - boxWidth) / 2;
  const y = CANVAS_H - boxHeight - 30;
  ctx.fillStyle = "rgba(255, 255, 255, 0.95)";
  roundRectPath(ctx, x, y, boxWidth, boxHeight, 8);
  ctx.fill();
  ctx.fillStyle = ACCENT;
  roundRectPath(ctx, x, y, bar, boxHeight, 3);
  ctx.fill();
  ctx.fillStyle = INK;
  ctx.textBaseline = "middle";
  lines.forEach((l, i) => ctx.fillText(l, x + bar + pad, y + pad * 0.7 + lineHeight * (i + 0.5)));
  ctx.textBaseline = "alphabetic";
}

type AudioGraph = { ctx: AudioContext; dest: MediaStreamAudioDestinationNode };

export default function CaptionsPage({ route, content }: NativeRouteProps) {
  const s = uiStringsFor(siteConfig.language);
  const routePath = route as unknown as string;

  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [videoName, setVideoName] = useState<string | null>(null);
  const [raw, setRaw] = useState<string>(SAMPLE_SRT);
  const [playing, setPlaying] = useState(false);
  const [clockLabel, setClockLabel] = useState("0:00");
  const [durationLabel, setDurationLabel] = useState("0:08");
  const [rendering, setRendering] = useState(false);
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<{ url: string; size: number } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const { cues, error: parseError } = useMemo(() => parseCues(raw), [raw]);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const cuesRef = useRef<Cue[]>(cues);
  const playingRef = useRef(false);
  const renderingRef = useRef(false);
  const samplePosRef = useRef(0);
  const sampleStampRef = useRef<number | null>(null);
  const audioRef = useRef<AudioGraph | null>(null);

  cuesRef.current = cues;

  const sourceIsFile = Boolean(videoUrl);
  const loopDuration = useCallback(
    (list: Cue[]) => (list.length ? list[list.length - 1].end + 0.5 : 8),
    [],
  );

  const nowSeconds = useCallback((): number => {
    const v = videoRef.current;
    if (sourceIsFile && v && v.duration && isFinite(v.duration)) return v.currentTime;
    const pos =
      playingRef.current && sampleStampRef.current !== null
        ? samplePosRef.current + (performance.now() - sampleStampRef.current) / 1000
        : samplePosRef.current;
    const dur = loopDuration(cuesRef.current);
    return dur > 0 ? pos % dur : 0;
  }, [sourceIsFile, loopDuration]);

  const stopPlayback = useCallback(() => {
    const v = videoRef.current;
    if (sourceIsFile && v && !v.paused) v.pause();
    if (playingRef.current && sampleStampRef.current !== null) {
      samplePosRef.current = samplePosRef.current + (performance.now() - sampleStampRef.current) / 1000;
    }
    sampleStampRef.current = null;
    playingRef.current = false;
    setPlaying(false);
  }, [sourceIsFile]);

  const ensureAudio = useCallback((): AudioGraph | null => {
    const v = videoRef.current;
    if (!v) return null;
    if (audioRef.current) return audioRef.current;
    try {
      const Ctor: typeof AudioContext =
        window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new Ctor();
      const src = ctx.createMediaElementSource(v);
      const dest = ctx.createMediaStreamDestination();
      src.connect(ctx.destination);
      src.connect(dest);
      audioRef.current = { ctx, dest };
      return audioRef.current;
    } catch {
      return null;
    }
  }, []);

  // The draw loop: one canvas is both the preview and the render source.
  useEffect(() => {
    let raf = 0;
    let lastLabel = "";
    let lastDuration = "";
    const tick = () => {
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext("2d");
      if (ctx) {
        const t = nowSeconds();
        const v = videoRef.current;
        if (sourceIsFile && v && v.readyState >= 2) {
          drawCover(ctx, v);
        } else {
          drawSampleBackground(ctx, t);
        }
        const active = cuesRef.current.find((c) => t >= c.start && t < c.end);
        if (active) drawCaption(ctx, active.text);
        const label = fmtClock(t);
        const dur = sourceIsFile && v?.duration && isFinite(v.duration) ? v.duration : loopDuration(cuesRef.current);
        const durLabel = fmtClock(dur);
        if (label !== lastLabel) {
          lastLabel = label;
          setClockLabel(label);
        }
        if (durLabel !== lastDuration) {
          lastDuration = durLabel;
          setDurationLabel(durLabel);
        }
        if (renderingRef.current && dur > 0) setProgress(Math.min(1, t / dur));
      }
      raf = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(raf);
  }, [nowSeconds, sourceIsFile, loopDuration]);

  // Load a chosen file into the (hidden) player element.
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    if (videoUrl) {
      v.src = videoUrl;
      v.load();
    } else {
      v.pause();
      v.removeAttribute("src");
      v.load();
    }
  }, [videoUrl]);

  const pickFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    stopPlayback();
    setNotice(null);
    if (result) {
      URL.revokeObjectURL(result.url);
      setResult(null);
    }
    if (videoUrl) URL.revokeObjectURL(videoUrl);
    samplePosRef.current = 0;
    setVideoUrl(URL.createObjectURL(file));
    setVideoName(file.name);
    e.target.value = "";
  };

  const trySample = () => {
    stopPlayback();
    setNotice(null);
    if (result) {
      URL.revokeObjectURL(result.url);
      setResult(null);
    }
    if (videoUrl) URL.revokeObjectURL(videoUrl);
    samplePosRef.current = 0;
    setVideoUrl(null);
    setVideoName(null);
    setRaw(SAMPLE_SRT);
    setProgress(0);
  };

  const togglePlay = async () => {
    setNotice(null);
    if (sourceIsFile) {
      const v = videoRef.current;
      if (!v) return;
      if (v.paused) {
        ensureAudio();
        try {
          await v.play();
          playingRef.current = true;
          setPlaying(true);
        } catch {
          setNotice("The browser blocked playback — press play again or pick the file once more.");
        }
      } else {
        v.pause();
        playingRef.current = false;
        setPlaying(false);
      }
      return;
    }
    if (playingRef.current) {
      stopPlayback();
    } else {
      sampleStampRef.current = performance.now();
      playingRef.current = true;
      setPlaying(true);
    }
  };

  const renderVideo = async () => {
    if (renderingRef.current) return;
    setNotice(null);
    if (!cues.length) {
      setNotice(parseError ?? "Add at least one timed caption cue, or press Try sample.");
      return;
    }
    const canvas = canvasRef.current;
    if (!canvas || typeof MediaRecorder === "undefined" || !canvas.captureStream) {
      setNotice("This browser cannot render video files. The .srt download still works.");
      return;
    }
    const v = videoRef.current;
    const duration =
      sourceIsFile && v?.duration && isFinite(v.duration) && v.duration > 0 ? v.duration : loopDuration(cues);
    if (!duration || duration <= 0) {
      setNotice("The clip's length is not readable yet — play it once, then render.");
      return;
    }
    renderingRef.current = true;
    setRendering(true);
    setProgress(0);
    if (result) {
      URL.revokeObjectURL(result.url);
      setResult(null);
    }
    try {
      const stream = canvas.captureStream(30);
      if (sourceIsFile) {
        const audio = ensureAudio();
        audio?.dest.stream.getAudioTracks().forEach((track) => stream.addTrack(track));
      }
      const mime = ["video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"].find((m) =>
        MediaRecorder.isTypeSupported(m),
      );
      const recorder = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
      const chunks: Blob[] = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size) chunks.push(e.data);
      };
      const stopped = new Promise<Blob>((resolve) => {
        recorder.onstop = () => resolve(new Blob(chunks, { type: "video/webm" }));
      });
      if (sourceIsFile && v) {
        v.currentTime = 0;
        ensureAudio();
        await v.play().catch(() => undefined);
      } else {
        samplePosRef.current = 0;
        sampleStampRef.current = performance.now();
      }
      playingRef.current = true;
      setPlaying(true);
      recorder.start(400);
      await new Promise<void>((resolve) => {
        const poll = () => {
          if (!renderingRef.current) {
            resolve();
            return;
          }
          if (sourceIsFile && v) {
            if (v.ended || v.currentTime >= duration - 0.05) {
              resolve();
              return;
            }
          } else if (nowSeconds() >= duration - 0.05) {
            resolve();
            return;
          }
          setTimeout(poll, 150);
        };
        poll();
      });
      stopPlayback();
      await new Promise((r) => setTimeout(r, 250));
      recorder.stop();
      const blob = await stopped;
      setProgress(1);
      if (!blob.size) {
        setNotice("The render produced no data — try a shorter clip or another browser.");
        return;
      }
      setResult({ url: URL.createObjectURL(blob), size: blob.size });
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Rendering failed in this browser.");
    } finally {
      renderingRef.current = false;
      setRendering(false);
    }
  };

  const downloadSrt = () => {
    if (!cues.length) {
      setNotice(parseError ?? "Add at least one caption cue first.");
      return;
    }
    const blob = new Blob([formatSrt(cues)], { type: "text/plain;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${(videoName ?? "captions").replace(/\.[^.]+$/, "")}.srt`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    setNotice(null);
  };

  const downloadName = `${(videoName ?? "captioned-video").replace(/\.[^.]+$/, "")}-captioned.webm`;

  const ctas = (
    <>
      {content.ctas.map((c) => (
        <a
          key={`${c.label}-${c.href}`}
          className={c.primary ? "wm-btn wm-primary" : "wm-cta-plain"}
          href={c.href === routePath ? "#tool" : c.href}
        >
          {c.label}
        </a>
      ))}
    </>
  );

  return (
    <>
      <SiteHeader config={siteConfig} />
      <main id="main">
        <div className="wm-tool-hero">
          <div className="wm-hero-head">
            <h1>{content.h1}</h1>
          </div>

          <div id="tool" className="cap-tool">
            <div className="cap-split">
              <div className="cap-stage">
                <canvas
                  ref={canvasRef}
                  width={CANVAS_W}
                  height={CANVAS_H}
                  role="img"
                  aria-label="Caption preview: the video with your captions drawn over the picture"
                />
                <div className="cap-stage-bar">
                  <button
                    type="button"
                    className="wm-btn wm-secondary"
                    onClick={togglePlay}
                    disabled={rendering}
                    aria-pressed={playing}
                  >
                    {playing ? "Pause preview" : "Play preview"}
                  </button>
                  <span className="cap-time">
                    {clockLabel} / {durationLabel}
                  </span>
                  <span className="cap-src">{videoName ?? "Sample clip"}</span>
                </div>
                <p className="cap-hint">
                  {videoName
                    ? "Your file plays from your device — nothing is uploaded."
                    : "This is the built-in sample. Choose a video file to preview your own clip."}
                </p>
              </div>

              <div className="cap-editor">
                <div className="cap-actions">
                  <label className="wm-btn wm-secondary cap-file">
                    Choose a video file
                    <input
                      type="file"
                      accept="video/*"
                      onChange={pickFile}
                      style={{
                        position: "absolute",
                        width: 1,
                        height: 1,
                        overflow: "hidden",
                        clipPath: "inset(50%)",
                        whiteSpace: "nowrap",
                      }}
                    />
                  </label>
                  <button type="button" className="wm-cta-plain" onClick={trySample} disabled={rendering}>
                    Try sample
                  </button>
                </div>

                <label className="cap-label" htmlFor="cap-text">
                  Captions — SRT or WebVTT
                </label>
                <textarea
                  id="cap-text"
                  className="wm-textarea cap-textarea"
                  value={raw}
                  onChange={(e) => setRaw(e.target.value)}
                  spellCheck={false}
                />
                {parseError ? (
                  <p className="wm-error" role="alert">
                    {parseError}
                  </p>
                ) : (
                  <p className="cap-hint" aria-live="polite">
                    {cues.length} cue{cues.length === 1 ? "" : "s"} parsed
                  </p>
                )}

                <div className="cap-actions">
                  <button
                    type="button"
                    className="wm-btn wm-primary"
                    onClick={renderVideo}
                    disabled={rendering || cues.length === 0}
                  >
                    {rendering ? "Rendering…" : "Render captioned video"}
                  </button>
                  <button type="button" className="wm-btn wm-secondary" onClick={downloadSrt} disabled={!cues.length}>
                    Download captions (.srt)
                  </button>
                </div>

                {rendering ? (
                  <div className="wm-progress" role="status">
                    <div className="wm-progress-track">
                      <div className="wm-progress-fill" style={{ width: `${Math.round(progress * 100)}%` }} />
                    </div>
                    <p className="wm-progress-label">
                      Burning captions in real time — {Math.round(progress * 100)}%
                    </p>
                  </div>
                ) : null}

                {result ? (
                  <div className="cap-result" role="status">
                    <p>
                      <strong>Done — the captions are burned in.</strong>
                    </p>
                    <a className="wm-btn wm-primary" href={result.url} download={downloadName}>
                      Download captioned video (.webm, {fmtSize(result.size)})
                    </a>
                    <p className="cap-hint">Plays in any modern browser. No watermark, no upload — it came from your device.</p>
                  </div>
                ) : null}

                {notice ? (
                  <p className="wm-error" role="alert">
                    {notice}
                  </p>
                ) : null}
              </div>
            </div>
          </div>

          <video
            ref={videoRef}
            playsInline
            preload="auto"
            style={{ display: "none" }}
            onEnded={() => {
              playingRef.current = false;
              setPlaying(false);
            }}
          />

          <div className="wm-hero-intro">
            <Rich text={content.heroText} />
            <div className="wm-intro-ctas">{ctas}</div>
          </div>
        </div>

        {content.sections.map((sec) => (
          <CaptionsSection key={sec.id} sec={sec} />
        ))}

        <section className="wm-sec" aria-labelledby="captions-faq-title">
          <h2 id="captions-faq-title">{s.faqTitle}</h2>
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
            <div className="wm-closing-actions">{ctas}</div>
          </div>
        </section>
      </main>
      <SiteFooter config={siteConfig} />
    </>
  );
}

function CaptionsSection({ sec }: { sec: PageSection }): ReactNode {
  return (
    <section id={sec.id} className="wm-sec" aria-labelledby={`sec-${sec.id}`}>
      <h2 id={`sec-${sec.id}`}>{sec.title}</h2>
      <Rich text={sec.body} className="wm-sec-body" />
      {sec.steps && sec.steps.length > 0 ? (
        <ol className="wm-steps">
          {sec.steps.map((st) => (
            <li key={st.title}>
              <h3>{st.title}</h3>
              <Rich text={st.body} />
            </li>
          ))}
        </ol>
      ) : null}
      {sec.table ? (
        <div className="wm-table-wrap ss-scroll">
          <table className="wm-table">
            {sec.table.caption ? <caption>{sec.table.caption}</caption> : null}
            <thead>
              <tr>
                {sec.table.columns.map((col) => (
                  <th key={col} scope="col">
                    {col}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {sec.table.rows.map((row) => (
                <tr key={row.cells.join("|")}>
                  {row.cells.map((cell, i) => (
                    <td key={i}>{cell}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
      {sec.items && sec.items.length > 0 ? (
        <div className="wm-item-grid">
          {sec.items.map((it) => (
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
