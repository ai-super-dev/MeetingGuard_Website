/*
 * The words of documents on a meeting (W4, the web screen of W5), taken from
 * the app's attachments texts (attachments.json, cloud.*), with the phone's
 * words made words for the website. Plain punctuation only.
 */

import { useLang } from "@/lib/language";
import type { DocumentCategory } from "./documents";

const en = {
  notice: "Stored in your account. These files are also available on your other devices with Meeting Guard AI.",
  limits: (maxMb: number) => `Documents, images, videos, audio and archives up to ${maxMb} MB.`,
  loading: "Loading attachments...",
  empty: "No attachments yet.",
  loadError: "The attachments could not be read. Try again later.",
  add: "Add file",
  open: (name: string) => `Open ${name}`,
  remove: (name: string) => `Remove ${name}`,
  removeTitle: "Remove this attachment?",
  removeMessage: (name: string) => `"${name}" will be deleted from your account and from all your devices.`,
  removeConfirm: "Remove",
  keep: "Keep it",
  removed: "Attachment removed",
  added: (count: number) => (count === 1 ? "1 file added" : `${count} files added`),
  meta: (size: string, date: string) => `${size} · added ${date}`,
  uploading: "Uploading",
  uploadingShare: (percent: number) => `Uploading ${percent}%`,
  otherDevice: "Added on another device",
  quota: (used: string, limit: string) => `${used} of ${limit} used`,
  overLimit: (over: string) => `Over your storage limit by ${over}. Remove files or change your plan to add more.`,
  category: { documents: "Document", images: "Image", videos: "Video", audio: "Audio", archives: "Archive" } as Record<DocumentCategory, string>,
  error: {
    quota_exceeded: "Your storage is full. Remove files or change your plan.",
    too_many: "This meeting or account has too many files.",
    too_large: (maxMb: number) => `This file is larger than ${maxMb} MB.`,
    unsupported_type: "This file type isn't supported.",
    type_mismatch: "This file doesn't match its type, so it was not added.",
    rate_limited: "Too many requests. Please try again in a few minutes.",
    not_ready: "This file is still uploading. Try again in a moment.",
    not_found: "This file is no longer available.",
    meeting_not_found: "This meeting is no longer in your calendar.",
    upstream_error: "Online storage isn't reachable right now. Please try again.",
    generic: "Something went wrong. Please try again.",
  },
  fileFailed: (name: string, why: string) => `"${name}": ${why}`,
  // the meeting form: files are added to a saved meeting
  formLead: "Add files after saving",
  formBody: "Open the meeting after you save it and add documents, images and other files there. They are stored in your account and available on all your devices.",
};

export type DocumentsDict = typeof en;

const es: DocumentsDict = {
  notice: "Guardados en tu cuenta. Estos archivos también están disponibles en tus otros dispositivos con Meeting Guard AI.",
  limits: (maxMb) => `Documentos, imágenes, vídeos, audio y archivos comprimidos de hasta ${maxMb} MB.`,
  loading: "Cargando adjuntos...",
  empty: "Todavía no hay adjuntos.",
  loadError: "No se pudieron leer los adjuntos. Inténtalo más tarde.",
  add: "Añadir archivo",
  open: (name) => `Abrir ${name}`,
  remove: (name) => `Quitar ${name}`,
  removeTitle: "¿Quitar este adjunto?",
  removeMessage: (name) => `«${name}» se eliminará de tu cuenta y de todos tus dispositivos.`,
  removeConfirm: "Quitar",
  keep: "Mantenerlo",
  removed: "Adjunto quitado",
  added: (count) => (count === 1 ? "1 archivo añadido" : `${count} archivos añadidos`),
  meta: (size, date) => `${size} · añadido el ${date}`,
  uploading: "Subiendo",
  uploadingShare: (percent) => `Subiendo ${percent} %`,
  otherDevice: "Añadido en otro dispositivo",
  quota: (used, limit) => `${used} de ${limit} usados`,
  overLimit: (over) => `Superas tu límite de almacenamiento en ${over}. Elimina archivos o cambia de plan para añadir más.`,
  category: { documents: "Documento", images: "Imagen", videos: "Vídeo", audio: "Audio", archives: "Archivo comprimido" },
  error: {
    quota_exceeded: "Tu almacenamiento está lleno. Elimina archivos o cambia de plan.",
    too_many: "Esta reunión o cuenta tiene demasiados archivos.",
    too_large: (maxMb) => `Este archivo ocupa más de ${maxMb} MB.`,
    unsupported_type: "Este tipo de archivo no es compatible.",
    type_mismatch: "Este archivo no coincide con su tipo, así que no se añadió.",
    rate_limited: "Demasiadas solicitudes. Inténtalo de nuevo en unos minutos.",
    not_ready: "Este archivo aún se está subiendo. Inténtalo de nuevo en un momento.",
    not_found: "Este archivo ya no está disponible.",
    meeting_not_found: "Esta reunión ya no está en tu agenda.",
    upstream_error: "El almacenamiento en línea no responde ahora. Inténtalo de nuevo.",
    generic: "Algo salió mal. Inténtalo de nuevo.",
  },
  fileFailed: (name, why) => `«${name}»: ${why}`,
  formLead: "Añade archivos después de guardar",
  formBody: "Abre la reunión después de guardarla y añade allí documentos, imágenes y otros archivos. Se guardan en tu cuenta y están disponibles en todos tus dispositivos.",
};

export function useDocT(): DocumentsDict {
  return useLang() === "es" ? es : en;
}
