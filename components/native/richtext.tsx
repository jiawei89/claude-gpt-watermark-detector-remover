import type { ReactNode } from "react";

// Renders the approved copy's body strings client-safely: paragraphs split on
// blank lines, [text](href) links and **bold**. Nothing else is interpreted,
// and no raw HTML passes through.

function inline(text: string, keyBase: string): ReactNode[] {
  const parts: ReactNode[] = [];
  const re = /\[([^\]]+)\]\(([^()\s]+)\)|\*\*([^*]+)\*\*/g;
  let last = 0;
  let k = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    if (m.index > last) parts.push(text.slice(last, m.index));
    if (m[1]) {
      parts.push(
        <a key={`${keyBase}-${k++}`} href={m[2]}>
          {m[1]}
        </a>,
      );
    } else {
      parts.push(<strong key={`${keyBase}-${k++}`}>{m[3]}</strong>);
    }
    last = m.index + m[0].length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return parts;
}

export function Inline({ text }: { text: string }) {
  return <>{inline(text, "i")}</>;
}

export function Rich({ text, className }: { text: string; className?: string }) {
  const paras = text.split(/\n{2,}/);
  return (
    <div className={className}>
      {paras.map((p, i) => (
        <p key={i}>{inline(p, String(i))}</p>
      ))}
    </div>
  );
}
