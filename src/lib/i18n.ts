/*
 * Shared strings (header, footer, forms, home page, phone screens) in English
 * and Spanish. `es` must mirror the shape of `en` (the Dict type enforces it),
 * so a missing translation is a type error rather than a blank on the page.
 * Page-specific copy lives in src/content/.
 *
 * Content rules from the brief: plain punctuation (no em dashes, ellipses or
 * curly quotes), short, direct and friendly. Text inside screens rebuilt from
 * the real app keeps the app's own wording.
 */

export type Widen<T> = T extends string
  ? string
  : T extends (...args: never[]) => unknown
    ? T
    : T extends readonly (infer U)[]
      ? readonly Widen<U>[]
      : { readonly [K in keyof T]: Widen<T[K]> };

export const en = {
  lang: "en",
  skip: "Skip to content",

  meta: {
    homeTitle: "Meeting Guard AI: never miss a meeting",
    homeDescription:
      "Meeting Guard AI is the meeting assistant for busy professionals. Say what you need, confirm the card, and a full-screen alarm makes sure you never miss it. For iPhone and Android, in five languages, with a web app and a desktop app.",
  },

  header: {
    home: "Meeting Guard AI home",
    primary: "Main",
    openMenu: "Open menu",
    closeMenu: "Close menu",
    nav: { pricing: "Pricing", privacy: "Privacy Policy", terms: "Terms of Service" },
    download: "Download",
    // opens the web agenda (it asks to sign in first)
    signIn: "Sign in",
    // shown when Sign in is clicked while the web agenda is not open yet
    signInSoon: "The Meeting Guard AI web app is coming soon.",
    theme: { toLight: "Light theme", toDark: "Dark theme" },
  },

  // short names for the legal pages, used by the footer
  pages: {
    pricing: "Pricing",
    privacy: "Privacy policy",
    terms: "Terms of service",
    refund: "Refund policy",
    desktop: "Desktop app",
  },

  badges: {
    appStore: "Download on the App Store",
    googlePlay: "Get it on Google Play",
  },
  qr: { scan: "Scan to download", aria: "QR code that opens the Meeting Guard AI website" },

  consent: {
    text: "We use analytics to improve this site, only if you agree.",
    accept: "Accept",
    decline: "Decline",
    more: "Privacy policy",
  },

  forms: {
    email: "Email",
    emailPlaceholder: "you@company.com",
    language: "Language",
    languages: { en: "English", es: "Spanish" },
    sending: "Sending",
    error: "Something went wrong. Please try again, or email us.",
    offline: "This form opens at launch. Until then, email us.",
    joinList: "Join the list",
    joined: "You're on the list. We'll email you when it opens.",
    honeypot: "Leave this field empty",
  },

  hero: {
    line1: "Never miss",
    line2: "what matters.",
    // the word WhatsApp, with its logo, goes between the two parts
    sentence: {
      before: "The AI meeting assistant: create meetings and tasks by voice or ",
      after: ", with alarms that ring until you show up.",
    },
    promises: ["Never miss a meeting", "Talk to your calendar", "Your tasks remembered"],
    proof: "Built for busy professionals",
    proofDetail: "iPhone and Android · 5 languages",
    ratingStore: { appStore: "App Store", googlePlay: "Google Play" },
  },

  alarm: {
    title: "Investor call",
    startsIn: "Starts in 15 minutes",
    aboutToStart: "Your meeting is about to start",
    when: "10:00 AM - 10:45 AM",
    onIt: "I'm on it",
    joinNow: "Join now",
    snooze5: "Snooze 5 min",
    snooze10: "Snooze 10 min",
    details: "Meeting details",
    autoSnooze: "Auto-snooze in 54 seconds",
    platform: "Video call",
  },

  problem: {
    eyebrow: "Why Meeting Guard AI",
    line1: "Your calendar stores time.",
    line2a: "Meeting Guard AI",
    line2b: "protects it.",
    body: "Calendars only store dates. When your day gets busy, passive notifications get ignored. Meeting Guard AI reads the same calendar and makes sure you're in the right meeting, right on time.",
    calendar: "Calendar",
    today: "Today",
    month: "October 2026",
    week: "Week",
    days: ["MON", "TUE", "WED", "THU", "FRI"],
    events: {
      standup: "Team standup",
      product: "Product sync",
      lunch: "Lunch with Ana",
      investor: "Investor call",
      design: "Design review",
      client: "Client sync",
      oneOnOne: "1:1 with Mia",
    },
    lanes: [
      {
        title: "Calendar alone",
        outcome: "Late for the call",
        steps: ["Nothing happens.", "One small banner, swiped away with everything else.", "The call starts without you."],
      },
      {
        title: "With Meeting Guard AI",
        outcome: "On time",
        steps: [
          "Your phone rings and a full-screen alarm takes over, even with the app closed.",
          "Follow-ups keep going until you respond.",
          "One tap on Join now and you're in the call.",
        ],
      },
    ],
  },

  how: {
    eyebrow: "How it works",
    title: "Prepare. Arrive on time. Follow up.",
    body: "One meeting, from the moment you plan it to the tasks that come out of it.",
    group: "How it works steps",
    show: "Show step",
    steps: [
      {
        day: "Mon",
        title: "Prepare",
        body: "Say or type what you need, in any of the app's five languages. A card shows exactly what it understood, and nothing is saved until you confirm.",
        points: [
          "Meeting, people and the Meet, Zoom or Teams link on one card",
          "Preparation tips and private notes for the meeting",
          "Saved to your calendars, invitations sent",
        ],
      },
      {
        day: "Wed",
        title: "Arrive on time",
        body: "Fifteen minutes before, an alarm takes over the screen, even with the app closed. One tap on Join now and you're in the call.",
        points: [
          "Full-screen alarm with sound and voice readout",
          "Snooze or dismiss in one tap",
          "Still rings after your phone restarts",
        ],
      },
      {
        day: "Wed",
        title: "Follow up",
        body: "Five minutes after the meeting, the app asks how it went. Tap Debrief and say what was agreed: each commitment becomes a task for you to confirm.",
        points: [
          "Who does what and by when, in up to 60 seconds",
          "Each task linked to the meeting, saved only when you confirm",
          "Synced to Microsoft To Do and Google Tasks if you use them",
        ],
      },
    ],
  },

  // text on phone screens (the Plan and Join screens are rebuilt from the real app)
  app: {
    allMeetings: "All meetings",
    search: "Search meetings",
    tabs: ["Upcoming", "Past", "All"],
    allSources: "All sources",
    total: "3 meetings",
    meetingCount: (n: number) => `${n} meeting${n > 1 ? "s" : ""}`,
    days: [
      {
        label: "Tomorrow · October 27th, 2026",
        meetings: [{ time: "12:00 PM - 1:00 PM", title: "Lunch with Ana", place: "Cafe Central", source: "Created with the AI assistant" }],
      },
      {
        label: "Wednesday · October 28th, 2026",
        meetings: [
          { time: "10:00 AM - 10:45 AM", title: "Investor call", place: "Zoom", source: "Created with the AI assistant" },
          { time: "11:30 AM - 12:30 PM", title: "Design review with Marketing", place: "Zoom", source: "Created in Meeting Guard AI" },
        ],
      },
    ],
    isNew: "New",
    newMeeting: "New meeting",
    details: "Meeting details",
    createdAi: "Created with the AI assistant",
    confidence: "AI confidence 96%",
    when: "When",
    whenValue: "Wed, Oct 28 · 10:00 - 10:45 AM",
    duration: "Duration",
    videoCall: "Video call",
    passcode: "Passcode",
    participants: "1 participant",
    alerts: "Alerts",
    reminders: "Your default reminders: 15 min before, 5 min before, At start",
    intensity: "Intensity: Maximum (your default)",
  },

  // stand-in screens for flows without exported screenshots yet
  screens: {
    listening: "Listening",
    spoken: "Investor call with Ana Wednesday at 10, add a Zoom link",
    typeInstead: "Type instead",
    cardTitle: "New meeting",
    cardWhen: "Wed, Oct 28 · 10:00 - 10:45",
    cardWith: "Ana García",
    cardLink: "Zoom link added",
    cardTask: "Task: send the deck to Ana",
    notSaved: "Nothing is saved until you confirm",
    confirm: "Confirm",
    edit: "Edit",
    agendaTitle: "Your agenda",
    agendaToday: "Today",
    agendaOverdue: "Overdue",
    agendaTomorrow: "Tomorrow",
    agendaItems: {
      today: ["10:00 Investor call", "12:30 Lunch with Ana", "16:00 Design review"],
      overdue: ["Send the deck to Ana"],
      tomorrow: ["09:00 Team standup", "11:00 Client sync"],
    },
    reading: "Reading aloud",
    summaryHello: "Good morning",
    summaryLine: "3 meetings today. 1 task overdue.",
    summaryFirst: "First up: Investor call at 10:00",
    summaryStart: "Start my day",
    tasksTitle: "Tasks",
    tasks: [
      { title: "Send the deck to Ana", due: "Today", link: "Investor call" },
      { title: "Book flights to Madrid", due: "Friday", link: "" },
      { title: "Review the Q4 plan", due: "Next week", link: "Design review" },
    ],
    taskDone: "Done",
    // the app's debrief, its own words (ai.json and the server's reply)
    assistantTitle: "AI assistant",
    assistantTagline: "Manage meetings and tasks by chatting or talking",
    debriefFor: (title: string) => `Debrief: ${title}`,
    debriefHint: "Tell me what was agreed: who does what, and by when. Speak for up to 60 seconds, or type. I will turn it into tasks for you to confirm.",
    debriefSpoken: "Ana sends the revised deck by Friday, Luis books the follow-up call next week, and I send the budget tomorrow.",
    createTasks: "Create tasks",
    debriefReply: "I turned your debrief into the tasks below. Review them and confirm the ones you want to keep.",
    debriefTasks: [
      { title: "Send the revised deck", who: "Ana", due: "Friday" },
      { title: "Book the follow-up call", who: "Luis", due: "Next week" },
      { title: "Send the budget", who: "", due: "Tomorrow" },
    ],
    confirmed: "Confirmed",
  },

  whatsapp: {
    eyebrow: "WhatsApp",
    line1: "Schedule straight",
    line2: "from WhatsApp.",
    body: "Link your number once with a code from the app. Then message Meeting Guard AI like you would an assistant: it books the meeting and makes sure you never miss it.",
    points: [
      ["Meetings and tasks", "by message"],
      ["Confirm buttons before", "anything is saved"],
      ["No messages you", "didn't ask for"],
    ],
    phones: [
      {
        where: "In Meeting Guard AI",
        title: "Generate a code",
        body: "Tap Generate code, then copy it or open WhatsApp. One-time use, expires in minutes.",
      },
      {
        where: "In WhatsApp",
        title: "Send it, then book in plain words",
        body: "Send the code to link your number, then just ask for a meeting. Confirm, and it's done.",
      },
    ],
    link: {
      intro:
        "Link your WhatsApp number to create meetings by message. Generate a code here, then send it to the bot from WhatsApp. The code works once and expires after a few minutes.",
      generate: "Generate code",
      sendTo: "Send this code by WhatsApp to",
      expires: "Expires in 9:58",
      copy: "Copy code",
      open: "Open WhatsApp",
    },
    chat: {
      today: "Today",
      meta: "This business uses a secure service from Meta to manage this chat.",
      message: "Message",
      request: "investor call with Ana tomorrow at 10, add a zoom link",
      prepared: "I prepared the following for you. Please review and confirm.",
      proposal: "Propose an investor call with Ana tomorrow at 10:00 with a Zoom link.",
      quoted: "• Propose an investor call with Ana tomorrow at 10:00…",
      apply: "Should I apply this? Reply 1 to confirm or 2 to cancel.",
      confirm: "Confirm",
      cancel: "Cancel",
      done: "Done. I applied the changes.",
    },
  },

  features: {
    eyebrow: "Features",
    line1: "Everything it takes",
    line2: "to show up on time.",
    // the app's own names for the three alert intensities
    levels: [
      { name: "Light", note: "A quiet notification" },
      { name: "Medium", note: "Sound and vibration" },
      { name: "Maximum", note: "Full-screen alarm with voice readout" },
    ],
    phrase: "Move my 3 pm with Mia to Friday",
    confirmed: "Moved to Friday · confirmed",
    tiles: {
      alarms: {
        title: "Alarms you can't miss",
        body: "A full-screen alarm with sound, snooze and dismiss. It works with the app closed and survives a restart. You choose the intensity for every meeting.",
      },
      "voice-assistant": {
        title: "Voice assistant",
        body: "Create, move and cancel meetings by voice in English, Spanish, Portuguese, French or German. Nothing is saved until you confirm.",
      },
      tasks: {
        title: "Tasks and reminders",
        body: "Tasks by voice with due dates, reminded through the same alarms and linked to their meetings.",
      },
      agenda: {
        title: "Agenda aloud",
        body: "Hear today, what's overdue and tomorrow, with a daily briefing at your time.",
      },
      whatsapp: {
        title: "WhatsApp",
        body: "Create meetings and tasks by message and confirm with one tap. We never send messages you didn't ask for.",
      },
      "meeting-links": {
        title: "Google Meet, Zoom and Teams links",
        body: "Create a Google Meet, Zoom or Teams link straight from the app when you set up a meeting. When the alarm rings, one tap on Join now and you're in.",
      },
      integrations: {
        title: "Two-way sync with To Do and Google Tasks",
        body: "Add or tick off a task wherever you are: in Microsoft To Do, Google Tasks or Meeting Guard AI. The change shows up in the others by itself. Google Calendar and Outlook stay in sync too.",
      },
      debrief: {
        title: "Debrief after every meeting",
        body: "Five minutes after a meeting ends, the app asks how it went. Tap Debrief, say who does what and by when, and confirm the follow-up tasks it proposes, each linked to the meeting.",
      },
      notes: {
        title: "Notes and files for every meeting",
        body: "Write private notes for each meeting, synced across your devices and never sent to the AI. Attach documents, photos or audio up to 50 MB: files stay on the phone where you added them.",
      },
      // app 1.7.1
      directions: {
        title: "Directions and time to leave",
        body: "A meeting with an address gets a Directions button that opens the route in Google Maps, Waze or Apple Maps. Set a travel time and one more reminder tells you when it's time to leave.",
      },
      "stop-reminders": {
        title: "Stop reminders in one tap",
        body: "Already on your way? Silence the rest of one meeting's reminders from the alarm, the notification or the meeting. Your other meetings keep ringing.",
      },
    },
    visuals: {
      dueToday: "Today",
      linked: "Investor call",
      newTask: "Send the deck to Ana",
      reading: "Reading your agenda",
      chatAsk: "Lunch with Ana Friday at 1",
      chatCard: "Lunch with Ana · Fri 13:00",
      chatDone: "Done. It's in your calendar.",
      chatOnline: "online",
      linkWhen: "Wed · 10:00 - 10:45",
      linkCreating: "Creating the link",
      live: "Live",
      debrief: "Spoken debriefs",
      tasks: [
        { title: "Book flights", due: "Fri" },
        { title: "Review Q4 plan", due: "Mon" },
      ],
      newTaskShort: "Send the deck",
      sync: {
        tickThere: (service: string) => `Tick it off in ${service}`,
        doneHere: "Done in Meeting Guard AI too",
        addHere: "Add a task in Meeting Guard AI",
        thereToo: (service: string) => `It appears in ${service} too`,
        bothWays: "Works both ways",
      },
      notes: "Notes",
      private: "Private",
      noteText: "Ask about the Q1 runway. Bring the updated deck.",
      files: ["deck.pdf", "budget.xlsx", "whiteboard.jpg"],
      onPhone: "Files stay on this phone",
      followUp: (title: string) => `How did "${title}" go?`,
      fiveMin: "5 min after the meeting",
      debriefOpen: "Debrief",
      listening: "Listening",
      confirmedAll: (n: number) => `${n} tasks confirmed`,
      // Directions and time to leave
      visit: "Client visit",
      visitWhen: "Thu · 3:00 PM",
      visitAddress: "Gran Vía 28, Madrid",
      directions: "Directions",
      travel: "Travel time: 30 min",
      leaveTitle: "Time to leave",
      leaveBody: "Starts in 30 minutes",
      // Stop reminders
      reminders: ["15 min before", "5 min before", "At start"],
      stop: "Stop reminders",
      stopped: "Reminders stopped for this meeting.",
    },
  },

  briefing: {
    eyebrow: "Daily briefing",
    line1: "Your day, read to you,",
    line2: "at the time you choose.",
    body: "Every morning Meeting Guard AI reads your day to you: today's meetings and the tasks that are due or overdue. Tap the briefing and a Good morning screen shows your day at a glance.",
    points: ["Today's meetings, tasks due and overdue", "At the time you set", "A Good morning summary on iPhone and Android"],
    androidOnly: "Full-screen on Android, priority notification on iPhone",
  },

  // the web agenda and the desktop app
  computer: {
    eyebrow: "Web and desktop",
    line1: "Your agenda,",
    line2: "on your computer too.",
    body: "Sign in with the same account as the app and your meetings and tasks are already there. Use it in your browser, or install it as a desktop app on Windows and Mac.",
    points: ["Meetings, calendar and tasks on a larger screen", "Changes reach your phone by themselves", "Installs from Chrome or Edge, or with Add to Dock in Safari"],
    open: "Open the web app",
    install: "How to install the desktop app",
    note: "You create your account in the phone app.",
    window: {
      title: "Meeting Guard AI",
      nav: ["Dashboard", "Meetings", "Calendar", "Tasks"],
      next: "Next meeting",
      startsIn: "Starts in 15 min",
      join: "Join now",
      today: "Today",
      rows: [
        { time: "10:00", title: "Investor call" },
        { time: "12:30", title: "Lunch with Ana" },
        { time: "16:00", title: "Design review" },
      ],
      install: "Install the app",
    },
  },

  pricingTeaser: {
    eyebrow: "Pricing",
    line1: "Start free.",
    line2: "Upgrade when you're ready.",
    // the four plans, as the app's Plans screen says them (1.8.0: src/services/billing.ts and the limits in src/core/aiContract.ts)
    plans: [
      { name: "Free to start", detail: "10 AI actions in your first 7 days (up to 3 a day), then 10 every month" },
      { name: "Pro, USD 7.99 a month", detail: "100 AI actions per month" },
      { name: "Premium, USD 14.99 a month", detail: "400 AI actions and 3 Requests per month" },
      { name: "Assistant, USD 19.99 a month", detail: "400 AI actions, 25 Requests and 250 assistant emails per month" },
    ],
    note: "Monthly or yearly, with 2 months free on yearly plans. Subscriptions can be bought inside the app on Google Play or the App Store, or on our website.",
  },

  assistantTeaser: {
    eyebrow: "Now available",
    line1: "An executive assistant",
    line2: "that works for you.",
    body: "Delegate by voice. It emails, follows up and books, and you approve every step. You are copied on every email.",
    addon: "Included in the Assistant plan with 25 Requests a month. Premium includes 3, and Free 2 to try it.",
    video: {
      src: "/videos/assistant-walkthrough-en.mp4",
      poster: "/videos/assistant-walkthrough-en.jpg",
      label: "Walkthrough of the AI executive assistant in the Meeting Guard AI web app",
      note: "A walkthrough in the Meeting Guard AI web app, with sample data (1:33).",
    },
    points: [
      "It works only inside the limits you confirm for each request.",
      "You get a copy of every email it sends.",
      "It never pays, signs or agrees to money. It asks you first.",
    ],
  },

  faqHome: { title: "FAQ" },

  cta: { line1: "Your next meeting", line2: "is already covered.", sentence: "Free to start. Set up in a minute." },

  footer: {
    blurb: "Stay organized and never miss a meeting again.",
    updates: "Stay updated",
    updatesBody: "Launch news and new features, now and then. No spam.",
    contact: "Contact",
    rights: "All rights reserved.",
    nav: "Footer",
    emailLabel: "Enter your email address here",
    emailPlaceholder: "Your email for notifications",
    subscribe: "Subscribe for updates",
    subscribeShort: "Subscribe",
    done: "Thanks, you're on the list.",
  },

  notFound: { title: "This page does not exist.", body: "The link may be old or mistyped.", home: "Back to home" },
};

export type Dict = Widen<typeof en>;

export const es: Dict = {
  lang: "es",
  skip: "Saltar al contenido",

  meta: {
    homeTitle: "Meeting Guard AI: no te pierdas ninguna reunión",
    homeDescription:
      "Meeting Guard AI es el asistente de reuniones para profesionales ocupados. Di lo que necesitas, confirma la tarjeta y una alarma a pantalla completa se asegura de que no te lo pierdas. Para iPhone y Android, en cinco idiomas, con app web y app de escritorio.",
  },

  header: {
    home: "Inicio de Meeting Guard AI",
    primary: "Principal",
    openMenu: "Abrir menú",
    closeMenu: "Cerrar menú",
    nav: { pricing: "Precios", privacy: "Política de privacidad", terms: "Términos del servicio" },
    download: "Descargar",
    // opens the web agenda (it asks to sign in first)
    signIn: "Iniciar sesión",
    // shown when Sign in is clicked while the web agenda is not open yet
    signInSoon: "La app web de Meeting Guard AI estará disponible pronto.",
    theme: { toLight: "Tema claro", toDark: "Tema oscuro" },
  },

  // short names for the legal pages, used by the footer
  pages: {
    pricing: "Precios",
    privacy: "Política de privacidad",
    terms: "Términos del servicio",
    refund: "Política de reembolso",
    desktop: "App de escritorio",
  },

  badges: {
    appStore: "Consíguelo en el App Store",
    googlePlay: "Disponible en Google Play",
  },
  qr: { scan: "Escanea para descargar", aria: "Código QR que abre el sitio web de Meeting Guard AI" },

  consent: {
    text: "Usamos analítica para mejorar este sitio, solo si lo aceptas.",
    accept: "Aceptar",
    decline: "Rechazar",
    more: "Política de privacidad",
  },

  forms: {
    email: "Correo electrónico",
    emailPlaceholder: "tu@empresa.com",
    language: "Idioma",
    languages: { en: "Inglés", es: "Español" },
    sending: "Enviando",
    error: "Algo salió mal. Inténtalo de nuevo o escríbenos.",
    offline: "Este formulario se activa en el lanzamiento. Mientras tanto, escríbenos.",
    joinList: "Unirme a la lista",
    joined: "Ya estás en la lista. Te escribiremos cuando abra.",
    honeypot: "Deja este campo vacío",
  },

  hero: {
    line1: "Nunca te pierdas",
    line2: "lo importante.",
    sentence: {
      before: "El asistente de reuniones con IA: crea reuniones y tareas por voz o ",
      after: ", con alarmas que suenan hasta que llegas.",
    },
    promises: ["Nunca te pierdas una reunión", "Habla con tu calendario", "Tus tareas, recordadas"],
    proof: "Creado para profesionales ocupados",
    proofDetail: "iPhone y Android · 5 idiomas",
    ratingStore: { appStore: "App Store", googlePlay: "Google Play" },
  },

  alarm: {
    title: "Llamada con inversores",
    startsIn: "Empieza en 15 minutos",
    aboutToStart: "Tu reunión está por comenzar",
    when: "10:00 - 10:45",
    onIt: "Ya voy",
    joinNow: "Unirse ahora",
    snooze5: "Posponer 5 min",
    snooze10: "Posponer 10 min",
    details: "Detalles de la reunión",
    autoSnooze: "Se pospondrá en 54 segundos",
    platform: "Videollamada",
  },

  problem: {
    eyebrow: "Por qué Meeting Guard AI",
    line1: "Tu calendario guarda el tiempo.",
    line2a: "Meeting Guard AI",
    line2b: "lo protege.",
    body: "Los calendarios solo guardan fechas. Cuando tu día se complica, las notificaciones pasivas se ignoran. Meeting Guard AI lee el mismo calendario y se asegura de que estés en la reunión correcta, justo a tiempo.",
    calendar: "Calendario",
    today: "Hoy",
    month: "Octubre de 2026",
    week: "Semana",
    days: ["LUN", "MAR", "MIÉ", "JUE", "VIE"],
    events: {
      standup: "Reunión diaria",
      product: "Sincro de producto",
      lunch: "Comida con Ana",
      investor: "Llamada con inversores",
      design: "Revisión de diseño",
      client: "Reunión con cliente",
      oneOnOne: "1:1 con Mia",
    },
    lanes: [
      {
        title: "Solo el calendario",
        outcome: "Tarde a la llamada",
        steps: ["No pasa nada.", "Un pequeño aviso, descartado junto con todo lo demás.", "La llamada empieza sin ti."],
      },
      {
        title: "Con Meeting Guard AI",
        outcome: "A tiempo",
        steps: [
          "Tu teléfono suena y una alarma a pantalla completa toma el control, incluso con la app cerrada.",
          "Los recordatorios siguen hasta que respondes.",
          "Un toque en Unirse ahora y ya estás en la llamada.",
        ],
      },
    ],
  },

  how: {
    eyebrow: "Cómo funciona",
    title: "Prepárate. Llega a tiempo. Haz el seguimiento.",
    body: "Una reunión, desde que la planificas hasta las tareas que salen de ella.",
    group: "Pasos de cómo funciona",
    show: "Mostrar paso",
    steps: [
      {
        day: "Lun",
        title: "Prepárate",
        body: "Di o escribe lo que necesitas, en cualquiera de los cinco idiomas de la app. Una tarjeta muestra exactamente lo que entendió y no se guarda nada hasta que confirmas.",
        points: [
          "Reunión, personas y enlace de Meet, Zoom o Teams en una tarjeta",
          "Consejos de preparación y notas privadas para la reunión",
          "Guardada en tus calendarios, con invitaciones enviadas",
        ],
      },
      {
        day: "Mié",
        title: "Llega a tiempo",
        body: "Quince minutos antes, una alarma ocupa la pantalla, incluso con la app cerrada. Un toque en Unirse ahora y estás en la llamada.",
        points: [
          "Alarma a pantalla completa con sonido y lectura en voz",
          "Pospón o descarta con un toque",
          "Sigue sonando aunque el teléfono se reinicie",
        ],
      },
      {
        day: "Mié",
        title: "Haz el seguimiento",
        body: "Cinco minutos después de la reunión, la app te pregunta qué tal fue. Toca Resumen y di lo acordado: cada compromiso se convierte en una tarea que tú confirmas.",
        points: [
          "Quién hace qué y para cuándo, en hasta 60 segundos",
          "Cada tarea vinculada a la reunión, guardada solo cuando confirmas",
          "Sincronizadas con Microsoft To Do y Google Tasks si los usas",
        ],
      },
    ],
  },

  app: {
    allMeetings: "Todas las reuniones",
    search: "Buscar reuniones",
    tabs: ["Próximas", "Pasadas", "Todas"],
    allSources: "Todas las fuentes",
    total: "3 reuniones",
    meetingCount: (n: number) => `${n} ${n > 1 ? "reuniones" : "reunión"}`,
    days: [
      {
        label: "Mañana · 27 de octubre de 2026",
        meetings: [{ time: "12:00 - 13:00", title: "Comida con Ana", place: "Café Central", source: "Creada con el asistente de IA" }],
      },
      {
        label: "Miércoles · 28 de octubre de 2026",
        meetings: [
          { time: "10:00 - 10:45", title: "Llamada con inversores", place: "Zoom", source: "Creada con el asistente de IA" },
          { time: "11:30 - 12:30", title: "Revisión de diseño con Marketing", place: "Zoom", source: "Creada en Meeting Guard AI" },
        ],
      },
    ],
    isNew: "Nueva",
    newMeeting: "Nueva reunión",
    details: "Detalles de la reunión",
    createdAi: "Creada con el asistente de IA",
    confidence: "Confianza de la IA 96%",
    when: "Cuándo",
    whenValue: "Mié, 28 oct · 10:00 - 10:45",
    duration: "Duración",
    videoCall: "Videollamada",
    passcode: "Código de acceso",
    participants: "1 participante",
    alerts: "Alertas",
    reminders: "Tus recordatorios predeterminados: 15 min antes, 5 min antes, Al inicio",
    intensity: "Intensidad: Máxima (tu predeterminada)",
  },

  screens: {
    listening: "Escuchando",
    spoken: "Llamada con inversores con Ana el miércoles a las 10, añade un enlace de Zoom",
    typeInstead: "Escribir",
    cardTitle: "Nueva reunión",
    cardWhen: "Mié, 28 oct · 10:00 - 10:45",
    cardWith: "Ana García",
    cardLink: "Enlace de Zoom añadido",
    cardTask: "Tarea: enviar la presentación a Ana",
    notSaved: "No se guarda nada hasta que confirmas",
    confirm: "Confirmar",
    edit: "Editar",
    agendaTitle: "Tu agenda",
    agendaToday: "Hoy",
    agendaOverdue: "Pendiente",
    agendaTomorrow: "Mañana",
    agendaItems: {
      today: ["10:00 Llamada con inversores", "12:30 Comida con Ana", "16:00 Revisión de diseño"],
      overdue: ["Enviar la presentación a Ana"],
      tomorrow: ["09:00 Reunión diaria", "11:00 Reunión con cliente"],
    },
    reading: "Leyendo en voz alta",
    summaryHello: "Buenos días",
    summaryLine: "3 reuniones hoy. 1 tarea pendiente.",
    summaryFirst: "Primero: Llamada con inversores a las 10:00",
    summaryStart: "Empezar el día",
    tasksTitle: "Tareas",
    tasks: [
      { title: "Enviar la presentación a Ana", due: "Hoy", link: "Llamada con inversores" },
      { title: "Reservar vuelos a Madrid", due: "Viernes", link: "" },
      { title: "Revisar el plan del Q4", due: "Próxima semana", link: "Revisión de diseño" },
    ],
    taskDone: "Hecha",
    assistantTitle: "Asistente de IA",
    assistantTagline: "Gestiona reuniones y tareas chateando o hablando",
    debriefFor: (title: string) => `Resumen: ${title}`,
    debriefHint: "Cuéntame qué se acordó: quién hace qué y para cuándo. Habla hasta 60 segundos o escribe. Lo convertiré en tareas para que las confirmes.",
    debriefSpoken: "Ana envía la presentación revisada el viernes, Luis reserva la llamada de seguimiento la próxima semana y yo envío el presupuesto mañana.",
    createTasks: "Crear tareas",
    debriefReply: "Convertí tu resumen en las tareas de abajo. Revísalas y confirma las que quieras conservar.",
    debriefTasks: [
      { title: "Enviar la presentación revisada", who: "Ana", due: "Viernes" },
      { title: "Reservar la llamada de seguimiento", who: "Luis", due: "Próxima semana" },
      { title: "Enviar el presupuesto", who: "", due: "Mañana" },
    ],
    confirmed: "Confirmada",
  },

  whatsapp: {
    eyebrow: "WhatsApp",
    line1: "Agenda directamente",
    line2: "desde WhatsApp.",
    body: "Vincula tu número una vez con un código de la app. Después escribe a Meeting Guard AI como a un asistente: reserva la reunión y se asegura de que no te la pierdas.",
    points: [
      ["Reuniones y tareas", "por mensaje"],
      ["Botones para confirmar", "antes de guardar nada"],
      ["Ningún mensaje que", "no hayas pedido"],
    ],
    phones: [
      {
        where: "En Meeting Guard AI",
        title: "Genera un código",
        body: "Toca Generar código y cópialo o abre WhatsApp. Es de un solo uso y caduca en minutos.",
      },
      {
        where: "En WhatsApp",
        title: "Envíalo y reserva con tus palabras",
        body: "Envía el código para vincular tu número y pide una reunión. Confirma y listo.",
      },
    ],
    link: {
      intro:
        "Vincula tu número de WhatsApp para crear reuniones por mensaje. Genera un código aquí y envíalo al bot desde WhatsApp. El código funciona una vez y caduca a los pocos minutos.",
      generate: "Generar código",
      sendTo: "Envía este código por WhatsApp al",
      expires: "Caduca en 9:58",
      copy: "Copiar código",
      open: "Abrir WhatsApp",
    },
    chat: {
      today: "Hoy",
      meta: "Esta empresa usa un servicio seguro de Meta para gestionar este chat.",
      message: "Mensaje",
      request: "llamada con inversores con Ana mañana a las 10, añade un enlace de zoom",
      prepared: "Preparé lo siguiente para ti. Revísalo y confírmalo.",
      proposal: "Proponer una llamada con inversores con Ana mañana a las 10:00 con un enlace de Zoom.",
      quoted: "• Proponer una llamada con inversores con Ana mañana a las 10:00…",
      apply: "¿Lo aplico? Responde 1 para confirmar o 2 para cancelar.",
      confirm: "Confirmar",
      cancel: "Cancelar",
      done: "Listo. Apliqué los cambios.",
    },
  },

  features: {
    eyebrow: "Funciones",
    line1: "Todo lo necesario",
    line2: "para llegar a tiempo.",
    levels: [
      { name: "Ligera", note: "Una notificación discreta" },
      { name: "Media", note: "Sonido y vibración" },
      { name: "Máxima", note: "Alarma a pantalla completa con voz" },
    ],
    phrase: "Mueve mi reunión de las 15:00 con Mia al viernes",
    confirmed: "Movida al viernes · confirmado",
    tiles: {
      alarms: {
        title: "Alarmas imposibles de ignorar",
        body: "Una alarma a pantalla completa con sonido, posponer y descartar. Funciona con la app cerrada y sobrevive a un reinicio. Tú eliges la intensidad de cada reunión.",
      },
      "voice-assistant": {
        title: "Asistente de voz",
        body: "Crea, mueve y cancela reuniones con la voz en español, inglés, portugués, francés o alemán. No se guarda nada hasta que confirmas.",
      },
      tasks: {
        title: "Tareas y recordatorios",
        body: "Tareas por voz con fecha límite, recordadas con las mismas alarmas y vinculadas a sus reuniones.",
      },
      agenda: {
        title: "Agenda en voz alta",
        body: "Escucha lo de hoy, lo pendiente y lo de mañana, con un resumen diario a tu hora.",
      },
      whatsapp: {
        title: "WhatsApp",
        body: "Crea reuniones y tareas por mensaje y confirma con un toque. Nunca enviamos mensajes que no hayas pedido.",
      },
      "meeting-links": {
        title: "Enlaces de Google Meet, Zoom y Teams",
        body: "Crea un enlace de Google Meet, Zoom o Teams directamente desde la app al programar una reunión. Cuando suene la alarma, un toque en Unirse ahora y ya estás dentro.",
      },
      integrations: {
        title: "Sincronización en ambos sentidos con To Do y Google Tasks",
        body: "Añade o marca una tarea donde estés: en Microsoft To Do, Google Tasks o Meeting Guard AI. El cambio aparece en los demás por sí solo. Google Calendar y Outlook también se mantienen sincronizados.",
      },
      debrief: {
        title: "Resumen después de cada reunión",
        body: "Cinco minutos después de terminar una reunión, la app te pregunta qué tal fue. Toca Resumen, di quién hace qué y para cuándo, y confirma las tareas de seguimiento que propone, cada una vinculada a la reunión.",
      },
      notes: {
        title: "Notas y archivos en cada reunión",
        body: "Escribe notas privadas para cada reunión, sincronizadas entre tus dispositivos y nunca enviadas a la IA. Adjunta documentos, fotos o audio de hasta 50 MB: los archivos se quedan en el teléfono donde los añadiste.",
      },
      directions: {
        title: "Cómo llegar y hora de salir",
        body: "Una reunión con dirección tiene un botón Cómo llegar que abre la ruta en Google Maps, Waze o Apple Maps. Indica el tiempo de viaje y un recordatorio más te avisa cuando es hora de salir.",
      },
      "stop-reminders": {
        title: "Detén los recordatorios con un toque",
        body: "¿Ya vas de camino? Silencia el resto de los recordatorios de una reunión desde la alarma, la notificación o la reunión. Tus otras reuniones siguen sonando.",
      },
    },
    visuals: {
      dueToday: "Hoy",
      linked: "Llamada con inversores",
      newTask: "Enviar la presentación a Ana",
      reading: "Leyendo tu agenda",
      chatAsk: "Comida con Ana el viernes a la 1",
      chatCard: "Comida con Ana · vie 13:00",
      chatDone: "Listo. Ya está en tu calendario.",
      chatOnline: "en línea",
      linkWhen: "mié · 10:00 - 10:45",
      linkCreating: "Creando el enlace",
      live: "Activo",
      debrief: "Resúmenes hablados",
      tasks: [
        { title: "Reservar vuelos", due: "vie" },
        { title: "Revisar plan Q4", due: "lun" },
      ],
      newTaskShort: "Enviar la presentación",
      sync: {
        tickThere: (service: string) => `Márcala como hecha en ${service}`,
        doneHere: "También hecha en Meeting Guard AI",
        addHere: "Añade una tarea en Meeting Guard AI",
        thereToo: (service: string) => `También aparece en ${service}`,
        bothWays: "Funciona en ambos sentidos",
      },
      notes: "Notas",
      private: "Privadas",
      noteText: "Preguntar por la liquidez del T1. Llevar la presentación actualizada.",
      files: ["presentacion.pdf", "presupuesto.xlsx", "pizarra.jpg"],
      onPhone: "Los archivos se quedan en este teléfono",
      followUp: (title: string) => `¿Qué tal fue «${title}»?`,
      fiveMin: "5 min después de la reunión",
      debriefOpen: "Resumen",
      listening: "Escuchando",
      confirmedAll: (n: number) => `${n} tareas confirmadas`,
      visit: "Visita al cliente",
      visitWhen: "jue · 15:00",
      visitAddress: "Gran Vía 28, Madrid",
      directions: "Cómo llegar",
      travel: "Tiempo de viaje: 30 min",
      leaveTitle: "Hora de salir",
      leaveBody: "Empieza en 30 minutos",
      reminders: ["15 min antes", "5 min antes", "Al inicio"],
      stop: "Detener recordatorios",
      stopped: "Recordatorios detenidos para esta reunión.",
    },
  },

  briefing: {
    eyebrow: "Resumen diario",
    line1: "Tu día, leído para ti,",
    line2: "a la hora que elijas.",
    body: "Cada mañana Meeting Guard AI te lee tu día: las reuniones de hoy y las tareas que vencen hoy o ya están vencidas. Toca el resumen y la pantalla de Buenos días te muestra tu día de un vistazo.",
    points: ["Reuniones de hoy, tareas de hoy y vencidas", "A la hora que configures", "Un resumen de Buenos días en iPhone y Android"],
    androidOnly: "Pantalla completa en Android, notificación prioritaria en iPhone",
  },

  computer: {
    eyebrow: "Web y escritorio",
    line1: "Tu agenda,",
    line2: "también en tu ordenador.",
    body: "Inicia sesión con la misma cuenta que en la app y tus reuniones y tareas ya están ahí. Úsala en tu navegador o instálala como app de escritorio en Windows y Mac.",
    points: ["Reuniones, calendario y tareas en una pantalla más grande", "Los cambios llegan solos a tu teléfono", "Se instala desde Chrome o Edge, o con Añadir al Dock en Safari"],
    open: "Abrir la app web",
    install: "Cómo instalar la app de escritorio",
    note: "Tu cuenta se crea en la app del teléfono.",
    window: {
      title: "Meeting Guard AI",
      nav: ["Panel", "Reuniones", "Calendario", "Tareas"],
      next: "Próxima reunión",
      startsIn: "Empieza en 15 min",
      join: "Unirse ahora",
      today: "Hoy",
      rows: [
        { time: "10:00", title: "Llamada con inversores" },
        { time: "12:30", title: "Comida con Ana" },
        { time: "16:00", title: "Revisión de diseño" },
      ],
      install: "Instalar la app",
    },
  },

  pricingTeaser: {
    eyebrow: "Precios",
    line1: "Empieza gratis.",
    line2: "Mejora cuando quieras.",
    plans: [
      { name: "Gratis para empezar", detail: "10 acciones de IA en tus primeros 7 días (hasta 3 al día), después 10 cada mes" },
      { name: "Pro, 7,99 USD al mes", detail: "100 acciones de IA al mes" },
      { name: "Premium, 14,99 USD al mes", detail: "400 acciones de IA y 3 encargos al mes" },
      { name: "Asistente, 19,99 USD al mes", detail: "400 acciones de IA, 25 encargos y 250 correos del asistente al mes" },
    ],
    note: "Al mes o al año, con 2 meses gratis en los planes anuales. Las suscripciones se pueden comprar dentro de la app en Google Play o el App Store, o en nuestro sitio web.",
  },

  assistantTeaser: {
    eyebrow: "Ya disponible",
    line1: "Un asistente ejecutivo",
    line2: "que trabaja para ti.",
    body: "Delega con la voz. Escribe correos, hace seguimiento y reserva, y tú apruebas cada paso. Te copia en cada correo.",
    addon: "Incluido en el plan Asistente con 25 encargos al mes. Premium incluye 3, y Gratis 2 para probarlo.",
    video: {
      src: "/videos/assistant-walkthrough-es.mp4",
      poster: "/videos/assistant-walkthrough-es.jpg",
      label: "Recorrido por el asistente ejecutivo de IA en la app web de Meeting Guard AI",
      note: "Un recorrido por la app web de Meeting Guard AI, con datos de ejemplo (1:33).",
    },
    points: [
      "Solo trabaja dentro de los límites que confirmas para cada encargo.",
      "Recibes una copia de cada correo que envía.",
      "Nunca paga, firma ni acepta nada de dinero. Te pregunta antes.",
    ],
  },

  faqHome: { title: "Preguntas frecuentes" },

  cta: { line1: "Tu próxima reunión", line2: "ya está cubierta.", sentence: "Gratis para empezar. Listo en un minuto." },

  footer: {
    blurb: "Mantente organizado y no vuelvas a perderte una reunión.",
    updates: "Novedades",
    updatesBody: "Noticias del lanzamiento y nuevas funciones, de vez en cuando. Sin spam.",
    contact: "Contacto",
    rights: "Todos los derechos reservados.",
    nav: "Pie de página",
    emailLabel: "Introduce tu correo electrónico",
    emailPlaceholder: "Tu correo para notificaciones",
    subscribe: "Suscribirme a novedades",
    subscribeShort: "Suscribirme",
    done: "Gracias, ya estás en la lista.",
  },

  notFound: { title: "Esta página no existe.", body: "Puede que el enlace sea antiguo o tenga un error.", home: "Volver al inicio" },
};

export const dictionaries = { en, es } as const;
