import type { ReactNode } from "react";
import { Check } from "lucide-react";

/*
 * Small building blocks shared by the home sections and the legal pages, in
 * the landing page's style: the two-tone headline (white line, dim second
 * line), quiet dark surfaces and the crimson accent.
 */

/** Small bordered tag (e.g. "Android only"). */
export function Tag({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex items-center rounded-full border border-white/12 bg-white/[0.04] px-2.5 py-1 text-[0.72rem] font-medium whitespace-nowrap text-white/70">
      {children}
    </span>
  );
}

export function Headline({
  as: As = "h2",
  line1,
  line2,
  className = "",
  id,
}: {
  as?: "h1" | "h2";
  line1: ReactNode;
  line2?: ReactNode;
  className?: string;
  id?: string;
}) {
  const size = As === "h1" ? "text-[2.3rem] sm:text-[3.2rem] leading-[1.08]" : "text-[1.9rem] sm:text-[2.4rem] leading-[1.2]";
  return (
    <As id={id} className={`font-semibold tracking-[-0.025em] text-balance ${size} ${className}`}>
      {line1}
      {line2 && (
        <>
          <br />
          <span className="text-white/50">{line2}</span>
        </>
      )}
    </As>
  );
}

/** Check-mark list in the accent colour. */
/** Checkmarks in the corporate blue of the shield (Francisco, Dec 10); `tone="accent"` for the old red. */
export function CheckList({ items, className = "", tone = "brand" }: { items: readonly ReactNode[]; className?: string; tone?: "accent" | "brand" }) {
  return (
    <ul className={`space-y-3 ${className}`}>
      {items.map((p, i) => (
        <li key={i} className="flex items-start gap-3 text-[0.95rem] text-white/80">
          <span className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full ${tone === "brand" ? "bg-brand/15" : "bg-accent/15"}`}>
            <Check className={`h-3 w-3 ${tone === "brand" ? "text-brand-soft" : "text-accent-soft"}`} strokeWidth={3} aria-hidden />
          </span>
          {p}
        </li>
      ))}
    </ul>
  );
}

/**
 * Plain text with any email address turned into a mailto link and any https://
 * address into a link (a final period, comma, semicolon or closing bracket stays text).
 */
function WithLinks({ text }: { text: string }) {
  return text.split(/([\w.+-]+@[\w-]+\.[\w.]+\w|https:\/\/[^\s)]*[^\s).,;:])/).map((part, i) =>
    i % 2 ? (
      <a
        key={i}
        href={part.startsWith("https://") ? part : `mailto:${part}`}
        {...(part.startsWith("https://") ? { target: "_blank", rel: "noopener noreferrer" } : {})}
        className="break-words text-white/85 underline underline-offset-2 hover:text-white"
      >
        {part}
      </a>
    ) : (
      part
    ),
  );
}

/** Long-form text sections (legal). Each body item is a paragraph, or a bulleted list when it is an array. An empty heading shows no title. */
export function Prose({ sections }: { sections: readonly { heading: string; body: readonly (string | readonly string[])[] }[] }) {
  return (
    <div className="surface mx-auto max-w-3xl space-y-9 rounded-2xl p-6 sm:p-10">
      {sections.map((s) => (
        <div key={s.heading}>
          {s.heading && <h2 className="text-[1.15rem] font-semibold text-white">{s.heading}</h2>}
          {s.body.map((block, i) =>
            typeof block === "string" ? (
              // without a heading, the first paragraph starts at the top of the box
              <p key={i} className="mt-3 leading-relaxed text-white/65 first:mt-0">
                <WithLinks text={block} />
              </p>
            ) : (
              <ul key={i} className="mt-3 list-disc space-y-1.5 pl-5 leading-relaxed text-white/65 marker:text-white/30">
                {block.map((li) => (
                  <li key={li}>
                    <WithLinks text={li} />
                  </li>
                ))}
              </ul>
            ),
          )}
        </div>
      ))}
    </div>
  );
}
