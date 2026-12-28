/*
 * The AI chat's words in English and Spanish: the app's "ai" texts (plus the
 * error and note category texts the cards use), with the phone wording made
 * right for a computer. Keys keep the app's names ("ai:results.created"), so
 * the ported card helpers read the same as on the phone.
 */
import type { Lang } from "@/lib/routes";

const en = {
  "ai": {
    "web": {
      "sharedNote": "The same conversation as the AI chat in the app on your phone.",
      "sharedNoteLocal": "This conversation is kept in this browser.",
      "previewOnly": "In this preview the AI chat cannot answer. Sign in with your account to use it.",
      "enterHint": "Enter to send, Shift + Enter for a new line",
      "copied": "Copied. Paste it wherever you want to share it.",
      "cleared": "Conversation cleared.",
      "before": "Before",
      "after": "After",
      "openInCalendar": "Open in the calendar",
      "openTasks": "Open tasks",
      "confirmAllHint": "Each one runs in order. Nothing changes before you confirm.",
      "newWithAi": "New with AI",
      "newWithAiTitle": "New meeting with AI",
      "newWithAiHint": "Describe the meeting in your own words: who, when, how long and where. You will see it before anything is saved.",
      "newWithAiPlaceholder": "Lunch with Ana next Tuesday at 1 pm for an hour at Café Central",
      "newWithAiSend": "Continue in AI chat",
      "cardTitle": "AI chat",
      "cardBody": "Ask for meetings, tasks and notes in your own words. Nothing changes until you confirm.",
      "cardOpen": "Open AI chat",
      "messageLabel": "Message",
      "you": "You",
      "assistant": "Meeting Guard AI",
      "shareInvite": "Calendar invitation (.ics)"
    },
    "chat": {
      "subtitle": "Manage meetings, tasks and notes by chatting",
      "welcome": "Hi! Tell me what you need: schedule, move, cancel or share a meeting, add a task with a due date and reminder, mark one done, save a note, or ask what's on your agenda. I'll always show you exactly what will change and wait for your confirmation.",
      "examplesTitle": "Try asking",
      "placeholder": "Type a message",
      "send": "Send",
      "thinking": "Thinking",
      "followUpLoading": "Preparing follow-up ideas",
      "followUpFor": "Follow-up: {{title}}",
      "followUpGeneric": "Meeting follow-up",
      "notSent": "Not sent",
      "startRequest": "Open in Requests",
      "retry": "Retry",
      "clear": "Clear conversation",
      "clearTitle": "Clear conversation?",
      "clearMessage": "This removes the conversation here and in the app on your phone. Your meetings, tasks and notes are not affected.",
      "clearConfirm": "Clear",
      "cancel": "Cancel",
      "pending_one": "{{count}} action waiting for your confirmation",
      "pending_other": "{{count}} actions waiting for your confirmation",
      "reviewAll": "Review all",
      "followUpStart": "Get follow-up ideas",
      "loading": "Loading your conversation",
      "debriefFor": "Debrief: {{title}}",
      "debriefGeneric": "Meeting debrief",
      "debriefOpen": "Debrief",
      "debriefHint": "Tell me what was agreed: who does what, and by when. Speak for up to 60 seconds, or type. I will turn it into tasks for you to confirm.",
      "debriefPlaceholder": "Click the microphone and speak, or type here",
      "debriefMic": "Record the debrief",
      "debriefStop": "Stop recording",
      "debriefSend": "Create tasks",
      "debriefClose": "Close the debrief",
      "debriefLoading": "Turning your debrief into tasks"
    },
    "voice": {
      "start": "Speak to the assistant",
      "stop": "Stop listening",
      "listening": "Listening",
      "denied": "Microphone access is off. Allow the microphone for this site in your browser settings and try again.",
      "unavailable": "Voice input isn't available in this browser. Use Chrome or Edge, or type your message.",
      "noSpeech": "I didn't hear anything. Click the microphone and try again.",
      "error": "Voice input didn't work that time. Try again or type your message.",
      "languageUnavailable": "This browser can't recognize speech in this language. Type your message instead.",
      "dismissed": "Okay, dismissed. Nothing was changed.",
      "repliesOn": "Spoken replies are on",
      "repliesOff": "Spoken replies are off",
      "noVoice": "This computer has no voice for this language, so replies are shown but not read aloud."
    },
    "examples": {
      "e1": "Schedule a meeting with Ana tomorrow at 4pm",
      "e2": "Move my 4pm meeting to 5pm",
      "e3": "What do I have this week?",
      "e4": "Move all my meetings tomorrow 30 minutes later",
      "e5": "Send the marketing meeting link to john@company.com",
      "e6": "Cancel my meeting on Friday",
      "e7": "Add a task to prepare the proposal by Friday at 3pm",
      "e8": "What tasks are overdue?"
    },
    "usage": {
      "current": {
        "day": "{{used}}/{{limit}} today · {{plan}}",
        "window": "{{used}}/{{limit}} free actions",
        "month": "{{used}}/{{limit}} this month · {{plan}}"
      },
      "a11y": {
        "day": "{{used}} of {{limit}} AI actions used today on the {{plan}} plan",
        "window": "{{used}} of {{limit}} free AI actions used",
        "month": "{{used}} of {{limit}} AI actions used this month on the {{plan}} plan"
      },
      "subscriptionRequired": "Free actions used · see plans",
      "a11ySubscriptionRequired": "All {{limit}} free AI actions are used. A subscription is needed for more.",
      "allowance": {
        "introductory": "{{limit}} free actions · {{plan}}",
        "perMonth": "{{limit}}/month · {{plan}}"
      },
      "a11yAllowance": {
        "introductory": "{{limit}} free AI actions during the first 7 days on the {{plan}} plan",
        "perMonth": "{{limit}} AI actions per month on the {{plan}} plan"
      },
      "plan": {
        "free": "Free",
        "pro": "Pro",
        "premium": "Premium",
        "assistant": "Assistant"
      }
    },
    "errors": {
      "quota": {
        "day": "You've used today's {{limit}} free AI actions. More {{reset}}.",
        "window": "You've used all {{limit}} free AI actions. A subscription unlocks more.",
        "month": "You've used all {{limit}} AI actions of this month on the {{plan}} plan. They renew {{reset}}."
      },
      "quotaSubscription": "Your {{limit}} free AI actions are used. Subscribe to keep using the assistant and WhatsApp scheduling. Creating meetings and tasks by hand, your reminders and export stay free.",
      "quotaFreeMonth": "You've used this month's {{limit}} free AI actions. They renew {{reset}}, or subscribe to get more now.",
      "quotaUnknown": "You've reached the AI allowance of your plan.",
      "upgrade": "See plans",
      "offline": "You're offline. Check your connection and try again.",
      "timeout": "The assistant took too long to answer. Please try again.",
      "upstream": "The assistant is having trouble right now. Please try again in a moment.",
      "unauthenticated": "Your session has expired. Please sign in again.",
      "invalid": "I couldn't process that message. Try rephrasing it.",
      "notConfigured": "The AI chat isn't available on this site right now.",
      "notSent": "Your last message wasn't sent."
    },
    "actions": {
      "type": {
        "create_meeting": "New meeting",
        "update_meeting": "Change meeting",
        "delete_meeting": "Delete meeting",
        "share_meeting": "Share meeting",
        "bulk_update": "Change several meetings",
        "list": "Meetings",
        "create_task": "New task",
        "update_task": "Change task",
        "delete_task": "Delete task",
        "list_tasks": "Tasks",
        "create_note": "Note",
        "list_notes": "Notes"
      },
      "status": {
        "proposed": "Needs confirmation",
        "executing": "Working",
        "done": "Done",
        "failed": "Failed",
        "rejected": "Dismissed"
      },
      "review": "Review",
      "dismiss": "Dismiss",
      "tryAgain": "Try again",
      "openMeeting": "Open meeting",
      "listEmpty": "No matching meetings.",
      "taskListEmpty": "No matching tasks.",
      "taskDone": "Completed",
      "moreWarnings_one": "(+{{count}} more)",
      "moreWarnings_other": "(+{{count}} more)",
      "a11yMeeting": "{{title}}, {{when}}",
      "openNote": "Open note",
      "undo": "Undo",
      "noteListEmpty": "No matching notes."
    },
    "confirm": {
      "title": {
        "create_meeting": "Create this meeting?",
        "update_meeting": "Save these changes?",
        "delete_meeting": "Delete this meeting?",
        "share_meeting": "Share this meeting?",
        "bulk_update": "Change these meetings?",
        "list": "Meetings",
        "create_task": "Create this task?",
        "update_task": "Save these task changes?",
        "delete_task": "Delete this task?",
        "list_tasks": "Tasks",
        "create_note": "Save this note?",
        "list_notes": "Notes"
      },
      "titleMany_one": "Confirm {{count}} action",
      "titleMany_other": "Confirm {{count}} actions",
      "subtitle": "Nothing changes until you confirm.",
      "button": {
        "create_meeting": "Create meeting",
        "update_meeting": "Save changes",
        "delete_meeting": "Delete meeting",
        "share_meeting": "Share",
        "share_email": "Write email",
        "bulk_update_one": "Change {{count}} meeting",
        "bulk_update_other": "Change {{count}} meetings",
        "create_task": "Create task",
        "update_task": "Save changes",
        "complete_task": "Mark as done",
        "delete_task": "Delete task",
        "create_note": "Save note"
      },
      "confirm": "Confirm",
      "confirmAll_one": "Confirm {{count}} action",
      "confirmAll_other": "Confirm all {{count}}",
      "cancel": "Not now",
      "dismissOne": "Dismiss this one",
      "noChanges": "These values are already set; nothing will change.",
      "loadingDetails": "Checking your calendar",
      "deleteWarning": "This meeting will be deleted and its alerts cancelled.",
      "taskDeleteWarning": "This task will be deleted and its reminder cancelled.",
      "deleteWarningSynced": "This meeting will be deleted, its alerts cancelled, and it will also be removed from your synced calendar.",
      "channel": "Send via",
      "recipients_one": "Recipient",
      "recipients_other": "Recipients ({{count}})",
      "emailNote": "Your email app opens with a ready-to-send draft. Nothing is sent until you send it there.",
      "message": "Message",
      "affected_one": "{{count}} meeting",
      "affected_other": "{{count}} meetings",
      "skippedAllDay": "All-day meeting: it can only move by whole days, so it will be left as is.",
      "a11yBefore": "Before: {{value}}",
      "a11yAfter": "After: {{value}}",
      "deleteOccurrenceWarning": "Only this occurrence is removed. The rest of the series stays.",
      "deleteFollowingWarning": "This and every later occurrence are removed. Earlier occurrences stay."
    },
    "fields": {
      "title": "Title",
      "when": "When",
      "duration": "Duration",
      "description": "Description",
      "location": "Location",
      "conference": "Video call",
      "participants": "Participants",
      "tips": "Preparation tips",
      "alerts": "Alerts",
      "language": "Language",
      "repeats": "Repeats",
      "scope": "Applies to",
      "due": "Due",
      "reminder": "Reminder",
      "people": "People",
      "status": "Status",
      "list": "To Do list",
      "gtasksList": "Google Tasks list",
      "meeting": "Meeting",
      "category": "Category",
      "noteText": "Text"
    },
    "values": {
      "none": "None",
      "allDay": "All day",
      "timed": "Specific time",
      "inZone": "{{when}} ({{zone}})",
      "timezoneChange": "Time zone: {{zone}}",
      "defaultAlerts": "Your default alerts",
      "noAlerts": "No alerts",
      "alertAtStart": "At start",
      "alertBefore": "{{duration}} before",
      "meetLinkPending": "a Google Meet link will be created",
      "noLinkYet": "no link yet",
      "password": "password {{password}}",
      "shiftLater": "Move {{amount}} later",
      "shiftEarlier": "Move {{amount}} earlier",
      "reminderAtDue": "At the due time",
      "reminderBefore": "{{duration}} before",
      "statusDone": "Completed",
      "statusOpen": "Open",
      "language": {
        "en": "English",
        "es": "Spanish"
      },
      "locationType": {
        "physical": "In person",
        "virtual": "Online",
        "hybrid": "Hybrid"
      },
      "provider": {
        "zoom": "Zoom",
        "teams": "Microsoft Teams",
        "google_meet": "Google Meet",
        "other": "Video call"
      }
    },
    "warnings": {
      "meeting_not_found_one": "This meeting no longer exists.",
      "meeting_not_found_other": "{{count}} of these meetings no longer exist.",
      "start_in_past": "This time is already in the past.",
      "overlaps_existing": "This overlaps with another meeting.",
      "overlaps_with": "Overlaps with: {{titles}}",
      "google_meet_needs_calendar": "Connect Google Calendar in the Meeting Guard AI app to create a real Google Meet link. Without it, the meeting is saved without a link.",
      "no_recipients": "No email recipients were given.",
      "new_people": "Not on this meeting yet: {{emails}}. Make sure you want to include them.",
      "task_not_found_one": "This task no longer exists.",
      "task_not_found_other": "{{count}} of these tasks no longer exist."
    },
    "results": {
      "created": "Meeting created.",
      "updated": "Meeting updated.",
      "deleted": "Meeting deleted.",
      "bulkUpdated_one": "{{count}} meeting updated.",
      "bulkUpdated_other": "{{count}} meetings updated.",
      "bulkSkipped_one": "{{count}} meeting was left unchanged.",
      "bulkSkipped_other": "{{count}} meetings were left unchanged.",
      "meetLinkCreated": "Google Meet link added.",
      "meetLinkNeedsCalendar": "No Google Meet link yet: connect Google Calendar in the app to create one.",
      "meetLinkFailed": "The Google Meet link couldn't be created. You can add it later from the meeting.",
      "meetLinkSoon": "The Google Meet link is added in a moment.",
      "mailComposer": "Email draft opened for {{recipients}}.",
      "googleInvite": "Google Calendar invitation sent.",
      "systemShare": "The meeting details are ready to share.",
      "listed_one": "{{count}} meeting found.",
      "listed_other": "{{count}} meetings found.",
      "taskCreated": "Task created.",
      "taskUpdated": "Task updated.",
      "taskCompleted": "Task completed.",
      "taskDeleted": "Task deleted.",
      "tasksListed_one": "{{count}} task found.",
      "tasksListed_other": "{{count}} tasks found.",
      "duplicate": "Already done.",
      "cancelled": "Sharing cancelled.",
      "failed": "Couldn't complete this: {{reason}}",
      "allDone_one": "{{count}} action completed.",
      "allDone_other": "All {{count}} actions completed.",
      "someFailed": "{{done}} of {{total}} actions completed. Check the ones that failed.",
      "noteSaved": "Saved in Notes.",
      "noteUndone": "Note removed.",
      "notesListed_one": "{{count}} note found.",
      "notesListed_other": "{{count}} notes found.",
      "noteUndoChanged": "The note was edited since, so it was kept."
    },
    "share": {
      "subject": "Meeting: {{title}}",
      "when": "When: {{when}}",
      "duration": "Duration: {{duration}}",
      "location": "Where: {{location}}",
      "join": "Join: {{url}}",
      "joinWith": "Join ({{provider}}): {{url}}",
      "password": "Password: {{password}}",
      "to": "To: {{recipients}}",
      "footer": "Shared with Meeting Guard AI",
      "channel": {
        "email": "Email",
        "system_share": "Share panel"
      }
    },
    "confidence": {
      "high": "High",
      "medium": "Medium",
      "low": "Low",
      "a11y": "AI confidence {{value}}% ({{level}})"
    },
    "recurrence": {
      "none": "Does not repeat",
      "daily_one": "Repeats daily",
      "daily_other": "Repeats every {{count}} days",
      "weekly_one": "Repeats weekly",
      "weekly_other": "Repeats every {{count}} weeks",
      "monthly_one": "Repeats monthly",
      "monthly_other": "Repeats every {{count}} months",
      "onWeekdays": "{{rule}} on {{days}}",
      "onMonthDay": "{{rule}} on day {{day}}",
      "untilDate": "{{rule}}, until {{date}}",
      "forTimes_one": "{{rule}}, {{count}} time in total",
      "forTimes_other": "{{rule}}, {{count}} times in total",
      "weekday": {
        "MO": "Monday",
        "TU": "Tuesday",
        "WE": "Wednesday",
        "TH": "Thursday",
        "FR": "Friday",
        "SA": "Saturday",
        "SU": "Sunday"
      },
      "scopeOccurrence": "Only the occurrence on {{date}}",
      "scopeFollowing": "This and the following occurrences from {{date}}",
      "scopeSeries": "The whole repeating series"
    }
  },
  "common": {
    "errors": {
      "not_configured": "This page is not set up correctly. Please reload it.",
      "not_implemented": "This feature is not available yet.",
      "unauthenticated": "Your session has expired. Please sign in again.",
      "permission_denied": "You don't have permission to do that.",
      "offline": "You're offline. Check your connection and try again.",
      "timeout": "The request took too long. Please try again.",
      "not_found": "We couldn't find what you were looking for.",
      "invalid_input": "Some of the information isn't valid. Please review it and try again.",
      "conflict": "This item was changed somewhere else. Please try again.",
      "quota_exceeded": "You've reached your limit for now. Please try again later.",
      "upstream_error": "Something went wrong on our side. Please try again in a moment.",
      "cancelled": "The action was cancelled.",
      "unsupported": "This action isn't supported.",
      "pending_writes": "Some changes haven't been synced yet.",
      "google_not_signed_in": "Sign in with Google to use this feature.",
      "calendar_scope_missing": "Meeting Guard AI needs permission to access your Google Calendar.",
      "tasks_scope_missing": "Meeting Guard AI needs permission to access your Google Tasks.",
      "calendar_not_connected": "Google Calendar is not connected.",
      "calendar_permission_denied": "Calendar access was denied. You can allow it in the app on your phone.",
      "notification_permission_denied": "Notifications are turned off. Turn them on in your browser settings so you never miss a meeting.",
      "unknown": "Something went wrong. Please try again."
    }
  },
  "notes": {
    "categories": {
      "general": "General",
      "work": "Work",
      "ideas": "Ideas",
      "personal": "Personal"
    }
  }
};

type Dict = typeof en;

const es: Dict = {
  "ai": {
    "web": {
      "sharedNote": "La misma conversación que el chat con IA de la app en tu teléfono.",
      "sharedNoteLocal": "Esta conversación se guarda en este navegador.",
      "previewOnly": "En esta vista previa el chat con IA no puede responder. Inicia sesión con tu cuenta para usarlo.",
      "enterHint": "Intro para enviar, Mayús + Intro para una línea nueva",
      "copied": "Copiado. Pégalo donde quieras compartirlo.",
      "cleared": "Conversación borrada.",
      "before": "Antes",
      "after": "Después",
      "openInCalendar": "Abrir en el calendario",
      "openTasks": "Abrir tareas",
      "confirmAllHint": "Se ejecutan en orden. No cambia nada hasta que confirmes.",
      "newWithAi": "Nueva con IA",
      "newWithAiTitle": "Nueva reunión con IA",
      "newWithAiHint": "Describe la reunión con tus palabras: con quién, cuándo, cuánto dura y dónde. La verás antes de que se guarde nada.",
      "newWithAiPlaceholder": "Comida con Ana el martes que viene a la 1 de la tarde durante una hora en el Café Central",
      "newWithAiSend": "Seguir en el chat con IA",
      "cardTitle": "Chat con IA",
      "cardBody": "Pide reuniones, tareas y notas con tus palabras. No cambia nada hasta que confirmes.",
      "cardOpen": "Abrir el chat con IA",
      "messageLabel": "Mensaje",
      "you": "Tú",
      "assistant": "Meeting Guard AI",
      "shareInvite": "Invitación de calendario (.ics)"
    },
    "chat": {
      "subtitle": "Gestiona reuniones, tareas y notas chateando",
      "welcome": "¡Hola! Dime qué necesitas: programar, mover, cancelar o compartir una reunión, añadir una tarea con fecha y recordatorio, marcarla como hecha, guardar una nota, o preguntarme qué hay en tu agenda. Siempre te mostraré exactamente qué va a cambiar y esperaré tu confirmación.",
      "examplesTitle": "Prueba a pedir",
      "placeholder": "Escribe un mensaje",
      "send": "Enviar",
      "thinking": "Pensando",
      "followUpLoading": "Preparando ideas de seguimiento",
      "followUpFor": "Seguimiento: {{title}}",
      "followUpGeneric": "Seguimiento de la reunión",
      "notSent": "No enviado",
      "startRequest": "Abrir en Encargos",
      "retry": "Reintentar",
      "clear": "Borrar conversación",
      "clearTitle": "¿Borrar la conversación?",
      "clearMessage": "Se eliminará la conversación aquí y en la app de tu teléfono. Tus reuniones, tareas y notas no se verán afectadas.",
      "clearConfirm": "Borrar",
      "cancel": "Cancelar",
      "pending_one": "{{count}} acción pendiente de tu confirmación",
      "pending_other": "{{count}} acciones pendientes de tu confirmación",
      "reviewAll": "Revisar todas",
      "followUpStart": "Obtener ideas de seguimiento",
      "loading": "Cargando tu conversación",
      "debriefFor": "Resumen: {{title}}",
      "debriefGeneric": "Resumen de la reunión",
      "debriefOpen": "Resumen",
      "debriefHint": "Cuéntame qué se acordó: quién hace qué y para cuándo. Habla hasta 60 segundos o escribe. Lo convertiré en tareas para que las confirmes.",
      "debriefPlaceholder": "Haz clic en el micrófono y habla, o escribe aquí",
      "debriefMic": "Grabar el resumen",
      "debriefStop": "Detener la grabación",
      "debriefSend": "Crear tareas",
      "debriefClose": "Cerrar el resumen",
      "debriefLoading": "Convirtiendo tu resumen en tareas"
    },
    "voice": {
      "start": "Hablar al asistente",
      "stop": "Dejar de escuchar",
      "listening": "Escuchando",
      "denied": "El acceso al micrófono está desactivado. Permite el micrófono para este sitio en los ajustes del navegador e inténtalo de nuevo.",
      "unavailable": "La entrada por voz no está disponible en este navegador. Usa Chrome o Edge, o escribe tu mensaje.",
      "noSpeech": "No escuché nada. Haz clic en el micrófono e inténtalo de nuevo.",
      "error": "La entrada por voz no funcionó esta vez. Inténtalo de nuevo o escribe tu mensaje.",
      "languageUnavailable": "Este navegador no reconoce la voz en este idioma. Escribe tu mensaje.",
      "dismissed": "Vale, descartado. No se cambió nada.",
      "repliesOn": "Respuestas habladas activadas",
      "repliesOff": "Respuestas habladas desactivadas",
      "noVoice": "Este ordenador no tiene una voz para este idioma, así que las respuestas se muestran pero no se leen en voz alta."
    },
    "examples": {
      "e1": "Programa una reunión con Ana mañana a las 4 p. m.",
      "e2": "Mueve mi reunión de las 4 a las 5",
      "e3": "¿Qué tengo esta semana?",
      "e4": "Retrasa 30 minutos todas mis reuniones de mañana",
      "e5": "Envía el enlace de la reunión de marketing a juan@empresa.com",
      "e6": "Cancela mi reunión del viernes",
      "e7": "Añade una tarea para preparar la propuesta el viernes a las 3",
      "e8": "¿Qué tareas están atrasadas?"
    },
    "usage": {
      "current": {
        "day": "{{used}}/{{limit}} hoy · {{plan}}",
        "window": "{{used}}/{{limit}} acciones gratis",
        "month": "{{used}}/{{limit}} este mes · {{plan}}"
      },
      "a11y": {
        "day": "{{used}} de {{limit}} acciones de IA usadas hoy con el plan {{plan}}",
        "window": "{{used}} de {{limit}} acciones de IA gratis usadas",
        "month": "{{used}} de {{limit}} acciones de IA usadas este mes con el plan {{plan}}"
      },
      "subscriptionRequired": "Acciones gratis usadas · ver planes",
      "a11ySubscriptionRequired": "Has usado las {{limit}} acciones de IA gratis. Para seguir hace falta una suscripción.",
      "allowance": {
        "introductory": "{{limit}} acciones gratis · {{plan}}",
        "perMonth": "{{limit}}/mes · {{plan}}"
      },
      "a11yAllowance": {
        "introductory": "{{limit}} acciones de IA gratis durante los primeros 7 días con el plan {{plan}}",
        "perMonth": "{{limit}} acciones de IA al mes con el plan {{plan}}"
      },
      "plan": {
        "free": "Gratis",
        "pro": "Pro",
        "premium": "Premium",
        "assistant": "Asistente"
      }
    },
    "errors": {
      "quota": {
        "day": "Has usado las {{limit}} acciones de IA gratis de hoy. Más {{reset}}.",
        "window": "Has usado las {{limit}} acciones de IA gratis. Con una suscripción tienes más.",
        "month": "Has usado las {{limit}} acciones de IA de este mes con el plan {{plan}}. Se renuevan {{reset}}."
      },
      "quotaSubscription": "Has usado tus {{limit}} acciones de IA gratis. Suscríbete para seguir usando el asistente y la programación por WhatsApp. Crear reuniones y tareas a mano, tus recordatorios y la exportación siguen siendo gratis.",
      "quotaFreeMonth": "Ya usaste las {{limit}} acciones de IA gratis de este mes. Se renuevan {{reset}}, o suscríbete para tener más ahora.",
      "quotaUnknown": "Has alcanzado las acciones de IA de tu plan.",
      "upgrade": "Ver planes",
      "offline": "No tienes conexión. Revísala y vuelve a intentarlo.",
      "timeout": "El asistente tardó demasiado en responder. Vuelve a intentarlo.",
      "upstream": "El asistente tiene problemas en este momento. Vuelve a intentarlo en unos instantes.",
      "unauthenticated": "Tu sesión ha caducado. Vuelve a iniciar sesión.",
      "invalid": "No pude procesar ese mensaje. Prueba a decirlo de otra forma.",
      "notConfigured": "El chat con IA no está disponible en este sitio ahora mismo.",
      "notSent": "Tu último mensaje no se envió."
    },
    "actions": {
      "type": {
        "create_meeting": "Nueva reunión",
        "update_meeting": "Cambiar reunión",
        "delete_meeting": "Eliminar reunión",
        "share_meeting": "Compartir reunión",
        "bulk_update": "Cambiar varias reuniones",
        "list": "Reuniones",
        "create_task": "Nueva tarea",
        "update_task": "Cambiar tarea",
        "delete_task": "Eliminar tarea",
        "list_tasks": "Tareas",
        "create_note": "Nota",
        "list_notes": "Notas"
      },
      "status": {
        "proposed": "Pendiente de confirmar",
        "executing": "Procesando",
        "done": "Hecho",
        "failed": "Error",
        "rejected": "Descartada"
      },
      "review": "Revisar",
      "dismiss": "Descartar",
      "tryAgain": "Reintentar",
      "openMeeting": "Abrir reunión",
      "listEmpty": "No hay reuniones que coincidan.",
      "moreWarnings_one": "(+{{count}} más)",
      "moreWarnings_other": "(+{{count}} más)",
      "a11yMeeting": "{{title}}, {{when}}",
      "taskListEmpty": "No hay tareas que coincidan.",
      "taskDone": "Completada",
      "openNote": "Abrir nota",
      "undo": "Deshacer",
      "noteListEmpty": "No hay notas que coincidan."
    },
    "confirm": {
      "title": {
        "create_meeting": "¿Crear esta reunión?",
        "update_meeting": "¿Guardar estos cambios?",
        "delete_meeting": "¿Eliminar esta reunión?",
        "share_meeting": "¿Compartir esta reunión?",
        "bulk_update": "¿Cambiar estas reuniones?",
        "list": "Reuniones",
        "create_task": "¿Crear esta tarea?",
        "update_task": "¿Guardar estos cambios de la tarea?",
        "delete_task": "¿Eliminar esta tarea?",
        "list_tasks": "Tareas",
        "create_note": "¿Guardar esta nota?",
        "list_notes": "Notas"
      },
      "titleMany_one": "Confirmar {{count}} acción",
      "titleMany_other": "Confirmar {{count}} acciones",
      "subtitle": "No se cambia nada hasta que confirmes.",
      "button": {
        "create_meeting": "Crear reunión",
        "update_meeting": "Guardar cambios",
        "delete_meeting": "Eliminar reunión",
        "share_meeting": "Compartir",
        "share_email": "Redactar correo",
        "bulk_update_one": "Cambiar {{count}} reunión",
        "bulk_update_other": "Cambiar {{count}} reuniones",
        "create_task": "Crear tarea",
        "update_task": "Guardar cambios",
        "complete_task": "Marcar como hecha",
        "delete_task": "Eliminar tarea",
        "create_note": "Guardar nota"
      },
      "confirm": "Confirmar",
      "confirmAll_one": "Confirmar {{count}} acción",
      "confirmAll_other": "Confirmar las {{count}}",
      "cancel": "Ahora no",
      "dismissOne": "Descartar esta",
      "noChanges": "Estos valores ya están así; no cambiará nada.",
      "loadingDetails": "Revisando tu calendario",
      "deleteWarning": "La reunión se eliminará y se cancelarán sus alertas.",
      "deleteWarningSynced": "La reunión se eliminará, se cancelarán sus alertas y también se quitará de tu calendario sincronizado.",
      "channel": "Enviar por",
      "recipients_one": "Destinatario",
      "recipients_other": "Destinatarios ({{count}})",
      "emailNote": "Se abrirá tu app de correo con un borrador listo. No se envía nada hasta que lo envíes desde allí.",
      "message": "Mensaje",
      "affected_one": "{{count}} reunión",
      "affected_other": "{{count}} reuniones",
      "skippedAllDay": "Reunión de todo el día: solo puede moverse por días completos, así que se quedará como está.",
      "a11yBefore": "Antes: {{value}}",
      "a11yAfter": "Después: {{value}}",
      "deleteOccurrenceWarning": "Solo se elimina esta repetición. El resto de la serie se mantiene.",
      "deleteFollowingWarning": "Se eliminan esta repetición y todas las posteriores. Las anteriores se mantienen.",
      "taskDeleteWarning": "La tarea se eliminará y se cancelará su recordatorio."
    },
    "fields": {
      "title": "Título",
      "when": "Cuándo",
      "duration": "Duración",
      "description": "Descripción",
      "location": "Lugar",
      "conference": "Videollamada",
      "participants": "Participantes",
      "tips": "Consejos de preparación",
      "alerts": "Alertas",
      "language": "Idioma",
      "repeats": "Repetición",
      "scope": "Se aplica a",
      "due": "Vencimiento",
      "reminder": "Recordatorio",
      "people": "Personas",
      "status": "Estado",
      "list": "Lista de To Do",
      "gtasksList": "Lista de Google Tasks",
      "meeting": "Reunión",
      "category": "Categoría",
      "noteText": "Texto"
    },
    "values": {
      "none": "Ninguno",
      "allDay": "Todo el día",
      "timed": "Hora concreta",
      "inZone": "{{when}} ({{zone}})",
      "timezoneChange": "Zona horaria: {{zone}}",
      "defaultAlerts": "Tus alertas predeterminadas",
      "noAlerts": "Sin alertas",
      "alertAtStart": "Al empezar",
      "alertBefore": "{{duration}} antes",
      "meetLinkPending": "se creará un enlace de Google Meet",
      "noLinkYet": "todavía sin enlace",
      "password": "contraseña {{password}}",
      "shiftLater": "Retrasar {{amount}}",
      "shiftEarlier": "Adelantar {{amount}}",
      "language": {
        "en": "Inglés",
        "es": "Español"
      },
      "locationType": {
        "physical": "Presencial",
        "virtual": "En línea",
        "hybrid": "Híbrida"
      },
      "provider": {
        "zoom": "Zoom",
        "teams": "Microsoft Teams",
        "google_meet": "Google Meet",
        "other": "Videollamada"
      },
      "reminderAtDue": "A la hora de vencimiento",
      "reminderBefore": "{{duration}} antes",
      "statusDone": "Completada",
      "statusOpen": "Pendiente"
    },
    "warnings": {
      "meeting_not_found_one": "Esta reunión ya no existe.",
      "meeting_not_found_other": "{{count}} de estas reuniones ya no existen.",
      "start_in_past": "Esta hora ya ha pasado.",
      "overlaps_existing": "Se solapa con otra reunión.",
      "overlaps_with": "Se solapa con: {{titles}}",
      "google_meet_needs_calendar": "Conecta Google Calendar en la app Meeting Guard AI para crear un enlace real de Google Meet. Sin él, la reunión se guarda sin enlace.",
      "no_recipients": "No se indicó ningún destinatario de correo.",
      "new_people": "Todavía no están en esta reunión: {{emails}}. Asegúrate de que quieres incluirlos.",
      "task_not_found_one": "Esta tarea ya no existe.",
      "task_not_found_other": "{{count}} de estas tareas ya no existen."
    },
    "results": {
      "created": "Reunión creada.",
      "updated": "Reunión actualizada.",
      "deleted": "Reunión eliminada.",
      "bulkUpdated_one": "{{count}} reunión actualizada.",
      "bulkUpdated_other": "{{count}} reuniones actualizadas.",
      "bulkSkipped_one": "{{count}} reunión se quedó sin cambios.",
      "bulkSkipped_other": "{{count}} reuniones se quedaron sin cambios.",
      "meetLinkCreated": "Enlace de Google Meet añadido.",
      "meetLinkNeedsCalendar": "Todavía sin enlace de Google Meet: conecta Google Calendar en la app para crearlo.",
      "meetLinkFailed": "No se pudo crear el enlace de Google Meet. Puedes añadirlo más tarde desde la reunión.",
      "meetLinkSoon": "El enlace de Google Meet se añade en un momento.",
      "mailComposer": "Borrador de correo abierto para {{recipients}}.",
      "googleInvite": "Invitación de Google Calendar enviada.",
      "systemShare": "Los datos de la reunión están listos para compartir.",
      "listed_one": "{{count}} reunión encontrada.",
      "listed_other": "{{count}} reuniones encontradas.",
      "duplicate": "Ya estaba hecho.",
      "cancelled": "Se canceló el envío.",
      "failed": "No se pudo completar: {{reason}}",
      "allDone_one": "{{count}} acción completada.",
      "allDone_other": "Las {{count}} acciones se completaron.",
      "someFailed": "Se completaron {{done}} de {{total}} acciones. Revisa las que fallaron.",
      "taskCreated": "Tarea creada.",
      "taskUpdated": "Tarea actualizada.",
      "taskCompleted": "Tarea completada.",
      "taskDeleted": "Tarea eliminada.",
      "tasksListed_one": "{{count}} tarea encontrada.",
      "tasksListed_other": "{{count}} tareas encontradas.",
      "noteSaved": "Guardada en Notas.",
      "noteUndone": "Nota eliminada.",
      "notesListed_one": "{{count}} nota encontrada.",
      "notesListed_other": "{{count}} notas encontradas.",
      "noteUndoChanged": "La nota se editó después, así que se conservó."
    },
    "share": {
      "subject": "Reunión: {{title}}",
      "when": "Cuándo: {{when}}",
      "duration": "Duración: {{duration}}",
      "location": "Dónde: {{location}}",
      "join": "Unirse: {{url}}",
      "joinWith": "Unirse ({{provider}}): {{url}}",
      "password": "Contraseña: {{password}}",
      "to": "Para: {{recipients}}",
      "footer": "Compartido con Meeting Guard AI",
      "channel": {
        "email": "Correo electrónico",
        "system_share": "Panel para compartir"
      }
    },
    "confidence": {
      "high": "Alta",
      "medium": "Media",
      "low": "Baja",
      "a11y": "Confianza de la IA {{value}} % ({{level}})"
    },
    "recurrence": {
      "none": "No se repite",
      "daily_one": "Se repite a diario",
      "daily_other": "Se repite cada {{count}} días",
      "weekly_one": "Se repite cada semana",
      "weekly_other": "Se repite cada {{count}} semanas",
      "monthly_one": "Se repite cada mes",
      "monthly_other": "Se repite cada {{count}} meses",
      "onWeekdays": "{{rule}} los {{days}}",
      "onMonthDay": "{{rule}} el día {{day}}",
      "untilDate": "{{rule}}, hasta el {{date}}",
      "forTimes_one": "{{rule}}, {{count}} vez en total",
      "forTimes_other": "{{rule}}, {{count}} veces en total",
      "weekday": {
        "MO": "lunes",
        "TU": "martes",
        "WE": "miércoles",
        "TH": "jueves",
        "FR": "viernes",
        "SA": "sábado",
        "SU": "domingo"
      },
      "scopeOccurrence": "Solo la repetición del {{date}}",
      "scopeFollowing": "Esta y las siguientes repeticiones desde el {{date}}",
      "scopeSeries": "Toda la serie repetida"
    }
  },
  "common": {
    "errors": {
      "not_configured": "Esta página no está configurada correctamente. Vuelve a cargarla.",
      "not_implemented": "Esta función todavía no está disponible.",
      "unauthenticated": "Tu sesión expiró. Vuelve a iniciar sesión.",
      "permission_denied": "No tienes permiso para hacer esto.",
      "offline": "No tienes conexión. Revísala e inténtalo de nuevo.",
      "timeout": "La solicitud tardó demasiado. Inténtalo de nuevo.",
      "not_found": "No encontramos lo que buscabas.",
      "invalid_input": "Algunos datos no son válidos. Revísalos e inténtalo de nuevo.",
      "conflict": "Este elemento se modificó en otro lugar. Inténtalo de nuevo.",
      "quota_exceeded": "Alcanzaste tu límite por ahora. Inténtalo más tarde.",
      "upstream_error": "Algo falló de nuestro lado. Inténtalo de nuevo en un momento.",
      "cancelled": "Se canceló la acción.",
      "unsupported": "Esta acción no es compatible.",
      "pending_writes": "Algunos cambios todavía no se sincronizaron.",
      "google_not_signed_in": "Inicia sesión con Google para usar esta función.",
      "calendar_scope_missing": "Meeting Guard AI necesita permiso para acceder a tu Google Calendar.",
      "tasks_scope_missing": "Meeting Guard AI necesita permiso para acceder a tus Google Tasks.",
      "calendar_not_connected": "Google Calendar no está conectado.",
      "calendar_permission_denied": "Se denegó el acceso al calendario. Puedes permitirlo en la app de tu teléfono.",
      "notification_permission_denied": "Las notificaciones están desactivadas. Actívalas en los ajustes del navegador para no perderte ninguna reunión.",
      "unknown": "Algo salió mal. Inténtalo de nuevo."
    }
  },
  "notes": {
    "categories": {
      "general": "General",
      "work": "Trabajo",
      "ideas": "Ideas",
      "personal": "Personal"
    }
  }
};

const DICTS: Record<Lang, Dict> = { en, es };

type Params = Record<string, unknown>;

function lookup(dict: Dict, path: string): unknown {
  let node: unknown = dict;
  for (const part of path.split(".")) {
    if (!node || typeof node !== "object") return undefined;
    node = (node as Record<string, unknown>)[part];
  }
  return node;
}

/**
 * The text for an app key ("ai:results.created", "common:errors.offline"), with
 * {{name}} filled in. A `count` picks the "_one" or "_other" form. An unknown
 * key shows the key itself, never an empty card.
 */
export function chatT(lang: Lang, key: string, params: Params = {}): string {
  const dict = DICTS[lang];
  const path = key.replace(":", ".");
  let value = lookup(dict, path);
  if (typeof params.count === "number") {
    const plural = lookup(dict, `${path}_${params.count === 1 ? "one" : "other"}`);
    if (typeof plural === "string") value = plural;
  }
  if (typeof value !== "string") return key;
  return value.replace(/\{\{(\w+)\}\}/g, (match, name: string) => (params[name] === undefined ? match : String(params[name])));
}
