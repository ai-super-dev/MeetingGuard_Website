import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Reveal } from "@/components/motion";
import { CheckList, Headline } from "@/components/page/blocks";
import { pricingContent, type PricingPlan } from "@/content/pricing";
import { localize, type Lang } from "@/lib/routes";
import { pageMetadata } from "@/lib/seo";
import { siteConfig } from "@/lib/site";

/*
 * The pricing page (M18): /pricing and /es/precios. Paddle reviews it before it
 * approves the company as a seller, and the payment page links to it. The text
 * lives in src/content/pricing.ts.
 */

const BACK = { en: "Back to home", es: "Volver al inicio" };

export function pricingMetadata(lang: Lang) {
  const c = pricingContent[lang];
  return pageMetadata({ lang, path: c.path, title: c.title, description: c.description });
}

function PlanCard({ plan }: { plan: PricingPlan }) {
  return (
    <div className="surface flex h-full flex-col rounded-2xl p-6" data-plan={plan.name}>
      <h2 className="text-[1.1rem] font-semibold text-white">{plan.name}</h2>
      {plan.note && <p className="mt-1 text-[0.8rem] text-white/50">{plan.note}</p>}
      <p className="mt-4 flex items-baseline gap-2">
        <span className="text-[1.75rem] font-semibold tracking-tight text-white">{plan.price}</span>
        {plan.per && <span className="text-[0.9rem] text-white/55">{plan.per}</span>}
      </p>
      {plan.yearly && <p className="mt-1 text-[0.85rem] text-white/60">{plan.yearly}</p>}
      <CheckList items={plan.features} className="mt-5" />
    </div>
  );
}

/** The support address in a line of text, as a mailto link. */
function WithSupportLink({ text }: { text: string }) {
  const [before, after] = text.split(siteConfig.supportEmail);
  if (after === undefined) return <>{text}</>;
  return (
    <>
      {before}
      <a href={`mailto:${siteConfig.supportEmail}`} className="text-white/85 underline underline-offset-2 hover:text-white">
        {siteConfig.supportEmail}
      </a>
      {after}
    </>
  );
}

export function PricingPage({ lang }: { lang: Lang }) {
  const c = pricingContent[lang];
  return (
    <section aria-labelledby="pricing-title" className="relative min-h-screen overflow-x-clip pt-32 sm:pt-40" data-pricing-page>
      <div
        aria-hidden
        className="pointer-events-none absolute -top-40 left-1/2 h-[480px] w-[720px] -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,rgba(190,20,40,0.2),transparent)] blur-2xl"
      />
      <div className="container-page relative max-w-6xl pb-24">
        <Link href={localize("/", lang)} className="inline-flex items-center gap-2 text-sm text-white/60 hover:text-white">
          <ArrowLeft className="h-4 w-4" aria-hidden /> {BACK[lang]}
        </Link>

        <Reveal>
          <p className="eyebrow mt-10">Meeting Guard AI</p>
          <Headline as="h1" id="pricing-title" line1={c.title} className="mt-3" />
          <p className="mt-6 max-w-3xl leading-relaxed text-white/70">{c.lead}</p>
        </Reveal>

        <Reveal delay={0.05} className="mt-12">
          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
            {c.plans.map((plan) => (
              <PlanCard key={plan.name} plan={plan} />
            ))}
          </div>
        </Reveal>

        <Reveal delay={0.1} className="mt-5">
          <div className="grid gap-5 lg:grid-cols-[1fr_2fr]">
            <PlanCard plan={c.pack} />
            <div className="surface rounded-2xl p-6 sm:p-8">
              <h2 className="text-[1.15rem] font-semibold text-white">{c.subscribeHeading}</h2>
              <ul className="mt-3 list-disc space-y-2 pl-5 leading-relaxed text-white/65 marker:text-white/30">
                {c.subscribe.map((way) => (
                  <li key={way.label}>
                    <strong className="font-semibold text-white/85">{way.label}</strong> {way.text}
                  </li>
                ))}
              </ul>
              {c.terms.map((line) => (
                <p key={line} className="mt-4 leading-relaxed text-white/65">
                  {line}
                </p>
              ))}
              <p className="mt-4 leading-relaxed text-white/65">
                <WithSupportLink text={c.questions} />
              </p>
              <p className="mt-2 leading-relaxed text-white/65">
                {c.seeAlso.map((part, i) =>
                  typeof part === "string" ? (
                    part
                  ) : (
                    <Link key={i} href={localize(part.path, lang)} className="text-white/85 underline underline-offset-2 hover:text-white">
                      {part.label}
                    </Link>
                  ),
                )}
              </p>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
