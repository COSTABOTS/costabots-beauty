import { premiumProfiles, isPremiumProfile, type PremiumProfileId } from "./premiumProfiles.ts";
import type { PublicBookingAdapter, PublicSession, PublicSlot } from "./types";

const staff = [{ id: "demo-ana", name: "Ana" }, { id: "demo-lucia", name: "Lucía" }];
const services = [
  { id: "demo-corte", name: "Corte y peinado", description: "Un acabado cuidado y a tu estilo.", durationMinutes: 45, price: 38, currency: "EUR" },
  { id: "demo-color", name: "Color", description: "Coloración personalizada.", durationMinutes: 90, price: 72, currency: "EUR" },
  { id: "demo-manicura", name: "Manicura", description: "Manos impecables.", durationMinutes: 45, price: 29, currency: "EUR" },
];

export type PublicBookingDemoScenario = "standard" | "empty" | "error" | "slow";
export type PublicBookingDemoBrand = "aura" | "coral" | PremiumProfileId;

type DemoOptions = { brand?: PublicBookingDemoBrand; scenario?: PublicBookingDemoScenario };
type PreparedDemoBooking = { serviceId: string; staffId: string; startsAt: string };

function nextId(prefix: string) {
  return `${prefix}-${crypto.randomUUID()}`;
}

function slot(date: string, hour: string, member = staff[0]): PublicSlot {
  // Demo slots are daytime Madrid wall times, away from DST switch hours.
  const projected = new Date(`${date}T${hour}:00Z`);
  const madrid = new Intl.DateTimeFormat("en", { timeZone: "Europe/Madrid", timeZoneName: "longOffset" });
  const offset = madrid.formatToParts(projected).find((part) => part.type === "timeZoneName")?.value;
  if (!offset || !/^GMT[+-]\d{2}:\d{2}$/.test(offset)) throw new Error("Cannot determine the demo time zone");
  return { starts_at: new Date(`${date}T${hour}:00${offset.slice(3)}`).toISOString(), staff_id: member.id, staff_display_name: member.name, label: hour };
}

function wait(milliseconds: number) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

/**
 * A local-only adapter deliberately selected only by `?demo=booking`.
 * It never imports the public client and therefore cannot reach Supabase.
 */
export function createMockPublicBooking(options: DemoOptions = {}): PublicBookingAdapter {
  const scenario = options.scenario ?? "standard";
  const brand = options.brand ?? "aura";
  const profile = isPremiumProfile(brand) ? premiumProfiles[brand] : null;
  const catalog = profile?.services ?? services;
  const preparedBookings = new Map<string, PreparedDemoBooking>();
  const business = profile ? {name:profile.name,timezone:"Europe/Madrid",config:{bookingTitle:profile.title,description:profile.description,accentColor:profile.tone}} : brand === "coral"
    ? { name: "Studio Coral", timezone: "Europe/Madrid", config: { bookingTitle: "Tu cita, a tu ritmo", description: "Un espacio pensado para ti.", accentColor: "#A14B6A" } }
    : { name: "Atelier AURA", timezone: "Europe/Madrid", config: { bookingTitle: "Reserva tu momento", description: "Belleza y bienestar con atención personalizada.", accentColor: "#2F6F68" } };

  async function respond<T>(value: T): Promise<T> {
    if (scenario === "slow") await wait(350);
    return value;
  }

  return {
  async business() { return respond(business); },
  async services() { return [...catalog]; },
  async staff() { return staff; },
  async availability(_token, _serviceId, date, staffId) {
    if (scenario === "error") {
      const error = new Error("Mock availability failure") as Error & { code: string };
      error.code = "PUBLIC_BOOKING_UNAVAILABLE";
      throw error;
    }
    if (scenario === "empty") return respond([]);
    const candidates = staffId ? staff.filter((member) => member.id === staffId) : staff;
    return respond(["09:30", "10:30", "12:00", "16:00", "17:00"].map((hour, index) => slot(date, hour, candidates[index % candidates.length])));
  },
  async startSession() { return { sessionId: nextId("demo-session"), sessionSecret: nextId("demo-secret"), expiresAt: new Date(Date.now() + 20 * 60_000).toISOString(), version: 1 }; },
  async prepare(input) {
    preparedBookings.set(input.session.sessionId, { serviceId: input.serviceId, staffId: input.staffId, startsAt: input.startsAt });
    return respond({ outcome: "ready", version: input.session.version + 1, starts_at: input.startsAt, service_name: catalog.find((item) => item.id === input.serviceId)?.name ?? "Servicio", staff_display_name: staff.find((item) => item.id === input.staffId)?.name ?? "Profesional" });
  },
  async confirm(input) {
    const prepared = preparedBookings.get(input.session.sessionId);
    const service = catalog.find((item) => item.id === prepared?.serviceId);
    const professional = staff.find((item) => item.id === prepared?.staffId);
    return respond({ outcome: "confirmed", appointment_id: nextId("demo-appointment"), starts_at: prepared?.startsAt ?? null, ends_at: null, service_name: service?.name ?? null, staff_display_name: professional?.name ?? null, customer_id: nextId("demo-customer") });
  },
  };
}

export const mockPublicBooking = createMockPublicBooking();
