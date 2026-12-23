/*
 * A first message for the AI chat from another page ("New with AI" in the
 * meeting form, the Dashboard card). Kept apart from the chat engine, so those
 * pages don't load it.
 */
const HANDOFF_KEY = "mg-chat-handoff";

/** Longest message the chat sends (contract AI_LIMITS.maxMessageChars), without loading the contract. */
export const HANDOFF_MAX_CHARS = 4000;

/** A first message for the AI chat from another page ("New with AI", the Dashboard card); the chat sends it once it opens. */
export function handToChat(words: string) {
  try {
    sessionStorage.setItem(HANDOFF_KEY, words);
  } catch {}
}

/** The message handed over, once (null when there is none). */
export function takeHandoff(): string | null {
  try {
    const words = sessionStorage.getItem(HANDOFF_KEY);
    sessionStorage.removeItem(HANDOFF_KEY);
    return words?.trim() ? words : null;
  } catch {
    return null;
  }
}
