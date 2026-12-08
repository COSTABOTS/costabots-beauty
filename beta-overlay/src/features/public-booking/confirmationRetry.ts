import type { Confirmation, PublicBookingAdapter } from "./types";
export type ConfirmInput = Parameters<PublicBookingAdapter["confirm"]>[0];

export function createConfirmationRetry() {
  let pending: ConfirmInput | null = null;
  let verifying = false;
  return {
    hasPending: () => pending !== null,
    async run(prepare: () => Promise<ConfirmInput | null>, send: (input: ConfirmInput) => Promise<Confirmation>) {
      if (verifying) throw new Error("Confirmation already running");
      verifying = true;
      try {
        pending ??= await prepare();
        if (!pending) return null;
        const outcome = await send(pending);
        const valid = outcome?.outcome === "unavailable" ||
          (outcome?.outcome === "confirmed" && typeof outcome.appointment_id === "string" && outcome.appointment_id.length > 0 &&
          typeof outcome.starts_at === "string" && Number.isFinite(Date.parse(outcome.starts_at)));
        if (!valid) throw new Error("Respuesta de confirmación incompleta");
        pending = null;
        return outcome;
      } finally {
        verifying = false;
      }
    },
  };
}

export function acceptsUnavailable(payload: unknown, status: number, enabled: boolean) {
  if (!enabled || status !== 409 || typeof payload !== "object" || payload === null) return false;
  const c = (payload as { confirmation?: unknown }).confirmation;
  return typeof c === "object" && c !== null && (c as { outcome?: unknown }).outcome === "unavailable";
}
