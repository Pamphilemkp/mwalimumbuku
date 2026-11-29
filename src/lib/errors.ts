/** Message from anything that was thrown: Error, Supabase error object, string or unknown. */
export function errorMessage(error: unknown, fallback = "Erreur"): string {
  if (typeof error === "string" && error) return error;
  if (error && typeof error === "object" && "message" in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string" && message) return message;
  }
  return fallback;
}
