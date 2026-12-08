import { acceptsUnavailable } from "./confirmationRetry.ts";
import { freshBookingVerification } from "./turnstileBooking.ts";
import type {
  Confirmation,
  Preparation,
  PublicBookingAdapter,
  PublicBusiness,
  PublicService,
  PublicSession,
  PublicSlot,
  PublicStaff,
} from "./types";

type ApiError = Error & { code?: string };

async function endpoint() {
  const { beautyEnvironment } = await import("../../config/environment.ts");
  if (beautyEnvironment.dataMode !== "supabase") throw new Error("La reserva online todavía no está configurada.");
  return `${beautyEnvironment.supabaseUrl}/functions/v1/beauty-public-booking`;
}

export function createPublicBookingClient({url, antiBotToken, fetcher=fetch}: {
  url: () => string | Promise<string>; antiBotToken: () => Promise<string>; fetcher?: typeof fetch;
}): PublicBookingAdapter {
  async function request<T>(body: Record<string, unknown>, expectedUnavailable = false): Promise<T> {
    const response = await fetcher(await url(), {
      method: "POST",
      headers: { "content-type": "application/json" },
      credentials: "omit", cache: "no-store", referrerPolicy: "no-referrer",
      body: JSON.stringify(body),
    });
    const payload = await response.json().catch(() => null) as Record<string, unknown> | null;
    if (!response.ok && !acceptsUnavailable(payload,response.status,expectedUnavailable)) {
      const error = new Error("No hemos podido completar la reserva.") as ApiError;
      error.code = typeof payload?.error === "string" ? payload.error : "PUBLIC_BOOKING_UNAVAILABLE";
      throw error;
    }
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) throw new Error("Respuesta incompleta. Inténtalo de nuevo.");
    return payload as T;
  }
  return {
  async business(token) {
    return (await request<{ business: PublicBusiness }>({ action: "business", token })).business;
  },
  async services(token) {
    return (await request<{ services: PublicService[] }>({ action: "services", token })).services;
  },
  async staff(token, serviceId) {
    return (await request<{ staff: PublicStaff[] }>({ action: "staff", token, serviceId })).staff;
  },
  async availability(token, serviceId, date, staffId) {
    return (await request<{ slots: PublicSlot[] }>({ action: "availability", token, serviceId, date, staffId })).slots;
  },
  async startSession(token) {
    return (await request<{ session: PublicSession }>({ action: "start_session", token, antiBotToken: await antiBotToken() })).session;
  },
  async prepare(input) {
    return (await request<{ preparation: Preparation }>({
      action: "prepare_session", token: input.token, sessionId: input.session.sessionId,
      sessionSecret: input.session.sessionSecret, expectedVersion: input.session.version,
      serviceId: input.serviceId, staffId: input.staffId, startsAt: input.startsAt,
      customerName: input.customerName, customerPhone: input.customerPhone,
      privacyAccepted: input.privacyAccepted, marketingConsent: input.marketingConsent,
      antiBotToken: await antiBotToken(),
    })).preparation;
  },
  async confirm(input) {
    return (await request<{ confirmation: Confirmation }>({
      action: "confirm_session", token: input.token, sessionId: input.session.sessionId,
      sessionSecret: input.session.sessionSecret, idempotencyKey: input.idempotencyKey,
      antiBotToken: await antiBotToken(),
    }, true)).confirmation;
  },
  };
}

export const publicBookingClient = createPublicBookingClient({url:endpoint,antiBotToken:freshBookingVerification});
