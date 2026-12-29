"use client";

/*
 * Documents on a meeting (W5 on the server, its web screen in W4): the app's
 * `documents` callable. The records (users/{uid}/documents) and the usage
 * (users/{uid}/documentUsage/current) are read live and written only by the
 * server; the files themselves are never touched by the client SDK.
 *
 * Adding a file: its type and size are checked here first (the app's rules,
 * fileTypes.ts), then beginUpload reserves it and answers a one-time upload
 * address, the file is PUT there (with a progress bar), and finishUpload
 * checks it and makes it ready. Opening asks for a signed address valid for 10
 * minutes (never stored). Deleting a meeting deletes its files on the server.
 */

import { LIVE } from "./config";

export const DOCUMENT_MAX_MB = 50;
export const DOCUMENT_MAX_BYTES = DOCUMENT_MAX_MB * 1024 * 1024;

export type DocumentCategory = "documents" | "images" | "videos" | "audio" | "archives";

/** The types the server accepts, per category (lower case, no parameters), as the app's SUPPORTED_MIME_TYPES. */
export const DOCUMENT_TYPES: Readonly<Record<DocumentCategory, readonly string[]>> = {
  documents: [
    "application/pdf",
    "application/msword",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/vnd.ms-excel",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "application/vnd.ms-powerpoint",
    "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    "application/rtf",
    "text/plain",
    "text/csv",
    "text/markdown",
  ],
  images: ["image/jpeg", "image/png", "image/gif", "image/webp", "image/bmp", "image/heic", "image/heif"],
  videos: ["video/mp4", "video/quicktime", "video/x-msvideo", "video/webm", "video/3gpp"],
  audio: ["audio/mpeg", "audio/wav", "audio/x-wav", "audio/ogg", "audio/aac", "audio/mp4", "audio/x-m4a", "audio/webm"],
  archives: ["application/zip", "application/x-zip-compressed", "application/x-rar-compressed", "application/vnd.rar", "application/x-7z-compressed", "application/x-tar", "application/gzip"],
};

const ALIASES: Readonly<Record<string, string>> = {
  "image/jpg": "image/jpeg",
  "image/pjpeg": "image/jpeg",
  "audio/mp3": "audio/mpeg",
  "audio/x-mp3": "audio/mpeg",
  "video/avi": "video/x-msvideo",
  "video/mov": "video/quicktime",
  "application/x-gzip": "application/gzip",
};

const BY_EXTENSION: Readonly<Record<string, string>> = {
  pdf: "application/pdf",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xls: "application/vnd.ms-excel",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ppt: "application/vnd.ms-powerpoint",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  rtf: "application/rtf",
  txt: "text/plain",
  csv: "text/csv",
  md: "text/markdown",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  gif: "image/gif",
  webp: "image/webp",
  bmp: "image/bmp",
  heic: "image/heic",
  heif: "image/heif",
  mp4: "video/mp4",
  m4v: "video/mp4",
  mov: "video/quicktime",
  avi: "video/x-msvideo",
  webm: "video/webm",
  "3gp": "video/3gpp",
  mp3: "audio/mpeg",
  wav: "audio/wav",
  ogg: "audio/ogg",
  aac: "audio/aac",
  m4a: "audio/mp4",
  zip: "application/zip",
  rar: "application/vnd.rar",
  "7z": "application/x-7z-compressed",
  tar: "application/x-tar",
  gz: "application/gzip",
};

/** Types that say nothing about the content: the extension decides (browsers often report none). */
const GENERIC = new Set(["", "application/octet-stream", "binary/octet-stream", "application/unknown"]);

/** The file picker's accept list: every extension the server takes. */
export const ACCEPT = Object.keys(BY_EXTENSION)
  .map((ext) => `.${ext}`)
  .join(",");

/** The canonical type of a picked file (as the app's resolveMimeType), or null. */
export function resolveType(reported: string, fileName: string): string | null {
  const base = reported.split(";")[0]?.trim().toLowerCase() ?? "";
  const canonical = ALIASES[base] ?? base;
  if (!GENERIC.has(canonical)) return canonical;
  const ext = /\.([A-Za-z0-9]{1,8})$/.exec(fileName.trim())?.[1]?.toLowerCase() ?? "";
  return BY_EXTENSION[ext] ?? null;
}

export function categoryOf(type: string | null): DocumentCategory | null {
  if (!type) return null;
  for (const [category, list] of Object.entries(DOCUMENT_TYPES) as [DocumentCategory, readonly string[]][]) if (list.includes(type)) return category;
  return null;
}

/** "1.4 MB": the size as the app writes it. */
export function formatSize(bytes: number, lang: "en" | "es"): string {
  const n = (v: number) => new Intl.NumberFormat(lang === "es" ? "es-ES" : "en-US", { maximumFractionDigits: v < 10 ? 1 : 0 }).format(v);
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${n(bytes / 1024)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${n(bytes / (1024 * 1024))} MB`;
  return `${n(bytes / (1024 * 1024 * 1024))} GB`;
}

export type DocumentRecord = {
  id: string;
  name: string;
  category: DocumentCategory;
  mimeType: string;
  size: number;
  meetingId: string | null;
  status: "uploading" | "ready";
  source: "phone" | "web" | "desktop";
  createdAt: string;
  readyAt: string | null;
};

export type Quota = { plan: string; limitBytes: number; usedBytes: number; reservedBytes: number; count: number; maxFileBytes: number; overBy: number };

type Raw = Record<string, unknown>;
const obj = (v: unknown): Raw => (v && typeof v === "object" && !Array.isArray(v) ? (v as Raw) : {});
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : 0);
const CATEGORIES: readonly DocumentCategory[] = ["documents", "images", "videos", "audio", "archives"];

/** A stored record, or null when it is not one (skipped). */
export function toDocument(id: string, data: Raw): DocumentRecord | null {
  if (typeof data.name !== "string" || !data.name.trim()) return null;
  const status = data.status === "ready" ? "ready" : data.status === "uploading" ? "uploading" : null;
  if (!status) return null;
  return {
    id,
    name: data.name,
    category: CATEGORIES.includes(data.category as DocumentCategory) ? (data.category as DocumentCategory) : "documents",
    mimeType: typeof data.mimeType === "string" ? data.mimeType : "",
    size: num(data.size),
    meetingId: typeof data.meetingId === "string" ? data.meetingId : null,
    status,
    source: data.source === "web" || data.source === "desktop" ? data.source : "phone",
    createdAt: typeof data.createdAt === "string" ? data.createdAt : "",
    readyAt: typeof data.readyAt === "string" ? data.readyAt : null,
  };
}

function toQuota(v: unknown): Quota {
  const q = obj(v);
  return { plan: typeof q.plan === "string" ? q.plan : "", limitBytes: num(q.limitBytes), usedBytes: num(q.usedBytes), reservedBytes: num(q.reservedBytes), count: num(q.count), maxFileBytes: num(q.maxFileBytes) || DOCUMENT_MAX_BYTES, overBy: num(q.overBy) };
}

/** A failed call: the server's reason (quota_exceeded, unsupported_type, ...) when it gave one. */
export class DocumentError extends Error {
  constructor(
    readonly reason: string,
    readonly quota: Quota | null = null,
  ) {
    super(reason);
  }
}

const CALL_MS = 30_000;

async function call(data: Raw): Promise<Raw> {
  if (!LIVE) throw new DocumentError("not_enabled");
  try {
    return obj(await (await import("./firebase")).callFunction("documents", data, CALL_MS));
  } catch (error) {
    const e = obj(error);
    const details = obj(e.details);
    const reason = typeof details.reason === "string" ? details.reason : e.code === "functions/not-found" ? "not_enabled" : "upstream_error";
    throw new DocumentError(reason, details.quota ? toQuota(details.quota) : null);
  }
}

/** A new id, as the app makes them: "att_" and 32 hex characters. */
export function newDocumentId(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return `att_${Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("")}`;
}

/** The PUT of the file to its one-time address, with its progress (fetch has none for uploads). */
function put(url: string, headers: Record<string, string>, file: File, onProgress: (share: number) => void, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    for (const [k, v] of Object.entries(headers)) xhr.setRequestHeader(k, v);
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total);
    xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new DocumentError("upstream_error")));
    xhr.onerror = () => reject(new DocumentError("upstream_error"));
    xhr.onabort = () => reject(new DocumentError("cancelled"));
    signal?.addEventListener("abort", () => xhr.abort(), { once: true });
    xhr.send(file);
  });
}

export const documents = {
  /** The plan's storage; `available` false outside the pilot (then no documents are shown). */
  quota: async (): Promise<{ available: boolean; quota: Quota }> => {
    try {
      const r = await call({ op: "quota" });
      return { available: r.available === true, quota: toQuota(r.quota) };
    } catch (error) {
      if (error instanceof DocumentError && error.reason === "not_enabled") return { available: false, quota: toQuota({}) };
      throw error;
    }
  },
  /**
   * Adds one file to a meeting: checked here, reserved, uploaded and checked
   * by the server. A failure after the reservation cancels it, so it does not
   * hold storage. Throws a DocumentError with the reason.
   */
  add: async (file: File, meetingId: string, onProgress: (share: number) => void, signal?: AbortSignal): Promise<DocumentRecord | null> => {
    const mimeType = resolveType(file.type, file.name);
    if (!categoryOf(mimeType) || !mimeType) throw new DocumentError("unsupported_type");
    if (file.size <= 0) throw new DocumentError("invalid_request");
    if (file.size > DOCUMENT_MAX_BYTES) throw new DocumentError("too_large");
    const documentId = newDocumentId();
    const begun = await call({ op: "beginUpload", documentId, name: file.name.trim().slice(0, 500) || "file", mimeType, size: file.size, meetingId, source: "web" });
    const upload = obj(begun.upload);
    if (typeof upload.url === "string" && upload.url.startsWith("https://")) {
      const headers: Record<string, string> = {};
      for (const [k, v] of Object.entries(obj(upload.headers))) if (typeof v === "string") headers[k] = v;
      try {
        await put(upload.url, headers, file, onProgress, signal);
      } catch (error) {
        await call({ op: "cancelUpload", documentId }).catch(() => undefined);
        throw error;
      }
      onProgress(1);
    }
    const done = await call({ op: "finishUpload", documentId });
    const record = obj(done.document);
    return toDocument(typeof record.id === "string" ? record.id : documentId, record);
  },
  /** A signed address for 10 minutes; `inline` shows a PDF or an image in the browser (others download). */
  openUrl: async (documentId: string, inline: boolean): Promise<string> => {
    const r = await call({ op: "openUrl", documentId, disposition: inline ? "inline" : "attachment" });
    const url = obj(r.open).url;
    if (typeof url !== "string" || !url.startsWith("https://")) throw new DocumentError("upstream_error");
    return url;
  },
  remove: async (documentId: string): Promise<void> => {
    await call({ op: "delete", documentId });
  },
};

/** The types a browser can show by itself (the server answers inline only for these). */
export const INLINE_TYPES = new Set(["application/pdf", "image/jpeg", "image/png", "image/gif", "image/webp", "image/bmp"]);
