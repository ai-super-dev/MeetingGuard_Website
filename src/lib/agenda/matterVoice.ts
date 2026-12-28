/*
 * Voice in Requests (W4): the pure helpers of the app's matterVoice.ts.
 * What the owner says is added to what they typed, and an email address said
 * out loud is written as an address. The server does the same with spoken
 * addresses (functions/src/matters/spoken.ts), so both stay alike.
 */

const CHAR = "A-Za-z0-9\\u00C0-\\u024F";
const WORD = `[${CHAR}]+`;
const DOT_WORDS = "dot|punto|ponto|point|punkt";
const UNDERSCORE_WORDS = "underscore|gui[oó]n\\s+bajo|underline|tiret\\s+bas|unterstrich";
const DASH_WORDS = "gui[oó]n|dash|hyphen|h[ií]fen|tiret|bindestrich";
const LOCAL_SEP = `(?:[._-]|\\s+(?:${DOT_WORDS}|${UNDERSCORE_WORDS}|${DASH_WORDS})\\s+)`;
const AT = "(?:\\s*@\\s*|\\s+(?:at|arroba|arobase)\\s+)";
const DOT = `(?:\\s*\\.(?=[${CHAR}])|\\s+(?:${DOT_WORDS})\\s+)`;
const LABEL = `${WORD}(?:-${WORD})*`;
const SPOKEN = new RegExp(`(^|[^${CHAR}._@-])(${WORD}(?:${LOCAL_SEP}${WORD})*)${AT}(${LABEL}(?:${DOT}${LABEL})*${DOT}[A-Za-z]{2,24})(?![${CHAR}@])`, "gi");
const LOCAL_SEP_ALL = new RegExp(LOCAL_SEP, "gi");
const DOT_ALL = new RegExp(DOT, "gi");

function separator(spoken: string): string {
  const word = spoken.trim().toLowerCase();
  if (word === "." || new RegExp(`^(?:${DOT_WORDS})$`).test(word)) return ".";
  if (word === "_" || new RegExp(`^(?:${UNDERSCORE_WORDS})$`).test(word)) return "_";
  return "-";
}

/** The text with every spoken email address written as an address ("ana at acme dot com" is ana@acme.com). */
export function spokenAddresses(text: string): string {
  return text.replace(SPOKEN, (_match, before: string, local: string, domain: string) => {
    const name = local.replace(LOCAL_SEP_ALL, separator);
    return before + `${name}@${domain.replace(DOT_ALL, ".")}`.toLowerCase();
  });
}

/** What the owner says is added to what they typed, never in its place. */
export function addSpoken(before: string, spoken: string): string {
  const typed = before.trim();
  const said = spoken.trim();
  if (!typed) return said;
  if (!said) return typed;
  return `${typed} ${said}`;
}
