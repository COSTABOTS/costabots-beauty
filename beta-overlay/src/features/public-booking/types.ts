export type PublicBusiness = {
  name: string;
  timezone: string;
  config: Record<string, string>;
};

export type PublicService = {
  id: string;
  name: string;
  description: string | null;
  durationMinutes: number;
  price: number;
  currency: string;
};

export type PublicStaff = { id: string; name: string };
export type PublicSlot = {
  starts_at: string;
  staff_id: string;
  staff_display_name: string;
  label: string;
};

export type PublicSession = {
  sessionId: string;
  sessionSecret: string;
  expiresAt: string;
  version: number;
};

export type Preparation = {
  outcome: "ready" | "unavailable";
  version: number;
  starts_at: string | null;
  service_name: string;
  staff_display_name: string;
};

export type Confirmation = {
  outcome: "confirmed" | "unavailable";
  appointment_id: string | null;
  starts_at: string | null;
  ends_at: string | null;
  service_name: string | null;
  staff_display_name: string | null;
  customer_id: string | null;
};

export interface PublicBookingAdapter {
  business(token: string): Promise<PublicBusiness>;
  services(token: string): Promise<PublicService[]>;
  staff(token: string, serviceId: string): Promise<PublicStaff[]>;
  availability(token: string, serviceId: string, date: string, staffId: string | null): Promise<PublicSlot[]>;
  startSession(token: string): Promise<PublicSession>;
  prepare(input: {
    token: string; session: PublicSession; serviceId: string; staffId: string; startsAt: string;
    customerName: string; customerPhone: string; privacyAccepted: boolean; marketingConsent: boolean;
  }): Promise<Preparation>;
  confirm(input: { token: string; session: PublicSession; idempotencyKey: string }): Promise<Confirmation>;
}
