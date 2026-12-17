import type { Lang } from "@/lib/routes";

/*
 * The "Desktop app" page (/desktop-app, S8): how to install the Meeting Guard
 * AI web app as an app on Windows and Mac. Francisco's review of Dec 10: the
 * main content shows on load, the install button follows the visitor's
 * computer, the store badges stand out, and the page says "Meeting Guard AI
 * web app" instead of "web agenda".
 * Plain punctuation only (no dashes, curly quotes, ellipses or arrows).
 */

export type DesktopOs = "windows" | "mac";

/** Anchors of the install steps (shared by the page and its install button). */
export const STEPS_ID = { chromium: "install-chrome-edge", safari: "install-safari", all: "install-steps" } as const;

export type DesktopAppContent = {
  path: string;
  title: string;
  description: string;
  lead: string;
  /** The main button, per computer. */
  install: Record<DesktopOs, string>;
  /** The small link to the other computer's steps. */
  other: Record<DesktopOs, string>;
  /** Under the button: what happens when it is clicked. */
  installNote: string;
  /** Firefox cannot install apps. */
  firefox: string;
  /** On a phone: the desktop app is installed from a computer. */
  onPhone: string;
  /** Already open as the installed app. */
  installedNote: string;
  open: string;
  free: string;
  screenshotAlt: string;
  phoneHeading: string;
  phoneText: string;
  gainsHeading: string;
  gains: readonly string[];
  installHeading: string;
  /** Chrome or Edge (Windows or Mac), and Safari on a Mac. */
  ways: Record<"chromium" | "safari", { heading: string; note?: string; steps: readonly string[] }>;
  goodHeading: string;
  good: readonly string[];
};

export const desktopAppContent: Record<Lang, DesktopAppContent> = {
  en: {
    path: "/desktop-app",
    title: "Meeting Guard AI on your computer",
    description: "Install Meeting Guard AI on Windows or Mac: your meetings and tasks in their own window, with their own icon and notifications.",
    lead: "Install the Meeting Guard AI web app on Windows or Mac. It opens in its own window with its own icon, and it uses the same account as your phone, so your meetings and tasks are already there.",
    install: { windows: "Install for Windows", mac: "Install for Mac" },
    other: { windows: "Using a Mac? See the steps", mac: "Using Windows? See the steps" },
    installNote: "Free. Nothing to download: it installs from your browser in a few seconds.",
    firefox: "Firefox cannot install apps. Open this page in Chrome, Edge or Safari, or use the web app in a tab.",
    onPhone: "To install the desktop app, open this page on your Windows or Mac computer.",
    installedNote: "You are already using the desktop app.",
    open: "Open the web app",
    free: "Free with your Meeting Guard AI account",
    screenshotAlt: "The Meeting Guard AI desktop app on a computer, showing the next meeting, open tasks and today's meetings.",
    phoneHeading: "Get the phone app",
    phoneText: "You create your account in the iPhone or Android app. The desktop app then signs in with the same account.",
    gainsHeading: "What you get",
    gains: [
      "Its own window and icon, in the taskbar, the Start menu, the Dock or Launchpad.",
      "Right-click the icon for New meeting, Meetings, Calendar and Tasks (Chrome and Edge).",
      "Meeting alerts as notifications on your computer.",
      "A clear screen when there is no internet, and a short message when a new version is ready.",
      "Everything you change reaches your phone by itself.",
    ],
    installHeading: "How to install it",
    ways: {
      chromium: {
        heading: "Windows or Mac, with Chrome or Edge",
        steps: [
          "Click the install button on this page, or open the Meeting Guard AI web app and sign in.",
          "If you are in the web app, click Install the app in the side menu, or the install icon at the right of the address bar.",
          "Click Install. Meeting Guard AI opens in its own window.",
        ],
      },
      safari: {
        heading: "Mac, with Safari",
        note: "Needs macOS 14 Sonoma or later.",
        steps: [
          "Open the Meeting Guard AI web app in Safari and sign in.",
          "In the menu bar, choose File, then Add to Dock.",
          "Click Add, then open Meeting Guard AI from the Dock.",
        ],
      },
    },
    goodHeading: "Good to know",
    good: [
      "There is nothing to download: the app comes from the website and updates by itself.",
      "It needs an internet connection for your meetings and tasks, like the web app.",
      "Notifications: allow them when your browser asks, or turn them on in Profile, under Notifications on this computer.",
      "With the app closed, alerts arrive while Chrome or Edge keeps running in the background. Keep that allowed in the browser's System settings, and after you restart your computer, open the browser or the app once.",
      "Installed in both Chrome and Edge? Each one shows its own notifications, so every alert appears twice. Keep Notifications on this computer on in only one of them.",
      "Firefox cannot install apps. In Firefox, use the web app in a tab.",
      "Before you remove it, turn off Notifications on this computer in Profile: the browser keeps its permission, so alerts could still arrive. Then, on Windows, or on a Mac with Chrome or Edge, open the app's menu (the three dots at the top) and choose Uninstall. On a Mac with Safari, drag Meeting Guard AI from the Applications folder in your home folder to the Trash.",
    ],
  },
  es: {
    path: "/desktop-app",
    title: "Meeting Guard AI en tu ordenador",
    description: "Instala Meeting Guard AI en Windows o Mac: tus reuniones y tareas en su propia ventana, con su propio icono y notificaciones.",
    lead: "Instala la app web de Meeting Guard AI en Windows o Mac. Se abre en su propia ventana con su propio icono y usa la misma cuenta que tu teléfono, así que tus reuniones y tareas ya están ahí.",
    install: { windows: "Instalar en Windows", mac: "Instalar en Mac" },
    other: { windows: "¿Usas un Mac? Mira los pasos", mac: "¿Usas Windows? Mira los pasos" },
    installNote: "Gratis. No hay nada que descargar: se instala desde tu navegador en unos segundos.",
    firefox: "Firefox no puede instalar apps. Abre esta página en Chrome, Edge o Safari, o usa la app web en una pestaña.",
    onPhone: "Para instalar la app de escritorio, abre esta página en tu ordenador con Windows o Mac.",
    installedNote: "Ya estás usando la app de escritorio.",
    open: "Abrir la app web",
    free: "Gratis con tu cuenta de Meeting Guard AI",
    screenshotAlt: "La app de escritorio de Meeting Guard AI en un ordenador, con la próxima reunión, las tareas pendientes y las reuniones de hoy.",
    phoneHeading: "Descarga la app del teléfono",
    phoneText: "Tu cuenta se crea en la app de iPhone o Android. Después, la app de escritorio inicia sesión con la misma cuenta.",
    gainsHeading: "Lo que obtienes",
    gains: [
      "Su propia ventana e icono, en la barra de tareas, el menú Inicio, el Dock o Launchpad.",
      "Haz clic derecho en el icono para Nueva reunión, Reuniones, Calendario y Tareas (Chrome y Edge).",
      "Las alertas de reuniones como notificaciones en tu ordenador.",
      "Una pantalla clara cuando no hay internet y un aviso breve cuando hay una nueva versión.",
      "Todo lo que cambias llega solo a tu teléfono.",
    ],
    installHeading: "Cómo instalarla",
    ways: {
      chromium: {
        heading: "Windows o Mac, con Chrome o Edge",
        steps: [
          "Haz clic en el botón de instalar de esta página, o abre la app web de Meeting Guard AI e inicia sesión.",
          "Si estás en la app web, haz clic en Instalar la app en el menú lateral, o en el icono de instalar a la derecha de la barra de direcciones.",
          "Haz clic en Instalar. Meeting Guard AI se abre en su propia ventana.",
        ],
      },
      safari: {
        heading: "Mac, con Safari",
        note: "Necesita macOS 14 Sonoma o posterior.",
        steps: [
          "Abre la app web de Meeting Guard AI en Safari e inicia sesión.",
          "En la barra de menús, elige Archivo y después Añadir al Dock.",
          "Haz clic en Añadir y abre Meeting Guard AI desde el Dock.",
        ],
      },
    },
    goodHeading: "Conviene saber",
    good: [
      "No hay nada que descargar: la app viene de la web y se actualiza sola.",
      "Necesita conexión a internet para tus reuniones y tareas, como la app web.",
      "Notificaciones: permítelas cuando el navegador te lo pregunte, o actívalas en Perfil, en Notificaciones en este ordenador.",
      "Con la app cerrada, las alertas llegan mientras Chrome o Edge siguen funcionando en segundo plano. Deja eso permitido en los ajustes de Sistema del navegador y, después de reiniciar el ordenador, abre el navegador o la app una vez.",
      "¿La instalaste en Chrome y en Edge? Cada uno muestra sus propias notificaciones, así que cada alerta aparece dos veces. Deja Notificaciones en este ordenador activadas solo en uno de ellos.",
      "Firefox no puede instalar apps. En Firefox, usa la app web en una pestaña.",
      "Antes de quitarla, desactiva Notificaciones en este ordenador en Perfil: el navegador conserva su permiso, así que podrían seguir llegando alertas. Después, en Windows, o en un Mac con Chrome o Edge, abre el menú de la app (los tres puntos de arriba) y elige Desinstalar. En un Mac con Safari, arrastra Meeting Guard AI desde la carpeta Aplicaciones de tu carpeta de inicio a la Papelera.",
    ],
  },
};
