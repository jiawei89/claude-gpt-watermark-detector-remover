// The watermark artifact engine — pure text analysis, no DOM, no network.
// Shared by the detector, the remover and the file cleaner. Everything here
// runs on the visitor's own device for the free tools.

export type FindingKind = "invisible" | "markup" | "stylistic";
export type Confidence = "high" | "medium" | "low";

export type Finding = {
  kind: FindingKind;
  /** Human name, e.g. "Zero-width space" or "Leftover markup". */
  title: string;
  /** Code point label, e.g. "U+200B". */
  codePoint?: string;
  /** The raw character (for inline sliver marking in the proof view). */
  char?: string;
  /** Class value or phrase that named the finding, printed in the report. */
  evidence?: string;
  count: number;
  /** Character offsets of every occurrence. */
  positions: number[];
  detail: string;
  confidence: Confidence;
  /** How the cleanup pass fixes it. */
  fix: "strip" | "strip-tags" | "reword";
};

export type Detection = {
  findings: Finding[];
  /** Mechanical artifacts: invisible characters + leftover markup. */
  mechanical: number;
  stylistic: number;
  /** True only when nothing was found at all. */
  clean: boolean;
  /** 0-100 watermark signal score. */
  score: number;
  verdict: string;
};

type InvisibleDef = {
  name: string;
  codePoint: string;
  detail: string;
  confidence: Confidence;
};

const INVISIBLE_CHARS: Record<string, InvisibleDef> = {
  "\u200B": { name: "Zero-width space", codePoint: "U+200B", detail: "Invisible separator used to space out hidden patterns inside ordinary words.", confidence: "high" },
  "\u200C": { name: "Zero-width non-joiner", codePoint: "U+200C", detail: "Invisible mark that changes how letters join; a common watermark carrier.", confidence: "high" },
  "\u200D": { name: "Zero-width joiner", codePoint: "U+200D", detail: "Invisible joiner used to glue characters into hidden sequences.", confidence: "high" },
  "\u2060": { name: "Word joiner", codePoint: "U+2060", detail: "Invisible character with no width and no joining role; classic hiding spot.", confidence: "high" },
  "\u2061": { name: "Function application", codePoint: "U+2061", detail: "Invisible mathematical operator that should never appear in prose.", confidence: "high" },
  "\u2062": { name: "Invisible times", codePoint: "U+2062", detail: "Invisible mathematical operator that should never appear in prose.", confidence: "high" },
  "\u2063": { name: "Invisible separator", codePoint: "U+2063", detail: "Invisible mathematical separator that should never appear in prose.", confidence: "high" },
  "\u2064": { name: "Invisible plus", codePoint: "U+2064", detail: "Invisible mathematical operator that should never appear in prose.", confidence: "high" },
  "\uFEFF": { name: "Zero-width no-break space (BOM)", codePoint: "U+FEFF", detail: "Byte-order mark smuggled into the middle of text; invisible and misplaced here.", confidence: "high" },
  "\u180E": { name: "Mongolian vowel separator", codePoint: "U+180E", detail: "Reclassified as invisible in Unicode 6.3; a known watermark carrier.", confidence: "high" },
  "\u00AD": { name: "Soft hyphen", codePoint: "U+00AD", detail: "Invisible hyphenation hint that only shows at a line break; often machine-inserted.", confidence: "medium" },
  "\u202F": { name: "Narrow no-break space", codePoint: "U+202F", detail: "Tight space some models insert around punctuation; a spacing signal rather than ordinary prose spacing.", confidence: "medium" },
  "\u200E": { name: "Left-to-right mark", codePoint: "U+200E", detail: "Direction mark with no width; can encode hidden bit patterns.", confidence: "high" },
  "\u200F": { name: "Right-to-left mark", codePoint: "U+200F", detail: "Direction mark with no width; can encode hidden bit patterns.", confidence: "high" },
  "\u202A": { name: "Left-to-right embedding", codePoint: "U+202A", detail: "Bidirectional formatting mark; changes text direction invisibly.", confidence: "high" },
  "\u202B": { name: "Right-to-left embedding", codePoint: "U+202B", detail: "Bidirectional formatting mark; changes text direction invisibly.", confidence: "high" },
  "\u202C": { name: "Pop directional formatting", codePoint: "U+202C", detail: "Bidirectional formatting mark; pairs with an embedding mark.", confidence: "high" },
  "\u202D": { name: "Left-to-right override", codePoint: "U+202D", detail: "Bidirectional override; forces direction invisibly.", confidence: "high" },
  "\u202E": { name: "Right-to-left override", codePoint: "U+202E", detail: "Bidirectional override; can flip the visual order of characters.", confidence: "high" },
  "\u2066": { name: "Left-to-right isolate", codePoint: "U+2066", detail: "Bidirectional isolate; invisible direction container.", confidence: "high" },
  "\u2067": { name: "Right-to-left isolate", codePoint: "U+2067", detail: "Bidirectional isolate; invisible direction container.", confidence: "high" },
  "\u2068": { name: "First strong isolate", codePoint: "U+2068", detail: "Bidirectional isolate; invisible direction container.", confidence: "high" },
  "\u2069": { name: "Pop directional isolate", codePoint: "U+2069", detail: "Bidirectional isolate; pairs with an opening isolate.", confidence: "high" },
};

const HTML_ENTITIES: Record<string, string> = {
  "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&#39;": "'", "&apos;": "'", "&nbsp;": " ",
};

/** AI-flavored phrasing the stylistic pass flags. Lowercase; matched whole-phrase. */
const AI_PHRASES = [
  "delve into", "delving into", "tapestry", "testament to", "in the landscape of",
  "navigate the", "navigating the", "it is important to note", "it's important to note",
  "genuine inflection point", "in conclusion", "unlock the", "dive into",
  "in today's fast-paced", "ever-evolving", "seamless integration", "harness the power",
];

const TAG_RE = /<\/?[a-zA-Z][^<>]*>/g;
const ATTR_EVIDENCE_RE = /\b(class|style|data-[a-zA-Z-]+)\s*=\s*"([^"]*)"/i;

function isWordChar(ch: string): boolean {
  return /[A-Za-z0-9'’\-]/.test(ch);
}

function wordCount(text: string): number {
  const m = text.match(/[^\s]+/g);
  return m ? m.length : 0;
}

/** Scan for invisible and bidirectional control characters. */
function scanInvisible(text: string): Finding[] {
  const found = new Map<string, Finding>();
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const def = INVISIBLE_CHARS[ch];
    if (!def) continue;
    let f = found.get(def.codePoint);
    if (!f) {
      f = {
        kind: "invisible",
        title: def.name,
        codePoint: def.codePoint,
        char: ch,
        count: 0,
        positions: [],
        detail: def.detail,
        confidence: def.confidence,
        fix: "strip",
      };
      found.set(def.codePoint, f);
    }
    f.count += 1;
    f.positions.push(i);
  }
  return [...found.values()];
}

/** Scan for leftover assistant markup: HTML tags, attributes and comments. */
function scanMarkup(text: string): Finding[] {
  const findings: Finding[] = [];
  const tags = new Map<string, number[]>();
  const attrs = new Map<string, number[]>();
  let m: RegExpExecArray | null;
  TAG_RE.lastIndex = 0;
  while ((m = TAG_RE.exec(text)) !== null) {
    const raw = m[0];
    const name = raw.match(/^<\/?([a-zA-Z][a-zA-Z0-9]*)/)?.[1]?.toLowerCase() ?? "tag";
    if (!tags.has(name)) tags.set(name, []);
    tags.get(name)!.push(m.index);
    const attr = raw.match(ATTR_EVIDENCE_RE);
    if (attr) {
      const key = `${attr[1]}="${attr[2]}"`;
      if (!attrs.has(key)) attrs.set(key, []);
      attrs.get(key)!.push(m.index);
    }
  }
  // Comments: <!-- ... -->
  const commentRe = /<!--[\s\S]*?-->/g;
  const comments: number[] = [];
  while ((m = commentRe.exec(text)) !== null) comments.push(m.index);
  if (comments.length > 0) {
    findings.push({
      kind: "markup", title: "Leftover markup", evidence: "HTML comment",
      count: comments.length, positions: comments,
      detail: "HTML comment left in the text by the generating tool.",
      confidence: "high", fix: "strip-tags",
    });
  }
  for (const [key, positions] of attrs) {
    findings.push({
      kind: "markup", title: "Leftover markup", evidence: key,
      count: positions.length, positions,
      detail: `Attribute ${key} carried over inside a ${positions.length > 1 ? "set of tags" : "tag"} — assistant markup that survives a copy and paste.`,
      confidence: "high", fix: "strip-tags",
    });
  }
  for (const [name, positions] of tags) {
    findings.push({
      kind: "markup", title: "Leftover markup", evidence: `<${name}>`,
      count: positions.length, positions,
      detail: `<${name}> tag markup left in the text; the words inside are kept, the wrapper is not.`,
      confidence: "high", fix: "strip-tags",
    });
  }
  return findings;
}

/** Scan for stylistic signals: em-dash density, AI phrasing, uniform rhythm. */
function scanStylistic(text: string): Finding[] {
  const findings: Finding[] = [];
  const words = wordCount(text);
  // Em-dash / en-dash density per 100 words.
  const dashRe = /[—–]/g;
  const dashPositions: number[] = [];
  let m: RegExpExecArray | null;
  while ((m = dashRe.exec(text)) !== null) dashPositions.push(m.index);
  const dashDensity = words > 0 ? (dashPositions.length / words) * 100 : 0;
  if (dashPositions.length >= 2 && dashDensity > 2.2) {
    findings.push({
      kind: "stylistic", title: "Em-dash density",
      count: dashPositions.length, positions: dashPositions,
      detail: `${dashPositions.length} em-dashes across ${words} words (${dashDensity.toFixed(1)} per 100) — a rhythm typical of AI prose.`,
      confidence: "low", fix: "reword",
    });
  }
  // AI-flavored phrasing.
  const lower = text.toLowerCase();
  const phraseHits: { phrase: string; at: number }[] = [];
  for (const phrase of AI_PHRASES) {
    let idx = lower.indexOf(phrase);
    while (idx !== -1) {
      const before = idx === 0 ? " " : lower[idx - 1];
      const after = idx + phrase.length >= lower.length ? " " : lower[idx + phrase.length];
      if (!isWordChar(before) && !isWordChar(after)) phraseHits.push({ phrase, at: idx });
      idx = lower.indexOf(phrase, idx + phrase.length);
    }
  }
  if (phraseHits.length > 0) {
    const list = [...new Set(phraseHits.map((h) => h.phrase))];
    findings.push({
      kind: "stylistic", title: "AI-flavored phrasing",
      evidence: list.slice(0, 3).join(", "),
      count: phraseHits.length, positions: phraseHits.map((h) => h.at),
      detail: `Phrasing typical of AI drafts: ${list.map((p) => `“${p}”`).join(", ")}. A rewording pass can replace these.`,
      confidence: "low", fix: "reword",
    });
  }
  // Uniform sentence rhythm.
  const sentences = text.split(/[.!?]+(?:\s|$)/).map((s) => s.trim()).filter((s) => s.length > 0);
  if (sentences.length >= 6) {
    const lens = sentences.map((s) => wordCount(s));
    const mean = lens.reduce((a, b) => a + b, 0) / lens.length;
    const variance = lens.reduce((a, b) => a + (b - mean) * (b - mean), 0) / lens.length;
    const sd = Math.sqrt(variance);
    if (sd < 3.4 && mean >= 8) {
      findings.push({
        kind: "stylistic", title: "Uniform sentence rhythm",
        count: sentences.length, positions: [],
        detail: `${sentences.length} sentences average ${mean.toFixed(1)} words with very little variation (SD ${sd.toFixed(1)}) — machine-even rhythm.`,
        confidence: "low", fix: "reword",
      });
    }
  }
  return findings;
}

/** Full detection pass. Deterministic, pure, and fast for page-sized text. */
export function detectArtifacts(text: string): Detection {
  const findings = [
    ...scanInvisible(text),
    ...scanMarkup(text),
    ...scanStylistic(text),
  ];
  const mechanical = findings
    .filter((f) => f.kind !== "stylistic")
    .reduce((a, f) => a + f.count, 0);
  const stylistic = findings
    .filter((f) => f.kind === "stylistic")
    .reduce((a, f) => a + f.count, 0);
  const score = Math.min(100, findings.reduce((a, f) => {
    const weight = f.kind === "invisible" ? 12 : f.kind === "markup" ? 10 : 4;
    return a + f.count * weight;
  }, 0));
  return {
    findings,
    mechanical,
    stylistic,
    clean: findings.length === 0,
    score,
    verdict: findings.length === 0 ? "No watermark artifacts" : "Watermark signals found",
  };
}

const ENTITIES_RE = /&(?:amp|lt|gt|quot|#39|apos|nbsp);/g;

/** Deterministic cleanup: strip invisible characters and markup wrappers. */
export function cleanText(text: string): string {
  let out = "";
  for (const ch of text) {
    if (INVISIBLE_CHARS[ch]) continue;
    out += ch;
  }
  // Strip HTML tags, keep their inner text.
  out = out.replace(TAG_RE, " ");
  // Decode the entities a paste commonly carries.
  out = out.replace(ENTITIES_RE, (e) => HTML_ENTITIES[e] ?? e);
  // Tidy the joins tag removal leaves behind.
  out = out.replace(/[ \t]{2,}/g, " ");
  out = out.replace(/ ([,.;:!?])/g, "$1");
  out = out.replace(/\(\s+/g, "(").replace(/\s+\)/g, ")");
  out = out.split("\n").map((line) => line.replace(/^\s+|\s+$/g, "")).join("\n");
  out = out.replace(/\n{3,}/g, "\n\n");
  return out.trim();
}

/** Pass-2 punctuation normalization the remover promises: decorative dashes
 *  and fancy quotes become their plain ASCII forms. Visible text changes, so
 *  only the remover's second pass uses it. */
export function normalizePunct(text: string): string {
  return text
    .replace(/[\u2010\u2012\u2013\u2014\u2015]/g, "-")
    .replace(/[\u2018\u2019\u201A\u201B]/g, "'")
    .replace(/[\u201C\u201D\u201E\u201F]/g, '"')
    .replace(/\u2026/g, "...");
}

/** Signature-targeted rewording the remover's jtbd promises: every phrase the
 *  stylistic pass flags is replaced at word boundaries with plain prose. Longest
 *  phrase first so no replacement is a prefix of another; a replacement never
 *  appears in AI_PHRASES, so the re-check after it comes back clean. */
const REWRITES: Array<[string, string]> = [
  ["in the landscape of", "in"],
  ["it is important to note that", "note that"],
  ["it's important to note that", "note that"],
  ["it is important to note", "note that"],
  ["it's important to note", "note that"],
  ["genuine inflection point", "real turning point"],
  ["in today's fast-paced", "in today's"],
  ["seamless integration", "smooth connection"],
  ["harness the power", "use the strength"],
  ["testament to", "proof of"],
  ["delving into", "looking into"],
  ["delve into", "look into"],
  ["navigating the", "handling the"],
  ["navigate the", "handle the"],
  ["in conclusion", "to sum up"],
  ["unlock the", "open the"],
  ["dive into", "look into"],
  ["ever-evolving", "changing"],
  ["tapestry", "mix"],
];

function escapeRe(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function rewordPhrases(text: string): string {
  let out = text;
  for (const [from, to] of REWRITES) {
    const re = new RegExp(`(?<![A-Za-z0-9'\u2019-])${escapeRe(from)}(?![A-Za-z0-9'\u2019-])`, "gi");
    out = out.replace(re, (m) => {
      const first = m[0];
      const capped = first === first.toUpperCase() && first !== first.toLowerCase();
      return capped ? to[0].toUpperCase() + to.slice(1) : to;
    });
  }
  return out;
}

export function codePointLabel(ch: string): string {
  const cp = ch.codePointAt(0) ?? 0;
  return `U+${cp.toString(16).toUpperCase().padStart(4, "0")}`;
}

/** Line:column for a character offset — how the report pins each position. */
export function lineColAt(text: string, offset: number): string {
  let line = 1;
  let col = 1;
  for (let i = 0; i < offset && i < text.length; i++) {
    if (text[i] === "\n") { line += 1; col = 1; } else { col += 1; }
  }
  return `line ${line}, col ${col}`;
}

export function confidenceLabel(c: Confidence): string {
  return c === "high" ? "High confidence" : c === "medium" ? "Medium confidence" : "Low confidence";
}
