/*
 * Directions (app 1.7.1): which meetings get a Directions button, and the link
 * it opens. The same rule as the app (src/services/directions/directions.ts):
 * the button shows only for a real place, an address that is not empty, not a
 * link and not a conference label ("Microsoft Teams Meeting" is what Outlook
 * puts in the location field, and the calendar import keeps it as an address).
 * On the website the route opens in Google Maps, in a new tab. Pure.
 */

import type { MeetingLocation } from "./types";

const MAX_ADDRESS_CHARS = 500;

const LINK_PATTERN = /(?:https?:\/\/|\bwww\.|\b(?:zoom\.us|meet\.google\.com|teams\.microsoft\.com|teams\.live\.com|webex\.com|whereby\.com|gotomeeting\.com|meet\.jit\.si)\b)/i;

/** Conference products: anywhere in the text ("Microsoft Teams Meeting", "Reunión de Microsoft Teams"). */
const CONFERENCE_PATTERN = /\b(?:microsoft teams|google meet|zoom meeting|skype|webex|whatsapp|facetime|gotomeeting|jitsi)\b/i;

/** Whole-value labels of a meeting without a place, in the app's five languages. */
const VIRTUAL_LABELS = new Set([
  // en
  "zoom", "meet", "teams", "teams meeting", "online", "online meeting", "virtual", "virtual meeting", "remote",
  "phone", "phone call", "call", "video call", "conference call", "tbd", "tba", "n/a", "none",
  // es
  "en línea", "en linea", "reunión virtual", "reunion virtual", "llamada", "videollamada", "por teléfono", "por telefono", "teléfono", "telefono",
  // pt
  "on-line", "reunião virtual", "reuniao virtual", "chamada", "videochamada", "ligação", "ligacao", "por telefone", "telefone",
  // fr
  "en ligne", "réunion virtuelle", "reunion virtuelle", "visio", "visioconférence", "visioconference", "appel", "appel vidéo", "téléphone",
  // de
  "online-meeting", "videoanruf", "videokonferenz", "anruf", "telefon", "telefonat", "virtuell",
]);

/**
 * The place to route to, or null when the meeting has none: no address, a
 * purely virtual meeting, a link, or a conference label.
 */
export function directionsAddress(location: Pick<MeetingLocation, "type" | "address"> | null | undefined): string | null {
  if (!location || location.type === "virtual") return null;
  const address = (location.address ?? "").replace(/\s+/g, " ").trim();
  if (address.length === 0) return null;
  // something to find on a map has at least two characters that are not spaces or ASCII punctuation
  if ((address.match(/[^\s!-/:-@[-`{-~]/g) ?? []).length < 2) return null;
  if (LINK_PATTERN.test(address) || CONFERENCE_PATTERN.test(address)) return null;
  const label = address.toLowerCase().replace(/[.!:;,]+$/u, "").trim();
  if (VIRTUAL_LABELS.has(label)) return null;
  return address.slice(0, MAX_ADDRESS_CHARS);
}

/** The route preview to `address` in Google Maps (by car; the visitor can switch there). */
export function directionsUrl(address: string): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(address)}`;
}
