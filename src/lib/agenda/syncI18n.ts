/*
 * The words of the calendar and task sync on the web (W4), taken from the
 * app's own texts (calendar.json serverSync.*, gtasks.*, todo.*), with the
 * phone's words ("this phone", "tap") made words for the website.
 * Plain punctuation only.
 */

import { useLang } from "@/lib/language";

type Who = "google" | "microsoft";

const en = {
  title: "Sync from every device",
  intro: "Meeting Guard AI keeps your calendar and your tasks in sync from the web, your computer and your phone, also when your phone is off.",
  names: { google: "Google Calendar and Google Tasks", microsoft: "Outlook Calendar and Microsoft To Do" } as Record<Who, string>,
  parts: {
    google: { calendar: "Google Calendar", tasks: "Google Tasks" },
    microsoft: { calendar: "Outlook Calendar", tasks: "Microsoft To Do" },
  } as Record<Who, { calendar: string; tasks: string }>,
  account: { google: (email: string) => `Google account: ${email}`, microsoft: (email: string) => `Microsoft account: ${email}` } as Record<Who, (email: string) => string>,
  state: { off: "Off", adopting: "Almost done", active: "Syncing", reconnect: "Connect again", needsList: "List needed" },
  offer: {
    google: "Connect your Google account once. Meeting Guard AI then keeps your Google Calendar and your Google Tasks in sync from every device.",
    microsoft: "Connect your Microsoft account once. Meeting Guard AI then keeps your Outlook Calendar and your tasks in Microsoft To Do in sync from every device.",
  } as Record<Who, string>,
  connect: "Connect",
  connecting: { google: "Opening Google...", microsoft: "Opening Microsoft..." } as Record<Who, string>,
  tasksOffer: {
    google: "Google Tasks can sync from every device too. Confirm your Google connection once for your tasks.",
    microsoft: "Microsoft To Do can sync from every device too. Confirm your Microsoft connection once for your tasks.",
  } as Record<Who, string>,
  tasksOfferButton: { google: "Confirm for Google Tasks", microsoft: "Confirm for Microsoft To Do" } as Record<Who, string>,
  calendarOffer: {
    google: "Google Calendar can sync from every device too. Confirm your Google connection once for your calendar.",
    microsoft: "Outlook Calendar can sync from every device too. Confirm your Microsoft connection once for your calendar.",
  } as Record<Who, string>,
  calendarOfferButton: { google: "Confirm for Google Calendar", microsoft: "Confirm for Outlook Calendar" } as Record<Who, string>,
  adopting: {
    google: { calendar: "Almost done. Meeting Guard AI is taking over the sync of your Google Calendar. This takes a few minutes.", tasks: "Meeting Guard AI is taking over the sync of your Google Tasks. This takes a few minutes." },
    microsoft: { calendar: "Almost done. Meeting Guard AI is taking over the sync of your Outlook Calendar. This takes a few minutes.", tasks: "Meeting Guard AI is taking over the sync of Microsoft To Do. This takes a few minutes." },
  } as Record<Who, { calendar: string; tasks: string }>,
  pendingPhones: (count: number) => (count === 1 ? "Open Meeting Guard AI once on your phone to finish." : `Open Meeting Guard AI once on each of your ${count} phones to finish.`),
  active: {
    google: { calendar: "Meeting Guard AI syncs your Google Calendar from every device, also when your phone is off.", tasks: "Meeting Guard AI syncs your Google Tasks from every device too." },
    microsoft: { calendar: "Meeting Guard AI syncs your Outlook Calendar from every device, also when your phone is off.", tasks: "Meeting Guard AI syncs Microsoft To Do from every device too." },
  } as Record<Who, { calendar: string; tasks: string }>,
  reconnect: {
    google: { calendar: "Google ended the access. Connect again to keep your calendar in sync.", tasks: "Google ended the access to your tasks. Connect again to keep your tasks in sync." },
    microsoft: { calendar: "Microsoft ended the access. Connect again to keep your Outlook Calendar in sync.", tasks: "Microsoft ended the access to your tasks. Connect again to keep your tasks in sync." },
  } as Record<Who, { calendar: string; tasks: string }>,
  reconnectButton: "Connect again",
  lastSync: (when: string) => `Last sync: ${when}`,
  list: {
    label: (name: string) => `List: ${name}`,
    needsHint: { google: "Choose a list so new tasks reach Google Tasks.", microsoft: "Choose a list so new tasks reach Microsoft To Do." } as Record<Who, string>,
    goneHint: {
      google: "This list is no longer in Google Tasks. Choose another list so your tasks can sync again.",
      microsoft: "This list is no longer in Microsoft To Do. Choose another list so your tasks can sync again.",
    } as Record<Who, string>,
    choose: "Choose list",
    change: "Change list",
    title: "Which list should your tasks go to?",
    defaultName: { google: (name: string) => `${name} (Google default)`, microsoft: (name: string) => `${name} (To Do default)` } as Record<Who, (name: string) => string>,
    loading: "Loading your lists...",
    failed: { google: "Your Google Tasks lists could not be loaded. Try again later.", microsoft: "Your To Do lists could not be loaded. Try again later." } as Record<Who, string>,
    empty: "There are no lists in this account yet.",
    save: "Use this list",
    cancel: "Cancel",
    saved: (name: string) => `New tasks go to ${name}.`,
    saveFailed: "The list could not be saved. Try again.",
  },
  invitations: {
    title: "Send invitations from",
    hint: "You sync both calendars, so only one of them sends the invitations to your guests.",
    google: "Google Calendar",
    outlook: "Outlook Calendar",
    saved: "Saved.",
  },
  stop: "Stop syncing from every device",
  stopTitle: "Stop syncing from every device?",
  stopMessage: {
    google: {
      calendar: "Meeting Guard AI stops syncing your Google Calendar from the web and your computer. If Google Calendar sync is on in the app on your phone, the phone keeps syncing while the app is in use.",
      tasks: "Meeting Guard AI stops syncing your Google Tasks from the web and your computer. If Google Tasks sync is on in the app on your phone, the phone keeps syncing while the app is in use.",
      both: "Meeting Guard AI stops syncing your Google Calendar and your Google Tasks from the web and your computer. What is turned on in the app on your phone keeps syncing while the app is in use.",
    },
    microsoft: {
      calendar: "Meeting Guard AI stops syncing your Outlook Calendar from the web and your computer. If Outlook is connected in the app on your phone, the phone keeps syncing while the app is in use.",
      tasks: "Meeting Guard AI stops syncing Microsoft To Do from the web and your computer. If To Do sync is on in the app on your phone, the phone keeps syncing while the app is in use.",
      both: "Meeting Guard AI stops syncing your Outlook Calendar and Microsoft To Do from the web and your computer. What is turned on in the app on your phone keeps syncing while the app is in use.",
    },
  } as Record<Who, { calendar: string; tasks: string; both: string }>,
  removeAccess: "To also remove the app's access at Microsoft, open account.microsoft.com for a personal account or myapps.microsoft.com for a work or school account.",
  stopConfirm: "Stop syncing",
  keep: "Keep syncing",
  stopping: "Stopping...",
  stopped: "Sync from every device is off.",
  connectedTitle: "Connection confirmed",
  connected: {
    google: { calendar: "Meeting Guard AI is taking over the sync of your Google Calendar. This takes a few minutes.", tasks: "Meeting Guard AI is taking over the sync of your Google Tasks. This takes a few minutes.", both: "Meeting Guard AI is taking over the sync of your Google Calendar and your Google Tasks. This takes a few minutes." },
    microsoft: { calendar: "Meeting Guard AI is taking over the sync of your Outlook Calendar. This takes a few minutes.", tasks: "Meeting Guard AI is taking over the sync of Microsoft To Do. This takes a few minutes.", both: "Meeting Guard AI is taking over the sync of your Outlook Calendar and Microsoft To Do. This takes a few minutes." },
  } as Record<Who, { calendar: string; tasks: string; both: string }>,
  connectedAny: "Meeting Guard AI is taking over the sync. This takes a few minutes.",
  partDeclined: {
    google: "One box was left unticked on Google's screen, so that part is not synced from every device. Confirm again and tick every box to sync it too.",
    microsoft: "Microsoft did not give access to everything, so that part is not synced from every device. Confirm again and accept the whole request to sync it too.",
  } as Record<Who, string>,
  failedTitle: "Could not connect",
  reasons: {
    expired: "The sign-in took too long. Try again.",
    not_allowed: "This sign-in was started from another Meeting Guard AI account. Start again from this page.",
    scope_declined: { google: "Tick the boxes on Google's screen, then try again.", microsoft: "Accept the whole request on Microsoft's screen, then try again." } as Record<Who, string>,
    generic: { google: "Google could not be connected right now. Try again later.", microsoft: "Microsoft could not be connected right now. Try again later." } as Record<Who, string>,
    any: "The account could not be connected right now. Try again later.",
    rate_limited: "Too many tries for now. Try again in a while.",
  },
  ok: "OK",
  failed: "Something went wrong. Please try again.",
};

export type SyncDict = typeof en;

const es: SyncDict = {
  title: "Sincronización desde todos tus dispositivos",
  intro: "Meeting Guard AI mantiene tu calendario y tus tareas sincronizados desde la web, tu computadora y tu teléfono, incluso con el teléfono apagado.",
  names: { google: "Google Calendar y Google Tasks", microsoft: "Calendario de Outlook y Microsoft To Do" },
  parts: {
    google: { calendar: "Google Calendar", tasks: "Google Tasks" },
    microsoft: { calendar: "Calendario de Outlook", tasks: "Microsoft To Do" },
  },
  account: { google: (email) => `Cuenta de Google: ${email}`, microsoft: (email) => `Cuenta Microsoft: ${email}` },
  state: { off: "Desactivado", adopting: "Casi listo", active: "Sincronizando", reconnect: "Conecta de nuevo", needsList: "Falta la lista" },
  offer: {
    google: "Conecta tu cuenta de Google una vez. Así Meeting Guard AI mantiene tu Google Calendar y tus tareas de Google Tasks sincronizados desde todos tus dispositivos.",
    microsoft: "Conecta tu cuenta Microsoft una vez. Así Meeting Guard AI mantiene tu calendario de Outlook y tus tareas de Microsoft To Do sincronizados desde todos tus dispositivos.",
  },
  connect: "Conectar",
  connecting: { google: "Abriendo Google...", microsoft: "Abriendo Microsoft..." },
  tasksOffer: {
    google: "Google Tasks también puede sincronizarse desde todos tus dispositivos. Confirma tu conexión con Google una vez para tus tareas.",
    microsoft: "Microsoft To Do también puede sincronizarse desde todos tus dispositivos. Confirma tu conexión con Microsoft una vez para tus tareas.",
  },
  tasksOfferButton: { google: "Confirmar para Google Tasks", microsoft: "Confirmar para Microsoft To Do" },
  calendarOffer: {
    google: "Google Calendar también puede sincronizarse desde todos tus dispositivos. Confirma tu conexión con Google una vez para tu calendario.",
    microsoft: "El calendario de Outlook también puede sincronizarse desde todos tus dispositivos. Confirma tu conexión con Microsoft una vez para tu calendario.",
  },
  calendarOfferButton: { google: "Confirmar para Google Calendar", microsoft: "Confirmar para el calendario de Outlook" },
  adopting: {
    google: {
      calendar: "Casi listo. Meeting Guard AI se está haciendo cargo de la sincronización de tu Google Calendar. Tarda unos minutos.",
      tasks: "Meeting Guard AI se está haciendo cargo de la sincronización de Google Tasks. Tarda unos minutos.",
    },
    microsoft: {
      calendar: "Casi listo. Meeting Guard AI se está haciendo cargo de la sincronización de tu calendario de Outlook. Tarda unos minutos.",
      tasks: "Meeting Guard AI se está haciendo cargo de la sincronización de Microsoft To Do. Tarda unos minutos.",
    },
  },
  pendingPhones: (count) => (count === 1 ? "Abre Meeting Guard AI una vez en tu teléfono para terminar." : `Abre Meeting Guard AI una vez en cada uno de tus ${count} teléfonos para terminar.`),
  active: {
    google: { calendar: "Meeting Guard AI sincroniza tu Google Calendar desde todos tus dispositivos, incluso con el teléfono apagado.", tasks: "Meeting Guard AI también sincroniza Google Tasks desde todos tus dispositivos." },
    microsoft: { calendar: "Meeting Guard AI sincroniza tu calendario de Outlook desde todos tus dispositivos, incluso con el teléfono apagado.", tasks: "Meeting Guard AI también sincroniza Microsoft To Do desde todos tus dispositivos." },
  },
  reconnect: {
    google: { calendar: "Google finalizó el acceso. Conecta de nuevo para mantener tu calendario sincronizado.", tasks: "Google finalizó el acceso a tus tareas. Conecta de nuevo para mantener tus tareas sincronizadas." },
    microsoft: { calendar: "Microsoft finalizó el acceso. Conecta de nuevo para mantener tu calendario de Outlook sincronizado.", tasks: "Microsoft finalizó el acceso a tus tareas. Conecta de nuevo para mantener tus tareas sincronizadas." },
  },
  reconnectButton: "Conectar de nuevo",
  lastSync: (when) => `Última sincronización: ${when}`,
  list: {
    label: (name) => `Lista: ${name}`,
    needsHint: { google: "Elige una lista para que las tareas nuevas lleguen a Google Tasks.", microsoft: "Elige una lista para que las tareas nuevas lleguen a Microsoft To Do." },
    goneHint: {
      google: "Esta lista ya no está en Google Tasks. Elige otra lista para que tus tareas se sincronicen de nuevo.",
      microsoft: "Esta lista ya no está en Microsoft To Do. Elige otra lista para que tus tareas se sincronicen de nuevo.",
    },
    choose: "Elegir lista",
    change: "Cambiar lista",
    title: "¿A qué lista deben ir tus tareas?",
    defaultName: { google: (name) => `${name} (predeterminada de Google)`, microsoft: (name) => `${name} (predeterminada de To Do)` },
    loading: "Cargando tus listas...",
    failed: { google: "No se pudieron cargar tus listas de Google Tasks. Inténtalo más tarde.", microsoft: "No se pudieron cargar tus listas de To Do. Inténtalo más tarde." },
    empty: "Todavía no hay listas en esta cuenta.",
    save: "Usar esta lista",
    cancel: "Cancelar",
    saved: (name) => `Las tareas nuevas van a ${name}.`,
    saveFailed: "No se pudo guardar la lista. Inténtalo de nuevo.",
  },
  invitations: {
    title: "Enviar invitaciones desde",
    hint: "Sincronizas los dos calendarios, así que solo uno de ellos envía las invitaciones a tus invitados.",
    google: "Google Calendar",
    outlook: "Calendario de Outlook",
    saved: "Guardado.",
  },
  stop: "Dejar de sincronizar desde todos los dispositivos",
  stopTitle: "¿Dejar de sincronizar desde todos los dispositivos?",
  stopMessage: {
    google: {
      calendar: "Meeting Guard AI deja de sincronizar tu Google Calendar desde la web y la computadora. Si la sincronización de Google Calendar está activada en la app de tu teléfono, el teléfono sigue sincronizando mientras usas la app.",
      tasks: "Meeting Guard AI deja de sincronizar Google Tasks desde la web y la computadora. Si la sincronización de Google Tasks está activada en la app de tu teléfono, el teléfono sigue sincronizando mientras usas la app.",
      both: "Meeting Guard AI deja de sincronizar tu Google Calendar y Google Tasks desde la web y la computadora. Lo que esté activado en la app de tu teléfono sigue sincronizándose mientras usas la app.",
    },
    microsoft: {
      calendar: "Meeting Guard AI deja de sincronizar tu calendario de Outlook desde la web y la computadora. Si Outlook está conectado en la app de tu teléfono, el teléfono sigue sincronizando mientras usas la app.",
      tasks: "Meeting Guard AI deja de sincronizar Microsoft To Do desde la web y la computadora. Si la sincronización de To Do está activada en la app de tu teléfono, el teléfono sigue sincronizando mientras usas la app.",
      both: "Meeting Guard AI deja de sincronizar tu calendario de Outlook y Microsoft To Do desde la web y la computadora. Lo que esté activado en la app de tu teléfono sigue sincronizándose mientras usas la app.",
    },
  },
  removeAccess: "Para quitar también el acceso de la app en Microsoft, abre account.microsoft.com si es una cuenta personal o myapps.microsoft.com si es una cuenta de trabajo o escuela.",
  stopConfirm: "Dejar de sincronizar",
  keep: "Seguir sincronizando",
  stopping: "Deteniendo...",
  stopped: "La sincronización desde todos los dispositivos está desactivada.",
  connectedTitle: "Conexión confirmada",
  connected: {
    google: {
      calendar: "Meeting Guard AI se está haciendo cargo de la sincronización de tu Google Calendar. Tarda unos minutos.",
      tasks: "Meeting Guard AI se está haciendo cargo de la sincronización de Google Tasks. Tarda unos minutos.",
      both: "Meeting Guard AI se está haciendo cargo de la sincronización de tu Google Calendar y de Google Tasks. Tarda unos minutos.",
    },
    microsoft: {
      calendar: "Meeting Guard AI se está haciendo cargo de la sincronización de tu calendario de Outlook. Tarda unos minutos.",
      tasks: "Meeting Guard AI se está haciendo cargo de la sincronización de Microsoft To Do. Tarda unos minutos.",
      both: "Meeting Guard AI se está haciendo cargo de la sincronización de tu calendario de Outlook y de Microsoft To Do. Tarda unos minutos.",
    },
  },
  connectedAny: "Meeting Guard AI se está haciendo cargo de la sincronización. Tarda unos minutos.",
  partDeclined: {
    google: "Una casilla quedó sin marcar en la pantalla de Google, así que esa parte no se sincroniza desde todos tus dispositivos. Confirma de nuevo y marca todas las casillas para sincronizarla también.",
    microsoft: "Microsoft no dio acceso a todo, así que esa parte no se sincroniza desde todos tus dispositivos. Confirma de nuevo y acepta toda la solicitud para sincronizarla también.",
  },
  failedTitle: "No se pudo conectar",
  reasons: {
    expired: "El inicio de sesión tardó demasiado. Inténtalo de nuevo.",
    not_allowed: "Este inicio de sesión se empezó desde otra cuenta de Meeting Guard AI. Empieza de nuevo desde esta página.",
    scope_declined: { google: "Marca las casillas en la pantalla de Google y vuelve a intentarlo.", microsoft: "Acepta toda la solicitud en la pantalla de Microsoft y vuelve a intentarlo." },
    generic: { google: "No se pudo conectar con Google en este momento. Inténtalo más tarde.", microsoft: "No se pudo conectar con Microsoft en este momento. Inténtalo más tarde." },
    any: "No se pudo conectar la cuenta en este momento. Inténtalo más tarde.",
    rate_limited: "Demasiados intentos por ahora. Inténtalo dentro de un rato.",
  },
  ok: "Aceptar",
  failed: "Algo salió mal. Inténtalo de nuevo.",
};

export const syncTexts = { en, es };

export function useSyncT(): SyncDict {
  return useLang() === "es" ? es : en;
}
