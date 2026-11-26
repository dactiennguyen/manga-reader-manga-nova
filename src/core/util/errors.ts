/**
 * An error whose message the app wrote and translated, so it can be shown to the person as it is. Anything
 * else (a native module's text, a system error code) is often English and technical, and is never shown.
 */
export class ShownError extends Error {}

/** The text to show for an error: the app's own translated message, otherwise `fallback`. */
export function shownMessage(error: unknown, fallback: string): string {
  return error instanceof ShownError && error.message ? error.message : fallback;
}
