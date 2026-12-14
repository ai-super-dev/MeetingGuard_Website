import type { Lang } from "@/lib/routes";
import type { FaqItem } from "@/components/page/FaqAccordion";

/* The questions shown on the home page, in English and Spanish. */

export const faq: Record<Lang, FaqItem[]> = {
  en: [
    {
      q: "What is Meeting Guard AI?",
      a: "An AI meeting assistant for iPhone and Android. You say or type what you need, confirm the card, and a full-screen alarm makes sure you show up.",
    },
    {
      q: "Is Meeting Guard AI free?",
      a: "Yes, it's free to start: your first 7 days include 10 AI actions (up to 3 a day), then 10 every month. Pro includes 100 AI actions per month, and Premium and Assistant 400. Premium also includes 3 Requests a month for the executive assistant, and Assistant 25. Creating meetings and tasks by hand, your reminders and export are always free.",
    },
    {
      q: "Are there limits on the AI assistant?",
      a: "AI actions are counted per month on paid plans and renew on the day you subscribed. A question the assistant asks you back does not count, up to two in a row. Creating by hand, your reminders and export are never limited.",
    },
    {
      q: "Will the alarm ring if the app is closed?",
      a: "Yes. Alarms are scheduled on your phone, ring with the app closed and are set again after a restart.",
    },
    {
      q: "How do Directions and the time-to-leave reminder work?",
      a: "A meeting with an address shows a Directions button on the meeting, on the dashboard and on the alarm. It opens the route in Google Maps, Waze or Apple Maps (Apple Maps on iPhone), with live traffic, and needs no location permission. Set a travel time for the meeting, or a default one in the alert settings, and you get one more reminder when it's time to leave.",
    },
    {
      q: "Can I stop the reminders of one meeting?",
      a: "Yes. Tap Stop reminders on the alarm, on the notification or in the meeting, and the rest of that meeting's reminders stay silent. Your other meetings keep ringing, and a meeting you move to another time rings again.",
    },
    {
      q: "Can I use Meeting Guard AI on my computer?",
      a: "Yes. Sign in on this website with the same account as the app to see and manage your meetings and tasks in the Meeting Guard AI web app. You can also install it as a desktop app on Windows or Mac: from Chrome or Edge, or with Add to Dock in Safari. You create your account in the phone app, and on a computer the alerts ring while the web app is open.",
    },
    {
      q: "Which languages does it speak?",
      a: "English, Spanish, Portuguese, French and German, by voice and by text. You can switch at any time in Settings. This website is in English and Spanish.",
    },
    {
      q: "Does Meeting Guard AI record my meetings?",
      a: "No. Meeting Guard AI never records meetings. After a meeting you can tell the app how it went in a short spoken debrief, and it turns what was agreed into tasks.",
    },
    {
      q: "How does the debrief after a meeting work?",
      a: "Five minutes after a meeting ends, the app sends a notification asking how it went (you can turn this off in the alert settings). Tap Debrief there, or Debrief this meeting in the meeting's details, then say or type what was agreed: who does what and by when, in up to 60 seconds. The AI proposes one task per commitment, linked to the meeting, and nothing is saved until you confirm each one. A debrief counts as one AI action.",
    },
    {
      q: "Do tasks sync both ways with Google Tasks and Microsoft To Do?",
      a: "Yes. Tasks you add, change, complete or delete in Google Tasks or Microsoft To Do change in Meeting Guard AI, and the other way round. You choose a list for each service in the app. Google Tasks keeps the due date but not the time; To Do needs Outlook connected first. Repeating tasks don't sync.",
    },
    {
      q: "Where are meeting notes and attachments kept?",
      a: "Your notes for a meeting are private, sync to your other devices and the web app, and are never sent to the AI. Attachments (documents, photos, audio and more, up to 50 MB each) stay on the phone where you added them: they aren't uploaded, don't sync to your other devices and aren't shared with participants.",
    },
  ],
  es: [
    {
      q: "¿Qué es Meeting Guard AI?",
      a: "Un asistente de reuniones con IA para iPhone y Android. Dices o escribes lo que necesitas, confirmas la tarjeta y una alarma a pantalla completa se asegura de que llegues.",
    },
    {
      q: "¿Meeting Guard AI es gratis?",
      a: "Sí, es gratis para empezar: tus primeros 7 días incluyen 10 acciones de IA (hasta 3 al día) y después 10 cada mes. Pro incluye 100 acciones de IA al mes, y Premium y Asistente 400. Premium incluye además 3 encargos al mes para el asistente ejecutivo, y Asistente 25. Crear reuniones y tareas a mano, tus recordatorios y la exportación son siempre gratis.",
    },
    {
      q: "¿El asistente de IA tiene límites?",
      a: "En los planes de pago, las acciones de IA se cuentan por mes y se renuevan el día en que te suscribiste. Una pregunta que el asistente te hace de vuelta no cuenta, hasta dos seguidas. Crear a mano, tus recordatorios y la exportación nunca tienen límite.",
    },
    {
      q: "¿La alarma suena con la app cerrada?",
      a: "Sí. Las alarmas se programan en tu teléfono, suenan con la app cerrada y se vuelven a programar tras un reinicio.",
    },
    {
      q: "¿Cómo funcionan Cómo llegar y el recordatorio para salir a tiempo?",
      a: "Una reunión con dirección muestra un botón Cómo llegar en la reunión, en el panel y en la alarma. Abre la ruta en Google Maps, Waze o Apple Maps (Apple Maps en iPhone), con el tráfico en tiempo real, y no necesita permiso de ubicación. Indica el tiempo de viaje de la reunión, o uno predeterminado en los ajustes de alertas, y recibes un recordatorio más cuando es hora de salir.",
    },
    {
      q: "¿Puedo detener los recordatorios de una reunión?",
      a: "Sí. Toca Detener recordatorios en la alarma, en la notificación o en la reunión, y el resto de los recordatorios de esa reunión se quedan en silencio. Tus otras reuniones siguen sonando, y una reunión que mueves a otra hora vuelve a sonar.",
    },
    {
      q: "¿Puedo usar Meeting Guard AI en mi ordenador?",
      a: "Sí. Inicia sesión en este sitio web con la misma cuenta que en la app para ver y gestionar tus reuniones y tareas en la app web de Meeting Guard AI. También puedes instalarla como app de escritorio en Windows o Mac: desde Chrome o Edge, o con Añadir al Dock en Safari. Tu cuenta se crea en la app del teléfono, y en un ordenador las alertas suenan mientras la app web está abierta.",
    },
    {
      q: "¿Qué idiomas habla?",
      a: "Español, inglés, portugués, francés y alemán, por voz y por texto. Puedes cambiar cuando quieras en Ajustes. Este sitio web está en inglés y español.",
    },
    {
      q: "¿Meeting Guard AI graba mis reuniones?",
      a: "No. Meeting Guard AI nunca graba reuniones. Después de una reunión puedes contarle a la app cómo fue en un breve resumen hablado, y convierte lo acordado en tareas.",
    },
    {
      q: "¿Cómo funciona el resumen después de una reunión?",
      a: "Cinco minutos después de terminar una reunión, la app te envía una notificación preguntando qué tal fue (puedes desactivarla en los ajustes de alertas). Toca Resumen ahí, o Resumir esta reunión en los detalles de la reunión, y di o escribe lo acordado: quién hace qué y para cuándo, en hasta 60 segundos. La IA propone una tarea por cada compromiso, vinculada a la reunión, y no se guarda nada hasta que confirmas cada una. Un resumen cuenta como una acción de IA.",
    },
    {
      q: "¿Las tareas se sincronizan en ambos sentidos con Google Tasks y Microsoft To Do?",
      a: "Sí. Las tareas que añades, cambias, completas o eliminas en Google Tasks o Microsoft To Do cambian en Meeting Guard AI, y al revés. En la app eliges una lista para cada servicio. Google Tasks guarda la fecha límite pero no la hora; To Do necesita Outlook conectado primero. Las tareas repetitivas no se sincronizan.",
    },
    {
      q: "¿Dónde se guardan las notas y los archivos adjuntos de las reuniones?",
      a: "Tus notas de una reunión son privadas, se sincronizan con tus otros dispositivos y con la app web, y nunca se envían a la IA. Los archivos adjuntos (documentos, fotos, audio y más, de hasta 50 MB cada uno) se quedan en el teléfono donde los añadiste: no se suben, no se sincronizan con tus otros dispositivos y no se comparten con los participantes.",
    },
  ],
};
