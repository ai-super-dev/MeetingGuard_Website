import type { Lang } from "@/lib/routes";

/*
 * The privacy policy, the terms of service, the refund policy and the delete
 * account page.
 * They follow the in-app texts of November 6, 2026 (app 1.6.0), as given in
 * TERMS-UPDATE-FOR-WEBSITE-2026-11-06.md: Part A for the terms, Part B for
 * the privacy policy (the sections it does not list are unchanged from the
 * page of September 28, 2026) and Part C for the delete account page, which
 * Meta requires for the WhatsApp integration and Google Play links to. The
 * privacy policy also has the in-app meeting summaries text of November 16
 * and PRIVACY-FATHOM-FOR-WEBSITE-2026-11-18.md (Postmark kept 45 days), and, for
 * the A10 release, the in-app text of December 7 (LEGAL-UPDATE-FOR-WEBSITE-2026-12-07.md)
 * with the four Requests additions approved on December 9. For Paddle's
 * review (M18, docs/v2/M18-WEBSITE-PRICING-REFUND.md of December 9): the
 * refund policy page, the terms section "Purchases on the web" and the Paddle
 * item in the privacy policy's list of who we share information with. Keep both
 * languages in step, use plain punctuation only (no dashes as pauses, no
 * ellipsis, no curly quotes), and keep the Limited Use text word for word:
 * Google reads this page when it reviews the app.
 */

/** A paragraph, or a bulleted list when it is an array. */
export type LegalBlock = string | readonly string[];
/** An empty heading shows the text without a title. */
export type LegalSection = { heading: string; body: readonly LegalBlock[] };
export type LegalDocKey = "privacy" | "terms" | "refund" | "deleteAccount";
export type LegalDoc = {
  path: string;
  title: string;
  description: string;
  /** "Last updated: ...", when the page shows one. */
  updated?: string;
  intro: readonly string[];
  sections: readonly LegalSection[];
};

export const legalDocs: Record<Lang, Record<LegalDocKey, LegalDoc>> = {
  "en": {
    "privacy": {
      "path": "/privacy-policy",
      "title": "Privacy Policy",
      "description": "How Meeting Guard AI collects, uses and protects your data.",
      "updated": "Last updated: December 17, 2026",
      "intro": [
        "This policy explains what information the Meeting Guard AI app collects, how we use it, who we share it with and the choices you have. Meeting Guard AI is provided by AETERNUM TECH LTD (\"we\", \"us\")."
      ],
      "sections": [
        {
          "heading": "Who is responsible for your data",
          "body": [
            "AETERNUM TECH LTD (Company No. 14085985), registered at 128 City Road, London, United Kingdom, EC1V 2NX, is responsible for the personal data processed through Meeting Guard AI. You can contact us at support@meetingguard.ai."
          ]
        },
        {
          "heading": "Information we collect",
          "body": [
            "We only collect what the app needs to work:",
            [
              "Account information: when you sign in with Google, Apple or Microsoft, we receive the name and email address that the provider shares with us and, when it gives one, your profile photo, together with your account identifier at that provider. If your account uses an email address and password, the password is handled by Firebase Authentication and we never see it.",
              "Meetings and notes that you create, import or edit: titles, descriptions, dates, times and time zones, locations, video-call links and passcodes, participants' names and email addresses, preparation tips, reminder settings and notes.",
              "Tasks that you create, import or edit: title, description (notes), due date and time, reminder, the people on the task (a name and, if you add one, an email address) and the meeting it belongs to.",
              "Preferences: language, time zone, clock format, alert settings and the calendars and task lists you choose to sync.",
              "AI assistant usage: how many AI actions you make, when your free allowance started and when your paid allowance renews, to apply the allowance of your plan.",
              "Subscriptions: if you buy a subscription or a pack of extra Requests, the App Store or Google Play handles the payment and we never receive your card or bank details. RevenueCat, which manages subscriptions on our behalf, sends our server a record of each subscription event, such as a purchase, renewal, plan change, billing problem, cancellation or expiry (the plan, the store, the product, the price and currency, the dates and, for a cancellation or an expiry, its reason), so we know which plan you have and when it renews or ends.",
              "Crash and error reports, and performance measurements of a sample of app sessions, when crash reporting is enabled in your version of the app: device model, operating system, app version, technical details of the error and how long screens and network requests take. We design these reports to leave out your meetings, notes and messages, and email addresses are removed from error reports before they are sent.",
              "WhatsApp: if you link your WhatsApp number, we store that phone number, your WhatsApp profile name, the date you linked it and the conversation state: the last 10 messages of the chat, yours and the assistant's, and any proposal that waits for your confirmation (see \"WhatsApp assistant\").",
              "Meeting summaries: if you turn them on, we store your private summary address, the mailboxes you list, the meeting summaries that reach that address and the tasks suggested from them (see \"Meeting summaries by email\"). If you connect Fathom, also the keys of that connection, encrypted (see \"Meeting summaries from Fathom\").",
              "Requests: if you use them, the instructions you give the assistant, the people it contacts, the emails it sends and receives for you and, if you connect it, your Outlook mailbox address (see \"Requests\")."
            ]
          ]
        },
        {
          "heading": "Information that stays on your device",
          "body": [
            "Some information is only stored on your phone:",
            [
              "Files you attach to meetings. They are not uploaded to our servers and are not available on your other devices.",
              "Your conversation with the AI assistant, so you can continue it later. The recent messages are sent with each new request (see \"AI assistant\").",
              "A copy of your meetings, tasks, notes and preferences, so the app works offline. It is deleted when you sign out.",
              "Your reminders, which are scheduled by your phone's operating system."
            ]
          ]
        },
        {
          "heading": "How we use your information",
          "body": [
            "We use your information to:",
            [
              "Provide the app: keep your meetings, tasks and notes up to date on your devices, schedule your alerts and reminders and show your agenda.",
              "Sync the calendars and task lists you connect.",
              "Answer your requests to the AI assistant, in the app or on WhatsApp, and apply the AI allowance of your plan.",
              "File the meeting summaries you send us under your meetings and, when you ask, suggest tasks from them.",
              "Manage your subscription, if you buy one.",
              "Keep the service secure, prevent abuse and fix errors."
            ],
            "We do not sell your personal information, we do not use it for advertising and we do not track you across other apps or websites."
          ]
        },
        {
          "heading": "Google Calendar and Google Tasks",
          "body": [
            "If you connect Google Calendar, you allow Meeting Guard AI to view and edit the events of your Google calendars (the \"calendar.events\" permission). The app uses this permission to bring the events of your main calendar into Meeting Guard AI, so you get alerts for them, and to add, change or delete the events you manage in Meeting Guard AI, including creating Google Meet links and sending invitations to participants when you ask for it.",
            "If you turn on Google Tasks sync, you allow Meeting Guard AI to create, edit, organize and delete all your tasks (the \"tasks\" permission). The app only works with the task lists you choose: it brings their tasks into Meeting Guard AI and writes to them the tasks you create, complete, change or delete in the app, so both stay in step. The title, notes, due date and completion are synced; the due time, reminder, people and linked meeting stay in Meeting Guard AI. When Microsoft To Do sync is on as well, the tasks that come from Google Tasks are also written to your To Do list (see \"Microsoft: sign-in, Outlook and To Do\").",
            "Events from Google Calendar and tasks from Google Tasks are saved in your Meeting Guard AI account (Google Firebase) so that they are available on your devices, so that you get alerts and reminders for them and so that the AI assistant can answer questions about your schedule and tasks when you use it.",
            "The access token that lets the app talk to Google Calendar and Google Tasks stays on your device, is managed by Google Sign-In and is never stored on our servers. You can disconnect Google Calendar or Google Tasks in the app at any time, on the Calendar sync screen in Settings, or remove Meeting Guard AI's access in your Google Account (myaccount.google.com/permissions). When you stop a sync, the events or tasks imported from that Google service are removed from Meeting Guard AI; nothing is deleted in Google.",
            "Meeting Guard AI's use and transfer to any other app of information received from Google APIs will adhere to the Google API Services User Data Policy, including the Limited Use requirements.",
            [
              "We use Google user data only to provide and improve the features described in this policy.",
              "We only transfer it to others when it is needed for those features (for example, to OpenAI when you ask the AI assistant about your meetings or tasks, to Meta when the WhatsApp assistant answers you about them, to Zoom when you add a Zoom link to an event from Google Calendar, or to Outlook and Microsoft To Do when you connect them too), for security, to comply with the law, or as part of a merger or acquisition with notice to you.",
              "We do not use it for advertising, we do not sell it and we do not use it to train general AI or machine-learning models.",
              "People do not read it unless you give us permission (for example, for support), it is needed for security or it is required by law."
            ]
          ]
        },
        {
          "heading": "Microsoft: sign-in, Outlook and To Do",
          "body": [
            "Continue with Microsoft: the app opens Microsoft's sign-in page and sends our server the signed proof of your identity that Microsoft issues (name, email address and account identifier). Our server checks it and signs you in to your Meeting Guard AI account: it creates the account on your first sign-in, or links an existing account with the same email address when Microsoft confirms that the address is yours. We keep the Microsoft account identifier, the directory (tenant) it belongs to, the email address and the dates of your first and last sign-in so you can sign in again.",
            "Outlook: if you connect Outlook, you allow Meeting Guard AI to read and write your Outlook calendar events and your Microsoft To Do tasks through Microsoft Graph (the \"Calendars.ReadWrite\" and \"Tasks.ReadWrite\" permissions, which are asked for together, plus \"User.Read\" for your basic profile and \"offline_access\" so that the connection keeps working between sessions). The app brings the events of your main Outlook calendar into Meeting Guard AI, so you get alerts for them. When you create, change or delete a meeting in Meeting Guard AI, the app makes the same change in Outlook (except for events that come from Google Calendar or your phone's calendar), and Outlook sends the invitations to the participants. When you ask for a Microsoft Teams link, the meeting is created in Outlook as an online meeting and Microsoft creates the link.",
            "Microsoft To Do: if you also turn on To Do sync, the app only works with the To Do lists you choose: it brings their tasks into Meeting Guard AI and writes to them the tasks you create, complete, change or delete in the app. The title, notes, due date, reminder and completion are synced; a due time without a reminder, the people and the linked meeting stay in Meeting Guard AI. When Google Tasks sync is on as well, the tasks that come from To Do are also written to your Google Tasks list, and the tasks that come from Google Tasks are also written to your To Do list.",
            "Events and tasks from Microsoft are saved in your Meeting Guard AI account (Google Firebase) so that they are available on your devices, so that you get alerts and reminders for them and so that the AI assistant can answer questions about them when you use it. The Microsoft tokens that let the app talk to Outlook and To Do stay on your device and are never sent to our servers; the token the app keeps between sessions is saved in the operating system's secure storage and deleted when you sign out or stop the Outlook sync. You can stop the Outlook or To Do sync at any time on the Calendar sync screen in Settings, or remove Meeting Guard AI's access in your Microsoft account (account.live.com/consent/Manage for a personal account). When you stop a sync, the events or tasks imported from it are removed from Meeting Guard AI; nothing is deleted in Outlook or To Do."
          ]
        },
        {
          "heading": "Calendars on your phone",
          "body": [
            "If you allow calendar access, Meeting Guard AI reads the events of the phone calendars you choose and saves them in your account, so you get alerts for them. If you also choose a calendar for export, the app writes your Meeting Guard AI meetings into it. You can change these choices in the app, or turn off calendar access in your phone's settings."
          ]
        },
        {
          "heading": "Zoom links",
          "body": [
            "If you choose Zoom as the video call of a meeting, our server creates the Zoom meeting on Meeting Guard AI's own Zoom account and stores the join link, and the passcode when there is one, with your meeting. Our server sends Zoom only the meeting title, start time, duration and time zone (for a repeating meeting, only the title). When you change or delete the meeting in the app, our server updates or deletes it on Zoom. You do not need a Zoom account, and your own Zoom account is never connected.",
            "The meeting is hosted on our Zoom account, so when anyone joins it, Zoom handles the call under its own terms and privacy policy and may make its usual meeting reports (for example, who joined and when) available to us as the host."
          ]
        },
        {
          "heading": "Reply links for guests",
          "body": [
            "When you add a reply link to a meeting with guests, the invitation carries a link to a page of Meeting Guard AI. Anyone with the link sees the meeting's title, date, time, time zone and your name, never the other guests, the description, the place or the call link, and can answer: accept, decline or propose another time, with a name, an email and a short note if they want. We store each answer in your account so you see it in the app. A proposed time changes your meeting only if you approve it.",
            "The link is a long random code that our server keeps only in a scrambled form. You can turn it off at any time on the meeting, and it stops working when the meeting is cancelled or over. The answers are deleted with your account. To limit abuse we count the requests of each network address for a day, without storing the address itself."
          ]
        },
        {
          "heading": "WhatsApp assistant",
          "body": [
            "The WhatsApp assistant is optional. To use it, you link your WhatsApp number with a one-time code that you get in the app, on the WhatsApp assistant screen in Settings. From then on, the messages you send to the Meeting Guard AI WhatsApp number reach our server through Meta (WhatsApp Business Platform). Our server treats them like requests to the AI assistant in the app: it sends OpenAI the recent messages of the chat and the same limited view of your meetings and tasks described in \"AI assistant (OpenAI)\". Nothing is created, changed or deleted until you confirm it in the chat. The replies, including the meetings and tasks you ask about (with their title, date, time and video-call link or address), reach you through Meta too. Your use of WhatsApp itself is subject to WhatsApp's own terms and privacy policy.",
            "If you send a voice note, our server downloads it from Meta and sends the audio to OpenAI to turn it into text, under the conditions described in \"AI assistant (OpenAI)\". The audio is not stored; its text is handled like a typed message, and the reply starts with the text the assistant understood.",
            "To follow the conversation, our server keeps the last 10 messages of the chat, yours and the assistant's, and any proposal that waits for your confirmation. After 15 minutes without messages they are no longer used and your next message starts a new conversation; the conversation state is deleted once 30 days pass without messages. Our server logs never contain the text of your messages or your phone number. You can unlink your number at any time on the same screen, which deletes the link and the conversation state.",
            "Messages from Meeting Guard AI are optional and off until you turn them on, each kind with its own switch on the WhatsApp assistant screen: the daily agenda, debrief prompts, commitments to review and task reminders. For them, our server reads your meetings and tasks and the title and date of your filed meeting summaries, and sends the message through Meta. It keeps a record of each message (what it was about, when it was sent and whether it was delivered) for 30 days. Reply STOP in the WhatsApp chat to turn off the messages Meeting Guard AI sends without you writing first. The assistant still answers when you write."
          ]
        },
        {
          "heading": "AI assistant (OpenAI)",
          "body": [
            "The AI assistant is optional. When you send it a request, our server (Google Cloud Functions) sends OpenAI the recent messages of your conversation and a limited view of your meetings from the past 7 days to the next 60 days and of your repeating meetings: titles, dates and times, locations, and up to 10 participants' names and email addresses per meeting. A meeting's description is only included, shortened, for the meetings of the past 7 days and of the next 2 days and for repeating meetings that have already started, so the assistant can tell you what to prepare, and for the meeting you ask follow-up ideas for or debrief. Notes are only sent when your message is about notes (see below), and the video-call link and passcode saved with a meeting are never sent; but a description is sent as it is written, so a link or passcode written in it (many invitations include them) is sent with it.",
            "In chats and debriefs, the assistant also receives your open tasks and the tasks you completed in the last 7 days, up to 100: their title, status, due date and time, reminder, the names of the people on the task and the meeting it belongs to. Task descriptions (notes) are never sent.",
            "When your message is about notes (you ask the assistant to save a note or ask about your notes), in the app or on WhatsApp, our server also sends OpenAI what you say for the note and the title, category, date, linked meeting and first 300 characters of up to 60 of your most recent notes. On WhatsApp, the titles of the notes it finds are sent to your phone through Meta. Notes are not sent with any other request.",
            "OpenAI processes this information to write the answer, which our server returns to the app. With each request, our server also sends OpenAI a coded identifier derived from your account (not your name or email address), so OpenAI can detect abuse. According to OpenAI's API data policies, OpenAI does not use data sent through its API to train its models by default, and it may keep the data for a limited time to monitor for abuse. The app never contains an OpenAI key and never contacts OpenAI directly.",
            "Voice input is optional. The microphone is used only after you tap the microphone button, in the assistant or in a debrief, and only until listening stops. Your phone's speech recognition (Apple's on an iPhone, usually Google's on Android) turns what you say into text and may send the audio to its own servers to do so. The app does not save the audio and never sends it to our servers: only the recognized text is sent, like a typed message.",
            "The assistant only proposes changes: nothing is created, changed, deleted or shared until you confirm it. The one exception is a note you ask it to save: it is saved at once, and you can undo it from the reply (on WhatsApp, for 10 minutes). Answers can be wrong, so check them before you confirm. Please do not send sensitive information, such as health data, to the assistant."
          ]
        },
        {
          "heading": "Meeting summaries by email",
          "body": [
            "Meeting summaries are optional and may not be available for your account yet. Meeting Guard AI does not join, record or listen to your meetings. If you turn summaries on, under Meeting summaries in Settings, you get a private email address and list the mailboxes where your notetaker's emails arrive. The meeting summary that your notetaker already emails you is then sent on to that private address, by you or by a rule in your mailbox. Meeting Guard AI checks that each email is genuine and files the summary under the matching meeting, or keeps it in your summary inbox until you file it.",
            "Our email provider, Postmark, receives each email first, processes it in the United States and keeps its copy for 45 days. Postmark passes the email to our server (Google Cloud Functions), which stores the summary in your Meeting Guard AI account (Google Firebase): its text, its subject, the email addresses in it, the date, the sender's domain and the meeting it is filed under. Only you can see your summaries in the app; other Meeting Guard AI users cannot reach them.",
            "Summaries are encrypted in transit and at rest by Google Cloud. In addition, Meeting Guard AI encrypts each summary's text, subject and the email addresses in it with its own key, kept in Google Secret Manager. Your private address, the mailboxes you list, and details such as the date, the sender's domain and the meeting it is filed under do not get this extra layer. This is not end-to-end encryption: people with administrative access to our systems could technically decrypt it.",
            "A summary that your notetaker did not sign, that was changed after it was sent, or that was not sent to one of your own mailboxes is refused, and its content is not kept by Meeting Guard AI; Postmark still keeps its copy for 45 days. A real summary sent straight to your private address waits in your summary inbox for your OK.",
            "The text of a summary goes to OpenAI only when you ask for AI suggestions of tasks, in the app or by replying AI on WhatsApp. Our server then sends OpenAI the summary's text, with the title of the meeting it is filed under and the date, but never its subject or your other meetings and tasks, under the conditions described in \"AI assistant (OpenAI)\". The first AI suggestions for a summary use 1 AI action; the action items as written can be shown without AI. The suggestions are stored with the summary and encrypted the same way. Nothing becomes a task until you accept it. A task you add is an ordinary task: its title and the people on it are not encrypted with our extra key, its reminder shows the title on your lock screen, and when a Microsoft To Do or Google Tasks sync is on it is copied there.",
            "If you linked WhatsApp, you can ask there for the suggested tasks of your newest summary. Only the suggested tasks and the sentences they came from are sent to your phone, through Meta, never the whole summary, and they stay in your chat, its notification previews and your WhatsApp backups until you delete them there.",
            [
              "Summaries filed under a meeting or kept: 12 months after they arrive, then deleted.",
              "Summaries waiting in the inbox: 60 days after they arrive, or 60 days after you move one back to the inbox, whichever is later.",
              "Refused emails: only a daily count, the reason and a verified sender domain, for 30 days; never their content.",
              "Suggested tasks are part of their summary and are deleted with it. Tasks you add are yours: they stay until you delete them, also after you delete the summary or disconnect.",
              "You can delete any summary, or all of them, at any time. They leave our live database at once and our backups within 21 days. Postmark's copy expires 45 days after the email arrives. The original email stays in your own mailbox.",
              "When you disconnect summaries in the app, your private address stops working at once and you choose whether to keep or delete the summaries already received. When you delete your account, your private address, the mailboxes you list and all your summaries are deleted with it.",
              "Copies outside our database, such as a reminder on your lock screen, your WhatsApp chat or a task copied to Microsoft To Do or Google Tasks, are not reached when you delete a summary or disconnect: delete them there."
            ]
          ]
        },
        {
          "heading": "Meeting summaries from Fathom",
          "body": [
            "If you use Fathom, you can connect it instead of forwarding its emails: tap Connect Fathom under Meeting summaries and approve the access in Fathom. Connecting also gives you your private summary address (see \"Meeting summaries by email\"), because every summary is kept with it.",
            "After each meeting that Fathom records for you, Fathom sends our server (Google Cloud Functions) that meeting's title, its times, its video-call link, Fathom's summary and its action items, with the names and email addresses of the people they are assigned to. Our server can also ask Fathom for your recordings of the last 7 days, to pick up one that did not arrive. We only receive your own recordings, and never the recording itself, its video or its transcript.",
            "To keep the connection, we store the keys Fathom gives us for your account (an access key, a key to renew it, and the key that signs Fathom's deliveries), encrypted with our own key kept in Google Secret Manager, together with when you connected and when the last summary arrived. A summary from Fathom is then stored, encrypted, filed and kept exactly like a summary by email, under the same rules and for the same time.",
            "You can disconnect Fathom at any time under Meeting summaries: we ask Fathom to stop sending summaries and delete the keys at once. Disconnecting meeting summaries or deleting your account also disconnects Fathom. If Fathom cannot be reached at that moment, you can remove the connection in your Fathom settings. Fathom processes your meetings under its own privacy policy."
          ]
        },
        {
          "heading": "Requests (the assistant acting for you)",
          "body": [
            "Requests are optional and may not be available for your account yet. Before your first Request you agree to how they work, and nothing is sent to anyone until you confirm a Request in the app or tap Send on WhatsApp.",
            "If you linked your WhatsApp number, you can also start a Request in the WhatsApp chat: write \"Request:\" and what you need, or ask the assistant to contact someone. Our server prepares it as in the app and sends you, through Meta, its questions, a summary of what it will do and the first email as it would go out (the names and email addresses of the people, the subject and the text). Your answers in the chat reach our server through Meta. Nothing is sent to anyone until you tap Send, and what you write for a Request is not added to the WhatsApp conversation that the assistant follows.",
            "For each Request we store your words (typed, or turned into text by your phone), your name and email address, the people you ask the assistant to contact (names and email addresses), what it may agree with them and the times you allow, the emails it sends and receives for the Request (sender, recipients, subject and text, and the name, type and size of attachments, never the attachments themselves), the proposals and questions it shows you, and a timeline of what happened. Only the new part of each reply is kept, never the earlier emails quoted in it.",
            "By default the assistant writes from a Meeting Guard AI address in your name, through our email provider Postmark (United States), which keeps its copy of each email for 45 days, and replies come back to an address made for that Request. Each email says that an AI assistant wrote it on your behalf with Meeting Guard AI. If you put yourself in copy, you receive each email too. If you ask for a daily summary instead, you get one email a day at your own address with what happened in those Requests during the last day, never the text of the emails. Emails that do not belong to one of your Requests are not kept.",
            "If you connect your Outlook mailbox, the assistant sends a Request's emails from your Microsoft address through Microsoft Graph, and a copy stays in your Sent Items. We ask Microsoft only for permission to send email and to read your name and address (\"Mail.Send\" and \"User.Read\"), never to read your mailbox. We store your address, your name and the key that keeps the connection, encrypted with our own key kept in Google Secret Manager. Disconnecting deletes the key at once; the permission stays in your Microsoft account until you remove it there.",
            "To draft the emails, understand the replies and answer your questions about a Request, our server sends OpenAI the Request's instructions, its emails and the new reply and, for a briefing, also your meetings of the next days, under the conditions in \"AI assistant (OpenAI)\". Read-aloud voice, where available, sends the answer's text to OpenAI to turn it into speech; the audio is not stored on our server and only its length is counted.",
            "When a Request ends, its email texts, proposals and lookups are deleted 90 days later; the Request and its timeline stay, without email text, until you delete them. You can delete a Request at any time, with everything in it; a meeting it booked and tasks you accepted stay. Deleting your account deletes all your Requests and the mailbox connection. Copies outside our database, such as the emails in the other people's mailboxes or in your own, are not reached.",
            "If you are not a Meeting Guard AI user and you received an email from the assistant, it was sent for the person named in it, who gave the assistant your name and email address. We keep them, with the emails exchanged, in that person's account, as described in this section. Reply to the email and say that you do not want more emails, and the assistant stops writing to you about that Request. To ask what we hold about you, or to have it deleted, write to support@meetingguard.ai."
          ]
        },
        {
          "heading": "Notifications",
          "body": [
            "Meeting alerts, task reminders, the reminder to follow up after a meeting ends and, if you turn it on, the daily briefing are scheduled on your phone by the operating system, based on your meetings, tasks and alert settings. They show details such as the meeting or task title and time, also on the lock screen according to your phone's notification settings. We do not use notifications for marketing.",
            "For notifications sent by our server, for example when a Request needs you or a meeting is booked, the app registers each phone with us: we store its notification address (an Expo push token), the platform, the app version and the language. Expo (650 Industries, Inc.) passes these notifications to Apple or Google, which deliver them. They show names, titles and times, never the text of an email. The registration is deleted when you sign out, when the phone stops accepting notifications and when you delete your account.",
            "On the website, if you turn on notifications on a computer, your browser gives us a notification address for that browser: an address at your browser's push service (Google, Microsoft, Mozilla or Apple) and two keys. We store it with the browser's language. Our server then sends that browser your meeting alerts and the same notifications as the phone app, encrypted so that the push service cannot read them. They show names, titles and times, never the text of an email. The address is deleted when you turn notifications off on that computer, when you sign out, when the browser stops accepting notifications and when you delete your account."
          ]
        },
        {
          "heading": "Usage statistics",
          "body": [
            "If you allow usage statistics, we record on which days you use the app, when you first use its main features (first open, first meeting, first AI request, first Request, the Plans screen, purchases), and your phone's platform, language and region setting, to understand how the app is used. These records are linked to your account, never used for advertising, never shared, and deleted with your account or when you turn usage statistics off in Settings. In the EU, the EEA, the UK and Switzerland we ask first."
          ]
        },
        {
          "heading": "Who we share information with",
          "body": [
            "We share personal information only with:",
            [
              "Google (Firebase Authentication, Cloud Firestore and Cloud Functions), which hosts your account and data and runs our server code.",
              "OpenAI, which processes your requests to the AI assistant and, when you ask for them, the suggested tasks from a meeting summary.",
              "Postmark, our email provider, when you turn on meeting summaries: it receives the emails sent to your private summary address, processes them in the United States and keeps its copy for 45 days.",
              "Fathom, when you connect it: we receive your meeting summaries from it, and we send it only the requests needed to keep that connection, never other data from your Meeting Guard AI account.",
              "Microsoft, when you sign in with Microsoft or connect Outlook or To Do.",
              "Apple, when you sign in with Apple.",
              "The speech recognition service of your phone (Apple on an iPhone, usually Google on Android), when you use voice input: it may receive the audio to turn it into text.",
              "Zoom, when you ask for a Zoom link: our server sends it only the meeting title, time, duration and time zone.",
              "Meta (WhatsApp Business Platform), when you link your WhatsApp number: Meta carries the messages between you and our WhatsApp number.",
              "RevenueCat, which manages subscriptions on our behalf: when you sign in, the app identifies you to RevenueCat with your anonymous user ID (together with the technical data its software sends, such as the app version and the operating system) so that a purchase can be linked to your account; if you buy a subscription in the App Store or Google Play, RevenueCat also receives the store's records of your purchases.",
              "Paddle (web payments). When you buy a plan or a pack on the web, Paddle.com (United Kingdom) processes the payment as our reseller and merchant of record. Paddle collects your payment details, billing address and email under its own privacy policy (https://www.paddle.com/legal/privacy); we never receive your card details. Paddle tells RevenueCat about the purchase with your Meeting Guard AI account id, so your plan works on all your devices.",
              "Sentry (Functional Software, Inc.), which receives crash and error reports and performance measurements when crash reporting is enabled.",
              "Expo (650 Industries, Inc.), which delivers app updates: when the app starts, it asks Expo whether there is a newer version, which shares the device's IP address, the app version and a random installation identifier.",
              "Google Calendar, Google Tasks, Outlook, Microsoft To Do and the calendars on your phone, only when you connect them.",
              "The people you invite: when you ask the app to send invitations or to share a meeting, the recipients receive the meeting details.",
              "Authorities, when the law requires it, or a company that takes over the service, which must follow this policy.",
              "For Requests: Postmark, which sends and receives the assistant's emails; OpenAI, which drafts them and reads the replies; Microsoft, only if you connect your Outlook mailbox; and the people you ask the assistant to contact, who receive its emails. For notifications from our server: Expo, Apple and Google."
            ],
            "Our service providers (Google Cloud and Firebase, OpenAI, Postmark, RevenueCat, Sentry, Expo, Zoom and, for WhatsApp messages, Meta) may use your information only to provide their service to us and must protect it at least as well as this policy describes. When you sign in with Google, Apple or Microsoft, connect one of their services or use your phone's speech recognition, that company also applies its own terms and privacy policy."
          ]
        },
        {
          "heading": "Where your information is processed",
          "body": [
            "Our service providers may process your information on servers in the United States and other countries. When the law requires it, these transfers are protected by appropriate safeguards, such as the European Commission's Standard Contractual Clauses."
          ]
        },
        {
          "heading": "How long we keep your information and how to delete it",
          "body": [
            "We keep your information while your account exists.",
            [
              "You can delete your account at any time in the app: Settings > Account > Delete account. This permanently deletes your account, meetings, tasks, notes, preferences, meeting summaries and private summary address, Fathom connection, Requests with their emails and timeline, Outlook mailbox connection, assistant usage records, subscription status, WhatsApp link and Microsoft sign-in record from our servers, signs you out and removes the app's access to your Google account or Apple account. Deleting your account does not cancel a subscription bought in the App Store or Google Play: cancel it there.",
              "If you can't sign in anymore, write to support@meetingguard.ai from the email address of your account and ask us to delete it.",
              "When you delete a meeting, a minimal record without its content (identifiers and time) is kept for up to 60 days so the deletion reaches your other devices and calendars; after that our server erases it automatically.",
              "Events that the app added to Google Calendar, Outlook or your phone's calendar, and tasks it added to Google Tasks or Microsoft To Do, stay there until you delete them.",
              "The Zoom meetings that the app created for you (with their title, time and join link) are not deleted automatically when you delete your account: they stay on our Zoom account until you ask us to delete them at support@meetingguard.ai.",
              "Meeting summaries are kept for 12 months when they are filed under a meeting or kept, and for 60 days while they wait in your summary inbox; Postmark keeps its copy of each email for 45 days (see \"Meeting summaries by email\").",
              "The WhatsApp link (your phone number and WhatsApp profile name) is kept until you unlink it or delete your account. The conversation state is no longer used after 15 minutes without messages and is deleted once 30 days pass without messages.",
              "If you bought a subscription, the records of its store events (purchases, renewals, plan changes, cancellations and expiry, with your anonymous user ID, the plan, the store, the product, the price and currency and the dates) are kept on our servers after you delete your account, as part of our revenue records.",
              "RevenueCat keeps its own record of your anonymous user ID, and of your purchases if you made any, after you delete your account.",
              "Server logs contain your anonymous user ID, technical identifiers (such as meeting and message identifiers), the request details that Google Cloud records automatically (such as the IP address and the type of app) and, for WhatsApp, a code derived from your phone number instead of the number itself. They are kept for up to 30 days.",
              "Our database backups, which protect against data loss, still contain deleted information until they expire: daily backups are kept for up to 14 days and point-in-time recovery covers the last 7 days. Backups are not used for anything else.",
              "When you delete your account, we keep a record with only your anonymous user ID, the date and, if Zoom meetings were created for you, their Zoom meeting numbers, for 30 days. If we ever have to restore a backup, we use the record to delete your data again, so a deleted account stays deleted.",
              "The copy stored on your device is deleted when you sign out or delete your account."
            ]
          ]
        },
        {
          "heading": "Security",
          "body": [
            "Your information is encrypted in transit (TLS) and at rest by Google Cloud. Security rules only allow your own account to read and write your data, and the keys for the AI service stay on our server. No system is completely secure, so we cannot guarantee absolute security, but we work to protect your information and will inform you as the law requires if a breach affects you."
          ]
        },
        {
          "heading": "Your rights",
          "body": [
            "Depending on where you live (for example, under the GDPR in the European Union or the CCPA in California), you may have the right to:",
            [
              "Access your personal data and get a copy of it.",
              "Correct inaccurate data. You can edit your meetings, tasks, notes and settings in the app.",
              "Delete your data (see above).",
              "Object to or restrict some processing, and withdraw your consent at any time, for example by disconnecting Google Calendar, Google Tasks, Outlook or Microsoft To Do, unlinking WhatsApp, disconnecting Fathom or meeting summaries, turning off calendar access or not using the AI assistant.",
              "Receive your data in a portable format.",
              "Complain to your local data protection authority."
            ],
            "To use these rights, write to support@meetingguard.ai. We will reply within the time required by law.",
            "We process your data to provide the service you asked for (performance of a contract), with your consent (calendar and task connections, WhatsApp, meeting summaries and the AI assistant) and for our legitimate interests (security and fixing errors)."
          ]
        },
        {
          "heading": "Children",
          "body": [
            "Meeting Guard AI is not intended for children under 16, and we do not knowingly collect personal information from them. If you think a child has given us personal information, contact us at support@meetingguard.ai and we will delete it."
          ]
        },
        {
          "heading": "Changes to this policy",
          "body": [
            "If we change this policy, we will update the date at the top and, for important changes, let you know in the app before they apply."
          ]
        },
        {
          "heading": "Contact",
          "body": [
            "AETERNUM TECH LTD (Company No. 14085985), 128 City Road, London, United Kingdom, EC1V 2NX. Email: support@meetingguard.ai."
          ]
        }
      ]
    },
    "terms": {
      "path": "/terms-of-service",
      "title": "Terms of Service",
      "description": "The terms for using the Meeting Guard AI app.",
      "updated": "Last updated: December 17, 2026",
      "intro": [
        "Please read these terms carefully. They explain the rules for using Meeting Guard AI and what you can expect from us."
      ],
      "sections": [
        {
          "heading": "Agreement",
          "body": [
            "These Terms of Service are an agreement between you and AETERNUM TECH LTD (\"we\", \"us\"), a company registered in England and Wales under Company No. 14085985 with its registered office at 128 City Road, London, United Kingdom, EC1V 2NX, for the use of the Meeting Guard AI app. By creating an account or using the app, you accept these terms and our Privacy Policy. If you do not agree, please do not use the app."
          ]
        },
        {
          "heading": "The service",
          "body": [
            "Meeting Guard AI helps you manage your meetings and tasks. It stores your meetings, tasks and notes and schedules reminders on your device. If you connect Google Calendar, Outlook, the calendars on your phone, Google Tasks or Microsoft To Do, the app syncs with them. Its AI assistant proposes changes for you to confirm, for example the tasks from a debrief that you speak or type after a meeting. When you are running late, the app prepares a message with the new time for you to send from your phone, and it moves the meeting only if you choose to. We may add, change or remove features over time. Features that are not available yet are marked as such in the app."
          ]
        },
        {
          "heading": "Your account",
          "body": [
            "To use Meeting Guard AI:",
            [
              "You must be at least 16 years old, or older if your country requires it to use online services without a parent's consent.",
              "Give accurate information and keep your Google, Apple or Microsoft account or your password secure.",
              "You are responsible for the activity in your account. Tell us at support@meetingguard.ai if you think someone else is using it."
            ]
          ]
        },
        {
          "heading": "Alerts and reminders",
          "body": [
            "We work hard to make alerts reliable, but their delivery depends on your device: notification permissions, battery optimization, Do Not Disturb and Focus modes, silent mode, the device being on and the app being able to refresh its schedule. Alerts can arrive late or not at all. For important meetings, keep another reminder as well."
          ]
        },
        {
          "heading": "AI assistant",
          "body": [
            "When you use the AI assistant:",
            [
              "Answers and proposals are generated automatically and can be wrong or incomplete. Review every proposal before you confirm it. A note you ask the assistant to save is saved at once; check it and undo it if it is wrong. You are responsible for the changes you confirm and for the messages you send to other people.",
              "Each plan includes a number of AI actions. The Free plan includes 10 actions during the 7 days after your first AI action, at most 3 per day, and then 10 actions each calendar month (days and months change at midnight UTC). Pro includes 100 AI actions per month, and Premium and Assistant 400, renewing each month on the day your subscription started. Creating meetings and tasks by hand, your scheduled reminders, viewing and export stay free. A reply that only asks you for missing details is not counted, up to two times in a row.",
              "Do not use the assistant for illegal purposes or in ways that break OpenAI's usage policies."
            ]
          ]
        },
        {
          "heading": "Requests",
          "body": [
            "Requests let the assistant act for you with other people: for example, it writes to someone to agree a meeting time, follows the replies and tells you the result. Requests may not be available for your account yet.",
            [
              "Nothing is sent until you confirm the Request in the app. From then on, the assistant sends the emails needed for that Request, within the instructions you gave it, until it is done, you stop it or its end date passes. You are responsible for the Requests you confirm and for the emails sent for them, as if you had sent them yourself.",
              "Only start Requests with people you have a reason to contact. Do not use them for advertising, bulk messages or anything the recipients would not expect from you.",
              "Each plan includes a number of Requests per calendar month (UTC), with a number of assistant emails and minutes of read-aloud voice, as shown on the Plans screen: the Free plan 2 Requests during its first 7 days only, Pro none, Premium 3 and Assistant 25, with 250 assistant emails and 60 minutes of read-aloud voice. Daily limits also apply to protect the service.",
              "When the month's Requests or emails are used, new Requests and emails wait; nothing is lost. Assistant subscribers can buy a pack of 10 extra Requests in the app. A pack is a one-time purchase that can be used until the end of the calendar month (UTC) in which it was bought; unused Requests do not carry over and are not refunded, except where the store's rules or the law say otherwise."
            ]
          ]
        },
        {
          "heading": "Plans and payments",
          "body": [
            "The Free plan needs no payment. Pro, Premium and Assistant are subscriptions that you buy in the app through the App Store or Google Play; what each plan includes is described in \"AI assistant\" and \"Requests\" above. The pack of extra Requests is a one-time purchase, also made through the store, for Assistant subscribers only.",
            "Subscriptions are monthly or yearly and renew automatically at the same price until you cancel them in Google Play or in your App Store settings, at least 24 hours before the period ends. Before you buy, the store shows the final price in your currency, including taxes. Payment is charged to your Google Play or App Store account when you confirm the purchase and again at each renewal.",
            "The store handles billing, cancellations and refunds under its own rules. When you cancel, your plan stays active until the end of the period you paid for and then returns to the Free plan; if the store refunds a subscription, the plan ends. A change of plan or billing period is also carried out by the store, and some changes start at your next renewal. Deleting the app or your Meeting Guard AI account does not cancel a subscription: cancel it in the store first, or it keeps renewing."
          ]
        },
        {
          "heading": "Purchases on the web",
          "body": [
            "Our order process on the web is conducted by our online reseller Paddle.com. Paddle.com is the Merchant of Record for all our web orders. Paddle provides all customer service inquiries and handles returns for web orders. Prices, renewals, cancellation and refunds for web purchases are described on our Pricing page and in our Refund policy. Purchases in the App Store or Google Play are made with Apple or Google under their terms. Meeting Guard AI is provided by Aeternum Tech Ltd."
          ]
        },
        {
          "heading": "Your content",
          "body": [
            "You keep ownership of the meetings, notes and other content you add. You allow us to store, copy and process it only as needed to run the service for you, for example to sync it, schedule your alerts or answer your assistant requests. You are responsible for having the right to add other people's contact details to your meetings and to send them invitations."
          ]
        },
        {
          "heading": "Third-party services",
          "body": [
            "The app works with services from other companies, such as Google (sign-in, Calendar, Tasks, Firebase and Google Play), Apple (Sign in with Apple and the App Store), Microsoft (sign-in, Outlook and To Do), Zoom, Meta (WhatsApp), OpenAI and RevenueCat (subscriptions). Their own terms and privacy policies apply when you use them, and we are not responsible for those services."
          ]
        },
        {
          "heading": "Acceptable use",
          "body": [
            "You agree not to:",
            [
              "Use the app to break the law or other people's rights.",
              "Send spam or unwanted invitations through the app.",
              "Try to access other users' data, our servers or the AI service in ways we do not allow, or get around usage limits.",
              "Disrupt the service, overload it with automated requests, or copy or reverse engineer the app where the law does not allow it."
            ]
          ]
        },
        {
          "heading": "Intellectual property",
          "body": [
            "The app, its design and its brand belong to AETERNUM TECH LTD or its licensors. These terms only give you the right to use the app as described here."
          ]
        },
        {
          "heading": "Ending your use of the app",
          "body": [
            "You can stop using the app and delete your account at any time in Settings > Account > Delete account. We may suspend or close accounts that seriously or repeatedly break these terms, or when the law requires it. When possible, we will tell you first and explain why."
          ]
        },
        {
          "heading": "Disclaimers",
          "body": [
            "The app is provided \"as is\" and \"as available\". To the extent allowed by law, we do not promise that it will work without interruptions or errors, or that alerts, calendar sync and AI answers will always be accurate or on time. Nothing in these terms limits the rights you have under consumer protection laws that cannot be waived."
          ]
        },
        {
          "heading": "Limitation of liability",
          "body": [
            "To the extent allowed by law, AETERNUM TECH LTD is not liable for indirect or consequential losses, such as missed meetings, lost opportunities or lost data, and our total liability for any claim related to the app is limited to the amount you paid us for it in the 12 months before the claim. This does not limit liability that cannot be limited by law."
          ]
        },
        {
          "heading": "Governing law",
          "body": [
            "These terms are governed by the laws of England and Wales, and any dispute is resolved by the courts of England and Wales. If you are a consumer, you also keep the protection of the mandatory laws of the country where you live and can go to its courts."
          ]
        },
        {
          "heading": "Changes to these terms",
          "body": [
            "We may update these terms. We will change the date at the top and, for important changes, let you know in the app before they apply. If you keep using the app afterwards, the new terms apply; if you do not agree with them, you can delete your account."
          ]
        },
        {
          "heading": "Contact",
          "body": [
            "AETERNUM TECH LTD (Company No. 14085985), 128 City Road, London, United Kingdom, EC1V 2NX. Email: support@meetingguard.ai."
          ]
        }
      ]
    },
    "refund": {
      "path": "/refund-policy",
      "title": "Refund policy",
      "description": "Refunds and cancellations for Meeting Guard AI plans and the Requests pack, on the web and in the app stores.",
      "updated": "Last updated: December 17, 2026",
      "intro": [
        "This policy covers purchases of Meeting Guard AI plans and the Requests pack."
      ],
      "sections": [
        {
          "heading": "Purchases on the web (sold by Paddle.com)",
          "body": [
            [
              "You can ask for a full refund within 14 days of any payment: a new subscription, a renewal or a Requests pack. No reason is needed.",
              "For a Requests pack, the refund applies if you have not used any of its Requests.",
              "After 14 days, payments are not refundable, except where the law of your country gives you more rights. If something did not work as described, write to us and we will look at it.",
              "When a refund is made, the plan or the pack it paid for ends at once on all your devices.",
              "To ask for a refund, reply to your Paddle receipt email, visit https://paddle.net, or write to support@meetingguard.ai with the email address you used to pay. Paddle.com is our reseller and the merchant of record for web orders, and it processes the refund to your original payment method."
            ]
          ]
        },
        {
          "heading": "Cancelling a web subscription",
          "body": [
            "Cancel at any time from Manage billing on the Plans page. You keep your plan until the end of the period you paid for, and you are not charged again. Cancelling does not refund past payments; use the 14 days above for that."
          ]
        },
        {
          "heading": "Purchases in the App Store or Google Play",
          "body": [
            "Subscriptions and packs bought in the iPhone or Android app are sold by Apple or Google, and only they can refund them:",
            [
              "App Store: https://reportaproblem.apple.com",
              "Google Play: https://support.google.com/googleplay/answer/2479637"
            ]
          ]
        },
        {
          "heading": "Deleting your account",
          "body": [
            "Deleting your Meeting Guard AI account does not cancel a subscription. Cancel it first (Manage billing on the web, or in the App Store or Google Play)."
          ]
        },
        {
          "heading": "",
          "body": [
            "Questions: support@meetingguard.ai."
          ]
        }
      ]
    },
    "deleteAccount": {
      "path": "/delete-account",
      "title": "Delete your Meeting Guard AI account",
      "description": "How to delete your Meeting Guard AI account and all its data.",
      "intro": [],
      "sections": [
        {
          "heading": "",
          "body": [
            "You can delete your account and its data in the app: Settings > Account > Delete account. The app asks you to sign in again to confirm that it is you, and then permanently deletes from our servers your account, profile, meetings, notes, tasks, preferences, Requests with their emails and timeline, your Outlook mailbox connection, assistant usage records, subscription status, your WhatsApp link with its conversation state and your Microsoft sign-in record. The copy on your phone is deleted at the same time.",
            "If you can no longer sign in, write to support@meetingguard.ai from the email address of your account and ask us to delete it. We reply to confirm when the deletion is complete.",
            "Deleting your account does not cancel a subscription bought in the App Store or Google Play. Cancel it there first, or it keeps renewing.",
            "What is not deleted:",
            [
              "Events and tasks that the app added to Google Calendar, Outlook, your phone's calendar, Google Tasks or Microsoft To Do stay there until you delete them there.",
              "The Zoom meetings that the app created for you (title, time and join link) stay on our Zoom account until you ask us to delete them at support@meetingguard.ai.",
              "If you bought a subscription, the records of its store events (your anonymous user ID, the plan, the store, the product, the price and currency and the dates) stay on our servers as part of our revenue records. RevenueCat, which manages subscriptions on our behalf, keeps its own record of your anonymous user ID, and of your purchases if you made any.",
              "Server logs (your anonymous user ID, technical identifiers and request details such as the IP address) are kept for up to 30 days.",
              "Database backups still contain your data until they expire: daily backups are kept for up to 14 days and point-in-time recovery covers the last 7 days.",
              "A record with only your anonymous user ID, the deletion date and the numbers of any Zoom meetings created for you is kept for 30 days. If we ever have to restore a backup, we use it to delete your data again, so a deleted account stays deleted."
            ]
          ]
        }
      ]
    }
  },
  "es": {
    "privacy": {
      "path": "/privacy-policy",
      "title": "Política de privacidad",
      "description": "Cómo Meeting Guard AI recopila, usa y protege tus datos.",
      "updated": "Última actualización: 17 de diciembre de 2026",
      "intro": [
        "Esta política explica qué información recoge la app Meeting Guard AI, cómo la usamos, con quién la compartimos y qué opciones tienes. Meeting Guard AI es un servicio de AETERNUM TECH LTD (\"nosotros\")."
      ],
      "sections": [
        {
          "heading": "Responsable de tus datos",
          "body": [
            "AETERNUM TECH LTD (número de sociedad 14085985), con domicilio en 128 City Road, London, United Kingdom, EC1V 2NX, es responsable de los datos personales que se tratan a través de Meeting Guard AI. Puedes escribirnos a support@meetingguard.ai."
          ]
        },
        {
          "heading": "Información que recogemos",
          "body": [
            "Solo recogemos lo que la app necesita para funcionar:",
            [
              "Datos de tu cuenta: al iniciar sesión con Google, Apple o Microsoft recibimos el nombre y el correo electrónico que el proveedor comparte con nosotros y, si la facilita, tu foto de perfil, junto con el identificador de tu cuenta en ese proveedor. Si tu cuenta usa correo y contraseña, la contraseña la gestiona Firebase Authentication y nosotros nunca la vemos.",
              "Las reuniones y notas que creas, importas o editas: títulos, descripciones, fechas, horas y zonas horarias, ubicaciones, enlaces y códigos de videollamada, nombres y correos de los participantes, consejos de preparación, ajustes de recordatorios y notas.",
              "Las tareas que creas, importas o editas: título, descripción (notas), fecha y hora límite, recordatorio, las personas de la tarea (un nombre y, si lo añades, un correo) y la reunión a la que pertenece.",
              "Preferencias: idioma, zona horaria, formato de hora, ajustes de avisos y los calendarios y las listas de tareas que eliges sincronizar.",
              "Uso del asistente de IA: cuántas acciones de IA haces, cuándo empezaron tus acciones gratis y cuándo se renueva tu plan de pago, para aplicar las acciones incluidas en tu plan.",
              "Suscripciones: si compras una suscripción o un paquete de encargos adicionales, App Store o Google Play gestionan el pago y nunca recibimos los datos de tu tarjeta ni de tu banco. RevenueCat, que gestiona las suscripciones en nuestro nombre, envía a nuestro servidor un registro de cada evento de la suscripción, como una compra, una renovación, un cambio de plan, un problema de cobro, una cancelación o un vencimiento (el plan, la tienda, el producto, el precio y la moneda, las fechas y, en una cancelación o un vencimiento, su motivo), para que sepamos qué plan tienes y cuándo se renueva o termina.",
              "Informes de fallos y errores, y mediciones de rendimiento de una parte de las sesiones de la app, cuando están activados en tu versión de la app: modelo del dispositivo, sistema operativo, versión de la app, datos técnicos del error y cuánto tardan las pantallas y las peticiones de red. Los diseñamos para que no incluyan tus reuniones, notas ni mensajes, y las direcciones de correo se eliminan de los informes de errores antes del envío.",
              "WhatsApp: si vinculas tu número de WhatsApp, guardamos ese número de teléfono, tu nombre de perfil de WhatsApp, la fecha en que lo vinculaste y el estado de la conversación: los últimos 10 mensajes del chat, tuyos y del asistente, y cualquier propuesta pendiente de tu confirmación (consulta \"Asistente de WhatsApp\").",
              "Minutas de reuniones: si las activas, guardamos tu dirección privada de minutas, los buzones que indicas, las minutas que llegan a esa dirección y las tareas sugeridas a partir de ellas (consulta \"Minutas de reuniones por correo\"). Si conectas Fathom, también las claves de esa conexión, cifradas (consulta \"Minutas de reuniones desde Fathom\").",
              "Encargos: si los usas, las instrucciones que das al asistente, las personas a las que contacta, los correos que envía y recibe por ti y, si lo conectas, la dirección de tu buzón de Outlook (consulta \"Encargos\")."
            ]
          ]
        },
        {
          "heading": "Información que se queda en tu dispositivo",
          "body": [
            "Parte de la información solo se guarda en tu teléfono:",
            [
              "Los archivos que adjuntas a las reuniones. No se suben a nuestros servidores y no están disponibles en tus otros dispositivos.",
              "Tu conversación con el asistente de IA, para que puedas continuarla más tarde. Los mensajes recientes se envían con cada nueva consulta (consulta \"Asistente de IA\").",
              "Una copia de tus reuniones, tareas, notas y preferencias, para que la app funcione sin conexión. Se borra al cerrar sesión.",
              "Tus recordatorios, que programa el sistema operativo de tu teléfono."
            ]
          ]
        },
        {
          "heading": "Para qué usamos tu información",
          "body": [
            "Usamos tu información para:",
            [
              "Prestarte el servicio: mantener tus reuniones, tareas y notas al día en tus dispositivos, programar tus avisos y recordatorios y mostrar tu agenda.",
              "Sincronizar los calendarios y las listas de tareas que conectes.",
              "Responder a tus consultas al asistente de IA, en la app o por WhatsApp, y aplicar las acciones de IA incluidas en tu plan.",
              "Archivar en tus reuniones las minutas que nos envías y, cuando lo pides, sugerir tareas a partir de ellas.",
              "Gestionar tu suscripción, si compras una.",
              "Mantener el servicio seguro, evitar abusos y corregir errores."
            ],
            "No vendemos tu información personal, no la usamos para publicidad y no te seguimos en otras apps ni sitios web."
          ]
        },
        {
          "heading": "Google Calendar y Google Tasks",
          "body": [
            "Si conectas Google Calendar, permites que Meeting Guard AI vea y edite los eventos de tus calendarios de Google (el permiso \"calendar.events\"). La app usa este permiso para traer los eventos de tu calendario principal a Meeting Guard AI, para que recibas avisos de ellos, y para añadir, cambiar o borrar los eventos que gestionas en Meeting Guard AI, incluida la creación de enlaces de Google Meet y el envío de invitaciones a los participantes cuando lo pides.",
            "Si activas la sincronización con Google Tasks, permites que Meeting Guard AI cree, edite, organice y elimine todas tus tareas (el permiso \"tasks\"). La app solo trabaja con las listas de tareas que eliges: trae sus tareas a Meeting Guard AI y escribe en ellas las tareas que creas, completas, cambias o eliminas en la app, para que ambos lados estén al día. Se sincronizan el título, las notas, la fecha límite y si la tarea está completada; la hora límite, el recordatorio, las personas y la reunión vinculada se quedan en Meeting Guard AI. Si además tienes activada la sincronización con Microsoft To Do, las tareas que llegan de Google Tasks también se escriben en tu lista de To Do (consulta \"Microsoft: inicio de sesión, Outlook y To Do\").",
            "Los eventos de Google Calendar y las tareas de Google Tasks se guardan en tu cuenta de Meeting Guard AI (Google Firebase) para que estén disponibles en tus dispositivos, para que recibas avisos y recordatorios de ellos y para que el asistente de IA pueda responder preguntas sobre tu agenda y tus tareas cuando lo usas.",
            "El token de acceso que permite a la app comunicarse con Google Calendar y Google Tasks se queda en tu dispositivo, lo gestiona el inicio de sesión de Google y nunca se guarda en nuestros servidores. Puedes desconectar Google Calendar o Google Tasks en la app cuando quieras, en la pantalla Sincronización de calendarios de Ajustes, o quitar el acceso de Meeting Guard AI desde tu cuenta de Google (myaccount.google.com/permissions). Cuando detienes una sincronización, los eventos o las tareas importados de ese servicio de Google se eliminan de Meeting Guard AI; no se borra nada en Google.",
            "El uso y la transferencia a cualquier otra app, por parte de Meeting Guard AI, de la información recibida de las API de Google cumplirán la Política de datos de usuario de los servicios de API de Google (Google API Services User Data Policy), incluidos los requisitos de uso limitado (Limited Use).",
            [
              "Solo usamos los datos de usuario de Google para ofrecer y mejorar las funciones descritas en esta política.",
              "Solo los transferimos a terceros cuando es necesario para esas funciones (por ejemplo, a OpenAI cuando preguntas al asistente de IA por tus reuniones o tareas, a Meta cuando el asistente de WhatsApp te responde sobre ellas, a Zoom cuando añades un enlace de Zoom a un evento de Google Calendar, o a Outlook y Microsoft To Do cuando también los conectas), por seguridad, para cumplir la ley o en caso de fusión o adquisición, avisándote antes.",
              "No los usamos para publicidad, no los vendemos y no los usamos para entrenar modelos generales de IA o de aprendizaje automático.",
              "Ninguna persona los lee salvo que nos des permiso (por ejemplo, para darte soporte), sea necesario por seguridad o lo exija la ley."
            ]
          ]
        },
        {
          "heading": "Microsoft: inicio de sesión, Outlook y To Do",
          "body": [
            "Continuar con Microsoft: la app abre la página de inicio de sesión de Microsoft y envía a nuestro servidor la prueba firmada de tu identidad que emite Microsoft (nombre, correo electrónico e identificador de cuenta). Nuestro servidor la comprueba y te da acceso a tu cuenta de Meeting Guard AI: la crea en tu primer inicio de sesión o vincula una cuenta existente con el mismo correo cuando Microsoft confirma que esa dirección es tuya. Guardamos el identificador de la cuenta de Microsoft, el directorio (tenant) al que pertenece, el correo y las fechas de tu primer y último inicio de sesión para que puedas volver a entrar.",
            "Outlook: si conectas Outlook, permites que Meeting Guard AI lea y escriba los eventos de tu calendario de Outlook y tus tareas de Microsoft To Do a través de Microsoft Graph (los permisos \"Calendars.ReadWrite\" y \"Tasks.ReadWrite\", que se piden juntos, además de \"User.Read\" para tu perfil básico y \"offline_access\" para que la conexión siga funcionando entre sesiones). La app trae a Meeting Guard AI los eventos de tu calendario principal de Outlook, para que recibas avisos de ellos. Cuando creas, cambias o borras una reunión en Meeting Guard AI, la app hace el mismo cambio en Outlook (salvo en los eventos que vienen de Google Calendar o del calendario de tu teléfono), y Outlook envía las invitaciones a los participantes. Cuando pides un enlace de Microsoft Teams, la reunión se crea en Outlook como reunión en línea y Microsoft genera el enlace.",
            "Microsoft To Do: si además activas la sincronización con To Do, la app solo trabaja con las listas de To Do que eliges: trae sus tareas a Meeting Guard AI y escribe en ellas las tareas que creas, completas, cambias o eliminas en la app. Se sincronizan el título, las notas, la fecha límite, el recordatorio y si la tarea está completada; una hora límite sin recordatorio, las personas y la reunión vinculada se quedan en Meeting Guard AI. Si también tienes activada la sincronización con Google Tasks, las tareas que llegan de To Do también se escriben en tu lista de Google Tasks, y las que llegan de Google Tasks, en tu lista de To Do.",
            "Los eventos y las tareas de Microsoft se guardan en tu cuenta de Meeting Guard AI (Google Firebase) para que estén disponibles en tus dispositivos, para que recibas avisos y recordatorios de ellos y para que el asistente de IA pueda responder preguntas sobre ellos cuando lo usas. Los tokens de Microsoft que permiten a la app comunicarse con Outlook y To Do se quedan en tu dispositivo y nunca se envían a nuestros servidores; el token que la app conserva entre sesiones se guarda en el almacenamiento seguro del sistema operativo y se borra al cerrar sesión o al detener la sincronización con Outlook. Puedes detener la sincronización con Outlook o To Do cuando quieras en la pantalla Sincronización de calendarios de Ajustes, o quitar el acceso de Meeting Guard AI desde tu cuenta de Microsoft (account.live.com/consent/Manage, si es una cuenta personal). Cuando detienes una sincronización, los eventos o las tareas que llegaron de ella se eliminan de Meeting Guard AI; no se borra nada en Outlook ni en To Do."
          ]
        },
        {
          "heading": "Calendarios de tu teléfono",
          "body": [
            "Si permites el acceso al calendario, Meeting Guard AI lee los eventos de los calendarios del teléfono que elijas y los guarda en tu cuenta para que recibas avisos de ellos. Si además eliges un calendario de exportación, la app escribe en él tus reuniones de Meeting Guard AI. Puedes cambiar estas opciones en la app o desactivar el acceso al calendario en los ajustes del teléfono."
          ]
        },
        {
          "heading": "Enlaces de Zoom",
          "body": [
            "Si eliges Zoom como videollamada de una reunión, nuestro servidor crea la reunión de Zoom en la propia cuenta de Zoom de Meeting Guard AI y guarda con tu reunión el enlace para unirse y, si lo hay, el código de acceso. Nuestro servidor solo envía a Zoom el título de la reunión, la hora de inicio, la duración y la zona horaria (en una reunión que se repite, solo el título). Cuando cambias o borras la reunión en la app, nuestro servidor la actualiza o la elimina en Zoom. No necesitas una cuenta de Zoom, y tu propia cuenta de Zoom nunca se conecta.",
            "La reunión se aloja en nuestra cuenta de Zoom, así que cuando alguien se une a ella, Zoom gestiona la llamada según sus propios términos y su política de privacidad y puede poner a nuestra disposición, como anfitriones, sus informes habituales de la reunión (por ejemplo, quién se unió y cuándo)."
          ]
        },
        {
          "heading": "Enlaces de respuesta para invitados",
          "body": [
            "Cuando agregas un enlace de respuesta a una reunión con invitados, la invitación lleva un enlace a una página de Meeting Guard AI. Quien tenga el enlace ve el título, la fecha, la hora, la zona horaria y tu nombre, nunca los demás invitados, la descripción, el lugar ni el enlace de la llamada, y puede responder: aceptar, rechazar o proponer otra hora, con un nombre, un correo y una nota breve si quiere. Guardamos cada respuesta en tu cuenta para que la veas en la app. Una hora propuesta cambia tu reunión solo si la apruebas.",
            "El enlace es un código largo y aleatorio que nuestro servidor guarda solo en forma cifrada. Puedes desactivarlo cuando quieras en la reunión, y deja de funcionar cuando la reunión se cancela o termina. Las respuestas se eliminan con tu cuenta. Para limitar abusos contamos las solicitudes de cada dirección de red durante un día, sin guardar la dirección."
          ]
        },
        {
          "heading": "Asistente de WhatsApp",
          "body": [
            "El asistente de WhatsApp es opcional. Para usarlo, vinculas tu número de WhatsApp con un código de un solo uso que obtienes en la app, en la pantalla Asistente de WhatsApp de Ajustes. A partir de ese momento, los mensajes que envías al número de WhatsApp de Meeting Guard AI llegan a nuestro servidor a través de Meta (WhatsApp Business Platform). Nuestro servidor los trata como consultas al asistente de IA de la app: envía a OpenAI los mensajes recientes del chat y la misma vista limitada de tus reuniones y tareas que se describe en \"Asistente de IA (OpenAI)\". No se crea, cambia ni borra nada hasta que lo confirmas en el chat. Las respuestas, incluidas las reuniones y tareas por las que preguntas (con su título, fecha, hora y enlace de videollamada o dirección), también te llegan a través de Meta. El uso de WhatsApp en sí se rige por los términos y la política de privacidad de WhatsApp.",
            "Si envías una nota de voz, nuestro servidor la descarga de Meta y envía el audio a OpenAI para convertirlo en texto, en las condiciones descritas en \"Asistente de IA (OpenAI)\". El audio no se guarda; su texto se trata como un mensaje escrito y la respuesta empieza con el texto que entendió el asistente.",
            "Para seguir la conversación, nuestro servidor guarda los últimos 10 mensajes del chat, tuyos y del asistente, y cualquier propuesta pendiente de tu confirmación. Tras 15 minutos sin mensajes dejan de usarse y tu siguiente mensaje empieza una conversación nueva; el estado de la conversación se borra cuando pasan 30 días sin mensajes. Los registros de nuestro servidor nunca contienen el texto de tus mensajes ni tu número de teléfono. Puedes desvincular tu número cuando quieras desde esa misma pantalla, lo que borra el vínculo y el estado de la conversación.",
            "Los mensajes de Meeting Guard AI son opcionales y están desactivados hasta que los activas, cada tipo con su propio interruptor en la pantalla del Asistente de WhatsApp: la agenda diaria, los avisos de resumen, los compromisos por revisar y los recordatorios de tareas. Para enviarlos, nuestro servidor lee tus reuniones y tareas y el título y la fecha de tus minutas archivadas, y envía el mensaje a través de Meta. Guarda un registro de cada mensaje (de qué trataba, cuándo se envió y si se entregó) durante 30 días. Responde STOP en el chat de WhatsApp para desactivar los mensajes que Meeting Guard AI te envía sin que le escribas primero. El asistente sigue respondiendo cuando le escribes."
          ]
        },
        {
          "heading": "Asistente de IA (OpenAI)",
          "body": [
            "El asistente de IA es opcional. Cuando le haces una consulta, nuestro servidor (Google Cloud Functions) envía a OpenAI los mensajes recientes de tu conversación y una vista limitada de tus reuniones desde 7 días atrás hasta 60 días adelante y de tus reuniones que se repiten: títulos, fechas y horas, ubicaciones y hasta 10 nombres y correos de participantes por reunión. La descripción de una reunión solo se incluye, acortada, en las reuniones de los últimos 7 días y de los próximos 2 días y en las reuniones que se repiten y ya han empezado, para que el asistente pueda decirte qué preparar, y en la reunión sobre la que pides ideas de seguimiento o que resumes. Las notas solo se envían cuando tu mensaje trata de notas (ver más abajo), y nunca se envían el enlace y el código de acceso guardados con la reunión; pero la descripción se envía tal como está escrita, así que un enlace o un código que aparezca en ella (muchas invitaciones los incluyen) se envía con ella.",
            "En los chats y los resúmenes de reuniones, el asistente también recibe tus tareas pendientes y las que completaste en los últimos 7 días, hasta 100: su título, estado, fecha y hora límite, recordatorio, los nombres de las personas de la tarea y la reunión a la que pertenece. Nunca se envían las descripciones (notas) de las tareas.",
            "Cuando tu mensaje trata de notas (le pides al asistente que guarde una nota o le preguntas por tus notas), en la app o en WhatsApp, nuestro servidor también envía a OpenAI lo que dices para la nota y el título, la categoría, la fecha, la reunión vinculada y los primeros 300 caracteres de hasta 60 de tus notas más recientes. En WhatsApp, los títulos de las notas que encuentra se envían a tu teléfono a través de Meta. Las notas no se envían con ninguna otra solicitud.",
            "OpenAI procesa esta información para redactar la respuesta, que nuestro servidor devuelve a la app. Con cada consulta, nuestro servidor también envía a OpenAI un identificador codificado derivado de tu cuenta (no tu nombre ni tu correo), para que OpenAI pueda detectar abusos. Según las políticas de datos de la API de OpenAI, OpenAI no usa por defecto los datos enviados a través de su API para entrenar sus modelos y puede conservarlos durante un tiempo limitado para detectar abusos. La app nunca contiene una clave de OpenAI y nunca se comunica directamente con OpenAI.",
            "La entrada por voz es opcional. El micrófono solo se usa después de que tocas el botón del micrófono, en el asistente o en un resumen, y solo hasta que termina la escucha. El reconocimiento de voz de tu teléfono (el de Apple en un iPhone y, normalmente, el de Google en Android) convierte lo que dices en texto y puede enviar el audio a sus propios servidores para hacerlo. La app no guarda el audio y nunca lo envía a nuestros servidores: solo se envía el texto reconocido, como un mensaje escrito.",
            "El asistente solo propone cambios: no se crea, cambia, borra ni comparte nada hasta que lo confirmas. La única excepción es una nota que le pides guardar: se guarda al momento y puedes deshacerla desde la respuesta (en WhatsApp, durante 10 minutos). Las respuestas pueden contener errores, así que revísalas antes de confirmar. Te pedimos que no envíes información sensible, como datos de salud, al asistente."
          ]
        },
        {
          "heading": "Minutas de reuniones por correo",
          "body": [
            "Las minutas de reuniones son opcionales y puede que todavía no estén disponibles para tu cuenta. Meeting Guard AI no se une a tus reuniones, no las graba y no las escucha. Si activas las minutas, en Minutas de reuniones de Ajustes, obtienes una dirección de correo privada e indicas los buzones donde llegan los correos de tu asistente de notas. Después, la minuta que tu asistente de notas ya te envía por correo se reenvía a esa dirección privada, a mano o con una regla de tu buzón. Meeting Guard AI comprueba que cada correo es auténtico y archiva la minuta en la reunión que corresponde, o la guarda en tu bandeja de minutas hasta que la archives.",
            "Nuestro proveedor de correo, Postmark, recibe primero cada correo, lo trata en Estados Unidos y conserva su copia durante 45 días. Postmark entrega el correo a nuestro servidor (Google Cloud Functions), que guarda la minuta en tu cuenta de Meeting Guard AI (Google Firebase): su texto, su asunto, las direcciones de correo que contiene, la fecha, el dominio del remitente y la reunión en la que está archivada. Solo tú puedes ver tus minutas en la app; los demás usuarios de Meeting Guard AI no pueden acceder a ellas.",
            "Google Cloud cifra las minutas en tránsito y en reposo. Además, Meeting Guard AI cifra el texto de cada minuta, su asunto y las direcciones de correo que contiene con una clave propia, guardada en Google Secret Manager. Tu dirección privada, los buzones que indicas y datos como la fecha, el dominio del remitente y la reunión en la que está archivada no tienen esta capa adicional. No es cifrado de extremo a extremo: las personas con acceso administrativo a nuestros sistemas podrían técnicamente descifrarlas.",
            "Una minuta que tu asistente de notas no firmó, que se modificó después de enviarse o que no se envió a uno de tus propios buzones se rechaza, y Meeting Guard AI no guarda su contenido; Postmark sigue conservando su copia durante 45 días. Una minuta real enviada directamente a tu dirección privada espera en tu bandeja de minutas hasta que des tu visto bueno.",
            "El texto de una minuta solo se envía a OpenAI cuando pides sugerencias de tareas con IA, en la app o respondiendo IA en WhatsApp. Entonces nuestro servidor envía a OpenAI el texto de la minuta, con el título de la reunión en la que está archivada y la fecha, pero nunca su asunto ni tus otras reuniones y tareas, en las condiciones que se describen en \"Asistente de IA (OpenAI)\". Las primeras sugerencias con IA de una minuta usan 1 acción de IA; las acciones tal como están escritas pueden verse sin IA. Las sugerencias se guardan con la minuta y se cifran de la misma forma. Nada se convierte en tarea hasta que lo aceptas. Una tarea que añades es una tarea normal: su título y las personas de la tarea no se cifran con nuestra clave adicional, su recordatorio muestra el título en la pantalla de bloqueo y, si la sincronización con Microsoft To Do o Google Tasks está activada, se copia allí.",
            "Si vinculaste WhatsApp, puedes pedir allí las tareas sugeridas de tu minuta más reciente. Solo se envían a tu teléfono, a través de Meta, las tareas sugeridas y las frases de las que salen, nunca la minuta completa, y se quedan en tu chat, en las vistas previas de las notificaciones y en tus copias de seguridad de WhatsApp hasta que las elimines allí.",
            [
              "Minutas archivadas en una reunión o guardadas sin reunión: 12 meses desde que llegan; después se eliminan.",
              "Minutas que esperan en la bandeja: 60 días desde que llegan, o 60 días desde que devuelves una a la bandeja, lo que ocurra más tarde.",
              "Correos rechazados: solo un recuento diario, el motivo y el dominio del remitente cuando está verificado, durante 30 días; nunca su contenido.",
              "Las tareas sugeridas forman parte de su minuta y se eliminan con ella. Las tareas que añades son tuyas: se quedan hasta que las eliminas, también después de eliminar la minuta o de desconectar.",
              "Puedes eliminar cualquier minuta, o todas, cuando quieras. Salen de nuestra base de datos activa en el acto y de nuestras copias de seguridad en un plazo de 21 días. La copia de Postmark caduca a los 45 días de llegar el correo. El correo original se queda en tu propio buzón.",
              "Cuando desconectas las minutas en la app, tu dirección privada deja de funcionar en el acto y eliges si conservar o eliminar las minutas ya recibidas. Cuando eliminas tu cuenta, se eliminan con ella tu dirección privada, los buzones que indicaste y todas tus minutas.",
              "Las copias fuera de nuestra base de datos, como un recordatorio en la pantalla de bloqueo, tu chat de WhatsApp o una tarea copiada a Microsoft To Do o Google Tasks, no se ven afectadas cuando eliminas una minuta o desconectas: elimínalas allí."
            ]
          ]
        },
        {
          "heading": "Minutas de reuniones desde Fathom",
          "body": [
            "Si usas Fathom, puedes conectarlo en lugar de reenviar sus correos: toca Conectar Fathom en Minutas de reuniones y aprueba el acceso en Fathom. Al conectarlo también obtienes tu dirección privada de minutas (consulta \"Minutas de reuniones por correo\"), porque cada minuta se guarda asociada a ella.",
            "Después de cada reunión que Fathom graba para ti, Fathom envía a nuestro servidor (Google Cloud Functions) el título de esa reunión, sus horarios, su enlace de videollamada, la minuta de Fathom y sus tareas, con los nombres y las direcciones de correo de las personas a las que están asignadas. Nuestro servidor también puede pedirle a Fathom tus grabaciones de los últimos 7 días, para recuperar alguna que no haya llegado. Solo recibimos tus propias grabaciones, y nunca la grabación en sí, su video ni su transcripción.",
            "Para mantener la conexión, guardamos las claves que Fathom nos da para tu cuenta (una clave de acceso, una clave para renovarla y la clave que firma los envíos de Fathom), cifradas con nuestra propia clave guardada en Google Secret Manager, junto con cuándo te conectaste y cuándo llegó la última minuta. Después, una minuta de Fathom se guarda, se cifra, se archiva y se conserva exactamente igual que una minuta por correo, con las mismas reglas y durante el mismo tiempo.",
            "Puedes desconectar Fathom cuando quieras en Minutas de reuniones: le pedimos a Fathom que deje de enviar minutas y eliminamos las claves de inmediato. Desconectar las minutas de reuniones o eliminar tu cuenta también desconecta Fathom. Si en ese momento no se puede contactar con Fathom, puedes quitar la conexión en tu configuración de Fathom. Fathom trata tus reuniones según su propia política de privacidad."
          ]
        },
        {
          "heading": "Encargos (el asistente actúa por ti)",
          "body": [
            "Los encargos son opcionales y es posible que aún no estén disponibles para tu cuenta. Antes de tu primer encargo aceptas cómo funcionan, y no se envía nada a nadie hasta que confirmas un encargo en la app o tocas Enviar en WhatsApp.",
            "Si vinculaste tu número de WhatsApp, también puedes empezar un encargo en el chat de WhatsApp: escribe \"Encargo:\" y lo que necesitas, o pide al asistente que contacte a alguien. Nuestro servidor lo prepara como en la app y te envía, a través de Meta, sus preguntas, un resumen de lo que hará y el primer correo tal como saldría (los nombres y direcciones de correo de las personas, el asunto y el texto). Tus respuestas en el chat llegan a nuestro servidor a través de Meta. No se envía nada a nadie hasta que tocas Enviar, y lo que escribes para un encargo no se añade a la conversación de WhatsApp que sigue el asistente.",
            "De cada encargo guardamos tus palabras (escritas o convertidas en texto por tu teléfono), tu nombre y tu correo, las personas a las que pides al asistente que contacte (nombres y correos), lo que puede acordar con ellas y los horarios que permites, los correos que envía y recibe para el encargo (remitente, destinatarios, asunto y texto, y el nombre, el tipo y el tamaño de los adjuntos, nunca los adjuntos), las propuestas y preguntas que te muestra y una cronología de lo ocurrido. De cada respuesta se guarda solo la parte nueva, nunca los correos anteriores citados en ella.",
            "Por defecto, el asistente escribe desde una dirección de Meeting Guard AI en tu nombre, a través de nuestro proveedor de correo Postmark (Estados Unidos), que conserva su copia de cada correo durante 45 días, y las respuestas vuelven a una dirección creada para ese encargo. Cada correo indica que lo escribió un asistente de IA en tu nombre con Meeting Guard AI. Si te pones en copia, también recibes cada correo. Si en su lugar pides un resumen diario, recibes un correo al día en tu propia dirección con lo que ha pasado en esos encargos durante el último día, nunca el texto de los correos. Los correos que no pertenecen a uno de tus encargos no se guardan.",
            "Si conectas tu buzón de Outlook, el asistente envía los correos de un encargo desde tu dirección de Microsoft a través de Microsoft Graph, y queda una copia en tus Elementos enviados. Solo pedimos a Microsoft permiso para enviar correo y leer tu nombre y tu dirección (\"Mail.Send\" y \"User.Read\"), nunca para leer tu buzón. Guardamos tu dirección, tu nombre y la clave que mantiene la conexión, cifrada con nuestra propia clave guardada en Google Secret Manager. Al desconectar se borra la clave al instante; el permiso sigue en tu cuenta de Microsoft hasta que lo quitas allí.",
            "Para redactar los correos, entender las respuestas y contestar tus preguntas sobre un encargo, nuestro servidor envía a OpenAI las instrucciones del encargo, sus correos y la nueva respuesta y, para un resumen, también tus reuniones de los próximos días, en las condiciones de \"Asistente de IA (OpenAI)\". La lectura en voz alta, donde está disponible, envía el texto de la respuesta a OpenAI para convertirlo en voz; el audio no se guarda en nuestro servidor y solo se cuenta su duración.",
            "Cuando un encargo termina, sus textos de correo, propuestas y referencias se borran 90 días después; el encargo y su cronología se mantienen, sin texto de correos, hasta que los borras. Puedes borrar un encargo en cualquier momento, con todo su contenido; una reunión que reservó y las tareas que aceptaste se mantienen. Al eliminar tu cuenta se borran todos tus encargos y la conexión del buzón. Las copias fuera de nuestra base de datos, como los correos en los buzones de las otras personas o en el tuyo, no se ven afectadas.",
            "Si no usas Meeting Guard AI y has recibido un correo del asistente, se envió por la persona que aparece en él, que dio al asistente tu nombre y tu correo. Los guardamos, junto con los correos intercambiados, en la cuenta de esa persona, como se describe en este apartado. Responde al correo diciendo que no quieres recibir más correos, y el asistente deja de escribirte sobre ese encargo. Para saber qué datos tenemos sobre ti, o para que los borremos, escribe a support@meetingguard.ai."
          ]
        },
        {
          "heading": "Notificaciones",
          "body": [
            "El sistema operativo programa en tu teléfono los avisos de reuniones, los recordatorios de tareas, el aviso de seguimiento cuando termina una reunión y, si lo activas, el resumen diario, según tus reuniones, tus tareas y tus ajustes de avisos. Muestran datos como el título y la hora de la reunión o de la tarea, también en la pantalla de bloqueo según los ajustes de notificaciones de tu teléfono. No usamos las notificaciones con fines comerciales.",
            "Para las notificaciones que envía nuestro servidor, por ejemplo cuando un encargo te necesita o se reserva una reunión, la app registra cada teléfono con nosotros: guardamos su dirección de notificaciones (un token de Expo), la plataforma, la versión de la app y el idioma. Expo (650 Industries, Inc.) pasa estas notificaciones a Apple o Google, que las entregan. Muestran nombres, títulos y horas, nunca el texto de un correo. El registro se borra cuando cierras la sesión, cuando el teléfono deja de aceptar notificaciones y cuando eliminas tu cuenta.",
            "En el sitio web, si activas las notificaciones en una computadora, tu navegador nos da una dirección de notificaciones para ese navegador: una dirección en el servicio de notificaciones de tu navegador (Google, Microsoft, Mozilla o Apple) y dos claves. La guardamos con el idioma del navegador. Después, nuestro servidor envía a ese navegador tus avisos de reuniones y las mismas notificaciones que la app del teléfono, cifradas para que el servicio de notificaciones no pueda leerlas. Muestran nombres, títulos y horas, nunca el texto de un correo. La dirección se borra cuando desactivas las notificaciones en esa computadora, cuando cierras la sesión, cuando el navegador deja de aceptar notificaciones y cuando eliminas tu cuenta."
          ]
        },
        {
          "heading": "Estadísticas de uso",
          "body": [
            "Si permites las estadísticas de uso, registramos los días en que usas la app, cuándo usas por primera vez sus funciones principales (la primera apertura, la primera reunión, la primera consulta a la IA, el primer encargo, la pantalla de Planes, las compras) y la plataforma, el idioma y la región configurados en tu teléfono, para entender cómo se usa la app. Estos registros están vinculados a tu cuenta, nunca se usan para publicidad, nunca se comparten y se eliminan con tu cuenta o cuando desactivas las estadísticas de uso en Ajustes. En la UE, el EEE, el Reino Unido y Suiza te lo preguntamos antes."
          ]
        },
        {
          "heading": "Con quién compartimos información",
          "body": [
            "Solo compartimos información personal con:",
            [
              "Google (Firebase Authentication, Cloud Firestore y Cloud Functions), que aloja tu cuenta y tus datos y ejecuta el código de nuestro servidor.",
              "OpenAI, que procesa tus consultas al asistente de IA y, cuando las pides, las tareas sugeridas de una minuta.",
              "Postmark, nuestro proveedor de correo, cuando activas las minutas de reuniones: recibe los correos enviados a tu dirección privada de minutas, los trata en Estados Unidos y conserva su copia durante 45 días.",
              "Fathom, cuando lo conectas: recibimos tus minutas de reuniones desde Fathom y solo le enviamos las solicitudes necesarias para mantener esa conexión, nunca otros datos de tu cuenta de Meeting Guard AI.",
              "Microsoft, cuando inicias sesión con Microsoft o conectas Outlook o To Do.",
              "Apple, cuando inicias sesión con Apple.",
              "El servicio de reconocimiento de voz de tu teléfono (Apple en un iPhone y, normalmente, Google en Android), cuando usas la entrada por voz: puede recibir el audio para convertirlo en texto.",
              "Zoom, cuando pides un enlace de Zoom: nuestro servidor solo le envía el título, la hora, la duración y la zona horaria de la reunión.",
              "Meta (WhatsApp Business Platform), cuando vinculas tu número de WhatsApp: Meta transporta los mensajes entre tú y nuestro número de WhatsApp.",
              "RevenueCat, que gestiona las suscripciones en nuestro nombre: cuando inicias sesión, la app te identifica ante RevenueCat con tu identificador de usuario anónimo (junto con los datos técnicos que envía su software, como la versión de la app y el sistema operativo) para poder vincular una compra a tu cuenta; si compras una suscripción en App Store o Google Play, RevenueCat también recibe los registros de tus compras en la tienda.",
              "Paddle (pagos web). Cuando compras un plan o un paquete en la web, Paddle.com (Reino Unido) procesa el pago como nuestro revendedor y comerciante registrado. Paddle recoge tus datos de pago, tu dirección de facturación y tu correo según su propia política de privacidad (https://www.paddle.com/legal/privacy); nosotros nunca recibimos los datos de tu tarjeta. Paddle informa a RevenueCat de la compra con el identificador de tu cuenta de Meeting Guard AI, para que tu plan funcione en todos tus dispositivos.",
              "Sentry (Functional Software, Inc.), que recibe los informes de fallos y errores y las mediciones de rendimiento cuando están activados.",
              "Expo (650 Industries, Inc.), que distribuye las actualizaciones de la app: al abrirse, la app pregunta a Expo si hay una versión nueva, lo que comparte la dirección IP del dispositivo, la versión de la app y un identificador aleatorio de la instalación.",
              "Google Calendar, Google Tasks, Outlook, Microsoft To Do y los calendarios de tu teléfono, solo cuando los conectas.",
              "Las personas que invitas: cuando pides a la app que envíe invitaciones o comparta una reunión, los destinatarios reciben los datos de la reunión.",
              "Las autoridades, cuando la ley lo exige, o una empresa que se haga cargo del servicio, que deberá respetar esta política.",
              "Para los encargos: Postmark, que envía y recibe los correos del asistente; OpenAI, que los redacta y lee las respuestas; Microsoft, solo si conectas tu buzón de Outlook; y las personas a las que pides al asistente que contacte, que reciben sus correos. Para las notificaciones de nuestro servidor: Expo, Apple y Google."
            ],
            "Nuestros proveedores de servicios (Google Cloud y Firebase, OpenAI, Postmark, RevenueCat, Sentry, Expo, Zoom y, para los mensajes de WhatsApp, Meta) solo pueden usar tu información para prestarnos su servicio y deben protegerla al menos como describe esta política. Cuando inicias sesión con Google, Apple o Microsoft, conectas uno de sus servicios o usas el reconocimiento de voz de tu teléfono, esa empresa aplica además sus propios términos y su política de privacidad."
          ]
        },
        {
          "heading": "Dónde se trata tu información",
          "body": [
            "Nuestros proveedores pueden tratar tu información en servidores de Estados Unidos y de otros países. Cuando la ley lo exige, estas transferencias están protegidas con garantías adecuadas, como las cláusulas contractuales tipo de la Comisión Europea."
          ]
        },
        {
          "heading": "Cuánto tiempo guardamos tu información y cómo borrarla",
          "body": [
            "Guardamos tu información mientras tu cuenta exista.",
            [
              "Puedes eliminar tu cuenta en cualquier momento desde la app: Ajustes > Cuenta > Eliminar cuenta. Así se borran para siempre de nuestros servidores tu cuenta, reuniones, tareas, notas, preferencias, minutas de reuniones y dirección privada de minutas, conexión con Fathom, encargos con sus correos y su cronología, conexión con tu buzón de Outlook, registros de uso del asistente, estado de suscripción, vínculo de WhatsApp y registro de inicio de sesión con Microsoft, se cierra tu sesión y se retira el acceso de la app a tu cuenta de Google o a tu cuenta de Apple. Eliminar tu cuenta no cancela una suscripción comprada en App Store o Google Play: cancélala allí.",
              "Si ya no puedes iniciar sesión, escribe a support@meetingguard.ai desde el correo de tu cuenta y pídenos que la eliminemos.",
              "Cuando borras una reunión, se conserva hasta 60 días un registro mínimo sin su contenido (identificadores y hora) para que el borrado llegue a tus otros dispositivos y calendarios; después nuestro servidor lo elimina automáticamente.",
              "Los eventos que la app añadió a Google Calendar, a Outlook o al calendario de tu teléfono, y las tareas que añadió a Google Tasks o a Microsoft To Do, siguen allí hasta que los borres.",
              "Las reuniones de Zoom que la app creó para ti (con su título, su hora y su enlace) no se borran automáticamente cuando eliminas tu cuenta: se quedan en nuestra cuenta de Zoom hasta que nos pidas que las borremos en support@meetingguard.ai.",
              "Las minutas de reuniones se conservan 12 meses cuando están archivadas en una reunión o guardadas sin reunión, y 60 días mientras esperan en tu bandeja de minutas; Postmark conserva su copia de cada correo durante 45 días (consulta \"Minutas de reuniones por correo\").",
              "El vínculo de WhatsApp (tu número de teléfono y tu nombre de perfil de WhatsApp) se conserva hasta que lo desvincules o elimines tu cuenta. El estado de la conversación deja de usarse tras 15 minutos sin mensajes y se borra cuando pasan 30 días sin mensajes.",
              "Si compraste una suscripción, los registros de sus eventos en la tienda (compras, renovaciones, cambios de plan, cancelaciones y vencimiento, con tu identificador de usuario anónimo, el plan, la tienda, el producto, el precio y la moneda y las fechas) se conservan en nuestros servidores después de que elimines tu cuenta, como parte de nuestros registros de ingresos.",
              "RevenueCat conserva su propio registro de tu identificador de usuario anónimo, y de tus compras si las hiciste, después de que elimines tu cuenta.",
              "Los registros del servidor contienen tu identificador de usuario anónimo, identificadores técnicos (como los de las reuniones y los mensajes), los datos de cada petición que Google Cloud registra automáticamente (como la dirección IP y el tipo de app) y, en WhatsApp, un código derivado de tu número de teléfono en lugar del número. Se conservan hasta 30 días.",
              "Las copias de seguridad de nuestra base de datos, que la protegen contra la pérdida de información, siguen conteniendo la información borrada hasta que caducan: las copias diarias se conservan hasta 14 días y la recuperación a un momento anterior cubre los últimos 7 días. Las copias no se usan para nada más.",
              "Cuando eliminas tu cuenta, conservamos durante 30 días un registro que solo contiene tu identificador de usuario anónimo, la fecha y, si se crearon reuniones de Zoom para ti, sus números de reunión de Zoom. Si alguna vez tenemos que restaurar una copia de seguridad, usamos ese registro para volver a borrar tus datos, de modo que una cuenta eliminada siga eliminada.",
              "La copia guardada en tu dispositivo se borra al cerrar sesión o al eliminar tu cuenta."
            ]
          ]
        },
        {
          "heading": "Seguridad",
          "body": [
            "Google Cloud cifra tu información en tránsito (TLS) y en reposo. Las reglas de seguridad solo permiten que tu propia cuenta lea y escriba tus datos, y las claves del servicio de IA se quedan en nuestro servidor. Ningún sistema es completamente seguro, así que no podemos garantizar una seguridad absoluta, pero trabajamos para proteger tu información y te informaremos como exige la ley si una brecha te afecta."
          ]
        },
        {
          "heading": "Tus derechos",
          "body": [
            "Según dónde vivas (por ejemplo, con el RGPD en la Unión Europea o la CCPA en California), puedes tener derecho a:",
            [
              "Acceder a tus datos personales y obtener una copia.",
              "Corregir datos inexactos. Puedes editar tus reuniones, tareas, notas y ajustes en la app.",
              "Borrar tus datos (consulta el apartado anterior).",
              "Oponerte a algunos tratamientos o limitarlos, y retirar tu consentimiento en cualquier momento, por ejemplo desconectando Google Calendar, Google Tasks, Outlook o Microsoft To Do, desvinculando WhatsApp, desconectando Fathom o las minutas de reuniones, desactivando el acceso al calendario o dejando de usar el asistente de IA.",
              "Recibir tus datos en un formato portable.",
              "Presentar una reclamación ante la autoridad de protección de datos de tu país."
            ],
            "Para ejercer estos derechos, escribe a support@meetingguard.ai. Te responderemos en el plazo que marca la ley.",
            "Tratamos tus datos para prestarte el servicio que pediste (ejecución de un contrato), con tu consentimiento (conexión de calendarios y tareas, WhatsApp, minutas de reuniones y asistente de IA) y por nuestro interés legítimo (seguridad y corrección de errores)."
          ]
        },
        {
          "heading": "Menores",
          "body": [
            "Meeting Guard AI no está dirigida a menores de 16 años y no recogemos a sabiendas información personal de menores. Si crees que un menor nos ha dado información personal, escríbenos a support@meetingguard.ai y la borraremos."
          ]
        },
        {
          "heading": "Cambios en esta política",
          "body": [
            "Si cambiamos esta política, actualizaremos la fecha que aparece arriba y, si los cambios son importantes, te avisaremos en la app antes de que se apliquen."
          ]
        },
        {
          "heading": "Contacto",
          "body": [
            "AETERNUM TECH LTD (número de empresa 14085985), 128 City Road, Londres, Reino Unido, EC1V 2NX. Correo electrónico: support@meetingguard.ai."
          ]
        }
      ]
    },
    "terms": {
      "path": "/terms-of-service",
      "title": "Términos del servicio",
      "description": "Los términos para usar la app Meeting Guard AI.",
      "updated": "Última actualización: 17 de diciembre de 2026",
      "intro": [
        "Lee estos términos con atención. Explican las normas para usar Meeting Guard AI y lo que puedes esperar de nosotros."
      ],
      "sections": [
        {
          "heading": "Acuerdo",
          "body": [
            "Estos Términos del servicio son un acuerdo entre tú y AETERNUM TECH LTD (\"nosotros\"), una empresa registrada en Inglaterra y Gales con el número de empresa 14085985 y domicilio social en 128 City Road, Londres, Reino Unido, EC1V 2NX, para el uso de la app Meeting Guard AI. Al crear una cuenta o usar la app, aceptas estos términos y nuestra Política de privacidad. Si no estás de acuerdo, no uses la app."
          ]
        },
        {
          "heading": "El servicio",
          "body": [
            "Meeting Guard AI te ayuda a gestionar tus reuniones y tareas. Guarda tus reuniones, tareas y notas y programa recordatorios en tu dispositivo. Si conectas Google Calendar, Outlook, los calendarios de tu teléfono, Google Tasks o Microsoft To Do, la app se sincroniza con ellos. Su asistente de IA te propone cambios para que los confirmes, por ejemplo las tareas de un resumen que dictas o escribes después de una reunión. Cuando vas tarde, la app prepara un mensaje con la nueva hora para que lo envíes desde tu teléfono, y solo mueve la reunión si tú lo decides. Con el tiempo podemos añadir, cambiar o retirar funciones. Las funciones que aún no están disponibles aparecen marcadas como tales en la app."
          ]
        },
        {
          "heading": "Tu cuenta",
          "body": [
            "Para usar Meeting Guard AI:",
            [
              "Debes tener al menos 16 años, o más si tu país lo exige para usar servicios en línea sin el consentimiento de tus padres.",
              "Da información correcta y mantén segura tu cuenta de Google, Apple o Microsoft o tu contraseña.",
              "Eres responsable de la actividad de tu cuenta. Avísanos en support@meetingguard.ai si crees que otra persona la está usando."
            ]
          ]
        },
        {
          "heading": "Alertas y recordatorios",
          "body": [
            "Trabajamos mucho para que las alertas sean fiables, pero su entrega depende de tu dispositivo: los permisos de notificación, la optimización de batería, los modos No molestar y Concentración, el modo silencio, que el dispositivo esté encendido y que la app pueda actualizar su programación. Las alertas pueden llegar tarde o no llegar. Para las reuniones importantes, mantén también otro recordatorio."
          ]
        },
        {
          "heading": "Asistente de IA",
          "body": [
            "Cuando usas el asistente de IA:",
            [
              "Las respuestas y propuestas se generan automáticamente y pueden ser incorrectas o incompletas. Revisa cada propuesta antes de confirmarla. Una nota que le pides guardar al asistente se guarda al momento; revísala y deshazla si es incorrecta. Eres responsable de los cambios que confirmas y de los mensajes que envías a otras personas.",
              "Cada plan incluye un número de acciones de IA. El plan Gratis incluye 10 acciones durante los 7 días posteriores a tu primera acción de IA, como máximo 3 al día, y después 10 acciones cada mes natural (los días y los meses cambian a medianoche UTC). Pro incluye 100 acciones de IA al mes, y Premium y Asistente 400, que se renuevan cada mes el día en que empezó tu suscripción. Crear reuniones y tareas a mano, tus recordatorios programados, la consulta y la exportación siguen siendo gratis. Una respuesta que solo te pide datos que faltan no se cuenta, hasta dos veces seguidas.",
              "No uses el asistente con fines ilegales ni de formas que incumplan las políticas de uso de OpenAI."
            ]
          ]
        },
        {
          "heading": "Encargos",
          "body": [
            "Los encargos permiten que el asistente actúe por ti con otras personas: por ejemplo, escribe a alguien para acordar la hora de una reunión, sigue las respuestas y te cuenta el resultado. Es posible que los encargos aún no estén disponibles para tu cuenta.",
            [
              "No se envía nada hasta que confirmas el encargo en la app. A partir de ese momento, el asistente envía los correos necesarios para ese encargo, dentro de las instrucciones que le diste, hasta que termina, lo detienes o pasa su fecha de fin. Eres responsable de los encargos que confirmas y de los correos enviados para ellos, como si los hubieras enviado tú.",
              "Inicia encargos solo con personas a las que tengas un motivo para contactar. No los uses para publicidad, envíos masivos ni nada que los destinatarios no esperarían de ti.",
              "Cada plan incluye un número de encargos por mes natural (UTC), con un número de correos del asistente y de minutos de lectura en voz alta, como se muestra en la pantalla de planes: el plan Gratis 2 encargos solo durante sus primeros 7 días, Pro ninguno, Premium 3 y Asistente 25, con 250 correos del asistente y 60 minutos de lectura en voz alta. También se aplican límites diarios para proteger el servicio.",
              "Cuando se agotan los encargos o los correos del mes, los nuevos encargos y correos esperan; no se pierde nada. Los suscriptores de Asistente pueden comprar en la app un paquete de 10 encargos adicionales. Un paquete es una compra única que se puede usar hasta el final del mes natural (UTC) en que se compró; los encargos no usados no pasan al mes siguiente y no se reembolsan, salvo que las reglas de la tienda o la ley digan otra cosa."
            ]
          ]
        },
        {
          "heading": "Planes y pagos",
          "body": [
            "El plan Gratis no requiere ningún pago. Pro, Premium y Asistente son suscripciones que compras en la app a través de App Store o Google Play; lo que incluye cada plan se describe en los apartados \"Asistente de IA\" y \"Encargos\" de estos términos. El paquete de encargos adicionales es una compra única, también a través de la tienda, solo para suscriptores de Asistente.",
            "Las suscripciones son mensuales o anuales y se renuevan automáticamente al mismo precio hasta que las canceles en Google Play o en los ajustes de App Store, al menos 24 horas antes de que termine el periodo. Antes de comprar, la tienda te muestra el precio final en tu moneda, con impuestos incluidos. El pago se carga a tu cuenta de Google Play o de App Store al confirmar la compra y de nuevo en cada renovación.",
            "La tienda gestiona la facturación, las cancelaciones y los reembolsos según sus propias reglas. Si cancelas, tu plan sigue activo hasta el final del periodo que pagaste y después vuelve al plan Gratis; si la tienda reembolsa una suscripción, el plan termina. Los cambios de plan o de periodo de facturación también los realiza la tienda, y algunos empiezan en tu próxima renovación. Eliminar la app o tu cuenta de Meeting Guard AI no cancela la suscripción: cancélala antes en la tienda; si no, se seguirá renovando."
          ]
        },
        {
          "heading": "Compras en la web",
          "body": [
            "Nuestro proceso de pedidos en la web lo gestiona nuestro revendedor en línea Paddle.com. Paddle.com es el comerciante registrado (Merchant of Record) de todos nuestros pedidos web. Paddle atiende todas las consultas de los clientes y gestiona las devoluciones de los pedidos web. Los precios, las renovaciones, la cancelación y los reembolsos de las compras web se describen en nuestra página de Precios y en nuestra Política de reembolso. Las compras en App Store o Google Play se hacen con Apple o Google según sus condiciones. Meeting Guard AI lo ofrece Aeternum Tech Ltd."
          ]
        },
        {
          "heading": "Tu contenido",
          "body": [
            "Sigues siendo propietario de las reuniones, notas y demás contenido que añades. Nos permites guardarlo, copiarlo y procesarlo solo en la medida necesaria para prestarte el servicio, por ejemplo para sincronizarlo, programar tus alertas o responder a tus solicitudes al asistente. Eres responsable de tener derecho a añadir los datos de contacto de otras personas a tus reuniones y a enviarles invitaciones."
          ]
        },
        {
          "heading": "Servicios de terceros",
          "body": [
            "La app funciona con servicios de otras empresas, como Google (inicio de sesión, Calendar, Tasks, Firebase y Google Play), Apple (inicio de sesión con Apple y App Store), Microsoft (inicio de sesión, Outlook y To Do), Zoom, Meta (WhatsApp), OpenAI y RevenueCat (suscripciones). Cuando los usas se aplican sus propios términos y políticas de privacidad, y no somos responsables de esos servicios."
          ]
        },
        {
          "heading": "Uso aceptable",
          "body": [
            "Te comprometes a no:",
            [
              "Usar la app para infringir la ley o los derechos de otras personas.",
              "Enviar spam o invitaciones no deseadas a través de la app.",
              "Intentar acceder a datos de otros usuarios, a nuestros servidores o al servicio de IA de formas que no permitimos, ni eludir los límites de uso.",
              "Interrumpir el servicio, sobrecargarlo con solicitudes automatizadas, ni copiar la app o aplicarle ingeniería inversa cuando la ley no lo permita."
            ]
          ]
        },
        {
          "heading": "Propiedad intelectual",
          "body": [
            "La app, su diseño y su marca pertenecen a AETERNUM TECH LTD o a sus licenciantes. Estos términos solo te dan derecho a usar la app tal como se describe aquí."
          ]
        },
        {
          "heading": "Dejar de usar la app",
          "body": [
            "Puedes dejar de usar la app y eliminar tu cuenta en cualquier momento en Ajustes > Cuenta > Eliminar cuenta. Podemos suspender o cerrar las cuentas que incumplan estos términos de forma grave o reiterada, o cuando lo exija la ley. Siempre que sea posible, te avisaremos antes y te explicaremos el motivo."
          ]
        },
        {
          "heading": "Exención de garantías",
          "body": [
            "La app se ofrece \"tal cual\" y \"según disponibilidad\". En la medida en que lo permita la ley, no garantizamos que funcione sin interrupciones ni errores, ni que las alertas, la sincronización del calendario y las respuestas de la IA sean siempre exactas o puntuales. Nada de lo dispuesto en estos términos limita los derechos que te otorgan las leyes de protección del consumidor a los que no se puede renunciar."
          ]
        },
        {
          "heading": "Limitación de responsabilidad",
          "body": [
            "En la medida en que lo permita la ley, AETERNUM TECH LTD no es responsable de pérdidas indirectas o consecuentes, como reuniones perdidas, oportunidades perdidas o datos perdidos, y nuestra responsabilidad total por cualquier reclamación relacionada con la app se limita al importe que nos hayas pagado por ella en los 12 meses anteriores a la reclamación. Esto no limita la responsabilidad que la ley no permite limitar."
          ]
        },
        {
          "heading": "Ley aplicable",
          "body": [
            "Estos términos se rigen por las leyes de Inglaterra y Gales, y cualquier disputa se resuelve en los tribunales de Inglaterra y Gales. Si eres consumidor, también conservas la protección de las leyes imperativas del país en el que vives y puedes acudir a sus tribunales."
          ]
        },
        {
          "heading": "Cambios en estos términos",
          "body": [
            "Podemos actualizar estos términos. Cambiaremos la fecha que aparece al principio y, en el caso de cambios importantes, te avisaremos en la app antes de que se apliquen. Si sigues usando la app después, se aplican los nuevos términos; si no estás de acuerdo con ellos, puedes eliminar tu cuenta."
          ]
        },
        {
          "heading": "Contacto",
          "body": [
            "AETERNUM TECH LTD (número de empresa 14085985), 128 City Road, Londres, Reino Unido, EC1V 2NX. Correo electrónico: support@meetingguard.ai."
          ]
        }
      ]
    },
    "refund": {
      "path": "/refund-policy",
      "title": "Política de reembolso",
      "description": "Reembolsos y cancelaciones de los planes de Meeting Guard AI y del paquete de encargos, en la web y en las tiendas de apps.",
      "updated": "Última actualización: 17 de diciembre de 2026",
      "intro": [
        "Esta política cubre las compras de planes de Meeting Guard AI y del paquete de encargos."
      ],
      "sections": [
        {
          "heading": "Compras en la web (vendidas por Paddle.com)",
          "body": [
            [
              "Puedes pedir el reembolso completo dentro de los 14 días siguientes a cualquier pago: una suscripción nueva, una renovación o un paquete de encargos. No hace falta dar un motivo.",
              "En un paquete de encargos, el reembolso aplica si no has usado ninguno de sus encargos.",
              "Pasados 14 días, los pagos no son reembolsables, salvo cuando la ley de tu país te da más derechos. Si algo no funcionó como se describe, escríbenos y lo revisamos.",
              "Cuando se hace un reembolso, el plan o el paquete que pagó termina en el acto en todos tus dispositivos.",
              "Para pedir un reembolso, responde al correo del recibo de Paddle, entra en https://paddle.net o escribe a support@meetingguard.ai desde el correo con el que pagaste. Paddle.com es nuestro revendedor y el comerciante registrado de los pedidos web, y devuelve el importe al medio de pago original."
            ]
          ]
        },
        {
          "heading": "Cancelar una suscripción web",
          "body": [
            "Cancela cuando quieras desde Gestionar pagos en la página de Planes. Conservas tu plan hasta el final del periodo pagado y no se te vuelve a cobrar. Cancelar no reembolsa pagos anteriores; para eso están los 14 días de arriba."
          ]
        },
        {
          "heading": "Compras en App Store o Google Play",
          "body": [
            "Las suscripciones y los paquetes comprados en la app de iPhone o Android los venden Apple o Google, y solo ellos pueden reembolsarlos:",
            [
              "App Store: https://reportaproblem.apple.com",
              "Google Play: https://support.google.com/googleplay/answer/2479637?hl=es"
            ]
          ]
        },
        {
          "heading": "Eliminar tu cuenta",
          "body": [
            "Eliminar tu cuenta de Meeting Guard AI no cancela una suscripción. Cancélala antes (Gestionar pagos en la web, o en App Store o Google Play)."
          ]
        },
        {
          "heading": "",
          "body": [
            "Preguntas: support@meetingguard.ai."
          ]
        }
      ]
    },
    "deleteAccount": {
      "path": "/delete-account",
      "title": "Eliminar tu cuenta de Meeting Guard AI",
      "description": "Cómo eliminar tu cuenta de Meeting Guard AI y todos sus datos.",
      "intro": [],
      "sections": [
        {
          "heading": "",
          "body": [
            "Puedes eliminar tu cuenta y sus datos desde la app: Ajustes > Cuenta > Eliminar cuenta. La app te pide que vuelvas a iniciar sesión para confirmar que eres tú y después borra para siempre de nuestros servidores tu cuenta, tu perfil, tus reuniones, notas, tareas y preferencias, tus encargos con sus correos y su cronología, la conexión con tu buzón de Outlook, los registros de uso del asistente, el estado de tu suscripción, tu vínculo de WhatsApp con el estado de la conversación y tu registro de inicio de sesión con Microsoft. La copia de tu teléfono se borra al mismo tiempo.",
            "Si ya no puedes iniciar sesión, escribe a support@meetingguard.ai desde la dirección de correo de tu cuenta y pídenos que la eliminemos. Te responderemos para confirmar cuando la eliminación esté completa.",
            "Eliminar tu cuenta no cancela una suscripción comprada en App Store o Google Play. Cancélala antes allí; si no, se seguirá renovando.",
            "Qué no se elimina:",
            [
              "Los eventos y las tareas que la app añadió a Google Calendar, a Outlook, al calendario de tu teléfono, a Google Tasks o a Microsoft To Do siguen allí hasta que los borres allí.",
              "Las reuniones de Zoom que la app creó para ti (título, hora y enlace) se quedan en nuestra cuenta de Zoom hasta que nos pidas que las borremos en support@meetingguard.ai.",
              "Si compraste una suscripción, los registros de sus eventos en la tienda (tu identificador de usuario anónimo, el plan, la tienda, el producto, el precio y la moneda y las fechas) se conservan en nuestros servidores como parte de nuestros registros de ingresos. RevenueCat, que gestiona las suscripciones en nuestro nombre, conserva su propio registro de tu identificador de usuario anónimo, y de tus compras si las hiciste.",
              "Los registros del servidor (tu identificador de usuario anónimo, identificadores técnicos y datos de cada petición, como la dirección IP) se conservan hasta 30 días.",
              "Las copias de seguridad de la base de datos siguen conteniendo tus datos hasta que caducan: las copias diarias se conservan hasta 14 días y la recuperación a un momento anterior cubre los últimos 7 días.",
              "Durante 30 días se conserva un registro que solo contiene tu identificador de usuario anónimo, la fecha de eliminación y los números de las reuniones de Zoom creadas para ti. Si alguna vez tenemos que restaurar una copia de seguridad, lo usamos para volver a borrar tus datos, de modo que una cuenta eliminada siga eliminada."
            ]
          ]
        }
      ]
    }
  }
};
