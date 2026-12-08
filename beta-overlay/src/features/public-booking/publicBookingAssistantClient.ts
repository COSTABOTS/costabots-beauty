import type { AssistantReply, AssistantSession, PublicBookingAssistantAdapter } from './assistantTypes';
import type { Confirmation, PublicBusiness } from './types';

type ApiError = Error & { code?: string };
function endpoint() { const base = import.meta.env.VITE_SUPABASE_URL?.replace(/\/+$/, ''); if (!base) throw new Error('Assistant no configurado.'); return `${base}/functions/v1/beauty-public-booking-assistant`; }
async function request<T>(body: Record<string, unknown>): Promise<T> { const response = await fetch(endpoint(), { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }); const payload = await response.json().catch(() => ({})) as Record<string, unknown>; if (!response.ok) { const error = new Error('No hemos podido responder ahora.') as ApiError; error.code = typeof payload.error === 'string' ? payload.error : 'ASSISTANT_UNAVAILABLE'; throw error; } return payload as T; }
function antiBotToken() { const provider = (window as Window & { auraBookingAntiBot?: () => Promise<string> }).auraBookingAntiBot; if (!provider) throw Object.assign(new Error('Verificación de seguridad no disponible.'), { code: 'PUBLIC_WRITES_DISABLED' }); return provider(); }
export const publicBookingAssistantClient: PublicBookingAssistantAdapter = {
  async business(token): Promise<PublicBusiness> { return (await request<{ business: PublicBusiness }>({ action: 'business', token })).business; },
  async start(token): Promise<AssistantSession> { return (await request<{ session: AssistantSession }>({ action: 'start', token, antiBotToken: await antiBotToken() })).session; },
  async message(input): Promise<AssistantReply> { return (await request<{ result: AssistantReply }>({ action: 'message', token: input.token, sessionId: input.session.id, sessionSecret: input.session.secret, text: input.text, antiBotToken: await antiBotToken() })).result; },
  async confirm(input): Promise<Confirmation> { return (await request<{ confirmation: Confirmation }>({ action: 'confirm', token: input.token, sessionId: input.session.id, sessionSecret: input.session.secret, customerName: input.customerName, customerPhone: input.customerPhone, privacyAccepted: input.privacyAccepted, marketingConsent: input.marketingConsent, idempotencyKey: input.idempotencyKey, antiBotToken: await antiBotToken() })).confirmation; },
};
