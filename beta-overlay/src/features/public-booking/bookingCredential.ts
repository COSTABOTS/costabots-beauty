// The server accepts opaque URL-safe credentials of 43–128 characters.
// Reuse the same value after an uncertain confirmation.
export function bookingIdempotencyKey(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}
