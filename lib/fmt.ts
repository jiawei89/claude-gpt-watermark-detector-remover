/**
 * Placeholder formatter for UI string templates.
 *
 * The string tables in lib/ui-strings.ts must stay plain strings: pages pass
 * uiStringsFor(language) across the server → client boundary as props, and
 * functions cannot cross that line. Keys that once carried values ("{count}
 * found") carry {placeholders} instead, and the client formats them here.
 */
export function fmt(template: string, args: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) =>
    key in args ? String(args[key]) : match,
  );
}
