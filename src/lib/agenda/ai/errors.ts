/**
 * The AI chat's error model: the app's AppError (src/core/errors.ts), so the chat code ported from
 * the app keeps its error handling and every failure shows one translated line (chatI18n errors).
 * Never put message content, emails or tokens in `message` or `details`.
 */

export const APP_ERROR_CODES = [
  "not_configured",
  "not_implemented",
  "unauthenticated",
  "permission_denied",
  "offline",
  "timeout",
  "not_found",
  "invalid_input",
  "conflict",
  "quota_exceeded",
  "upstream_error",
  "cancelled",
  "unsupported",
  "pending_writes",
  "google_not_signed_in",
  "calendar_scope_missing",
  "tasks_scope_missing",
  "calendar_not_connected",
  "calendar_permission_denied",
  "notification_permission_denied",
  "unknown",
] as const;
export type AppErrorCode = (typeof APP_ERROR_CODES)[number];

const CODE_SET: ReadonlySet<string> = new Set(APP_ERROR_CODES);
const RETRYABLE_BY_DEFAULT: ReadonlySet<AppErrorCode> = new Set<AppErrorCode>(["offline", "timeout", "upstream_error", "conflict"]);

export class AppError extends Error {
  readonly code: AppErrorCode;
  readonly details: Record<string, unknown> | undefined;
  readonly retryable: boolean;
  override readonly cause: unknown;

  constructor(code: AppErrorCode, message?: string, options: { cause?: unknown; details?: Record<string, unknown>; retryable?: boolean } = {}) {
    super(message ?? code);
    this.name = "AppError";
    this.code = code;
    this.details = options.details;
    this.retryable = options.retryable ?? RETRYABLE_BY_DEFAULT.has(code);
    this.cause = options.cause;
  }
}

export const isAppErrorCode = (value: unknown): value is AppErrorCode => typeof value === "string" && CODE_SET.has(value);

export function isAppError(error: unknown): error is AppError {
  if (error instanceof AppError) return true;
  return typeof error === "object" && error !== null && (error as { name?: unknown }).name === "AppError" && isAppErrorCode((error as { code?: unknown }).code);
}

/** Firestore and Functions codes (Functions arrive as "functions/<code>"). */
const PROVIDER_CODE_MAP: Readonly<Record<string, AppErrorCode>> = {
  unauthenticated: "unauthenticated",
  "permission-denied": "permission_denied",
  "not-found": "not_found",
  "invalid-argument": "invalid_input",
  "failed-precondition": "invalid_input",
  "out-of-range": "invalid_input",
  "already-exists": "conflict",
  aborted: "conflict",
  "resource-exhausted": "quota_exceeded",
  "deadline-exceeded": "timeout",
  cancelled: "cancelled",
  unavailable: "offline",
  internal: "upstream_error",
  unknown: "unknown",
  "data-loss": "upstream_error",
  unimplemented: "unsupported",
};

/** A server-side "unavailable" is an upstream failure, not offline. */
const FUNCTIONS_CODE_MAP: Readonly<Record<string, AppErrorCode>> = { unavailable: "upstream_error" };

function mapProviderCode(raw: string): AppErrorCode | undefined {
  if (raw.startsWith("functions/")) {
    const bare = raw.slice("functions/".length);
    return FUNCTIONS_CODE_MAP[bare] ?? PROVIDER_CODE_MAP[bare];
  }
  if (raw.startsWith("firestore/")) return PROVIDER_CODE_MAP[raw.slice("firestore/".length)];
  return PROVIDER_CODE_MAP[raw];
}

/** Anything thrown, as an AppError (AppErrors come back unchanged). */
export function toAppError(error: unknown, fallback: AppErrorCode = "unknown"): AppError {
  if (isAppError(error)) return error;
  const rawCode = typeof error === "object" && error !== null && typeof (error as { code?: unknown }).code === "string" ? (error as { code: string }).code : undefined;
  const message = error instanceof Error ? error.message : typeof error === "string" ? error : undefined;
  if (rawCode !== undefined) {
    const mapped = mapProviderCode(rawCode);
    if (mapped) return new AppError(mapped, message ?? mapped, { cause: error, details: { providerCode: rawCode } });
  }
  if (error instanceof Error && /network request failed|failed to fetch|network error/i.test(error.message)) return new AppError("offline", message, { cause: error });
  return new AppError(fallback, message ?? fallback, { cause: error, details: rawCode !== undefined ? { providerCode: rawCode } : undefined });
}
