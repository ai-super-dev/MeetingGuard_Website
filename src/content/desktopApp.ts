import type { Lang } from "@/lib/routes";

/*
 * The "Desktop app" page (/desktop-app, S8): how to install the web agenda as
 * an app on Windows and Mac. Draft text for Francisco's approval on staging.
 * Plain punctuation only (no dashes, curly quotes, ellipses or arrows).
 */

export type DesktopAppContent = {
  path: string;
  title: string;
  description: string;
  lead: string;
  open: string;
  note: string;
  gainsHeading: string;
  gains: readonly string[];
  installHeading: string;
  ways: readonly { heading: string; note?: string; steps: readonly string[] }[];
  goodHeading: string;
  good: readonly string[];
};

export const desktopAppContent: Record<Lang, DesktopAppContent> = {
  en: {
    path: "/desktop-app",
    title: "Meeting Guard AI on your computer",
    description: "Install Meeting Guard AI on Windows or Mac: your agenda in its own window, with its own icon and notifications.",
    lead: "Install the web agenda as an app on Windows or Mac. It opens in its own window with its own icon, and it uses the same account as your phone, so your meetings and tasks are already there.",
    open: "Open the web agenda",
    note: "You create your account in the phone app.",
    gainsHeading: "What you get",
    gains: [
      "Its own window and icon, in the taskbar, the Start menu, the Dock or Launchpad.",
      "Right-click the icon for New meeting, Meetings, Calendar and Tasks (Chrome and Edge).",
      "Meeting alerts as notifications on your computer.",
      "A clear screen when there is no internet, and a short message when a new version is ready.",
      "Everything you change reaches your phone by itself.",
    ],
    installHeading: "How to install it",
    ways: [
      {
        heading: "Windows or Mac, with Chrome or Edge",
        steps: [
          "Open the web agenda and sign in.",
          "Click Install the app in the side menu, or the install icon at the right of the address bar.",
          "Click Install. Meeting Guard AI opens in its own window.",
        ],
      },
      {
        heading: "Mac, with Safari",
        note: "Needs macOS 14 Sonoma or later.",
        steps: ["Open the web agenda in Safari and sign in.", "In the menu bar, choose File, then Add to Dock.", "Click Add, then open Meeting Guard AI from the Dock."],
      },
    ],
    goodHeading: "Good to know",
    good: [
      "There is nothing to download: the app comes from the website and updates by itself.",
      "It needs an internet connection for your meetings and tasks, like the web agenda.",
      "Notifications: allow them when your browser asks, or turn them on in Profile, under Notifications on this computer.",
      "Firefox cannot install apps. In Firefox, use the web agenda in a tab.",
      "To remove it on Windows, or on a Mac with Chrome or Edge, open the app's menu (the three dots at the top) and choose Uninstall. On a Mac with Safari, drag Meeting Guard AI from the Applications folder in your home folder to the Trash.",
    ],
  },
  es: {
    path: "/desktop-app",
    title: "Meeting Guard AI en tu ordenador",
    description: "Instala Meeting Guard AI en Windows o Mac: tu agenda en su propia ventana, con su propio icono y notificaciones.",
    lead: "Instala la agenda web como una app en Windows o Mac. Se abre en su propia ventana con su propio icono y usa la misma cuenta que tu teléfono, así que tus reuniones y tareas ya están ahí.",
    open: "Abrir la agenda web",
    note: "Tu cuenta se crea en la app del teléfono.",
    gainsHeading: "Lo que obtienes",
    gains: [
      "Su propia ventana e icono, en la barra de tareas, el menú Inicio, el Dock o Launchpad.",
      "Haz clic derecho en el icono para Nueva reunión, Reuniones, Calendario y Tareas (Chrome y Edge).",
      "Las alertas de reuniones como notificaciones en tu ordenador.",
      "Una pantalla clara cuando no hay internet y un aviso breve cuando hay una nueva versión.",
      "Todo lo que cambias llega solo a tu teléfono.",
    ],
    installHeading: "Cómo instalarla",
    ways: [
      {
        heading: "Windows o Mac, con Chrome o Edge",
        steps: [
          "Abre la agenda web e inicia sesión.",
          "Haz clic en Instalar la app en el menú lateral, o en el icono de instalar a la derecha de la barra de direcciones.",
          "Haz clic en Instalar. Meeting Guard AI se abre en su propia ventana.",
        ],
      },
      {
        heading: "Mac, con Safari",
        note: "Necesita macOS 14 Sonoma o posterior.",
        steps: ["Abre la agenda web en Safari e inicia sesión.", "En la barra de menús, elige Archivo y después Añadir al Dock.", "Haz clic en Añadir y abre Meeting Guard AI desde el Dock."],
      },
    ],
    goodHeading: "Conviene saber",
    good: [
      "No hay nada que descargar: la app viene de la web y se actualiza sola.",
      "Necesita conexión a internet para tus reuniones y tareas, como la agenda web.",
      "Notificaciones: permítelas cuando el navegador te lo pregunte, o actívalas en Perfil, en Notificaciones en este ordenador.",
      "Firefox no puede instalar apps. En Firefox, usa la agenda web en una pestaña.",
      "Para quitarla en Windows, o en un Mac con Chrome o Edge, abre el menú de la app (los tres puntos de arriba) y elige Desinstalar. En un Mac con Safari, arrastra Meeting Guard AI desde la carpeta Aplicaciones de tu carpeta de inicio a la Papelera.",
    ],
  },
};
