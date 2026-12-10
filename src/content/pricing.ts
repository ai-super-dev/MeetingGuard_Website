import type { Lang } from "@/lib/routes";

/*
 * The pricing page (M18, for Paddle's review): Dusko's wording of December 9,
 * 2026 (docs/v2/M18-WEBSITE-PRICING-REFUND.md, part 1). The numbers follow the
 * app's Plans screen (src/screens/pricing/pricingModel.ts and the limits in
 * src/core/aiContract.ts of the app) and the approved web prices, which are the
 * store prices. When the app changes, this page changes with it. Plain
 * punctuation only (no dashes as pauses, no ellipsis, no curly quotes).
 */

export type PricingPlan = {
  name: string;
  /** The monthly price as shown ("USD 7.99" / "7,99 USD"). */
  price: string;
  per: string;
  /** The yearly price line, when the plan has one. */
  yearly?: string;
  /** Shown under the price (the pack: who can buy it). */
  note?: string;
  features: readonly string[];
};

export type PricingContent = {
  path: string;
  title: string;
  description: string;
  lead: string;
  plans: readonly PricingPlan[];
  pack: PricingPlan;
  subscribeHeading: string;
  subscribe: readonly { label: string; text: string }[];
  terms: readonly string[];
  questions: string;
  /** "See also our Refund policy, ...": text, and links given by their language-neutral path. */
  seeAlso: readonly (string | { path: string; label: string })[];
};

export const pricingContent: Record<Lang, PricingContent> = {
  en: {
    path: "/pricing",
    title: "Plans and pricing",
    description: "Meeting Guard AI plans and prices: Free, Pro, Premium and Assistant, monthly or yearly, plus the Requests pack.",
    lead: "Meeting Guard AI works on iPhone, Android, the web and your computer with one account. Your plan applies on every device.",
    plans: [
      {
        name: "Free",
        price: "USD 0",
        per: "",
        features: [
          "Meetings, notes and alerts",
          "Google Calendar and phone calendar sync",
          "10 free AI actions in your first 7 days, up to 3 a day",
          "Then 10 free AI actions every month",
          "Try the executive assistant: 2 Requests in your first 7 days",
        ],
      },
      {
        name: "Pro",
        price: "USD 7.99",
        per: "a month",
        yearly: "or USD 79.99 a year",
        features: ["Everything in Free", "100 AI actions per month"],
      },
      {
        name: "Premium",
        price: "USD 14.99",
        per: "a month",
        yearly: "or USD 149.99 a year",
        features: ["Everything in Free", "400 AI actions per month", "The executive assistant: 3 Requests per month"],
      },
      {
        name: "Assistant",
        price: "USD 19.99",
        per: "a month",
        yearly: "or USD 199.99 a year",
        features: [
          "Everything in Premium",
          "400 AI actions per month",
          "25 Requests and 250 assistant emails per month",
          "60 minutes of read-aloud voice per month",
          "Need more? Add 10 Requests at any time",
        ],
      },
    ],
    pack: {
      name: "Requests pack",
      price: "USD 4.99",
      per: "",
      note: "Assistant plan only",
      features: ["10 extra Requests and 100 extra assistant emails for the month you buy it"],
    },
    subscribeHeading: "How to subscribe",
    subscribe: [
      { label: "In the app:", text: "on iPhone through the App Store, on Android through Google Play." },
      {
        label: "On the web:",
        text: "from Plans in the Meeting Guard AI web app or desktop app. Web purchases are sold and billed by our reseller Paddle.com.",
      },
    ],
    terms: [
      "Prices are shown in US dollars. Your local price, and any VAT or sales tax that applies, is shown before you pay. Subscriptions renew automatically at the same price each month or year until you cancel. You can cancel at any time and keep your plan until the end of the period you paid for.",
    ],
    questions: "Questions about a plan: support@meetingguard.ai.",
    seeAlso: [
      "See also our ",
      { path: "/refund-policy", label: "Refund policy" },
      ", ",
      { path: "/terms-of-service", label: "Terms of Service" },
      " and ",
      { path: "/privacy-policy", label: "Privacy Policy" },
      ".",
    ],
  },
  es: {
    path: "/pricing",
    title: "Planes y precios",
    description: "Planes y precios de Meeting Guard AI: Gratis, Pro, Premium y Asistente, al mes o al año, y el paquete de encargos.",
    lead: "Meeting Guard AI funciona en iPhone, Android, la web y tu computadora con una sola cuenta. Tu plan vale en todos tus dispositivos.",
    plans: [
      {
        name: "Gratis",
        price: "0 USD",
        per: "",
        features: [
          "Reuniones, notas y alertas",
          "Sincronización con Google Calendar y el calendario del teléfono",
          "10 acciones de IA gratis en tus primeros 7 días, hasta 3 al día",
          "Después, 10 acciones de IA gratis cada mes",
          "Prueba el asistente ejecutivo: 2 encargos en tus primeros 7 días",
        ],
      },
      {
        name: "Pro",
        price: "7,99 USD",
        per: "al mes",
        yearly: "o 79,99 USD al año",
        features: ["Todo lo de Gratis", "100 acciones de IA al mes"],
      },
      {
        name: "Premium",
        price: "14,99 USD",
        per: "al mes",
        yearly: "o 149,99 USD al año",
        features: ["Todo lo de Gratis", "400 acciones de IA al mes", "El asistente ejecutivo: 3 encargos al mes"],
      },
      {
        name: "Asistente",
        price: "19,99 USD",
        per: "al mes",
        yearly: "o 199,99 USD al año",
        features: [
          "Todo lo de Premium",
          "400 acciones de IA al mes",
          "25 encargos y 250 correos del asistente al mes",
          "60 minutos de voz de lectura al mes",
          "¿Necesitas más? Añade 10 encargos cuando quieras",
        ],
      },
    ],
    pack: {
      name: "Paquete de encargos",
      price: "4,99 USD",
      per: "",
      note: "Solo con el plan Asistente",
      features: ["10 encargos y 100 correos del asistente extra para el mes en que lo compras"],
    },
    subscribeHeading: "Cómo suscribirte",
    subscribe: [
      { label: "En la app:", text: "en iPhone a través de App Store, en Android a través de Google Play." },
      {
        label: "En la web:",
        text: "desde Planes en la app web o la app de escritorio de Meeting Guard AI. Las compras web las vende y cobra nuestro revendedor Paddle.com.",
      },
    ],
    terms: [
      "Los precios se muestran en dólares estadounidenses. Antes de pagar ves tu precio local y el IVA o impuesto sobre las ventas que corresponda. Las suscripciones se renuevan automáticamente al mismo precio cada mes o cada año hasta que las cancelas. Puedes cancelar en cualquier momento y conservas tu plan hasta el final del periodo pagado.",
    ],
    questions: "Preguntas sobre un plan: support@meetingguard.ai.",
    seeAlso: [
      "Consulta también nuestra ",
      { path: "/refund-policy", label: "Política de reembolso" },
      ", los ",
      { path: "/terms-of-service", label: "Términos del servicio" },
      " y la ",
      { path: "/privacy-policy", label: "Política de privacidad" },
      ".",
    ],
  },
};
